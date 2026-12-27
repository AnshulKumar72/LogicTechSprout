import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Leaf, Menu, X } from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import { ThemeToggle } from '../ui'
import { BrandLogo } from '../BrandLogo'
import { fetchData } from '../../services/publicApi'
import { useAuth } from '../../context/useAuth'
import { getDashboardPath } from '../../lib/auth'
import type { NavigationKey } from '../../lib/navigation'
import { getApiError } from '../../services/publicApi'
import toast from 'react-hot-toast'

const navigation: { label: string; to: string; feature: NavigationKey }[] = [
  { label: 'Home', to: '/', feature: 'publicHome' },
  { label: 'About', to: '/about', feature: 'publicAbout' },
  { label: 'Internships', to: '/internships', feature: 'publicInternships' },
  { label: 'Jobs', to: '/jobs', feature: 'publicJobs' },
  { label: 'Courses', to: '/courses', feature: 'publicCourses' },
  { label: 'Workshops', to: '/events', feature: 'publicEvents' },
  { label: 'Contact', to: '/contact', feature: 'publicContact' },
]

export function PublicLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()
  const reduceMotion = useReducedMotion()
  const { user, logout } = useAuth()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [location.pathname])
  const { data: settings, isError } = useQuery({
    queryKey: ['public-settings', 'navigation-v1'],
    queryFn: () =>
      fetchData<{
        jobsModule: boolean
        eventsModule: boolean
        allowRegistrations: boolean
        maintenanceMode: boolean
        siteName: string
        navigation: Partial<Record<NavigationKey, boolean>>
      }>('/public/settings'),
  })
  const dashboardFeature: NavigationKey | undefined =
    user?.role === 'Student'
      ? 'studentDashboard'
      : user?.role === 'Educator'
        ? 'educatorDashboard'
        : user
          ? 'adminDashboard'
          : undefined
  const showDashboardLink =
    dashboardFeature !== undefined && settings?.navigation?.[dashboardFeature] !== false
  const visibleNavigation = navigation.filter((item) => {
    if (settings?.navigation?.[item.feature] === false) return false
    if (item.feature === 'publicJobs') return settings?.jobsModule !== false
    if (item.feature === 'publicEvents') return settings?.eventsModule !== false
    return true
  })

  if (settings?.maintenanceMode) {
    return (
      <main className="app-page-depth grid min-h-screen place-items-center bg-brand-lavender px-5 py-12 text-center text-brand-ink">
        <div className="max-w-lg">
          <Leaf aria-hidden="true" className="mx-auto text-brand" size={38} />
          <p className="mt-5 text-xs font-bold uppercase tracking-[0.18em] text-brand">
            Scheduled maintenance
          </p>
          <h1 className="mt-2 text-3xl font-bold">{settings.siteName} is taking a short break.</h1>
          <p className="mt-3 text-sm leading-6 text-brand-muted">
            We are making improvements and will be back shortly.
          </p>
          <Link
            className="mt-6 inline-flex min-h-10 items-center rounded-lg bg-brand px-4 py-2 text-sm font-bold text-white"
            to="/login"
          >
            Admin sign in
          </Link>
        </div>
      </main>
    )
  }

  return (
    <div className="flex min-h-screen flex-col bg-brand-lavender text-brand-ink">
      <header className="sticky top-0 z-40 border-b border-brand-border bg-[#fffdf8] text-brand-ink shadow-sm dark:bg-gray-900">
        <div className="mx-auto flex min-h-[72px] max-w-7xl items-center justify-between gap-5 px-4 sm:px-6 lg:px-8">
          <Link
            aria-label="TechSprout home"
            className="flex shrink-0 items-center rounded-lg dark:bg-white dark:px-1"
            to="/"
          >
            <BrandLogo className="h-[52px] w-[130px] sm:h-[60px] sm:w-[150px]" />
          </Link>
          <nav aria-label="Main navigation" className="hidden items-center gap-5 lg:flex">
            {visibleNavigation.map((item) => (
              <NavLink
                className={({ isActive }) =>
                  `text-sm font-medium transition-colors hover:text-brand-dark ${isActive ? 'text-brand-dark font-semibold' : 'text-brand-muted'}`
                }
                end={item.to === '/'}
                key={item.to}
                to={item.to}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="hidden items-center gap-2 sm:flex">
            <ThemeToggle />
            {user ? (
              <>
                {showDashboardLink && (
                  <Link
                    className="rounded-lg px-3 py-2 text-sm font-semibold text-brand-dark hover:bg-brand-lavender"
                    to={getDashboardPath(user.role)}
                  >
                    Dashboard
                  </Link>
                )}
                <button
                  className="rounded-lg border border-brand px-4 py-2 text-sm font-bold text-brand-dark transition hover:bg-brand-lavender"
                  onClick={() => {
                    void logout().catch((error: unknown) => toast.error(getApiError(error)))
                  }}
                  type="button"
                >
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link
                  className="rounded-lg px-3 py-2 text-sm font-semibold text-brand-dark hover:bg-brand-lavender"
                  to="/login"
                >
                  Login
                </Link>
                {settings?.allowRegistrations !== false && (
                  <Link
                    className="rounded-lg bg-brand-dark px-4 py-2 text-sm font-bold text-white transition hover:bg-brand"
                    to="/register"
                  >
                    Register
                  </Link>
                )}
              </>
            )}
          </div>
          <ThemeToggle className="sm:hidden" />
          <button
            aria-expanded={menuOpen}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="grid h-10 w-10 place-items-center rounded-lg text-brand-dark hover:bg-brand-lavender focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand lg:hidden"
            onClick={() => setMenuOpen((open) => !open)}
            type="button"
          >
            {menuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
        {menuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="border-t border-brand-border px-4 py-3 lg:hidden"
          >
            <div className="mx-auto grid max-w-7xl gap-1">
              {visibleNavigation.map((item) => (
                <NavLink
                  className={({ isActive }) =>
                    `rounded-lg px-3 py-2.5 text-sm font-medium ${isActive ? 'bg-brand-lavender text-brand-dark' : 'text-brand-muted hover:bg-brand-lavender'}`
                  }
                  end={item.to === '/'}
                  key={item.to}
                  onClick={() => setMenuOpen(false)}
                  to={item.to}
                >
                  {item.label}
                </NavLink>
              ))}
              <div className="mt-2 flex gap-2 border-t border-brand-border pt-3 sm:hidden">
                {user ? (
                  <>
                    {showDashboardLink && (
                      <Link
                        className="flex-1 rounded-lg px-3 py-2.5 text-center text-sm font-semibold text-brand-dark hover:bg-brand-lavender"
                        onClick={() => setMenuOpen(false)}
                        to={getDashboardPath(user.role)}
                      >
                        Dashboard
                      </Link>
                    )}
                    <button
                      className="flex-1 rounded-lg bg-brand-dark px-3 py-2.5 text-center text-sm font-bold text-white"
                      onClick={() => {
                        setMenuOpen(false)
                        void logout().catch((error: unknown) => toast.error(getApiError(error)))
                      }}
                      type="button"
                    >
                      Sign out
                    </button>
                  </>
                ) : (
                  <>
                    <Link
                      className="flex-1 rounded-lg px-3 py-2.5 text-center text-sm font-semibold text-brand-dark hover:bg-brand-lavender"
                      onClick={() => setMenuOpen(false)}
                      to="/login"
                    >
                      Login
                    </Link>
                    {settings?.allowRegistrations !== false && (
                      <Link
                        className="flex-1 rounded-lg bg-brand px-3 py-2.5 text-center text-sm font-bold text-white"
                        onClick={() => setMenuOpen(false)}
                        to="/register"
                      >
                        Register
                      </Link>
                    )}
                  </>
                )}
              </div>
            </div>
          </nav>
        )}
      </header>

      {isError && (
        <p className="bg-amber-50 px-4 py-2 text-center text-xs text-amber-900" role="status">
          Module availability could not be verified. Some sections may be temporarily unavailable.
        </p>
      )}
      <motion.main
        animate={{ opacity: 1, y: 0 }}
        className="app-page-depth flex-1"
        initial={reduceMotion ? false : { opacity: 0, y: 8 }}
        key={location.pathname}
        transition={{ duration: 0.22, ease: 'easeOut' }}
      >
        <Outlet />
      </motion.main>

      <footer className="bg-brand-deep text-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr] lg:px-8">
          <div>
            <Link
              aria-label="TechSprout home"
              className="inline-flex rounded-xl bg-white p-1.5"
              to="/"
            >
              <BrandLogo className="h-20 w-40" />
            </Link>
            <p className="mt-3 max-w-sm text-sm leading-6 text-white/65">
              Learn practical skills, discover opportunities, and grow your career in technology.
            </p>
          </div>
          <div>
            <h2 className="text-sm font-bold">Explore</h2>
            <div className="mt-3 grid grid-cols-2 gap-2 text-sm text-white/70">
              {settings?.navigation?.publicInternships !== false && (
                <Link className="hover:text-white" to="/internships">
                  Internships
                </Link>
              )}
              {settings?.navigation?.publicJobs !== false && settings?.jobsModule !== false && (
                <Link className="hover:text-white" to="/jobs">
                  Jobs
                </Link>
              )}
              {settings?.navigation?.publicCourses !== false && (
                <Link className="hover:text-white" to="/courses">
                  Courses
                </Link>
              )}
              {settings?.navigation?.publicEvents !== false && settings?.eventsModule !== false && (
                <Link className="hover:text-white" to="/events">
                  Events
                </Link>
              )}
            </div>
          </div>
          <div>
            <h2 className="text-sm font-bold">Get in touch</h2>
            <Link
              className="mt-3 inline-block text-sm text-white/70 hover:text-white"
              to="/contact"
            >
              hello@techsprout.in
            </Link>
            <p className="mt-2 text-sm text-white/60">Najibabad, Bijnor (UP)</p>
          </div>
        </div>
        <div className="border-t border-white/10 px-4 py-4 text-center text-xs text-white/50">
          © 2026 TechSprout. Learn. Build. Launch.
        </div>
      </footer>
    </div>
  )
}
