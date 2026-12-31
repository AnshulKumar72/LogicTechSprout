import { zodResolver } from '@hookform/resolvers/zod'
import {
  Cloud,
  Code2,
  Cpu,
  Database,
  Eye,
  EyeOff,
  LoaderCircle,
  Mail,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import toast from 'react-hot-toast'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { z } from 'zod'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Badge, Button, Input, ThemeToggle } from '../../components/ui'
import { BrandLogo } from '../../components/BrandLogo'
import { Card } from '../../components/cards'
import { useAuth } from '../../context/useAuth'
import { getDashboardPath } from '../../lib/auth'
import { fetchData, getApiError, submitData, type AuthUser } from '../../services/publicApi'

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
  rememberMe: z.boolean(),
  portal: z.enum(['', 'Student', 'Educator', 'Recruiter']),
})
const optionalUrlSchema = z.string().trim().max(2048).url('Enter a valid URL.').or(z.literal(''))
const registrationSchema = z
  .object({
    name: z.string().trim().min(2, 'Enter your full name.').max(120),
    email: z.string().trim().email('Enter a valid email address.'),
    password: z.string().min(8, 'Use at least 8 characters.').max(72),
    confirmPassword: z.string(),
    role: z.enum(['Student', 'Educator', 'Recruiter']),
    expertise: z.string().trim().max(160),
    experience: z.string().trim().max(500),
    demoUrl: optionalUrlSchema,
    company: z.string().trim().max(160),
    website: optionalUrlSchema,
    message: z.string().trim().max(5000),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  })
  .superRefine((value, context) => {
    if (value.role === 'Educator' && value.expertise.length < 2) {
      context.addIssue({
        code: 'custom',
        message: 'Enter your teaching expertise.',
        path: ['expertise'],
      })
    }
    if (value.role === 'Recruiter' && value.company.length < 2) {
      context.addIssue({
        code: 'custom',
        message: 'Enter your company name.',
        path: ['company'],
      })
    }
    if (value.role !== 'Student' && value.message.length < 10) {
      context.addIssue({
        code: 'custom',
        message: 'Add a short message of at least 10 characters.',
        path: ['message'],
      })
    }
  })

const authPortalOptions = [
  { role: 'Student', setting: 'studentPortalEnabled' },
  { role: 'Educator', setting: 'educatorPortalEnabled' },
  { role: 'Recruiter', setting: 'recruiterPortalEnabled' },
] as const

type PublicAuthSettings = {
  allowRegistrations: boolean
  studentPortalEnabled: boolean
  educatorPortalEnabled: boolean
  recruiterPortalEnabled: boolean
}

const emailSchema = z.object({ email: z.string().trim().email('Enter a valid email address.') })
const resetSchema = z
  .object({
    email: z.string().trim().email(),
    token: z.string().min(32, 'The reset link is invalid.'),
    password: z.string().min(8, 'Use at least 8 characters.').max(72),
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  })

function getPasswordStrength(password: string) {
  const checks = [
    password.length >= 8,
    /[A-Z]/.test(password),
    /[a-z]/.test(password),
    /\d/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ]
  return checks.filter(Boolean).length
}

function PasswordStrength({ password }: { password: string }) {
  const score = getPasswordStrength(password)
  const labels = ['Very weak', 'Weak', 'Fair', 'Good', 'Strong']
  const colors = ['bg-red-500', 'bg-orange-500', 'bg-amber-500', 'bg-lime-600', 'bg-green-600']
  if (!password) return null
  return (
    <div aria-live="polite" className="space-y-1.5">
      <div
        aria-label={`Password strength: ${labels[Math.max(0, score - 1)]}`}
        className="flex gap-1"
      >
        {Array.from({ length: 5 }, (_, index) => (
          <span
            className={`h-1.5 flex-1 rounded-full ${index < score ? colors[score - 1] : 'bg-slate-200'}`}
            key={index}
          />
        ))}
      </div>
      <p className="text-xs text-brand-muted">{labels[Math.max(0, score - 1)]} password</p>
    </div>
  )
}

function AuthShell({
  children,
  title,
  subtitle,
  experience = 'login',
}: {
  children: React.ReactNode
  title: string
  subtitle: string
  experience?: 'login' | 'signup'
}) {
  const updateTilt = (event: React.PointerEvent<HTMLElement>) => {
    if (event.pointerType !== 'mouse') return
    const bounds = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - bounds.left) / bounds.width - 0.5
    const y = (event.clientY - bounds.top) / bounds.height - 0.5
    event.currentTarget.style.setProperty('--tilt-x', `${-y * 3}deg`)
    event.currentTarget.style.setProperty('--tilt-y', `${x * 3}deg`)
  }

  const resetTilt = (event: React.PointerEvent<HTMLElement>) => {
    event.currentTarget.style.setProperty('--tilt-x', '0deg')
    event.currentTarget.style.setProperty('--tilt-y', '0deg')
  }

  if (experience === 'login') {
    return (
      <main className="auth-login-page relative min-h-dvh bg-[#f0ede8] p-3 sm:p-4 lg:p-5 md:h-dvh md:min-h-0 md:overflow-hidden">
        <ThemeToggle className="absolute right-5 top-5 z-10 sm:right-7 sm:top-7" />
        <div className="mx-auto grid min-h-[calc(100dvh-1.5rem)] max-w-[1600px] gap-3 sm:min-h-[calc(100dvh-2rem)] sm:gap-4 md:h-full md:min-h-0 md:grid-cols-[42%_58%] md:grid-rows-1">
          <section className="auth-login-brand-panel relative flex min-h-[330px] flex-col justify-between overflow-hidden rounded-[24px] p-6 text-white sm:rounded-[28px] sm:p-9 md:min-h-0 md:p-7 lg:p-10">
            <div className="relative z-10">
              <Link
                aria-label="TechSprout home"
                className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-white"
                to="/"
              >
                <span className="grid h-2.5 w-2.5 place-items-center rounded-sm bg-blue-500">
                  <span className="sr-only">LogicTechSprout</span>
                </span>
                LogicTechSprout Growth
              </Link>
              <p className="mt-7 text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-300 sm:mt-10 lg:mt-16">
                Learn · Build · Grow
              </p>
              <h1 className="mt-4 max-w-md text-3xl font-semibold leading-[1.12] tracking-tight sm:text-4xl lg:text-[42px]">
                Grow your skills.
                <br />
                Build your future.
              </h1>
              <p className="mt-4 max-w-md text-sm leading-6 text-slate-300 sm:text-base">
                Learn with practical courses, build real projects, and discover opportunities to
                take your career further.
              </p>
            </div>

            <div className="auth-login-preview relative z-10 mt-6 max-w-md space-y-3 sm:mt-8 lg:mt-12">
              <div className="max-w-[84%] rounded-2xl rounded-bl-md border border-white/10 bg-white/[0.07] p-4">
                <p className="text-xs font-medium text-slate-400">Your learning journey</p>
                <p className="mt-1 text-sm text-white">What will you build next?</p>
              </div>
              <div className="ml-auto max-w-[88%] rounded-2xl rounded-br-md bg-blue-600 p-4 shadow-lg shadow-blue-950/20">
                <p className="text-sm text-white">
                  Start learning, work on projects, and grow at your pace.
                </p>
                <p className="mt-2 text-xs text-blue-100">A little progress adds up.</p>
              </div>
              <div className="flex flex-wrap gap-2 pt-1 text-xs text-slate-300">
                {['Courses', 'Projects', 'Internships', 'Mentors'].map((item) => (
                  <span
                    className="rounded-full border border-white/15 px-3 py-1.5"
                    key={item}
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>
            <p className="relative z-10 mt-8 text-xs text-slate-400">© 2026 TechSprout</p>
          </section>

          <section className="relative flex min-w-0 flex-col rounded-[24px] px-5 py-5 sm:rounded-[28px] sm:px-10 sm:py-6 md:h-full md:min-h-0 md:overflow-y-auto lg:px-14">
            <Link
              aria-label="TechSprout home"
              className="inline-flex self-start rounded-lg bg-white p-1"
              to="/"
            >
              <BrandLogo className="h-11 w-36" />
            </Link>
            <div className="mx-auto flex w-full max-w-[410px] flex-1 flex-col justify-center py-0">
              <h2 className="text-3xl font-semibold tracking-tight text-[#17181c] sm:text-[34px]">
                {title}
              </h2>
              <p className="mt-2 text-sm text-[#74747b]">{subtitle}</p>
              <div className="mt-3">{children}</div>
            </div>
          </section>
        </div>
      </main>
    )
  }

  return (
    <main className="relative flex min-h-dvh items-center justify-center bg-gradient-to-br from-brand-deep via-brand-dark to-brand px-3 py-16 sm:px-5 sm:py-12 lg:px-8 lg:py-4">
      <ThemeToggle className="absolute right-3 top-3 border-white/20 bg-white/10 text-white hover:bg-white/20 dark:border-slate-600 dark:bg-slate-800 dark:text-teal-200 sm:right-5 sm:top-5" />
      <div className="w-full max-w-5xl">
        <Link
          aria-label="TechSprout home"
          className="mb-4 inline-flex rounded-xl bg-white p-1 sm:mb-6 lg:mb-4"
          to="/"
        >
          <BrandLogo className="h-[60px] w-[120px]" />
        </Link>
        <Card
          className="auth-3d-card grid overflow-hidden rounded-2xl bg-white shadow-soft sm:rounded-3xl lg:grid-cols-[0.9fr_1.1fr]"
          interactive={false}
          motion={false}
          padding="none"
          style={{ display: 'grid' }}
        >
          <section
            className="auth-3d-brand-panel relative flex flex-col justify-between overflow-hidden bg-brand-deep p-5 text-white sm:p-8 lg:p-7"
          >
            <div>
              <Badge tone="purple">Learn · Build · Launch</Badge>
              <h1 className="mt-4 text-2xl font-bold sm:mt-6 sm:text-3xl">{title}</h1>
              <p className="mt-2 text-sm leading-6 text-violet-100/75">{subtitle}</p>
            </div>
            <div aria-hidden="true" className={`auth-3d-scene auth-3d-scene--${experience}`}>
              <div className="auth-scene-grid" />
              <div className="auth-scene-orbit auth-scene-orbit--one" />
              <div className="auth-scene-orbit auth-scene-orbit--two" />
              <div className="auth-holo-cube">
                <span className="auth-cube-face auth-cube-face--front">
                  <Code2 size={26} />
                </span>
                <span className="auth-cube-face auth-cube-face--side">
                  <ShieldCheck size={25} />
                </span>
                <span className="auth-cube-face auth-cube-face--top">
                  <Cloud size={24} />
                </span>
              </div>
              <span className="auth-tech-icon auth-tech-icon--one">
                <Cpu size={18} />
              </span>
              <span className="auth-tech-icon auth-tech-icon--two">
                <Database size={18} />
              </span>
              <span className="auth-tech-icon auth-tech-icon--three">
                <ShieldCheck size={18} />
              </span>
            </div>
            <Card
              className="auth-3d-promo-card mt-5 sm:mt-10"
              interactive={false}
              motion={false}
              padding="none"
              radius="compact"
            >
              <p className="text-sm font-semibold">Your next opportunity starts here.</p>
              <p className="mt-2 text-sm leading-6 text-violet-100/70">
                Learn practical skills, connect with mentors, and build a career you are proud of.
              </p>
            </Card>
          </section>
          <section
            className="auth-glass-panel min-h-0 min-w-0 p-5 sm:p-8 lg:max-h-[calc(100dvh-5rem)] lg:overflow-y-auto lg:p-5"
            onPointerLeave={resetTilt}
            onPointerMove={updateTilt}
          >
            {children}
          </section>
        </Card>
      </div>
    </main>
  )
}

type GoogleIdentityResponse = { credential?: string }
type GoogleIdentityClient = {
  accounts: {
    id: {
      initialize: (options: {
        client_id: string
        callback: (response: GoogleIdentityResponse) => void
      }) => void
      renderButton: (
        parent: HTMLElement,
        options: { theme: string; size: string; shape: string; text: string; width: number },
      ) => void
    }
  }
}

declare global {
  interface Window {
    google?: GoogleIdentityClient
  }
}

let googleScriptPromise: Promise<void> | null = null

function loadGoogleIdentityScript() {
  if (window.google) return Promise.resolve()
  if (!googleScriptPromise) {
    googleScriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.async = true
      script.src = 'https://accounts.google.com/gsi/client'
      script.onload = () => resolve()
      script.onerror = () => {
        googleScriptPromise = null
        reject(new Error('Google sign-in could not be loaded.'))
      }
      document.head.appendChild(script)
    })
  }
  return googleScriptPromise
}

function GoogleSignInButton({ onCredential }: { onCredential: (credential: string) => void }) {
  const buttonRef = useRef<HTMLDivElement>(null)
  const credentialHandler = useRef(onCredential)
  const [loadError, setLoadError] = useState('')
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID
  const error = clientId ? loadError : 'Google sign-in is not configured.'

  useEffect(() => {
    credentialHandler.current = onCredential
  }, [onCredential])

  useEffect(() => {
    let active = true
    let resizeObserver: ResizeObserver | undefined
    if (!clientId) return
    loadGoogleIdentityScript()
      .then(() => {
        if (!active || !buttonRef.current || !window.google) return
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: (response) => {
            if (response.credential) credentialHandler.current(response.credential)
          },
        })
        let renderedWidth = 0
        const renderButton = () => {
          if (!buttonRef.current || !window.google) return
          const width = Math.min(400, Math.floor(buttonRef.current.clientWidth))
          if (width < 1 || width === renderedWidth) return
          buttonRef.current.replaceChildren()
          window.google.accounts.id.renderButton(buttonRef.current, {
            theme: 'outline',
            size: 'large',
            shape: 'rectangular',
            text: 'continue_with',
            width,
          })
          renderedWidth = width
        }
        resizeObserver = new ResizeObserver(renderButton)
        resizeObserver.observe(buttonRef.current)
        renderButton()
        setLoadError('')
      })
      .catch(() => {
        if (active) setLoadError('Google sign-in could not be loaded. Please try again later.')
      })
    return () => {
      active = false
      resizeObserver?.disconnect()
    }
  }, [clientId])

  return (
    <div className="space-y-2">
      <div className="flex min-h-10 w-full justify-center" ref={buttonRef} />
      {error && (
        <p className="text-center text-xs text-brand-muted" role="status">
          {error}
        </p>
      )}
    </div>
  )
}

export function AuthPage() {
  const location = useLocation()
  const { pathname, state } = location
  const navigate = useNavigate()
  const { user, login, register, googleLogin, loading } = useAuth()
  const registering = pathname === '/register'
  const [visiblePassword, setVisiblePassword] = useState(false)
  const settingsQuery = useQuery({
    queryKey: ['public-settings'],
    queryFn: () => fetchData<PublicAuthSettings>('/public/settings'),
    retry: false,
  })
  const availablePortals = useMemo(
    () => authPortalOptions.filter(({ setting }) => settingsQuery.data?.[setting] === true),
    [settingsQuery.data],
  )
  const rememberedEmail = window.localStorage.getItem('techsprout.rememberedEmail') ?? ''
  const loginForm = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: rememberedEmail,
      password: '',
      rememberMe: Boolean(rememberedEmail),
      portal: '',
    },
  })
  const registrationForm = useForm<z.infer<typeof registrationSchema>>({
    resolver: zodResolver(registrationSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      confirmPassword: '',
      role: 'Student',
      expertise: '',
      experience: '',
      demoUrl: '',
      company: '',
      website: '',
      message: '',
    },
    mode: 'onChange',
  })
  const password = useWatch({ control: registrationForm.control, name: 'password' })
  const selectedPortal = useWatch({ control: loginForm.control, name: 'portal' })
  const registrationRole = useWatch({ control: registrationForm.control, name: 'role' })
  useEffect(() => {
    if (
      registering &&
      availablePortals.length > 0 &&
      !availablePortals.some(({ role }) => role === registrationRole)
    ) {
      registrationForm.setValue('role', availablePortals[0].role)
    }
  }, [availablePortals, registering, registrationForm, registrationRole])

  const postLoginPath = useCallback(
    (signedInUser: AuthUser) => {
      const statePath = (state as { from?: { pathname?: string } } | null)?.from?.pathname
      const queryPath = new URLSearchParams(location.search).get('next') ?? undefined
      const requestedPath = statePath ?? queryPath
      const safePath =
        requestedPath?.startsWith('/') &&
        !requestedPath.startsWith('//') &&
        !['/login', '/register', '/verify-email'].includes(requestedPath)
          ? requestedPath
          : undefined
      const path = getDashboardPath(signedInUser.role)
      return safePath &&
        (safePath.startsWith(path) || /^\/(internships|jobs|events|courses)(\/|$)/.test(safePath))
        ? safePath
        : path
    },
    [location.search, state],
  )

  const onGoogleCredential = useCallback(
    async (credential: string) => {
      try {
        let options: Parameters<typeof googleLogin>[1]
        if (registering) {
          const selectedRole = availablePortals.find(({ role }) => role === registrationRole)?.role
          if (!selectedRole) {
            toast.error('This sign-up role is currently disabled.')
            return
          }
          const validationFields: (
            'expertise' | 'experience' | 'demoUrl' | 'company' | 'website' | 'message'
          )[] =
            selectedRole === 'Educator'
              ? ['expertise', 'experience', 'demoUrl', 'message']
              : selectedRole === 'Recruiter'
                ? ['company', 'website', 'message']
                : []
          if (validationFields.length && !(await registrationForm.trigger(validationFields))) return
          const values = registrationForm.getValues()
          options = {
            intent: 'register',
            portal: selectedRole,
            ...(selectedRole === 'Educator'
              ? {
                  expertise: values.expertise.trim(),
                  ...(values.experience.trim() ? { experience: values.experience.trim() } : {}),
                  ...(values.demoUrl ? { demoUrl: values.demoUrl } : {}),
                  message: values.message.trim(),
                }
              : selectedRole === 'Recruiter'
                ? {
                    company: values.company.trim(),
                    ...(values.website ? { website: values.website } : {}),
                    message: values.message.trim(),
                  }
                : {}),
          }
        } else {
          options = {
            intent: 'login',
            ...(selectedPortal ? { portal: selectedPortal } : {}),
          }
        }
        const result = await googleLogin(credential, options)
        if (result.data.requiresApproval) {
          toast.success(result.message)
          navigate('/login', { replace: true })
          return
        }
        const signedInUser = result.data.user
        if (!signedInUser) {
          toast.error(result.message || 'Google sign-in did not return an account.')
          return
        }
        toast.success('Welcome to TechSprout!')
        navigate(postLoginPath(signedInUser), { replace: true })
      } catch (error) {
        toast.error(getApiError(error))
      }
    },
    [
      googleLogin,
      navigate,
      postLoginPath,
      registering,
      availablePortals,
      registrationForm,
      registrationRole,
      selectedPortal,
    ],
  )

  if (loading) {
    return (
      <AuthShell subtitle="Restoring your account session." title="Just a moment">
        <p aria-live="polite" className="text-sm text-brand-muted" role="status">
          Checking your current sign-in…
        </p>
      </AuthShell>
    )
  }
  if (user) return <Navigate replace to={getDashboardPath(user.role)} />

  const onLogin = loginForm.handleSubmit(
    async ({ email, password: enteredPassword, rememberMe, portal }) => {
      try {
        const signedInUser = await login({
          email,
          password: enteredPassword,
          rememberMe,
          portal: portal || undefined,
        })
        if (rememberMe) window.localStorage.setItem('techsprout.rememberedEmail', email)
        else window.localStorage.removeItem('techsprout.rememberedEmail')
        toast.success('Welcome back!')
        navigate(postLoginPath(signedInUser), { replace: true })
      } catch (error) {
        const message = getApiError(error)
        toast.error(message)
        if (message.toLowerCase().includes('verify your email address')) {
          navigate(`/verify-email?email=${encodeURIComponent(email)}`)
        }
      }
    },
  )

  const onRegister = registrationForm.handleSubmit(async (values) => {
    try {
      const { name, email, password } = values
      const role = availablePortals.find((portal) => portal.role === values.role)?.role
      if (!role) {
        toast.error('This sign-up role is currently disabled.')
        return
      }
      const createdUser = await register({
        name,
        email,
        password,
        role,
        ...(role === 'Educator'
          ? {
              expertise: values.expertise,
              ...(values.experience ? { experience: values.experience } : {}),
              ...(values.demoUrl ? { demoUrl: values.demoUrl } : {}),
              message: values.message,
            }
          : role === 'Recruiter'
            ? {
                company: values.company,
                ...(values.website ? { website: values.website } : {}),
                message: values.message,
              }
            : {}),
      })
      toast.success(
        createdUser.verificationEmailSent
          ? 'Verification code sent. Check your email before signing in.'
          : 'Registration saved. Use the verification page to request a new code.',
      )
      navigate(
        `/verify-email?email=${encodeURIComponent(email)}${createdUser.requiresApproval ? '&approval=1' : ''}`,
        { replace: true },
      )
    } catch (error) {
      toast.error(getApiError(error))
    }
  })

  const registrationUnavailable =
    settingsQuery.isError ||
    settingsQuery.data?.allowRegistrations === false ||
    (settingsQuery.data !== undefined && availablePortals.length === 0)
  const registrationChecking = registering && settingsQuery.isPending
  const registrationUnavailableMessage = settingsQuery.isError
    ? 'Registration availability could not be verified. Please try again later.'
    : settingsQuery.data?.allowRegistrations === false
      ? 'New registrations are currently disabled.'
      : 'All public portal sign-ups are currently disabled by the Super Admin.'

  return (
    <AuthShell
      experience={registering ? 'signup' : 'login'}
      subtitle={
        registering
          ? 'Create your free account and start learning.'
          : 'Sign in to your workspace.'
      }
      title={registering ? 'Welcome to TechSprout!' : 'Welcome back'}
    >
      {registering && (
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-brand-ink">Create Account</h2>
            <p className="mt-1 text-sm text-brand-muted">Your learning journey starts here.</p>
          </div>
          <UserRound className="text-brand" size={25} />
        </div>
      )}
      {!registering && (
        <label className="mt-3 block space-y-1 text-sm font-medium text-brand-ink">
          <span>Sign in as (optional)</span>
          <select
            className="min-h-11 w-full rounded-lg border border-brand-border bg-white px-3 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
            {...loginForm.register('portal')}
          >
            <option value="">Use role assigned to my account</option>
            {availablePortals.map(({ role }) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </select>
        </label>
      )}
      {!registering && (
        <>
          <div className="mt-3">
            <GoogleSignInButton
              onCredential={(credential) => void onGoogleCredential(credential)}
            />
          </div>
          <div className="my-2 flex items-center gap-3 text-xs text-brand-muted">
            <span className="h-px flex-1 bg-brand-border" />
            or continue with email
            <span className="h-px flex-1 bg-brand-border" />
          </div>
        </>
      )}

      {registering ? (
        <form
          className="mt-7 grid grid-cols-1 gap-y-4 lg:mt-5 lg:grid-cols-2 lg:gap-x-5 lg:gap-y-2"
          noValidate
          onSubmit={(event) => void onRegister(event)}
        >
          <label className="block space-y-1.5 text-sm font-medium text-brand-ink lg:col-span-2">
            <span>Sign up as *</span>
            <select
              className="min-h-11 w-full rounded-lg border border-brand-border bg-white px-3 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
              {...registrationForm.register('role')}
            >
              {availablePortals.map(({ role }) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
          </label>
          {registrationRole === 'Educator' && (
            <>
              <Input
                error={registrationForm.formState.errors.expertise?.message}
                label="Teaching expertise *"
                placeholder="e.g. Computer Science"
                {...registrationForm.register('expertise')}
              />
              <Input
                error={registrationForm.formState.errors.experience?.message}
                label="Teaching experience (optional)"
                placeholder="Briefly describe your experience"
                {...registrationForm.register('experience')}
              />
              <Input
                error={registrationForm.formState.errors.demoUrl?.message}
                label="Teaching demo URL (optional)"
                placeholder="https://..."
                type="url"
                {...registrationForm.register('demoUrl')}
              />
              <label className="block space-y-1.5 text-sm font-medium text-brand-ink lg:col-span-2">
                <span>Why do you want to teach with TechSprout? *</span>
                <textarea
                  className="min-h-24 w-full rounded-lg border border-brand-border bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                  maxLength={5000}
                  {...registrationForm.register('message')}
                />
                {registrationForm.formState.errors.message?.message && (
                  <span className="block text-xs text-brand-danger">
                    {registrationForm.formState.errors.message.message}
                  </span>
                )}
              </label>
            </>
          )}
          {registrationRole === 'Recruiter' && (
            <>
              <Input
                error={registrationForm.formState.errors.company?.message}
                label="Company name *"
                {...registrationForm.register('company')}
              />
              <Input
                error={registrationForm.formState.errors.website?.message}
                label="Company website (optional)"
                placeholder="https://..."
                type="url"
                {...registrationForm.register('website')}
              />
              <label className="block space-y-1.5 text-sm font-medium text-brand-ink lg:col-span-2">
                <span>Tell us about your hiring needs *</span>
                <textarea
                  className="min-h-24 w-full rounded-lg border border-brand-border bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                  maxLength={5000}
                  {...registrationForm.register('message')}
                />
                {registrationForm.formState.errors.message?.message && (
                  <span className="block text-xs text-brand-danger">
                    {registrationForm.formState.errors.message.message}
                  </span>
                )}
              </label>
            </>
          )}
          {registrationRole !== 'Student' && (
            <p className="rounded-lg bg-brand-lavender p-3 text-sm text-brand-muted lg:col-span-2">
              Educator and Recruiter accounts are reviewed before access is enabled.
            </p>
          )}
          <div className="pt-2 lg:col-span-2">
            {registrationChecking ? (
              <p className="text-center text-sm text-brand-muted" role="status">
                Checking registration availability…
              </p>
            ) : registrationUnavailable ? (
              <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900" role="status">
                {registrationUnavailableMessage}
              </p>
            ) : (
              <GoogleSignInButton
                onCredential={(credential) => void onGoogleCredential(credential)}
              />
            )}
            <p className="mt-2 text-center text-xs text-brand-muted">
              Sign up with a verified Google account. New accounts use the selected signup type.
            </p>
          </div>
          <div className="my-1 flex items-center gap-3 text-xs text-brand-muted lg:col-span-2">
            <span className="h-px flex-1 bg-brand-border" />
            or create an account with email
            <span className="h-px flex-1 bg-brand-border" />
          </div>
          <Input
            autoComplete="name"
            error={registrationForm.formState.errors.name?.message}
            label="Full name"
            placeholder="Your name"
            {...registrationForm.register('name')}
          />
          <Input
            autoComplete="email"
            error={registrationForm.formState.errors.email?.message}
            label="Email address"
            placeholder="you@example.com"
            type="email"
            {...registrationForm.register('email')}
          />
          <div className="space-y-2">
            <div className="relative">
              <Input
                autoComplete="new-password"
                error={registrationForm.formState.errors.password?.message}
                label="Password"
                placeholder="At least 8 characters"
                type={visiblePassword ? 'text' : 'password'}
                {...registrationForm.register('password')}
              />
              <button
                aria-label={visiblePassword ? 'Hide password' : 'Show password'}
                className="auth-password-toggle absolute right-3 top-9 grid h-8 w-8 place-items-center rounded text-brand-muted hover:bg-brand-lavender"
                onClick={() => setVisiblePassword((visible) => !visible)}
                type="button"
              >
                {visiblePassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
            <PasswordStrength password={password} />
          </div>
          <Input
            autoComplete="new-password"
            error={registrationForm.formState.errors.confirmPassword?.message}
            label="Confirm password"
            placeholder="Enter your password again"
            type={visiblePassword ? 'text' : 'password'}
            {...registrationForm.register('confirmPassword')}
          />
          {registrationUnavailable && (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 lg:col-span-2" role="status">
              {registrationUnavailableMessage}
            </p>
          )}
          <Button
            className="auth-3d-submit w-full lg:col-span-2"
            disabled={
              registrationForm.formState.isSubmitting ||
              registrationUnavailable ||
              registrationChecking
            }
            type="submit"
          >
            {registrationChecking
              ? 'Checking availability…'
              : registrationForm.formState.isSubmitting
                ? (
                    <>
                      <LoaderCircle aria-hidden="true" className="animate-spin" size={16} />
                      Creating account…
                    </>
                  )
                : 'Create Account'}
          </Button>
          <p className="text-center text-sm text-brand-muted lg:col-span-2">
            Already have an account?{' '}
            <Link className="font-semibold text-brand hover:underline" to="/login">
              Sign in
            </Link>
          </p>
        </form>
      ) : (
        <form className="mt-4 space-y-2" noValidate onSubmit={(event) => void onLogin(event)}>
          <Input
            autoComplete="email"
            error={loginForm.formState.errors.email?.message}
            label="Email address"
            placeholder="you@example.com"
            type="email"
            {...loginForm.register('email')}
          />
          <div className="space-y-2">
            <div className="relative">
              <Input
                autoComplete="current-password"
                error={loginForm.formState.errors.password?.message}
                label="Password"
                placeholder="Enter your password"
                type={visiblePassword ? 'text' : 'password'}
                {...loginForm.register('password')}
              />
              <button
                aria-label={visiblePassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-9 grid h-8 w-8 place-items-center rounded text-brand-muted hover:bg-brand-lavender"
                onClick={() => setVisiblePassword((visible) => !visible)}
                type="button"
              >
                {visiblePassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
            <div className="flex items-center justify-between gap-3 text-sm">
              <label className="inline-flex items-center gap-2 text-brand-muted">
                <input
                  className="rounded border-brand-border text-brand"
                  type="checkbox"
                  {...loginForm.register('rememberMe')}
                />
                Remember me
              </label>
              <Link className="font-semibold text-brand hover:underline" to="/forgot-password">
                Forgot password?
              </Link>
            </div>
          </div>
          <Button
            className="auth-login-submit w-full"
            disabled={loginForm.formState.isSubmitting}
            type="submit"
          >
            {loginForm.formState.isSubmitting ? (
              <>
                <LoaderCircle aria-hidden="true" className="animate-spin" size={16} />
                Signing in…
              </>
            ) : (
              'Login'
            )}
          </Button>
          <p className="text-center text-sm text-brand-muted">
            New to TechSprout?{' '}
            <Link className="font-semibold text-brand hover:underline" to="/register">
              Create an account
            </Link>
          </p>
        </form>
      )}
      {registering && (
        <p className="mt-6 flex items-center justify-center gap-2 text-xs text-brand-muted">
          <Mail aria-hidden="true" size={14} /> Secure access to your TechSprout account
        </p>
      )}
    </AuthShell>
  )
}

export function PasswordRecoveryPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const resetting = location.pathname === '/reset-password'
  const [visiblePassword, setVisiblePassword] = useState(false)
  const forgotForm = useForm<z.infer<typeof emailSchema>>({
    resolver: zodResolver(emailSchema),
    defaultValues: { email: '' },
  })
  const resetForm = useForm<z.infer<typeof resetSchema>>({
    resolver: zodResolver(resetSchema),
    defaultValues: {
      email: searchParams.get('email') ?? '',
      token: searchParams.get('token') ?? '',
      password: '',
      confirmPassword: '',
    },
  })
  const onForgot = forgotForm.handleSubmit(async ({ email }) => {
    try {
      const response = await submitData('/auth/forgot-password', { email })
      toast.success(response.message)
      forgotForm.reset({ email })
    } catch (error) {
      toast.error(getApiError(error))
    }
  })
  const onReset = resetForm.handleSubmit(async ({ email, token, password }) => {
    try {
      const response = await submitData('/auth/reset-password', { email, token, password })
      toast.success(response.message)
      navigate('/login', { replace: true })
    } catch (error) {
      toast.error(getApiError(error))
    }
  })

  return (
    <AuthShell
      subtitle="We’ll help you get back into your TechSprout account."
      title={resetting ? 'Choose a new password' : 'Reset your password'}
    >
      <h2 className="text-2xl font-bold text-brand-ink">
        {resetting ? 'Set new password' : 'Forgot password?'}
      </h2>
      <p className="mt-2 text-sm leading-6 text-brand-muted">
        {resetting
          ? 'Choose a strong password you have not used before.'
          : 'Enter the email address linked to your account. If it exists, we’ll send reset instructions.'}
      </p>
      {resetting ? (
        <form className="mt-7 space-y-4" noValidate onSubmit={(event) => void onReset(event)}>
          <Input
            autoComplete="email"
            error={resetForm.formState.errors.email?.message}
            label="Email address"
            type="email"
            {...resetForm.register('email')}
          />
          <input type="hidden" {...resetForm.register('token')} />
          {!resetForm.getValues('token') && (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900" role="alert">
              This reset link is incomplete. Request a new one.
            </p>
          )}
          <Input
            autoComplete="new-password"
            error={resetForm.formState.errors.password?.message}
            label="New password"
            type={visiblePassword ? 'text' : 'password'}
            {...resetForm.register('password')}
          />
          <Input
            autoComplete="new-password"
            error={resetForm.formState.errors.confirmPassword?.message}
            label="Confirm new password"
            type={visiblePassword ? 'text' : 'password'}
            {...resetForm.register('confirmPassword')}
          />
          <button
            aria-label={visiblePassword ? 'Hide password' : 'Show password'}
            className="text-sm font-semibold text-brand hover:underline"
            onClick={() => setVisiblePassword((visible) => !visible)}
            type="button"
          >
            {visiblePassword ? 'Hide passwords' : 'Show passwords'}
          </button>
          <Button
            className="w-full"
            disabled={resetForm.formState.isSubmitting || !resetForm.getValues('token')}
            type="submit"
          >
            {resetForm.formState.isSubmitting ? 'Updating…' : 'Update Password'}
          </Button>
        </form>
      ) : (
        <form className="mt-7 space-y-4" noValidate onSubmit={(event) => void onForgot(event)}>
          <Input
            autoComplete="email"
            error={forgotForm.formState.errors.email?.message}
            label="Email address"
            placeholder="you@example.com"
            type="email"
            {...forgotForm.register('email')}
          />
          <Button className="w-full" disabled={forgotForm.formState.isSubmitting} type="submit">
            {forgotForm.formState.isSubmitting ? 'Sending…' : 'Send reset instructions'}
          </Button>
        </form>
      )}
      <Link
        className="mt-6 inline-block text-sm font-semibold text-brand hover:underline"
        to="/login"
      >
        Back to sign in
      </Link>
    </AuthShell>
  )
}

export function EmailVerificationPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const approvalRequired = searchParams.get('approval') === '1'
  const [verification, setVerification] = useState<{
    status: 'pending' | 'verified' | 'failed'
    message?: string
  }>({ status: 'pending' })
  const [code, setCode] = useState('')
  const [resendMessage, setResendMessage] = useState('')
  const email = searchParams.get('email') ?? ''
  const token = searchParams.get('token') ?? ''
  const verifyCodeMutation = useMutation({
    mutationFn: () => submitData('/auth/verify-email', { email, code }),
    onSuccess: (response) => setVerification({ status: 'verified', message: response.message }),
    onError: (error) => setVerification({ status: 'failed', message: getApiError(error) }),
  })
  const resendMutation = useMutation({
    mutationFn: () => submitData('/auth/resend-email-verification', { email }),
    onSuccess: (response) => setResendMessage(response.message),
    onError: (error) => setResendMessage(getApiError(error)),
  })

  useEffect(() => {
    let active = true
    if (!email || !token) return
    submitData('/auth/verify-email', { email, token })
      .then((response) => {
        if (!active) return
        setVerification({ status: 'verified', message: response.message })
      })
      .catch((error: unknown) => {
        if (!active) return
        setVerification({ status: 'failed', message: getApiError(error) })
      })
    return () => {
      active = false
    }
  }, [email, token])

  const failed = !email || verification.status === 'failed'
  const message =
    !email
      ? 'Enter a valid email address to verify your account.'
      : !token
        ? `Enter the 6-digit code sent to ${email} to verify your email before signing in.`
        : (verification.message ?? 'Verifying your email address…')
  return (
    <AuthShell
      subtitle="A verified email is required before you can sign in."
      title={
        failed
          ? 'Verification needed'
          : verification.status === 'verified'
            ? 'Email verified'
            : 'Verify your email'
      }
    >
      <h2
        className={
          verification.status === 'failed'
            ? 'rounded-lg bg-amber-50 p-3 text-sm font-medium text-amber-900'
            : 'text-xl font-bold text-brand-ink'
        }
        role={verification.status === 'failed' ? 'alert' : undefined}
      >
        {message}
      </h2>
      {verification.status === 'verified' ? (
        <>
          <p className="mt-3 text-sm text-brand-muted">
            {approvalRequired
              ? 'Your email is verified. Your Educator/Recruiter application is waiting for admin approval.'
              : 'Your account is verified. You can now sign in.'}
          </p>
          <Button className="mt-6 w-full" onClick={() => navigate('/login')} type="button">
            Continue to sign in
          </Button>
        </>
      ) : (
        <>
          {email && (
            <form
              className="mt-5 space-y-3"
              onSubmit={(event) => {
                event.preventDefault()
                verifyCodeMutation.mutate()
              }}
            >
              <label className="block space-y-1.5 text-sm font-medium text-brand-ink">
                <span>Email verification code</span>
                <input
                  autoComplete="one-time-code"
                  className="min-h-11 w-full rounded-lg border border-brand-border bg-white px-3 text-center text-lg tracking-[0.3em] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
                  inputMode="numeric"
                  maxLength={6}
                  onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                  pattern="[0-9]{6}"
                  placeholder="000000"
                  required
                  value={code}
                />
              </label>
              <Button
                className="w-full"
                disabled={verifyCodeMutation.isPending || code.length !== 6}
                type="submit"
              >
                {verifyCodeMutation.isPending ? 'Verifying…' : 'Verify email'}
              </Button>
            </form>
          )}
          {email && (
            <Button
              className="mt-3 w-full"
              disabled={resendMutation.isPending}
              onClick={() => {
                setResendMessage('')
                resendMutation.mutate()
              }}
              type="button"
              variant="secondary"
            >
              {resendMutation.isPending ? 'Sending…' : 'Resend verification code'}
            </Button>
          )}
          {resendMessage && (
            <p aria-live="polite" className="mt-3 text-sm text-brand-muted" role="status">
              {resendMessage}
            </p>
          )}
          <Link className="mt-6 inline-block font-semibold text-brand hover:underline" to="/login">
            Return to sign in
          </Link>
        </>
      )}
    </AuthShell>
  )
}
