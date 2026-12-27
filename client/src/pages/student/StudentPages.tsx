import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowRight,
  Award,
  BookOpen,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  CircleAlert,
  ClipboardList,
  Download,
  Eye,
  Mail,
  UserRound,
} from 'lucide-react'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import toast from 'react-hot-toast'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { z } from 'zod'
import { Badge, Button, CharacterReveal, Input, Skeleton } from '../../components/ui'
import {
  Card,
  CardGrid,
  CardSkeleton,
  CertificateCard,
  NoticeCard,
  ProgramCard,
  StatCard as UnifiedStatCard,
  adaptInternshipCard,
  adaptCourseSummaryCard,
} from '../../components/cards'
import { useAuth } from '../../context/useAuth'
import {
  api,
  deleteData,
  fetchData,
  fetchPage,
  getApiError,
  getAssetUrl,
  submitData,
  updateData,
  uploadFile,
} from '../../services/publicApi'
import type { AuthUser } from '../../services/publicApi'

type EventSummary = {
  _id: string
  title: string
  type: string
  date: string
  time: string
  mode: string
  description?: string
  venue?: string
  banner?: string
}
type CourseSummary = {
  _id: string
  title: string
  category: string
  thumbnail?: string
  rating?: number
  studentsCount?: number
}
type StudentDashboardData = {
  profile: {
    name: string
    avatar?: string
    emailVerified: boolean
    profileCompleted: boolean
    profileCompletionPercentage: number
  }
  stats: {
    applications: number
    completedQuizzes: number
    upcomingEvents: number
    certificates: number
  }
  learningProgress: {
    _id: string
    progress: number
    course: CourseSummary | null
  }[]
  upcomingEvents: { _id: string; event: EventSummary }[]
  recommendedCourses: CourseSummary[]
  notifications: { _id: string; title: string; body: string; read: boolean; createdAt: string }[]
}
type StudentApplication = {
  _id: string
  target: string
  targetType: 'internship' | 'job'
  status:
    | 'Applied'
    | 'Pending'
    | 'Under Review'
    | 'Shortlisted'
    | 'Selected'
    | 'Interviewed'
    | 'Offer'
    | 'Rejected'
    | 'Hired'
    | 'Withdrawn'
  appliedAt: string
  listing: {
    title: string
    company?: string
    description?: string
    mode?: string
    duration?: string
    category?: string
    stipend?: string
    openings?: number
    deadline?: string
    salary?: string
  } | null
}
type StudentCourseEnrollment = {
  _id: string
  course: CourseSummary | null
  progress: number
  status: 'Enrolled' | 'In Progress' | 'Completed'
  enrolledAt: string
  completedAt?: string
}
type EventRegistration = {
  _id: string
  status: 'Registered' | 'Attended'
  registeredAt: string
  event: EventSummary
}
type CertificateRecord = {
  _id: string
  certificateId: string
  type: string
  issuedAt: string
  revokedAt?: string
}
type StudentOfferLetter = {
  _id: string
  offerLetterId: string
  deliveryStatus: 'Pending' | 'Sent' | 'Failed'
  sentAt?: string
  createdAt: string
  internship: {
    title: string
    company: string
    category: string
    duration: string
    startDate?: string
    endDate?: string
  } | null
}
type StudentInternshipTask = {
  _id: string
  title: string
  description: string
  instructions?: string
  dueAt: string
  status: 'Published' | 'Closed'
  createdAt: string
  internship: { title: string; company: string } | null
  attachment?: { originalName: string; size: number }
  submission: {
    _id: string
    status: 'Submitted' | 'Under Review' | 'Accepted' | 'Needs Changes' | 'Rejected'
    submissionText: string
    projectUrl?: string
    reviewFeedback?: string
    submittedAt: string
    attachment?: { originalName: string; contentType: string; size: number }
  } | null
}
type StudentInternshipEvaluation = {
  _id: string
  score: number
  feedback: string
  rank?: 1 | 2 | 3
  evaluatedAt: string
  criteria: {
    quality: number
    timeliness: number
    communication: number
    initiative: number
  }
  internship: { title: string; company: string } | null
}

function formatDate(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Date to be announced'
    : new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(date)
}

function statusTone(status: StudentApplication['status']) {
  if (status === 'Shortlisted' || status === 'Selected' || status === 'Offer' || status === 'Hired')
    return 'green'
  if (status === 'Rejected') return 'red'
  if (status === 'Withdrawn') return 'gray'
  if (status === 'Pending' || status === 'Under Review' || status === 'Interviewed') return 'orange'
  return 'blue'
}

function courseStatusTone(status: StudentCourseEnrollment['status']) {
  if (status === 'Completed') return 'green'
  if (status === 'In Progress') return 'blue'
  return 'purple'
}

function StudentPageHeader({
  eyebrow,
  title,
  description,
  className,
}: {
  eyebrow: string
  title: ReactNode
  description: string
  className?: string
}) {
  return (
    <header className={className}>
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">{eyebrow}</p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight text-brand-ink sm:text-3xl">{title}</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-brand-muted">{description}</p>
    </header>
  )
}

function LoadFailure({ message }: { message: string }) {
  return (
    <NoticeCard
      description={`${message} Refresh the page to try again.`}
      icon={<CircleAlert aria-hidden="true" size={18} />}
      title="Unable to load this information"
      variant="error"
    />
  )
}

function DashboardSkeleton() {
  return (
    <div aria-label="Loading student dashboard" className="space-y-5">
      <CardSkeleton className="h-28" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <CardSkeleton key={index} variant="stat" />
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <CardSkeleton className="h-64" />
        <CardSkeleton className="h-64" />
      </div>
    </div>
  )
}

function StatCard({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string
  value: number
  icon: typeof BookOpen
  tone: string
}) {
  return (
    <UnifiedStatCard
      icon={<span className={`grid h-12 w-12 place-items-center rounded-xl ${tone}`}><Icon aria-hidden="true" size={21} /></span>}
      label={label}
      value={value}
    />
  )
}

export function StudentDashboardPage() {
  const { user } = useAuth()
  const query = useQuery({
    queryKey: ['student-dashboard'],
    queryFn: () => fetchData<StudentDashboardData>('/student/dashboard'),
  })
  const internshipApplicationsQuery = useQuery({
    queryKey: ['student-dashboard-internships'],
    queryFn: () =>
      fetchPage<StudentApplication>('/student/applications', {
        targetType: 'internship',
        page: 1,
        limit: 4,
      }),
    refetchInterval: 15_000,
  })

  if (query.isPending) return <DashboardSkeleton />
  if (query.isError) return <LoadFailure message={getApiError(query.error)} />
  const data = query.data

  return (
    <div className="space-y-6">
      <StudentPageHeader
        className="dashboard-welcome-stage"
        description="Your learning progress, opportunities, and upcoming activities in one place."
        eyebrow="Student portal"
        title={
          <CharacterReveal
            delayMs={160}
            staggerMs={42}
            text={`Welcome, ${user?.name.split(' ')[0] ?? 'Student'}!`}
          />
        }
      />
      <div className="dashboard-profile-card-reveal">
        <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <span className="dashboard-profile-avatar-shell">
              {(data.profile.avatar ?? user?.avatar) ? (
                <img
                  alt={`${data.profile.name}'s profile`}
                  className="dashboard-profile-card-avatar h-14 w-14 rounded-full object-cover"
                  src={getAssetUrl(data.profile.avatar ?? user?.avatar)}
                />
              ) : (
                <span className="dashboard-profile-card-avatar grid h-14 w-14 shrink-0 place-items-center rounded-full bg-violet-100 font-bold text-brand">
                  <UserRound size={23} />
                </span>
              )}
            </span>
            <div className="min-w-0">
              <CharacterReveal
                className="dashboard-profile-card-name font-bold text-brand-ink"
                delayMs={520}
                staggerMs={36}
                text={data.profile.name}
              />
              <p className="dashboard-profile-card-details mt-1 text-sm text-brand-muted">
                Profile {data.profile.profileCompletionPercentage}% complete
              </p>
              <div
                aria-label={`Profile ${data.profile.profileCompletionPercentage}% complete`}
                aria-valuemax={100}
                aria-valuemin={0}
                aria-valuenow={data.profile.profileCompletionPercentage}
                className="mt-2 h-2 w-48 max-w-full overflow-hidden rounded-full bg-violet-100"
                role="progressbar"
              >
                <span
                  className="dashboard-profile-progress block h-full rounded-full bg-brand"
                  style={{ width: `${data.profile.profileCompletionPercentage}%` }}
                />
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {!data.profile.emailVerified && (
              <span className="text-sm font-medium text-amber-700">
                Verify your email to apply.
              </span>
            )}
            {!data.profile.profileCompleted && (
              <Link
                className="inline-flex min-h-10 items-center justify-center rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark"
                to="/student/profile"
              >
                Complete your profile
              </Link>
            )}
            <Link
              className="inline-flex min-h-10 items-center justify-center rounded-lg border border-brand-border px-4 py-2 text-sm font-semibold text-brand hover:bg-brand-lavender"
              to="/student/profile"
            >
              Edit profile
            </Link>
          </div>
        </Card>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={BriefcaseBusiness}
          label="Applied Internships & Jobs"
          tone="bg-violet-100 text-brand"
          value={data.stats.applications}
        />
        <StatCard
          icon={CheckCircle2}
          label="Completed Quizzes"
          tone="bg-green-100 text-green-700"
          value={data.stats.completedQuizzes}
        />
        <StatCard
          icon={CalendarDays}
          label="Upcoming Events"
          tone="bg-blue-100 text-blue-700"
          value={data.stats.upcomingEvents}
        />
        <StatCard
          icon={Award}
          label="Certificates"
          tone="bg-amber-100 text-amber-700"
          value={data.stats.certificates}
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.25fr_0.75fr]">
        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-brand-ink">My Learning Progress</h2>
              <p className="mt-1 text-sm text-brand-muted">
                Keep building your skills, one lesson at a time.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Link
                className="text-xs font-semibold text-brand hover:underline"
                to="/student/courses"
              >
                View all
              </Link>
              <BookOpen aria-hidden="true" className="text-brand" size={21} />
            </div>
          </div>
          {data.learningProgress.length ? (
            <div className="mt-5 space-y-5">
              {data.learningProgress.map((enrollment) => (
                <div key={enrollment._id}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        className="truncate text-sm font-semibold text-brand-ink hover:text-brand"
                        to={
                          enrollment.course?._id
                            ? `/learn/${enrollment.course._id}`
                            : '/student/courses'
                        }
                      >
                        {enrollment.course?.title ?? 'Course'}
                      </Link>
                      <p className="mt-1 text-xs text-brand-muted">
                        {enrollment.course?.category ?? 'Online course'}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge
                        tone={
                          enrollment.progress >= 100
                            ? 'green'
                            : enrollment.progress > 0
                              ? 'blue'
                              : 'purple'
                        }
                      >
                        {enrollment.progress >= 100
                          ? 'Completed'
                          : enrollment.progress > 0
                            ? 'In Progress'
                            : 'Enrolled'}
                      </Badge>
                      <span className="text-sm font-bold text-brand">{enrollment.progress}%</span>
                    </div>
                  </div>
                  <div
                    aria-label={`${enrollment.course?.title ?? 'Course'} progress`}
                    aria-valuemax={100}
                    aria-valuemin={0}
                    aria-valuenow={enrollment.progress}
                    className="mt-2 h-2 overflow-hidden rounded-full bg-violet-100"
                    role="progressbar"
                  >
                    <span
                      className="block h-full rounded-full bg-gradient-to-r from-brand to-violet-400"
                      style={{ width: `${Math.min(100, Math.max(0, enrollment.progress))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <NoticeCard
              actionHref={{ label: 'Explore courses', href: '/courses' }}
              description="Enroll in a course to track your progress."
              title="Your learning journey starts here"
              variant="empty"
            />
          )}
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-brand-ink">Upcoming Events</h2>
              <p className="mt-1 text-sm text-brand-muted">Sessions you’re registered for.</p>
            </div>
            <CalendarDays aria-hidden="true" className="text-brand" size={21} />
          </div>
          {data.upcomingEvents.length ? (
            <div className="mt-4 divide-y divide-brand-border">
              {data.upcomingEvents.slice(0, 4).map(({ _id, event }) => (
                <div className="flex items-center justify-between gap-3 py-3" key={_id}>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-brand-ink">{event.title}</p>
                    <p className="mt-1 text-xs text-brand-muted">
                      {formatDate(event.date)} · {event.time}
                    </p>
                  </div>
                  <Badge tone="blue">{event.type}</Badge>
                </div>
              ))}
            </div>
          ) : (
            <NoticeCard
              actionHref={{ label: 'Browse events', href: '/events' }}
              description="Registered sessions will appear here."
              title="No upcoming events yet"
              variant="empty"
            />
          )}
        </Card>
      </div>

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-brand-ink">My Internship Applications</h2>
            <p className="mt-1 text-sm text-brand-muted">
              Track each internship you applied for and its latest status.
            </p>
          </div>
          <Link
            className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline"
            to="/student/internships"
          >
            View all <ArrowRight size={15} />
          </Link>
        </div>
        {internshipApplicationsQuery.isPending ? (
          <div aria-label="Loading internship applications" className="mt-4 space-y-3">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : internshipApplicationsQuery.isError ? (
          <div className="mt-4">
            <LoadFailure message={getApiError(internshipApplicationsQuery.error)} />
          </div>
        ) : internshipApplicationsQuery.data.data.length ? (
          <div className="mt-4 divide-y divide-brand-border">
            {internshipApplicationsQuery.data.data.map((application) => (
              <div
                className="flex flex-wrap items-center justify-between gap-3 py-3"
                key={application._id}
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-brand-ink">
                    {application.listing?.title ?? 'Internship'}
                  </p>
                  <p className="mt-1 text-xs text-brand-muted">
                    {application.listing?.company ?? 'Company'} · Applied{' '}
                    {formatDate(application.appliedAt)}
                  </p>
                </div>
                <Badge tone={statusTone(application.status)}>{application.status}</Badge>
              </div>
            ))}
          </div>
        ) : (
          <NoticeCard
            actionHref={{ label: 'Browse internships', href: '/internships' }}
            description="Once you apply, the opportunity and its status will appear here."
            title="No internship applications yet"
            variant="empty"
          />
        )}
      </Card>

      <div className="grid gap-5 xl:grid-cols-[1fr_0.8fr]">
        <Card className="p-5 sm:p-6">
          <h2 className="text-lg font-bold text-brand-ink">Recommended Courses</h2>
          <p className="mt-1 text-sm text-brand-muted">Picked to help you keep moving forward.</p>
          {data.recommendedCourses.length ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {data.recommendedCourses.map((course) => (
                <ProgramCard
                  {...adaptCourseSummaryCard(course)}
                  key={course._id}
                  headingAs="h3"
                />
              ))}
            </div>
          ) : (
            <NoticeCard
              description="New course recommendations will appear here."
              title="No recommendations yet"
              variant="empty"
            />
          )}
        </Card>
        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-brand-ink">Notifications</h2>
              <p className="mt-1 text-sm text-brand-muted">
                Updates about your TechSprout activity.
              </p>
            </div>
            <Mail aria-hidden="true" className="text-brand" size={20} />
          </div>
          {data.notifications.length ? (
            <div className="mt-4 space-y-3">
              {data.notifications.map((notification) => (
                <NoticeCard
                  description={notification.body}
                  key={notification._id}
                  title={notification.title}
                  variant="info"
                />
              ))}
            </div>
          ) : (
            <NoticeCard
              description="New updates will appear here."
              title="You’re all caught up"
              variant="empty"
            />
          )}
        </Card>
      </div>
    </div>
  )
}

export function StudentInternshipsPage() {
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const query = useQuery({
    queryKey: ['student-internships', status, page],
    queryFn: () =>
      fetchPage<StudentApplication>('/student/applications', {
        targetType: 'internship',
        status: status || undefined,
        page,
        limit: 10,
      }),
    refetchInterval: 15_000,
  })

  return (
    <div className="space-y-6">
      <StudentPageHeader
        description="Review the internships you applied for and track each application’s latest status."
        eyebrow="Career activity"
        title="My Internships"
      />
      <Card className="p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <label className="block space-y-1.5 text-sm font-medium text-brand-ink">
            <span>Filter by application status</span>
            <select
              className="min-h-11 w-full rounded-lg border border-brand-border bg-white px-3 text-sm sm:w-64"
              onChange={(event) => {
                setStatus(event.target.value)
                setPage(1)
              }}
              value={status}
            >
              <option value="">All statuses</option>
              {[
                'Applied',
                'Pending',
                'Under Review',
                'Shortlisted',
                'Selected',
                'Interviewed',
                'Offer',
                'Rejected',
                'Hired',
                'Withdrawn',
              ].map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <p className="text-sm text-brand-muted">
            {query.data?.meta.total ?? 0} internship application
            {query.data?.meta.total === 1 ? '' : 's'}
          </p>
        </div>
      </Card>
      {query.isPending ? (
        <CardGrid min={280}>
          <CardSkeleton variant="program" />
          <CardSkeleton variant="program" />
          <CardSkeleton variant="program" />
        </CardGrid>
      ) : query.isError ? (
        <LoadFailure message={getApiError(query.error)} />
      ) : query.data.data.length ? (
        <CardGrid min={280}>
          {query.data.data.map((application, index) => (
            <ProgramCard
              {...adaptInternshipCard(
                {
                  _id: application.target,
                  title: application.listing?.title ?? 'Internship listing unavailable',
                  description: application.listing?.description ?? '',
                  company: application.listing?.company,
                  mode: application.listing?.mode,
                  duration: application.listing?.duration,
                  category: application.listing?.category,
                  stipend: application.listing?.stipend,
                  openings: application.listing?.openings,
                  deadline: application.listing?.deadline,
                },
                application.status,
              )}
              ctaLabel="View internship"
              headingAs="h2"
              href={`/internships/${application.target}`}
              key={application._id}
              note={`Applied ${formatDate(application.appliedAt)}`}
              staggerIndex={index}
            />
          ))}
        </CardGrid>
      ) : (
        <NoticeCard
          actionHref={{ label: 'Browse internships', href: '/internships' }}
          description="Apply to an internship and its status will be tracked here."
          icon={<BriefcaseBusiness aria-hidden="true" size={28} />}
          title="No internship applications yet"
          variant="empty"
        />
      )}
      {query.data && query.data.meta.pages > 1 && (
        <div className="flex items-center justify-between border-t border-brand-border pt-4">
          <p className="text-xs text-brand-muted">
            Page {page} of {query.data.meta.pages}
          </p>
          <div className="flex gap-2">
            <Button
              disabled={page <= 1}
              onClick={() => setPage((current) => current - 1)}
              variant="secondary"
            >
              Previous
            </Button>
            <Button
              disabled={page >= query.data.meta.pages}
              onClick={() => setPage((current) => current + 1)}
              variant="secondary"
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

export function StudentCoursesPage() {
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const query = useQuery({
    queryKey: ['student-courses', status, page],
    queryFn: () =>
      fetchPage<StudentCourseEnrollment>('/student/courses', {
        status: status || undefined,
        page,
        limit: 10,
      }),
  })

  return (
    <div className="space-y-6">
      <StudentPageHeader
        description="Continue your enrolled courses and keep track of your learning progress."
        eyebrow="Learning activity"
        title="My Courses"
      />
      <Card className="p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <label className="block space-y-1.5 text-sm font-medium text-brand-ink">
            <span>Filter by course status</span>
            <select
              className="min-h-11 w-full rounded-lg border border-brand-border bg-white px-3 text-sm sm:w-56"
              onChange={(event) => {
                setStatus(event.target.value)
                setPage(1)
              }}
              value={status}
            >
              <option value="">All courses</option>
              <option>Enrolled</option>
              <option>In Progress</option>
              <option>Completed</option>
            </select>
          </label>
          <p className="text-sm text-brand-muted">
            {query.data?.meta.total ?? 0} enrolled course{query.data?.meta.total === 1 ? '' : 's'}
          </p>
        </div>
        {query.isPending ? (
          <div aria-label="Loading enrolled courses" className="mt-5 grid gap-4 md:grid-cols-2">
            <CardSkeleton variant="program" />
            <CardSkeleton variant="program" />
          </div>
        ) : query.isError ? (
          <div className="mt-5">
            <LoadFailure message={getApiError(query.error)} />
          </div>
        ) : query.data.data.length ? (
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {query.data.data.map((enrollment) =>
              enrollment.course?._id ? (
                <ProgramCard
                  ctaLabel={enrollment.status === 'Completed' ? 'Review course' : 'Continue learning'}
                  headingAs="h2"
                  href={`/learn/${enrollment.course._id}`}
                  image={enrollment.course.thumbnail}
                  imageAlt={enrollment.course.thumbnail ? `${enrollment.course.title} course` : ''}
                  key={enrollment._id}
                  kind="course"
                  meter={{ value: enrollment.progress, label: 'Course progress' }}
                  status={enrollment.status}
                  tags={[enrollment.course.category]}
                  title={enrollment.course.title}
                />
              ) : (
                <Card className="space-y-2" key={enrollment._id}>
                  <h2 className="text-lg font-bold text-brand-ink">Course no longer available</h2>
                  <p className="text-sm text-brand-muted">
                    This enrolled course is no longer available. Progress: {enrollment.progress}%.
                  </p>
                  <Badge tone={courseStatusTone(enrollment.status)}>{enrollment.status}</Badge>
                </Card>
              ),
            )}
          </div>
        ) : (
          <NoticeCard
            actionHref={{ label: 'Browse courses', href: '/courses' }}
            description="Enroll in a course to see its status and progress here."
            icon={<BookOpen aria-hidden="true" size={28} />}
            title="No enrolled courses yet"
            variant="empty"
          />
        )}
        {query.data && query.data.meta.pages > 1 && (
          <div className="mt-5 flex items-center justify-between border-t border-brand-border pt-4">
            <p className="text-xs text-brand-muted">
              Page {page} of {query.data.meta.pages}
            </p>
            <div className="flex gap-2">
              <Button
                disabled={page <= 1}
                onClick={() => setPage((current) => current - 1)}
                variant="secondary"
              >
                Previous
              </Button>
              <Button
                disabled={page >= query.data.meta.pages}
                onClick={() => setPage((current) => current + 1)}
                variant="secondary"
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  )
}

export function StudentApplicationsPage() {
  const queryClient = useQueryClient()
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const query = useQuery({
    queryKey: ['student-applications', status, page],
    queryFn: () =>
      fetchPage<StudentApplication>('/student/applications', {
        status: status || undefined,
        page,
        limit: 10,
      }),
    refetchInterval: 15_000,
  })
  const withdrawal = useMutation({
    mutationFn: (id: string) => deleteData(`/student/applications/${id}`),
    onSuccess: async (response) => {
      toast.success(response.message)
      await queryClient.invalidateQueries({ queryKey: ['student-applications'] })
      await queryClient.invalidateQueries({ queryKey: ['student-dashboard'] })
    },
    onError: (error) => toast.error(getApiError(error)),
  })

  const withdraw = (application: StudentApplication) => {
    if (application.status !== 'Applied') return
    if (
      window.confirm(`Withdraw your application for ${application.listing?.title ?? 'this role'}?`)
    ) {
      withdrawal.mutate(application._id)
    }
  }

  return (
    <div className="space-y-6">
      <StudentPageHeader
        description="Review the status of applications you’ve submitted."
        eyebrow="Career activity"
        title="My Applications"
      />
      <Card className="p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <label className="block space-y-1.5 text-sm font-medium text-brand-ink">
            <span>Filter by status</span>
            <select
              className="min-h-11 w-full rounded-lg border border-brand-border bg-white px-3 text-sm sm:w-56"
              onChange={(event) => {
                setStatus(event.target.value)
                setPage(1)
              }}
              value={status}
            >
              <option value="">All statuses</option>
              <option>Applied</option>
              <option>Pending</option>
              <option>Under Review</option>
              <option>Shortlisted</option>
              <option>Selected</option>
              <option>Interviewed</option>
              <option>Offer</option>
              <option>Rejected</option>
              <option>Hired</option>
              <option>Withdrawn</option>
            </select>
          </label>
          <p className="text-sm text-brand-muted">
            {query.data?.meta.total ?? 0} application{query.data?.meta.total === 1 ? '' : 's'}
          </p>
        </div>
        {query.isPending ? (
          <div aria-label="Loading applications" className="mt-5 space-y-3">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : query.isError ? (
          <div className="mt-5">
            <LoadFailure message={getApiError(query.error)} />
          </div>
        ) : query.data.data.length ? (
          <div className="mt-5 overflow-x-auto rounded-xl border border-brand-border">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="bg-brand-lavender/70 text-xs uppercase tracking-wide text-brand-muted">
                <tr>
                  <th className="px-4 py-3" scope="col">
                    Role & company
                  </th>
                  <th className="px-4 py-3" scope="col">
                    Type
                  </th>
                  <th className="px-4 py-3" scope="col">
                    Applied
                  </th>
                  <th className="px-4 py-3" scope="col">
                    Status
                  </th>
                  <th className="px-4 py-3" scope="col">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border">
                {query.data.data.map((application) => (
                  <tr key={application._id}>
                    <td className="px-4 py-4">
                      <p className="font-semibold text-brand-ink">
                        {application.listing?.title ?? 'Listing no longer available'}
                      </p>
                      <p className="mt-1 text-xs text-brand-muted">
                        {application.listing?.company ?? 'TechSprout opportunity'}
                      </p>
                    </td>
                    <td className="px-4 py-4 capitalize text-brand-muted">
                      {application.targetType}
                    </td>
                    <td className="px-4 py-4 text-brand-muted">
                      {formatDate(application.appliedAt)}
                    </td>
                    <td className="px-4 py-4">
                      <Badge tone={statusTone(application.status)}>{application.status}</Badge>
                    </td>
                    <td className="px-4 py-4">
                      {application.status === 'Applied' ? (
                        <Button
                          disabled={withdrawal.isPending}
                          onClick={() => withdraw(application)}
                          variant="secondary"
                        >
                          Withdraw
                        </Button>
                      ) : (
                        <span className="text-xs text-brand-muted">
                          {application.status === 'Withdrawn'
                            ? 'Application withdrawn'
                            : 'In progress'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <NoticeCard
            actionHref={{ label: 'Browse internships', href: '/internships' }}
            description="When you apply for an opportunity, you can track it here."
            icon={<BriefcaseBusiness aria-hidden="true" size={28} />}
            title="No applications found"
            variant="empty"
          />
        )}
        {query.data && query.data.meta.pages > 1 && (
          <div className="mt-4 flex items-center justify-end gap-3">
            <Button
              disabled={page <= 1}
              onClick={() => setPage((value) => value - 1)}
              variant="secondary"
            >
              Previous
            </Button>
            <span className="text-sm text-brand-muted">
              Page {page} of {query.data.meta.pages}
            </span>
            <Button
              disabled={page >= query.data.meta.pages}
              onClick={() => setPage((value) => value + 1)}
              variant="secondary"
            >
              Next
            </Button>
          </div>
        )}
      </Card>
    </div>
  )
}

export function StudentEventsPage() {
  const queryClient = useQueryClient()
  const [now] = useState(() => Date.now())
  const query = useQuery({
    queryKey: ['student-events'],
    queryFn: () => fetchData<EventRegistration[]>('/student/events'),
  })
  const cancellation = useMutation({
    mutationFn: (registrationId: string) =>
      deleteData(`/student/events/registrations/${registrationId}`),
    onSuccess: async (response) => {
      toast.success(response.message)
      await queryClient.invalidateQueries({ queryKey: ['student-events'] })
      await queryClient.invalidateQueries({ queryKey: ['student-dashboard'] })
    },
    onError: (error) => toast.error(getApiError(error)),
  })

  if (query.isPending) {
    return (
      <div aria-label="Loading event participation" className="space-y-4">
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
      </div>
    )
  }
  if (query.isError) return <LoadFailure message={getApiError(query.error)} />

  const registrations = query.data
  const upcoming = registrations.filter(({ event }) => new Date(event.date).getTime() >= now)
  const past = registrations.filter(({ event }) => new Date(event.date).getTime() < now)

  return (
    <div className="space-y-6">
      <StudentPageHeader
        description="Manage your event registrations and revisit sessions you’ve attended."
        eyebrow="Learning outside the classroom"
        title="Event Participation"
      />
      {upcoming.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-brand-ink">Registered & upcoming</h2>
          {upcoming.map((registration, index) => (
            <ProgramCard
              ctaLabel="View details"
              description={registration.event.description}
              headingAs="h3"
              href={`/events/${registration.event._id}`}
              key={registration._id}
              kind="workshop"
              meta={[
                formatDate(registration.event.date),
                registration.event.time,
              ]}
              note={registration.event.mode}
              secondaryAction={
                <Button
                  disabled={cancellation.isPending}
                  onClick={() => {
                    if (
                      window.confirm(
                        `Cancel your registration for ${registration.event.title}?`,
                      )
                    ) {
                      cancellation.mutate(registration._id)
                    }
                  }}
                  variant="secondary"
                >
                  Cancel
                </Button>
              }
              status="Registered"
              tags={[registration.event.type]}
              title={registration.event.title}
              staggerIndex={index}
            />
          ))}
        </section>
      )}
      {past.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-brand-ink">Past events</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {past.map(({ _id, event, status }) => (
              <Card className="p-5" key={_id}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-brand-ink">{event.title}</h3>
                    <p className="mt-1 text-sm text-brand-muted">
                      {formatDate(event.date)} · {event.type}
                    </p>
                  </div>
                  <Badge tone={status === 'Attended' ? 'green' : 'gray'}>{status}</Badge>
                </div>
                <p className="mt-3 text-sm leading-6 text-brand-muted">{event.description}</p>
              </Card>
            ))}
          </div>
        </section>
      )}
      {!registrations.length && (
        <NoticeCard
          actionHref={{ label: 'Browse events', href: '/events' }}
          description="Explore workshops, webinars, and hackathons."
          icon={<CalendarDays aria-hidden="true" size={30} />}
          title="You haven’t joined an event yet"
          variant="empty"
        />
      )}
    </div>
  )
}

export function StudentCertificatesPage() {
  const query = useQuery({
    queryKey: ['student-certificates'],
    queryFn: () => fetchData<CertificateRecord[]>('/student/certificates'),
  })
  if (query.isPending)
    return (
      <div aria-label="Loading certificates" className="space-y-3">
        <Skeleton className="h-20" />
        <Skeleton className="h-20" />
      </div>
    )
  if (query.isError) return <LoadFailure message={getApiError(query.error)} />
  return (
    <div className="space-y-6">
      <StudentPageHeader
        description="Keep track of certificates earned through your TechSprout activities."
        eyebrow="Achievements"
        title="My Certificates"
      />
      {query.data.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {query.data.map((certificate) => (
            <CertificateCard
              courseName={`${certificate.type} Certificate`}
              headingAs="h2"
              issueDate={formatDate(certificate.issuedAt)}
              key={certificate._id}
              credentialId={certificate.certificateId}
              downloadHref={`${api.defaults.baseURL}/certificates/${certificate.certificateId}/pdf`}
              verifyHref={`/verify/${certificate.certificateId}`}
              status={{
                label: certificate.revokedAt ? 'Revoked' : 'Valid',
                tone: certificate.revokedAt ? 'danger' : 'success',
              }}
            />
          ))}
        </div>
      ) : (
        <NoticeCard
          actionHref={{ label: 'Explore courses', href: '/courses' }}
          description="Complete a course or program to earn your first certificate."
          icon={<Award aria-hidden="true" size={30} />}
          title="No certificates yet"
          variant="empty"
        />
      )}
    </div>
  )
}

export function StudentOfferLettersPage() {
  const query = useQuery({
    queryKey: ['student-offer-letters'],
    queryFn: () => fetchData<StudentOfferLetter[]>('/student/offer-letters'),
  })

  if (query.isPending) {
    return (
      <div aria-label="Loading offer letters" className="space-y-3">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
    )
  }

  if (query.isError) return <LoadFailure message={getApiError(query.error)} />

  return (
    <div className="space-y-6">
      <StudentPageHeader
        description="Preview and download offer letters for internships where you have been selected."
        eyebrow="Internship journey"
        title="My Offer Letters"
      />
      {query.data.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {query.data.map((offerLetter) => (
            <Card className="space-y-4 p-5" key={offerLetter._id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-bold text-brand-ink">
                    {offerLetter.internship?.title ?? 'Internship offer'}
                  </h2>
                  <p className="mt-1 text-sm text-brand-muted">
                    {offerLetter.internship?.company ?? 'TechSprout'} ·{' '}
                    {offerLetter.internship?.category ?? 'Internship'}
                  </p>
                </div>
                <Badge tone={offerLetter.deliveryStatus === 'Sent' ? 'green' : 'orange'}>
                  {offerLetter.deliveryStatus === 'Sent' ? 'Emailed' : 'Available'}
                </Badge>
              </div>
              <dl className="grid gap-2 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-brand-muted">Duration</dt>
                  <dd className="font-medium text-brand-ink">
                    {offerLetter.internship?.duration ?? 'As listed'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-brand-muted">Offer letter ID</dt>
                  <dd className="font-medium text-brand-ink">{offerLetter.offerLetterId}</dd>
                </div>
                <div>
                  <dt className="text-xs text-brand-muted">Issued</dt>
                  <dd className="font-medium text-brand-ink">{formatDate(offerLetter.createdAt)}</dd>
                </div>
              </dl>
              <div className="flex flex-wrap gap-2">
                <a
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-brand-border bg-white px-4 py-2 text-sm font-semibold text-brand-dark hover:border-brand hover:bg-brand-lavender"
                  href={`${api.defaults.baseURL}/offer-letters/${offerLetter._id}/pdf?disposition=inline`}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  <Eye size={15} /> Preview
                </a>
                <a
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark"
                  href={`${api.defaults.baseURL}/offer-letters/${offerLetter._id}/pdf`}
                >
                  <Download size={15} /> Download PDF
                </a>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <NoticeCard
          actionHref={{ label: 'Browse internships', href: '/internships' }}
          description="An offer letter will appear here after an admin selects you for an internship."
          icon={<BriefcaseBusiness aria-hidden="true" size={30} />}
          title="No offer letters yet"
          variant="empty"
        />
      )}
    </div>
  )
}

export function StudentTasksPage() {
  const [now] = useState(() => Date.now())
  const query = useQuery({
    queryKey: ['student-internship-tasks'],
    queryFn: () => fetchData<StudentInternshipTask[]>('/student/internship-tasks'),
  })

  if (query.isPending) {
    return (
      <div aria-label="Loading internship tasks" className="space-y-3">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
    )
  }
  if (query.isError) return <LoadFailure message={getApiError(query.error)} />

  return (
    <div className="space-y-6">
      <StudentPageHeader
        description="Review assignments and download supporting materials shared by your internship team."
        eyebrow="Internship journey"
        title="Internship Tasks"
      />
      {query.data.length ? (
        <div className="space-y-4">
          {query.data.map((task) => (
            <StudentTaskCard
              key={`${task._id}-${task.submission?.submittedAt ?? 'new'}`}
              now={now}
              task={task}
            />
          ))}
        </div>
      ) : (
        <NoticeCard
          description="New tasks will appear here once they are assigned to your selected internship."
          icon={<ClipboardList aria-hidden="true" size={30} />}
          title="No tasks assigned"
          variant="empty"
        />
      )}
    </div>
  )
}

function StudentTaskCard({ task, now }: { task: StudentInternshipTask; now: number }) {
  const queryClient = useQueryClient()
  const [submissionText, setSubmissionText] = useState(task.submission?.submissionText ?? '')
  const [projectUrl, setProjectUrl] = useState(task.submission?.projectUrl ?? '')
  const [attachment, setAttachment] = useState<File | undefined>()
  const submitMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      const response = await api.post(
        `/student/internship-tasks/${task._id}/submission`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } },
      )
      return response.data as { message: string }
    },
    onSuccess: async (response) => {
      toast.success(response.message)
      setAttachment(undefined)
      await queryClient.invalidateQueries({ queryKey: ['student-internship-tasks'] })
    },
    onError: (error) => toast.error(getApiError(error)),
  })

  function submitProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData()
    formData.append('submissionText', submissionText)
    formData.append('projectUrl', projectUrl)
    if (attachment) formData.append('attachment', attachment)
    submitMutation.mutate(formData)
  }

  const deadlinePassed = new Date(task.dueAt).getTime() < now
  const canSubmit =
    task.status === 'Published' &&
    !deadlinePassed &&
    (!task.submission || task.submission.status === 'Needs Changes')
  const reviewTone =
    task.submission?.status === 'Accepted'
      ? 'green'
      : task.submission?.status === 'Rejected'
        ? 'red'
        : task.submission?.status === 'Needs Changes'
          ? 'orange'
          : 'gray'

  return (
    <Card className="space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-bold text-brand-ink">{task.title}</h2>
          <p className="mt-1 text-sm text-brand-muted">
            {task.internship?.title ?? 'Internship'} ·{' '}
            {task.internship?.company ?? 'TechSprout'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone={deadlinePassed ? 'red' : 'orange'}>
            Due {formatDate(task.dueAt)}
          </Badge>
          {task.submission && (
            <Badge tone={reviewTone}>{task.submission.status}</Badge>
          )}
          {task.status === 'Closed' && <Badge tone="gray">Closed</Badge>}
        </div>
      </div>
      <p className="whitespace-pre-wrap text-sm leading-6 text-brand-muted">{task.description}</p>
      {task.instructions && (
        <div className="rounded-xl bg-brand-lavender p-4">
          <h3 className="text-sm font-bold text-brand-ink">Instructions</h3>
          <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-brand-muted">
            {task.instructions}
          </p>
        </div>
      )}
      {task.attachment && (
        <a
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-brand-border bg-white px-4 py-2 text-sm font-semibold text-brand-dark hover:border-brand hover:bg-brand-lavender"
          href={`${api.defaults.baseURL}/internship-tasks/${task._id}/attachment`}
        >
          <Download size={15} /> Download {task.attachment.originalName}
        </a>
      )}
      {task.submission && (
        <div className="space-y-2 rounded-xl border border-brand-border p-4">
          <p className="text-xs text-brand-muted">
            Submitted {formatDate(task.submission.submittedAt)}
          </p>
          <p className="whitespace-pre-wrap text-sm text-brand-ink">
            {task.submission.submissionText}
          </p>
          {task.submission.projectUrl && (
            <a
              className="font-semibold text-brand hover:underline"
              href={task.submission.projectUrl}
              rel="noopener noreferrer"
              target="_blank"
            >
              Open submitted project
            </a>
          )}
          {task.submission.attachment && (
            <a
              className="inline-flex items-center gap-2 font-semibold text-brand hover:underline"
              href={`${api.defaults.baseURL}/internship-submissions/${task.submission._id}/attachment`}
            >
              <Download size={14} /> Download your submitted file
            </a>
          )}
          {task.submission.reviewFeedback && (
            <p className="whitespace-pre-wrap text-sm text-brand-muted">
              Reviewer feedback: {task.submission.reviewFeedback}
            </p>
          )}
        </div>
      )}
      {canSubmit ? (
        <form className="grid gap-3 md:grid-cols-2" onSubmit={submitProject}>
          <label className="space-y-1.5 text-sm font-medium text-brand-ink md:col-span-2">
            <span>{task.submission ? 'Updated project summary' : 'Project summary'}</span>
            <textarea
              className="min-h-24 w-full rounded-lg border border-brand-border px-3 py-2"
              maxLength={4000}
              onChange={(event) => setSubmissionText(event.target.value)}
              required
              value={submissionText}
            />
          </label>
          <label className="space-y-1.5 text-sm font-medium text-brand-ink">
            <span>Project URL (optional)</span>
            <input
              className="min-h-10 w-full rounded-lg border border-brand-border px-3"
              onChange={(event) => setProjectUrl(event.target.value)}
              type="url"
              value={projectUrl}
            />
          </label>
          <label className="space-y-1.5 text-sm font-medium text-brand-ink">
            <span>Project file (optional PDF or ZIP, max 15 MB)</span>
            <input
              accept="application/pdf,application/zip,.pdf,.zip"
              className="block w-full text-sm"
              onChange={(event) => setAttachment(event.target.files?.[0])}
              type="file"
            />
          </label>
          <div className="md:col-span-2">
            <Button disabled={submitMutation.isPending} type="submit">
              {submitMutation.isPending
                ? 'Submitting…'
                : task.submission
                  ? 'Resubmit project'
                  : 'Submit project'}
            </Button>
          </div>
        </form>
      ) : !task.submission && deadlinePassed ? (
        <p className="text-sm font-medium text-red-700">The deadline has passed; submissions are closed.</p>
      ) : null}
    </Card>
  )
}

export function StudentEvaluationsPage() {
  const query = useQuery({
    queryKey: ['student-internship-evaluations'],
    queryFn: () => fetchData<StudentInternshipEvaluation[]>('/student/internship-evaluations'),
  })

  if (query.isPending) {
    return (
      <div aria-label="Loading internship evaluations" className="space-y-3">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
    )
  }
  if (query.isError) return <LoadFailure message={getApiError(query.error)} />

  return (
    <div className="space-y-6">
      <StudentPageHeader
        description="Review your internship feedback, performance score, and any manually assigned cohort rank."
        eyebrow="Internship journey"
        title="Evaluations & Rankings"
      />
      {query.data.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {query.data.map((evaluation) => (
            <Card className="space-y-4 p-5" key={evaluation._id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-bold text-brand-ink">
                    {evaluation.internship?.title ?? 'Internship evaluation'}
                  </h2>
                  <p className="mt-1 text-sm text-brand-muted">
                    {evaluation.internship?.company ?? 'TechSprout'} ·{' '}
                    {formatDate(evaluation.evaluatedAt)}
                  </p>
                </div>
                {evaluation.rank && <Badge tone="green">Top {evaluation.rank}</Badge>}
              </div>
              <div className="rounded-xl bg-brand-lavender p-4">
                <p className="text-sm text-brand-muted">Overall score</p>
                <p className="mt-1 text-2xl font-bold text-brand-ink">{evaluation.score}/100</p>
              </div>
              <dl className="grid grid-cols-2 gap-3 text-sm">
                {(
                  [
                    ['Work quality', evaluation.criteria.quality],
                    ['Timeliness', evaluation.criteria.timeliness],
                    ['Communication', evaluation.criteria.communication],
                    ['Initiative', evaluation.criteria.initiative],
                  ] as const
                ).map(([label, score]) => (
                  <div key={label}>
                    <dt className="text-xs text-brand-muted">{label}</dt>
                    <dd className="font-semibold text-brand-ink">{score}/10</dd>
                  </div>
                ))}
              </dl>
              {evaluation.feedback && (
                <p className="whitespace-pre-wrap text-sm leading-6 text-brand-muted">
                  {evaluation.feedback}
                </p>
              )}
            </Card>
          ))}
        </div>
      ) : (
        <NoticeCard
          description="Your evaluation will appear here after an administrator reviews your internship performance."
          icon={<Award aria-hidden="true" size={30} />}
          title="No evaluations yet"
          variant="empty"
        />
      )}
    </div>
  )
}

const optionalHttpUrl = z
  .string()
  .max(2048)
  .refine((value) => {
    if (!value) return true
    try {
      return ['https:', 'http:'].includes(new URL(value).protocol)
    } catch {
      return false
    }
  }, 'Enter a valid HTTP or HTTPS URL.')
const resumeUrlSchema = z
  .string()
  .max(2048)
  .refine(
    (value) =>
      !value ||
      /^\/uploads\/[a-zA-Z0-9._-]+$/.test(value) ||
      (() => {
        try {
          return ['https:', 'http:'].includes(new URL(value).protocol)
        } catch {
          return false
        }
      })(),
    'Enter a valid resume URL.',
  )

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name.').max(120),
  phone: z
    .string()
    .trim()
    .max(40)
    .refine(
      (value) => !value || /^\+?[1-9]\d{7,14}$/.test(value.replace(/[\s()-]/g, '')),
      'Enter a valid phone number.',
    ),
  bio: z.string().trim().max(2000),
  skillsText: z
    .string()
    .max(2000)
    .refine((value) => {
      const skills = [
        ...new Set(
          value
            .split(',')
            .map((skill) => skill.trim())
            .filter(Boolean),
        ),
      ]
      return skills.length <= 30 && skills.every((skill) => skill.length <= 60)
    }, 'Use at most 30 skills, with no more than 60 characters each.'),
  resumeUrl: resumeUrlSchema,
  avatar: resumeUrlSchema,
  dateOfBirth: z.string().refine((value) => {
    if (!value) return true
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
    const date = new Date(value)
    return (
      !Number.isNaN(date.getTime()) &&
      date.toISOString().slice(0, 10) === value &&
      date.getTime() <= Date.now()
    )
  }, 'Enter a valid date that is not in the future.'),
  gender: z.enum(['', 'Female', 'Male', 'Non-binary', 'Prefer not to say']),
  collegeName: z.string().max(160),
  degree: z.string().max(120),
  specialization: z.string().max(120),
  educationYear: z.string().max(60),
  currentSemester: z.string().max(40),
  preferredInternshipDomain: z.string().max(120),
  experienceLevel: z.enum(['', 'Fresher', 'Experienced']),
  linkedInUrl: optionalHttpUrl,
  githubUrl: optionalHttpUrl,
  portfolioUrl: optionalHttpUrl,
  currentCity: z.string().max(120),
  state: z.string().max(120),
})
const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password.'),
    newPassword: z.string().min(8, 'Use at least 8 characters.').max(72),
    confirmPassword: z.string(),
  })
  .refine((value) => value.newPassword === value.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  })

export function StudentProfilePage() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null)
  const { updateUser, logout, user } = useAuth()
  const profileQuery = useQuery({
    queryKey: ['student-profile'],
    queryFn: () => fetchData<AuthUser>('/student/profile'),
  })
  const profileForm = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: '',
      phone: '',
      bio: '',
      skillsText: '',
      resumeUrl: '',
      avatar: '',
      dateOfBirth: '',
      gender: '',
      collegeName: '',
      degree: '',
      specialization: '',
      educationYear: '',
      currentSemester: '',
      preferredInternshipDomain: '',
      experienceLevel: '',
      linkedInUrl: '',
      githubUrl: '',
      portfolioUrl: '',
      currentCity: '',
      state: '',
    },
  })
  const currentResumeUrl = useWatch({ control: profileForm.control, name: 'resumeUrl' })
  const avatarUrl = useWatch({ control: profileForm.control, name: 'avatar' })
  const passwordForm = useForm<z.infer<typeof passwordChangeSchema>>({
    resolver: zodResolver(passwordChangeSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  })

  useEffect(() => {
    if (!profileQuery.data) return
    profileForm.reset({
      name: profileQuery.data.name,
      phone: profileQuery.data.phone ?? '',
      bio: profileQuery.data.bio ?? '',
      skillsText: profileQuery.data.skills.join(', '),
      resumeUrl: profileQuery.data.resumeUrl ?? '',
      avatar: profileQuery.data.avatar ?? '',
      dateOfBirth: profileQuery.data.dateOfBirth?.slice(0, 10) ?? '',
      gender: profileQuery.data.gender ?? '',
      collegeName: profileQuery.data.collegeName ?? '',
      degree: profileQuery.data.degree ?? '',
      specialization: profileQuery.data.specialization ?? '',
      educationYear: profileQuery.data.educationYear ?? '',
      currentSemester: profileQuery.data.currentSemester ?? '',
      preferredInternshipDomain: profileQuery.data.preferredInternshipDomain ?? '',
      experienceLevel: profileQuery.data.experienceLevel ?? '',
      linkedInUrl: profileQuery.data.linkedInUrl ?? '',
      githubUrl: profileQuery.data.githubUrl ?? '',
      portfolioUrl: profileQuery.data.portfolioUrl ?? '',
      currentCity: profileQuery.data.currentCity ?? '',
      state: profileQuery.data.state ?? '',
    })
  }, [profileQuery.data, profileForm])

  const saveProfile = useMutation({
    mutationFn: (values: z.infer<typeof profileSchema>) => {
      const skills = [
        ...new Set(
          values.skillsText
            .split(',')
            .map((skill) => skill.trim())
            .filter(Boolean),
        ),
      ]
      return updateData<AuthUser>('/student/profile', {
        ...values,
        skills,
        skillsText: undefined,
      })
    },
    onSuccess: async (response) => {
      updateUser(response.data)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['student-profile'] }),
        queryClient.invalidateQueries({ queryKey: ['student-dashboard'] }),
      ])
      toast.success(response.message)
      const internshipId = searchParams.get('internshipId')
      if (response.data.internshipApplicationEligible && internshipId) {
        navigate(`/internships/${encodeURIComponent(internshipId)}?apply=1`)
      }
    },
    onError: (error) => toast.error(getApiError(error)),
  })
  const uploadResume = useMutation({
    mutationFn: (file: File) => uploadFile('resume', file),
    onSuccess: async (uploaded) => {
      const resumeUrl = uploaded.url
      profileForm.setValue('resumeUrl', resumeUrl)
      await saveProfile.mutateAsync({ ...profileForm.getValues(), resumeUrl })
      toast.success('Resume uploaded.')
    },
    onError: (error) => toast.error(getApiError(error)),
  })
  const uploadAvatar = useMutation({
    mutationFn: (file: File) => uploadFile('image', file),
    onSuccess: async (uploaded) => {
      const avatar = uploaded.url
      profileForm.setValue('avatar', avatar)
      if (uploaded.user) {
        updateUser(uploaded.user)
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['student-profile'] }),
          queryClient.invalidateQueries({ queryKey: ['student-dashboard'] }),
        ])
      } else {
        await saveProfile.mutateAsync({ ...profileForm.getValues(), avatar })
      }
      toast.success('Profile photo updated.')
    },
    onError: (error) => toast.error(getApiError(error)),
  })
  const resendVerification = useMutation({
    mutationFn: () =>
      submitData('/auth/resend-email-verification', { email: user?.email ?? '' }),
    onSuccess: (response) => {
      toast.success(response.message)
      navigate(`/verify-email?email=${encodeURIComponent(user?.email ?? '')}`)
    },
    onError: (error) => toast.error(getApiError(error)),
  })
  const savePassword = useMutation({
    mutationFn: (values: z.infer<typeof passwordChangeSchema>) =>
      updateData<null>('/student/profile/password', {
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      }),
    onSuccess: async (response) => {
      toast.success(response.message)
      try {
        await logout()
      } catch {
        toast.error('Password changed, but the server sign-out could not be confirmed.')
      }
      navigate('/login', { replace: true })
    },
    onError: (error) => toast.error(getApiError(error)),
  })

  return (
    <div className="space-y-6">
      <StudentPageHeader
        description="Update your contact details and career profile."
        eyebrow="Account settings"
        title="My Profile"
      />
      {profileQuery.isPending ? (
        <div aria-label="Loading profile" className="space-y-4">
          <Skeleton className="h-72" />
          <Skeleton className="h-52" />
        </div>
      ) : profileQuery.isError ? (
        <LoadFailure message={getApiError(profileQuery.error)} />
      ) : (
        <>
          <Card className="p-5 sm:p-7">
            <div className="mb-6 rounded-xl bg-brand-lavender p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="font-semibold text-brand-ink">Profile completion</p>
                <span className="text-sm font-bold text-brand">
                  {profileQuery.data.profileCompletionPercentage}%
                </span>
              </div>
              <div
                aria-label={`Profile ${profileQuery.data.profileCompletionPercentage}% complete`}
                aria-valuemax={100}
                aria-valuemin={0}
                aria-valuenow={profileQuery.data.profileCompletionPercentage}
                className="mt-2 h-2 overflow-hidden rounded-full bg-white"
                role="progressbar"
              >
                <span
                  className="block h-full rounded-full bg-brand"
                  style={{ width: `${profileQuery.data.profileCompletionPercentage}%` }}
                />
              </div>
              <p className="mt-2 text-sm text-brand-muted">
                {profileQuery.data.internshipApplicationEligible
                  ? 'You can apply for internships now. Keep your profile updated.'
                  : 'Complete more than 85% of your profile and verify your email to apply for internships.'}
              </p>
              {!profileQuery.data.emailVerified && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-amber-800">
                    Verify your email before applying for internships.
                  </p>
                  <Button
                    disabled={resendVerification.isPending}
                    onClick={() => resendVerification.mutate()}
                    type="button"
                    variant="secondary"
                  >
                    {resendVerification.isPending ? 'Sending…' : 'Resend verification'}
                  </Button>
                </div>
              )}
            </div>
            <div className="mb-6 flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-violet-100 text-brand">
                <UserRound aria-hidden="true" size={21} />
              </span>
              <div>
                <h2 className="font-bold text-brand-ink">Personal information</h2>
                <p className="text-sm text-brand-muted">{profileQuery.data.email}</p>
              </div>
            </div>
            <form
              className="grid gap-4 sm:grid-cols-2"
              noValidate
              onSubmit={profileForm.handleSubmit((values) => saveProfile.mutate(values))}
            >
              <Input
                autoComplete="name"
                error={profileForm.formState.errors.name?.message}
                label="Full name *"
                {...profileForm.register('name')}
              />
              <div>
                <Input label="Email address" readOnly value={profileQuery.data.email} />
                <p className="mt-1 text-xs text-brand-muted">
                  {profileQuery.data.emailVerified ? 'Verified' : 'Not verified'}
                </p>
              </div>
              <Input
                autoComplete="tel"
                error={profileForm.formState.errors.phone?.message}
                label="Mobile number *"
                placeholder="+919876543210"
                {...profileForm.register('phone')}
              />
              <Input
                error={profileForm.formState.errors.dateOfBirth?.message}
                label="Date of birth *"
                type="date"
                {...profileForm.register('dateOfBirth')}
              />
              <label className="block space-y-1.5 text-sm font-medium text-brand-ink">
                <span>Gender (optional)</span>
                <select
                  className="min-h-11 w-full rounded-lg border border-brand-border bg-white px-3 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
                  {...profileForm.register('gender')}
                >
                  <option value="">Prefer not to say</option>
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Non-binary">Non-binary</option>
                  <option value="Prefer not to say">Prefer not to say</option>
                </select>
              </label>
              <Input
                error={profileForm.formState.errors.collegeName?.message}
                label="College / university *"
                {...profileForm.register('collegeName')}
              />
              <Input
                error={profileForm.formState.errors.degree?.message}
                label="Degree / course *"
                {...profileForm.register('degree')}
              />
              <Input
                error={profileForm.formState.errors.specialization?.message}
                label="Branch / specialization *"
                {...profileForm.register('specialization')}
              />
              <Input
                error={profileForm.formState.errors.educationYear?.message}
                label="Current year / passing year *"
                {...profileForm.register('educationYear')}
              />
              <Input
                label="Current semester (optional)"
                {...profileForm.register('currentSemester')}
              />
              <Input
                error={profileForm.formState.errors.preferredInternshipDomain?.message}
                label="Preferred internship domain *"
                placeholder="e.g. Frontend development"
                {...profileForm.register('preferredInternshipDomain')}
              />
              <label className="block space-y-1.5 text-sm font-medium text-brand-ink">
                <span>Experience level *</span>
                <select
                  className="min-h-11 w-full rounded-lg border border-brand-border bg-white px-3 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
                  {...profileForm.register('experienceLevel')}
                >
                  <option value="">Choose experience level</option>
                  <option value="Fresher">Fresher</option>
                  <option value="Experienced">Experienced</option>
                </select>
              </label>
              <Input
                error={profileForm.formState.errors.linkedInUrl?.message}
                label="LinkedIn profile URL *"
                placeholder="https://www.linkedin.com/in/..."
                type="url"
                {...profileForm.register('linkedInUrl')}
              />
              <Input
                error={profileForm.formState.errors.githubUrl?.message}
                label="GitHub profile URL *"
                placeholder="https://github.com/..."
                type="url"
                {...profileForm.register('githubUrl')}
              />
              <Input
                error={profileForm.formState.errors.portfolioUrl?.message}
                label="Portfolio URL (optional)"
                placeholder="https://..."
                type="url"
                {...profileForm.register('portfolioUrl')}
              />
              <Input
                error={profileForm.formState.errors.currentCity?.message}
                label="Current city *"
                {...profileForm.register('currentCity')}
              />
              <Input
                error={profileForm.formState.errors.state?.message}
                label="State *"
                {...profileForm.register('state')}
              />
              <div className="space-y-1.5 text-sm sm:col-span-2">
                <p className="font-medium text-brand-ink">Current resume PDF *</p>
                {currentResumeUrl ? (
                  <a
                    className="font-semibold text-brand hover:underline"
                    href={getAssetUrl(currentResumeUrl)}
                    rel="noreferrer"
                    target="_blank"
                  >
                    View uploaded resume
                  </a>
                ) : (
                  <p className="text-brand-muted">Upload a PDF resume to complete your profile.</p>
                )}
              </div>
              <label className="block space-y-1.5 text-sm font-medium text-brand-ink sm:col-span-2">
                <span>Skills (comma separated) *</span>
                <input
                  className="min-h-11 w-full rounded-lg border border-brand-border bg-white px-3.5 py-2.5 font-normal outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                  placeholder="React, TypeScript, UI design"
                  {...profileForm.register('skillsText')}
                />
                {profileForm.formState.errors.skillsText?.message && (
                  <span className="block text-xs text-brand-danger">
                    {profileForm.formState.errors.skillsText.message}
                  </span>
                )}
              </label>
              <label className="block space-y-1.5 text-sm font-medium text-brand-ink sm:col-span-2">
                <span>Bio</span>
                <textarea
                  className="min-h-28 w-full rounded-lg border border-brand-border bg-white px-3.5 py-2.5 font-normal outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                  placeholder="Tell us about your goals and experience."
                  {...profileForm.register('bio')}
                />
                {profileForm.formState.errors.bio?.message && (
                  <span className="block text-xs text-brand-danger">
                    {profileForm.formState.errors.bio.message}
                  </span>
                )}
              </label>
              <label className="block space-y-1.5 text-sm font-medium text-brand-ink sm:col-span-2">
                <span>Upload resume PDF * (maximum 5 MB)</span>
                <input
                  accept="application/pdf"
                  className="block min-h-11 w-full rounded-lg border border-brand-border bg-white px-3 py-2 text-sm"
                  disabled={uploadResume.isPending}
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    if (!file) return
                    if (file.type !== 'application/pdf') {
                      toast.error('Please select a PDF resume.')
                      return
                    }
                    if (file.size > 5 * 1024 * 1024) {
                      toast.error('Resume must be 5 MB or smaller.')
                      return
                    }
                    uploadResume.mutate(file)
                  }}
                  type="file"
                />
              </label>
              <label className="block space-y-1.5 text-sm font-medium text-brand-ink sm:col-span-2">
                <span>Profile photo (optional)</span>
                <div className="flex items-center gap-3 rounded-lg border border-brand-border p-3">
                  {avatarUrl && failedAvatarUrl !== avatarUrl ? (
                    <img
                      alt={`${profileQuery.data?.name ?? 'Your'} profile`}
                      className="h-14 w-14 rounded-full object-cover"
                      onError={() => setFailedAvatarUrl(avatarUrl)}
                      src={getAssetUrl(avatarUrl)}
                    />
                  ) : (
                    <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-violet-100 text-brand">
                      <UserRound size={23} />
                    </span>
                  )}
                  <span className="text-sm text-brand-muted">
                    {avatarUrl && failedAvatarUrl === avatarUrl
                      ? 'The saved photo could not be loaded.'
                      : avatarUrl
                        ? 'Current profile photo'
                        : 'No profile photo uploaded yet.'}
                  </span>
                </div>
                <input
                  accept="image/jpeg,image/png,image/webp"
                  className="block min-h-11 w-full rounded-lg border border-brand-border bg-white px-3 py-2 text-sm"
                  disabled={uploadAvatar.isPending}
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    if (!file) return
                    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
                      toast.error('Choose a JPG, PNG, or WebP image.')
                      return
                    }
                    if (file.size > 5 * 1024 * 1024) {
                      toast.error('Image must be 5 MB or smaller.')
                      return
                    }
                    uploadAvatar.mutate(file)
                  }}
                  type="file"
                />
              </label>
              <Input
                error={profileForm.formState.errors.avatar?.message}
                label="Profile photo URL (optional)"
                placeholder="Uploaded photo URL"
                {...profileForm.register('avatar')}
              />
              <div className="sm:col-span-2">
                <Button disabled={saveProfile.isPending} type="submit">
                  {saveProfile.isPending ? 'Saving profile…' : 'Save Profile'}
                </Button>
              </div>
            </form>
          </Card>

          <Card className="p-5 sm:p-7">
            <div className="mb-5">
              <h2 className="font-bold text-brand-ink">Change password</h2>
              <p className="mt-1 text-sm text-brand-muted">
                Changing your password signs out this account on all devices.
              </p>
            </div>
            <form
              className="grid gap-4 sm:grid-cols-2"
              noValidate
              onSubmit={passwordForm.handleSubmit((values) => savePassword.mutate(values))}
            >
              <Input
                autoComplete="current-password"
                error={passwordForm.formState.errors.currentPassword?.message}
                label="Current password"
                type="password"
                {...passwordForm.register('currentPassword')}
              />
              <div className="hidden sm:block" />
              <Input
                autoComplete="new-password"
                error={passwordForm.formState.errors.newPassword?.message}
                label="New password"
                type="password"
                {...passwordForm.register('newPassword')}
              />
              <Input
                autoComplete="new-password"
                error={passwordForm.formState.errors.confirmPassword?.message}
                label="Confirm new password"
                type="password"
                {...passwordForm.register('confirmPassword')}
              />
              <div className="sm:col-span-2">
                <Button disabled={savePassword.isPending} type="submit" variant="secondary">
                  {savePassword.isPending ? 'Updating…' : 'Update Password'}
                </Button>
              </div>
            </form>
          </Card>
        </>
      )}
    </div>
  )
}
