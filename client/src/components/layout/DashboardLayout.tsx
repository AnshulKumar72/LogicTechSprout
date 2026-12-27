import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import {
  Activity,
  Award,
  BookOpen,
  BriefcaseBusiness,
  Bell,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  Mail,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ScrollText,
  Users,
  X,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import toast from 'react-hot-toast'
import { CharacterReveal, ThemeToggle } from '../ui'
import { Card, NoticeCard } from '../cards'
import { BrandLogo } from '../BrandLogo'
import { useAuth } from '../../context/useAuth'
import { api, getApiError, fetchData, getAssetUrl } from '../../services/publicApi'
import { useQuery } from '@tanstack/react-query'
import type { NavigationKey } from '../../lib/navigation'

type Area = 'admin' | 'student' | 'educator' | 'recruiter'
type SidebarItem = { label: string; to: string; icon: LucideIcon; feature?: NavigationKey }

const adminItems: SidebarItem[] = [
  { label: 'Dashboard', to: '/admin', icon: LayoutDashboard, feature: 'adminDashboard' },
  {
    label: 'Educator requests',
    to: '/admin/educator-requests',
    icon: GraduationCap,
    feature: 'adminEducatorRequests',
  },
  { label: 'Users & RBAC', to: '/admin/users', icon: Users, feature: 'adminUsers' },
  {
    label: 'Internships',
    to: '/admin/internships',
    icon: BriefcaseBusiness,
    feature: 'adminInternships',
  },
  {
    label: 'Internship tasks',
    to: '/admin/internship-tasks',
    icon: ClipboardList,
    feature: 'adminInternshipTasks',
  },
  {
    label: 'Task submissions',
    to: '/admin/internship-submissions',
    icon: ClipboardCheck,
    feature: 'adminInternshipSubmissions',
  },
  {
    label: 'Intern evaluations',
    to: '/admin/internship-evaluations',
    icon: Award,
    feature: 'adminInternshipEvaluations',
  },
  {
    label: 'Email delivery',
    to: '/admin/notification-deliveries',
    icon: Mail,
    feature: 'adminNotificationDeliveries',
  },
  { label: 'Courses', to: '/admin/courses', icon: BookOpen, feature: 'adminCourses' },
  { label: 'Events', to: '/admin/events', icon: CalendarDays, feature: 'adminEvents' },
  { label: 'Jobs', to: '/admin/jobs', icon: GraduationCap, feature: 'adminJobs' },
  { label: 'Quizzes', to: '/admin/quizzes', icon: ClipboardCheck, feature: 'adminQuizzes' },
  { label: 'Tests', to: '/admin/tests', icon: FileText, feature: 'adminTests' },
  { label: 'Certificates', to: '/admin/certificates', icon: Award, feature: 'adminCertificates' },
  { label: 'Reports', to: '/admin/reports', icon: Activity, feature: 'adminReports' },
  { label: 'Settings', to: '/admin/settings', icon: Settings },
]

const studentItems: SidebarItem[] = [
  { label: 'Dashboard', to: '/student', icon: LayoutDashboard, feature: 'studentDashboard' },
  {
    label: 'My Internships',
    to: '/student/internships',
    icon: BriefcaseBusiness,
    feature: 'studentInternships',
  },
  {
    label: 'Offer letters',
    to: '/student/offer-letters',
    icon: FileText,
    feature: 'studentOfferLetters',
  },
  {
    label: 'Internship tasks',
    to: '/student/tasks',
    icon: ClipboardList,
    feature: 'studentTasks',
  },
  {
    label: 'Evaluations & rankings',
    to: '/student/evaluations',
    icon: Award,
    feature: 'studentEvaluations',
  },
  { label: 'My Courses', to: '/student/courses', icon: BookOpen, feature: 'studentCourses' },
  { label: 'Events', to: '/student/events', icon: CalendarDays, feature: 'studentEvents' },
  { label: 'Quizzes', to: '/student/quizzes', icon: ClipboardCheck, feature: 'studentQuizzes' },
  { label: 'Tests', to: '/student/tests', icon: ScrollText, feature: 'studentTests' },
  {
    label: 'Applications',
    to: '/student/applications',
    icon: FileText,
    feature: 'studentApplications',
  },
  {
    label: 'Certificates',
    to: '/student/certificates',
    icon: Award,
    feature: 'studentCertificates',
  },
  { label: 'Profile', to: '/student/profile', icon: Users, feature: 'studentProfile' },
]

const educatorItems: SidebarItem[] = [
  { label: 'Dashboard', to: '/educator', icon: LayoutDashboard, feature: 'educatorDashboard' },
  { label: 'My Courses', to: '/educator/courses', icon: BookOpen, feature: 'educatorCourses' },
  {
    label: 'Workshops',
    to: '/educator/workshops',
    icon: CalendarDays,
    feature: 'educatorWorkshops',
  },
  { label: 'Quizzes', to: '/educator/quizzes', icon: ClipboardCheck, feature: 'educatorQuizzes' },
  { label: 'Students', to: '/educator/students', icon: Users, feature: 'educatorStudents' },
  { label: 'Earnings', to: '/educator/earnings', icon: Activity, feature: 'educatorEarnings' },
]

const recruiterItems: SidebarItem[] = [
  { label: 'Dashboard', to: '/recruiter', icon: LayoutDashboard },
  {
    label: 'Internships',
    to: '/recruiter/internships',
    icon: BriefcaseBusiness,
    feature: 'adminInternships',
  },
  { label: 'Jobs', to: '/recruiter/jobs', icon: GraduationCap, feature: 'adminJobs' },
]

const areaLabels: Record<Area, string> = {
  admin: 'Administration',
  student: 'Student Portal',
  educator: 'Educator Studio',
  recruiter: 'Recruiter Portal',
}

const sidebarItems: Record<Area, SidebarItem[]> = {
  admin: adminItems,
  student: studentItems,
  educator: educatorItems,
  recruiter: recruiterItems,
}

export function DashboardLayout({ area }: { area: Area }) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [animateProfileAvatar, setAnimateProfileAvatar] = useState(() =>
    window.matchMedia('(min-width: 1024px)').matches,
  )
  const location = useLocation()
  const reduceMotion = useReducedMotion()
  const { user, logout } = useAuth()
  const settingsQuery = useQuery({
    queryKey: ['public-settings', 'navigation-v1'],
    queryFn: () =>
      fetchData<{
        jobsModule: boolean
        eventsModule: boolean
        notifications: boolean
        navigation: Partial<Record<NavigationKey, boolean>>
      }>('/public/settings'),
  })
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const notificationsRef = useRef<HTMLDivElement>(null)
  const notificationsQuery = useQuery({
    queryKey: ['dashboard-notifications'],
    queryFn: () =>
      fetchData<Array<{ _id: string; title: string; body: string; read: boolean }>>(
        '/student/notifications',
      ),
    enabled: user?.role === 'Student' && settingsQuery.data?.notifications !== false,
    refetchInterval: notificationsOpen ? 15_000 : false,
  })
  useEffect(() => {
    if (!notificationsOpen) return
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!notificationsRef.current?.contains(event.target as Node)) {
        setNotificationsOpen(false)
      }
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setNotificationsOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [notificationsOpen])
  const visibleItems = sidebarItems[area].filter((item) => {
    if (item.feature && settingsQuery.data?.navigation?.[item.feature] === false) return false
    if (area === 'educator' && item.to === '/educator/workshops') {
      return settingsQuery.data?.eventsModule !== false
    }
    if (area !== 'admin') return true
    if (item.to === '/admin/users' || item.to === '/admin/settings')
      return user?.role === 'SuperAdmin'
    if (item.to === '/admin/jobs') return settingsQuery.data?.jobsModule !== false
    if (item.to === '/admin/events') return settingsQuery.data?.eventsModule !== false
    return true
  })
  const activeItem = visibleItems.find((item) => item.to === location.pathname)
  const displayName =
    user?.name ??
    (area === 'educator' ? 'Dr. Sharma' : area === 'student' ? 'Anshul Kumar' : 'Super Admin')
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
  const profileRole = user?.role ?? `${area[0].toUpperCase()}${area.slice(1)}`
  const profileNameDelayMs = 2000
  const profileRevealStaggerMs = 32
  const profileWelcome = 'Welcome back!'
  const profileWelcomeDelayMs =
    profileNameDelayMs + displayName.length * profileRevealStaggerMs + 100
  const profileRoleDelayMs =
    profileWelcomeDelayMs + profileWelcome.length * profileRevealStaggerMs + 100

  useEffect(() => {
    const desktopSidebar = window.matchMedia('(min-width: 1024px)')
    const handleViewportChange = (event: MediaQueryListEvent) => {
      if (event.matches) setAnimateProfileAvatar(true)
    }

    desktopSidebar.addEventListener('change', handleViewportChange)
    return () => desktopSidebar.removeEventListener('change', handleViewportChange)
  }, [])

  return (
    <div className="min-h-screen bg-brand-lavender text-brand-ink">
      {sidebarOpen && (
        <button
          aria-label="Close sidebar overlay"
          className="fixed inset-0 z-40 bg-brand-deep/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          type="button"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[260px] flex-col bg-brand-deep text-white transition-transform duration-200 lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="flex h-[72px] items-center justify-between border-b border-white/10 px-5">
          <Link
            aria-label="TechSprout home"
            className="flex items-center rounded-xl bg-white p-1"
            onClick={() => setSidebarOpen(false)}
            to="/"
          >
            <BrandLogo className="h-[60px] w-[150px]" />
          </Link>
          <button
            aria-label="Close menu"
            className="grid h-9 w-9 place-items-center rounded-lg text-white/70 hover:bg-white/10 lg:hidden"
            onClick={() => setSidebarOpen(false)}
            type="button"
          >
            <X size={19} />
          </button>
        </div>
        <div className="px-5 pb-2 pt-5 text-[10px] font-bold uppercase tracking-[0.18em] text-violet-200/65">
          {areaLabels[area]}
        </div>
        <nav
          aria-label={`${areaLabels[area]} navigation`}
          className="flex-1 space-y-1 overflow-y-auto px-3 pb-4"
        >
          {visibleItems.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                className={({ isActive }) =>
                  `dashboard-nav-depth flex min-h-10 items-center gap-3 rounded-lg px-3 text-[13px] font-medium transition-colors ${isActive ? 'bg-violet-500/25 text-white shadow-inner' : 'text-white/70 hover:bg-white/10 hover:text-white'}`
                }
                end={item.to === `/${area}`}
                key={`${item.label}-${item.to}`}
                onClick={() => setSidebarOpen(false)}
                to={item.to}
              >
                <Icon aria-hidden="true" size={17} strokeWidth={1.8} />
                {item.label}
              </NavLink>
            )
          })}
        </nav>
        <div className="border-t border-white/10 p-4">
          <div className="flex items-center gap-3 rounded-xl p-2">
            {user?.avatar ? (
              <img
                alt=""
                className={`h-9 w-9 rounded-full object-cover ${animateProfileAvatar ? 'dashboard-avatar-drop' : ''}`}
                src={getAssetUrl(user.avatar)}
              />
            ) : (
              <span
                className={`grid h-9 w-9 place-items-center rounded-full bg-violet-300/20 text-xs font-bold text-violet-100 ${animateProfileAvatar ? 'dashboard-avatar-drop' : ''}`}
              >
                {initials}
              </span>
            )}
            <span className="min-w-0 flex-1">
              <CharacterReveal
                className="block truncate text-xs font-semibold"
                delayMs={profileNameDelayMs}
                enabled={animateProfileAvatar}
                staggerMs={profileRevealStaggerMs}
                text={displayName}
              />
              <CharacterReveal
                className="block text-[10px] text-violet-200/75"
                delayMs={profileWelcomeDelayMs}
                enabled={animateProfileAvatar}
                staggerMs={profileRevealStaggerMs}
                text={profileWelcome}
              />
              <CharacterReveal
                className="block text-[11px] text-white/55"
                delayMs={profileRoleDelayMs}
                enabled={animateProfileAvatar}
                staggerMs={profileRevealStaggerMs}
                text={profileRole}
              />
            </span>
            <button
              aria-label="Sign out"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-white/65 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              onClick={() => {
                void logout().catch((error: unknown) => toast.error(getApiError(error)))
              }}
              type="button"
            >
              <LogOut aria-hidden="true" size={17} />
            </button>
          </div>
        </div>
      </aside>

      <div className="min-h-screen lg:pl-[260px]">
        <header className="dashboard-header-depth sticky top-0 z-30 flex h-[72px] items-center justify-between border-b border-brand-border bg-white/95 px-4 backdrop-blur dark:bg-gray-900/95 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              aria-label="Open dashboard menu"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-brand-dark hover:bg-brand-lavender lg:hidden"
              onClick={() => {
                setSidebarOpen(true)
                setAnimateProfileAvatar(true)
              }}
              type="button"
            >
              <Menu size={20} />
            </button>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-brand-ink">
                {activeItem?.label ?? areaLabels[area]}
              </p>
              <p className="hidden text-xs text-brand-muted sm:block">{areaLabels[area]}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            {settingsQuery.data?.notifications !== false && (
              <div className="relative" ref={notificationsRef}>
                <button
                  aria-label="Notifications"
                  aria-expanded={notificationsOpen}
                  className="relative grid h-10 w-10 place-items-center rounded-full bg-brand-lavender text-brand-dark transition hover:bg-violet-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
                  onClick={() => setNotificationsOpen((open) => !open)}
                  type="button"
                >
                  <Bell aria-hidden="true" size={17} />
                  {notificationsQuery.data?.some((item) => !item.read) && (
                    <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-brand-warning ring-2 ring-white" />
                  )}
                </button>
                {notificationsOpen && (
                  <Card className="dashboard-notifications-popover" interactive={false} motion={false} padding="none" radius="compact">
                    <div className="mb-2 flex items-center justify-between gap-3 border-b border-brand-border px-1 pb-3">
                      <div>
                        <p className="text-sm font-bold text-brand-ink">Notifications</p>
                        <p className="mt-0.5 text-xs text-brand-muted">Your latest updates</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          aria-label="Mark all notifications as read"
                          className="rounded-md px-2 py-1 text-xs font-semibold text-brand hover:bg-brand-lavender"
                          onClick={() => {
                            void api
                              .patch('/student/notifications/read-all')
                              .then(() => notificationsQuery.refetch())
                              .catch((error: unknown) => toast.error(getApiError(error)))
                          }}
                          type="button"
                        >
                          Mark all read
                        </button>
                        <button
                          aria-label="Close notifications"
                          className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-brand-muted transition hover:bg-brand-lavender hover:text-brand-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                          onClick={() => setNotificationsOpen(false)}
                          type="button"
                        >
                          <X aria-hidden="true" size={17} />
                        </button>
                      </div>
                    </div>
                    <div className="max-h-72 space-y-2 overflow-y-auto">
                      {notificationsQuery.data?.length ? (
                        notificationsQuery.data.slice(0, 8).map((item) => (
                          <Card
                            className="dashboard-notification-card"
                            interactive={false}
                            key={item._id}
                            motion={false}
                            padding="none"
                            radius="compact"
                          >
                            <button
                              className={`block w-full rounded-lg p-3 text-left ${item.read ? 'bg-white dark:bg-transparent' : 'bg-brand-lavender/70'}`}
                              onClick={() => {
                                void api
                                  .patch(`/student/notifications/${item._id}/read`)
                                  .then(() => notificationsQuery.refetch())
                                  .catch((error: unknown) => toast.error(getApiError(error)))
                              }}
                              type="button"
                            >
                              <p className="text-xs font-bold text-brand-ink">{item.title}</p>
                              <p className="mt-1 text-xs leading-5 text-brand-muted">{item.body}</p>
                            </button>
                          </Card>
                        ))
                      ) : (
                        <NoticeCard
                          description="New updates will appear here."
                          title="No notifications yet"
                          variant="empty"
                        />
                      )}
                    </div>
                  </Card>
                )}
              </div>
            )}
            <div className="hidden items-center gap-2 border-l border-brand-border pl-3 sm:flex">
              {user?.avatar ? (
                <img
                  alt=""
                  className="dashboard-account-avatar-enter h-9 w-9 rounded-full object-cover"
                  src={getAssetUrl(user.avatar)}
                />
              ) : (
                <span className="dashboard-account-avatar-enter grid h-9 w-9 place-items-center rounded-full bg-violet-100 text-xs font-bold text-brand-dark">
                  {initials}
                </span>
              )}
              <CharacterReveal
                className="text-xs font-semibold text-brand-ink"
                delayMs={240}
                staggerMs={34}
                text={displayName}
              />
            </div>
          </div>
        </header>
        <motion.main
          animate={{ opacity: 1, y: 0 }}
          className="app-page-depth mx-auto max-w-[1500px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8"
          initial={reduceMotion ? false : { opacity: 0, y: 8 }}
          key={location.pathname}
          transition={{ duration: 0.22, ease: 'easeOut' }}
        >
          <Outlet />
        </motion.main>
      </div>
    </div>
  )
}
