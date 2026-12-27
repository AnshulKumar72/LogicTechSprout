import { lazy, Suspense, type ReactNode } from 'react'
import { Link, Route, Routes } from 'react-router-dom'
import { ArrowLeft, Leaf, Rocket, Sparkles } from 'lucide-react'
import { ThemeToggle } from '../components/ui'
import { Card } from '../components/cards'
import type { NavigationKey } from '../lib/navigation'
import { DashboardLayout } from '../components/layout/DashboardLayout'
import { PublicLayout } from '../components/layout/PublicLayout'
import { ProtectedRoute } from './ProtectedRoute'
import { NavigationGuard } from './NavigationGuard'

const AuthPage = lazy(() =>
  import('../pages/auth/AuthPages').then(({ AuthPage }) => ({ default: AuthPage })),
)
const PasswordRecoveryPage = lazy(() =>
  import('../pages/auth/AuthPages').then(({ PasswordRecoveryPage }) => ({
    default: PasswordRecoveryPage,
  })),
)
const EmailVerificationPage = lazy(() =>
  import('../pages/auth/AuthPages').then(({ EmailVerificationPage }) => ({
    default: EmailVerificationPage,
  })),
)
const AboutPage = lazy(() =>
  import('../pages/public/PublicPages').then(({ AboutPage }) => ({ default: AboutPage })),
)
const ContactPage = lazy(() =>
  import('../pages/public/PublicPages').then(({ ContactPage }) => ({ default: ContactPage })),
)
const CourseCatalogPage = lazy(() =>
  import('../pages/public/PublicPages').then(({ CourseCatalogPage }) => ({
    default: CourseCatalogPage,
  })),
)
const CourseDetailPage = lazy(() =>
  import('../pages/public/PublicPages').then(({ CourseDetailPage }) => ({
    default: CourseDetailPage,
  })),
)
const CourseLearningPage = lazy(() =>
  import('../pages/public/PublicPages').then(({ CourseLearningPage }) => ({
    default: CourseLearningPage,
  })),
)
const EducatorPage = lazy(() =>
  import('../pages/public/PublicPages').then(({ EducatorPage }) => ({ default: EducatorPage })),
)
const EventCatalogPage = lazy(() =>
  import('../pages/public/PublicPages').then(({ EventCatalogPage }) => ({
    default: EventCatalogPage,
  })),
)
const EventDetailPage = lazy(() =>
  import('../pages/public/PublicPages').then(({ EventDetailPage }) => ({
    default: EventDetailPage,
  })),
)
const HomePage = lazy(() =>
  import('../pages/public/PublicPages').then(({ HomePage }) => ({ default: HomePage })),
)
const InternshipCatalogPage = lazy(() =>
  import('../pages/public/PublicPages').then(({ InternshipCatalogPage }) => ({
    default: InternshipCatalogPage,
  })),
)
const InternshipDetailPage = lazy(() =>
  import('../pages/public/PublicPages').then(({ InternshipDetailPage }) => ({
    default: InternshipDetailPage,
  })),
)
const JobCatalogPage = lazy(() =>
  import('../pages/public/PublicPages').then(({ JobCatalogPage }) => ({
    default: JobCatalogPage,
  })),
)
const JobDetailPage = lazy(() =>
  import('../pages/public/PublicPages').then(({ JobDetailPage }) => ({ default: JobDetailPage })),
)
const ServicesPage = lazy(() =>
  import('../pages/public/PublicPages').then(({ ServicesPage }) => ({ default: ServicesPage })),
)
const CertificateVerifyPage = lazy(() =>
  import('../pages/public/PublicPages').then(({ CertificateVerifyPage }) => ({
    default: CertificateVerifyPage,
  })),
)

const AdminApplicationsPage = lazy(() =>
  import('../pages/admin/AdminPages').then(({ AdminApplicationsPage }) => ({
    default: AdminApplicationsPage,
  })),
)
const AdminInternshipTasksPage = lazy(() =>
  import('../pages/admin/AdminPages').then(({ AdminInternshipTasksPage }) => ({
    default: AdminInternshipTasksPage,
  })),
)
const AdminInternshipSubmissionsPage = lazy(() =>
  import('../pages/admin/AdminPages').then(({ AdminInternshipSubmissionsPage }) => ({
    default: AdminInternshipSubmissionsPage,
  })),
)
const AdminInternshipEvaluationsPage = lazy(() =>
  import('../pages/admin/AdminPages').then(({ AdminInternshipEvaluationsPage }) => ({
    default: AdminInternshipEvaluationsPage,
  })),
)
const AdminNotificationDeliveriesPage = lazy(() =>
  import('../pages/admin/AdminPages').then(({ AdminNotificationDeliveriesPage }) => ({
    default: AdminNotificationDeliveriesPage,
  })),
)
const AdminDashboardPage = lazy(() =>
  import('../pages/admin/AdminPages').then(({ AdminDashboardPage }) => ({
    default: AdminDashboardPage,
  })),
)
const AdminEducatorRequestsPage = lazy(() =>
  import('../pages/admin/EducatorRequestsPage').then(({ AdminEducatorRequestsPage }) => ({
    default: AdminEducatorRequestsPage,
  })),
)
const AdminReportsPage = lazy(() =>
  import('../pages/admin/AdminPages').then(({ AdminReportsPage }) => ({
    default: AdminReportsPage,
  })),
)
const AdminResourcePage = lazy(() =>
  import('../pages/admin/AdminPages').then(({ AdminResourcePage }) => ({
    default: AdminResourcePage,
  })),
)
const AdminSettingsPage = lazy(() =>
  import('../pages/admin/AdminPages').then(({ AdminSettingsPage }) => ({
    default: AdminSettingsPage,
  })),
)
const AdminUsersPage = lazy(() =>
  import('../pages/admin/AdminPages').then(({ AdminUsersPage }) => ({
    default: AdminUsersPage,
  })),
)
const RecruiterDashboardPage = lazy(() =>
  import('../pages/admin/AdminPages').then(({ RecruiterDashboardPage }) => ({
    default: RecruiterDashboardPage,
  })),
)
const EducatorDashboardPage = lazy(() =>
  import('../pages/educator/EducatorPages').then(({ EducatorDashboardPage }) => ({
    default: EducatorDashboardPage,
  })),
)
const EducatorEarningsPage = lazy(() =>
  import('../pages/educator/EducatorPages').then(({ EducatorEarningsPage }) => ({
    default: EducatorEarningsPage,
  })),
)
const EducatorResourcePage = lazy(() =>
  import('../pages/educator/EducatorPages').then(({ EducatorResourcePage }) => ({
    default: EducatorResourcePage,
  })),
)
const EducatorStudentsPage = lazy(() =>
  import('../pages/educator/EducatorPages').then(({ EducatorStudentsPage }) => ({
    default: EducatorStudentsPage,
  })),
)
const StudentApplicationsPage = lazy(() =>
  import('../pages/student/StudentPages').then(({ StudentApplicationsPage }) => ({
    default: StudentApplicationsPage,
  })),
)
const StudentCertificatesPage = lazy(() =>
  import('../pages/student/StudentPages').then(({ StudentCertificatesPage }) => ({
    default: StudentCertificatesPage,
  })),
)
const StudentCoursesPage = lazy(() =>
  import('../pages/student/StudentPages').then(({ StudentCoursesPage }) => ({
    default: StudentCoursesPage,
  })),
)
const StudentDashboardPage = lazy(() =>
  import('../pages/student/StudentPages').then(({ StudentDashboardPage }) => ({
    default: StudentDashboardPage,
  })),
)
const StudentEventsPage = lazy(() =>
  import('../pages/student/StudentPages').then(({ StudentEventsPage }) => ({
    default: StudentEventsPage,
  })),
)
const StudentInternshipsPage = lazy(() =>
  import('../pages/student/StudentPages').then(({ StudentInternshipsPage }) => ({
    default: StudentInternshipsPage,
  })),
)
const StudentTasksPage = lazy(() =>
  import('../pages/student/StudentPages').then(({ StudentTasksPage }) => ({
    default: StudentTasksPage,
  })),
)
const StudentEvaluationsPage = lazy(() =>
  import('../pages/student/StudentPages').then(({ StudentEvaluationsPage }) => ({
    default: StudentEvaluationsPage,
  })),
)
const StudentOfferLettersPage = lazy(() =>
  import('../pages/student/StudentPages').then(({ StudentOfferLettersPage }) => ({
    default: StudentOfferLettersPage,
  })),
)
const StudentProfilePage = lazy(() =>
  import('../pages/student/StudentPages').then(({ StudentProfilePage }) => ({
    default: StudentProfilePage,
  })),
)
const AssessmentPage = lazy(() =>
  import('../pages/student/AssessmentPages').then(({ AssessmentPage }) => ({
    default: AssessmentPage,
  })),
)
const AssessmentResultsPage = lazy(() =>
  import('../pages/student/AssessmentPages').then(({ AssessmentResultsPage }) => ({
    default: AssessmentResultsPage,
  })),
)
const StudentQuizzesPage = lazy(() =>
  import('../pages/student/AssessmentPages').then(({ StudentQuizzesPage }) => ({
    default: StudentQuizzesPage,
  })),
)
const StudentTestsPage = lazy(() =>
  import('../pages/student/AssessmentPages').then(({ StudentTestsPage }) => ({
    default: StudentTestsPage,
  })),
)

const publicPages: { path: string; feature: NavigationKey; element: ReactNode }[] = [
  { path: '/', feature: 'publicHome', element: <HomePage /> },
  { path: '/about', feature: 'publicAbout', element: <AboutPage /> },
  { path: '/internships', feature: 'publicInternships', element: <InternshipCatalogPage /> },
  { path: '/jobs', feature: 'publicJobs', element: <JobCatalogPage /> },
  { path: '/courses', feature: 'publicCourses', element: <CourseCatalogPage /> },
  { path: '/events', feature: 'publicEvents', element: <EventCatalogPage /> },
  { path: '/become-educator', feature: 'publicEducator', element: <EducatorPage /> },
  { path: '/services', feature: 'publicServices', element: <ServicesPage /> },
  { path: '/contact', feature: 'publicContact', element: <ContactPage /> },
]

function navigationPage(feature: NavigationKey | NavigationKey[], element: ReactNode) {
  return <NavigationGuard feature={feature}>{element}</NavigationGuard>
}

function ErrorPage({
  code,
  title,
  description,
}: {
  code: '403' | '404'
  title: string
  description: string
}) {
  return (
    <main className="app-page-depth relative grid min-h-screen place-items-center overflow-hidden bg-gradient-to-br from-brand-deep via-brand-dark to-brand px-4 py-12 text-center text-white">
      <ThemeToggle className="absolute right-4 top-4 border-white/20 bg-white/10 text-white hover:bg-white/20 dark:border-slate-600 dark:bg-slate-800 dark:text-teal-200 sm:right-6 sm:top-6" />
      <Card className="relative w-full max-w-xl border-white/10 bg-white/5 p-8 text-white shadow-soft backdrop-blur sm:p-12">
        <Sparkles
          aria-hidden="true"
          className="absolute right-8 top-8 text-violet-200/70"
          size={20}
        />
        {code === '404' ? (
          <Rocket aria-hidden="true" className="mx-auto text-violet-200" size={42} />
        ) : (
          <Leaf aria-hidden="true" className="mx-auto text-violet-200" size={42} />
        )}
        <p className="mt-5 text-7xl font-extrabold tracking-tight text-white sm:text-8xl">{code}</p>
        <h1 className="mt-3 text-2xl font-bold">{title}</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-violet-100/75">{description}</p>
        <Link
          className="mt-7 inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-brand-deep"
          to="/"
        >
          <ArrowLeft size={16} /> Go Home
        </Link>
      </Card>
    </main>
  )
}

export function AppRouter() {
  return (
    <Suspense
      fallback={
        <main className="app-page-depth grid min-h-screen place-items-center bg-brand-lavender p-6 text-sm font-medium text-brand-muted">
          Loading workspace...
        </main>
      }
    >
      <Routes>
        <Route element={<PublicLayout />}>
          {publicPages.map(({ element, feature, path }) => (
            <Route element={navigationPage(feature, element)} key={path} path={path} />
          ))}
          <Route
            element={navigationPage('publicInternships', <InternshipDetailPage />)}
            path="/internships/:id"
          />
          <Route element={navigationPage('publicJobs', <JobDetailPage />)} path="/jobs/:id" />
          <Route
            element={navigationPage('publicCourses', <CourseDetailPage />)}
            path="/courses/:id"
          />
          <Route element={navigationPage('publicEvents', <EventDetailPage />)} path="/events/:id" />
          <Route
            element={navigationPage(['publicCourses', 'studentCourses'], <CourseLearningPage />)}
            path="/learn/:courseId"
          />
          <Route
            element={navigationPage('studentCertificates', <CertificateVerifyPage />)}
            path="/verify/:certificateId"
          />
        </Route>

        <Route element={<AuthPage />} path="/login" />
        <Route element={<AuthPage />} path="/register" />
        <Route element={<PasswordRecoveryPage />} path="/forgot-password" />
        <Route element={<PasswordRecoveryPage />} path="/reset-password" />
        <Route element={<EmailVerificationPage />} path="/verify-email" />

        <Route element={<ProtectedRoute roles={['SuperAdmin', 'Admin']} />}>
          <Route element={<DashboardLayout area="admin" />}>
            <Route
              element={navigationPage('adminDashboard', <AdminDashboardPage />)}
              path="/admin"
            />
            <Route
              element={navigationPage('adminEducatorRequests', <AdminEducatorRequestsPage />)}
              path="/admin/educator-requests"
            />
            <Route
              element={navigationPage(
                'adminInternships',
                <AdminResourcePage resource="internships" />,
              )}
              path="/admin/internships"
            />
            <Route
              element={navigationPage('adminJobs', <AdminResourcePage resource="jobs" />)}
              path="/admin/jobs"
            />
            <Route
              element={navigationPage('adminCourses', <AdminResourcePage resource="courses" />)}
              path="/admin/courses"
            />
            <Route
              element={navigationPage('adminEvents', <AdminResourcePage resource="events" />)}
              path="/admin/events"
            />
            <Route
              element={navigationPage('adminTests', <AdminResourcePage resource="tests" />)}
              path="/admin/tests"
            />
            <Route
              element={navigationPage('adminQuizzes', <AdminResourcePage resource="quizzes" />)}
              path="/admin/quizzes"
            />
            <Route
              element={navigationPage(
                'adminCertificates',
                <AdminResourcePage resource="certificates" />,
              )}
              path="/admin/certificates"
            />
            <Route
              element={navigationPage('adminReports', <AdminReportsPage />)}
              path="/admin/reports"
            />
            <Route
              element={navigationPage('adminApplications', <AdminApplicationsPage />)}
              path="/admin/applications"
            />
            <Route
              element={navigationPage('adminInternshipTasks', <AdminInternshipTasksPage />)}
              path="/admin/internship-tasks"
            />
            <Route
              element={navigationPage(
                'adminInternshipSubmissions',
                <AdminInternshipSubmissionsPage />,
              )}
              path="/admin/internship-submissions"
            />
            <Route
              element={navigationPage(
                'adminInternshipEvaluations',
                <AdminInternshipEvaluationsPage />,
              )}
              path="/admin/internship-evaluations"
            />
            <Route
              element={navigationPage(
                'adminNotificationDeliveries',
                <AdminNotificationDeliveriesPage />,
              )}
              path="/admin/notification-deliveries"
            />
            <Route element={<ProtectedRoute roles={['SuperAdmin']} />}>
              <Route
                element={navigationPage('adminUsers', <AdminUsersPage />)}
                path="/admin/users"
              />
              <Route element={<AdminSettingsPage />} path="/admin/settings" />
            </Route>
          </Route>
        </Route>

        <Route element={<ProtectedRoute roles={['Student']} />}>
          <Route element={<DashboardLayout area="student" />}>
            <Route
              element={navigationPage('studentDashboard', <StudentDashboardPage />)}
              path="/student"
            />
            <Route
              element={navigationPage('studentInternships', <StudentInternshipsPage />)}
              path="/student/internships"
            />
            <Route
              element={navigationPage('studentOfferLetters', <StudentOfferLettersPage />)}
              path="/student/offer-letters"
            />
            <Route
              element={navigationPage('studentTasks', <StudentTasksPage />)}
              path="/student/tasks"
            />
            <Route
              element={navigationPage('studentEvaluations', <StudentEvaluationsPage />)}
              path="/student/evaluations"
            />
            <Route
              element={navigationPage('studentCourses', <StudentCoursesPage />)}
              path="/student/courses"
            />
            <Route
              element={navigationPage('studentApplications', <StudentApplicationsPage />)}
              path="/student/applications"
            />
            <Route
              element={navigationPage('studentEvents', <StudentEventsPage />)}
              path="/student/events"
            />
            <Route
              element={navigationPage('studentCertificates', <StudentCertificatesPage />)}
              path="/student/certificates"
            />
            <Route
              element={navigationPage('studentProfile', <StudentProfilePage />)}
              path="/student/profile"
            />
            <Route
              element={navigationPage('studentTests', <StudentTestsPage />)}
              path="/student/tests"
            />
            <Route
              element={navigationPage('studentQuizzes', <StudentQuizzesPage />)}
              path="/student/quizzes"
            />
            <Route
              element={navigationPage(
                'studentTests',
                <AssessmentPage targetType="AssessmentTest" />,
              )}
              path="/test/:id"
            />
            <Route
              element={navigationPage('studentQuizzes', <AssessmentPage targetType="Quiz" />)}
              path="/student/quizzes/:id"
            />
            <Route
              element={navigationPage(
                ['studentTests', 'studentQuizzes'],
                <AssessmentResultsPage />,
              )}
              path="/results/:attemptId"
            />
          </Route>
        </Route>

        <Route element={<ProtectedRoute roles={['Educator']} />}>
          <Route element={<DashboardLayout area="educator" />}>
            <Route
              element={navigationPage('educatorDashboard', <EducatorDashboardPage />)}
              path="/educator"
            />
            <Route
              element={navigationPage(
                'educatorCourses',
                <EducatorResourcePage resource="courses" />,
              )}
              path="/educator/courses"
            />
            <Route
              element={navigationPage(
                'educatorWorkshops',
                <EducatorResourcePage resource="workshops" />,
              )}
              path="/educator/workshops"
            />
            <Route
              element={navigationPage(
                'educatorQuizzes',
                <EducatorResourcePage resource="quizzes" />,
              )}
              path="/educator/quizzes"
            />
            <Route
              element={navigationPage('educatorStudents', <EducatorStudentsPage />)}
              path="/educator/students"
            />
            <Route
              element={navigationPage('educatorEarnings', <EducatorEarningsPage />)}
              path="/educator/earnings"
            />
          </Route>
        </Route>

        <Route element={<ProtectedRoute roles={['Recruiter']} />}>
          <Route element={<DashboardLayout area="recruiter" />}>
            <Route element={<RecruiterDashboardPage />} path="/recruiter" />
            <Route
              element={navigationPage(
                'adminInternships',
                <AdminResourcePage resource="internships" />,
              )}
              path="/recruiter/internships"
            />
            <Route
              element={navigationPage('adminJobs', <AdminResourcePage resource="jobs" />)}
              path="/recruiter/jobs"
            />
          </Route>
        </Route>

        <Route
          element={
            <ErrorPage
              code="403"
              description="You do not have permission to view this page."
              title="Access Denied"
            />
          }
          path="/403"
        />
        <Route
          element={
            <ErrorPage
              code="404"
              description="The page you are looking for doesn't exist."
              title="Page Not Found"
            />
          }
          path="*"
        />
      </Routes>
    </Suspense>
  )
}
