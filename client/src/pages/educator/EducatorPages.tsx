import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BookOpen, CalendarDays, CircleAlert, IndianRupee, Plus, Search, Users } from 'lucide-react'
import toast from 'react-hot-toast'
import { Badge, Button, Input, Modal, Table, type TableColumn } from '../../components/ui'
import {
  Card,
  CardSkeleton,
  DashboardCard as UnifiedDashboardCard,
  NoticeCard,
  StatCard as UnifiedStatCard,
} from '../../components/cards'
import { useAuth } from '../../context/useAuth'
import {
  deleteData,
  fetchData,
  fetchPage,
  getApiError,
  submitData,
  updateData,
  type PageData,
} from '../../services/publicApi'

type EducatorRow = Record<string, unknown> & { _id: string; status?: string }
type Resource = 'courses' | 'workshops' | 'quizzes'
type Field = {
  key: string
  label: string
  type?: 'text' | 'textarea' | 'number' | 'datetime-local' | 'select' | 'json'
  options?: string[]
  required?: boolean
  hint?: string
}

const resourceConfig: Record<
  Resource,
  {
    title: string
    description: string
    statuses: string[]
    sortFields: Array<{ value: string; label: string }>
    fields: Field[]
    columns: Array<{ key: string; label: string }>
  }
> = {
  courses: {
    title: 'My Courses',
    description: 'Build learning experiences and submit courses for platform review.',
    statuses: ['Draft', 'Pending', 'Active'],
    sortFields: [
      { value: 'updatedAt', label: 'Recently updated' },
      { value: 'title', label: 'Title' },
      { value: 'status', label: 'Status' },
    ],
    fields: [
      { key: 'title', label: 'Course title', required: true },
      { key: 'description', label: 'Description', type: 'textarea', required: true },
      { key: 'category', label: 'Category', required: true },
      { key: 'level', label: 'Level', type: 'select', options: ['Beginner', 'Intermediate', 'Expert'], required: true },
      { key: 'price', label: 'Price (INR)', type: 'number', required: true },
      { key: 'thumbnail', label: 'Thumbnail URL' },
      { key: 'modules', label: 'Modules and lessons (JSON)', type: 'json', hint: 'Use [{"title":"Module 1","lessons":[{"title":"Lesson 1","videoUrl":"","duration":"10 min"}]}].' },
      { key: 'status', label: 'Status', type: 'select', options: ['Draft', 'Pending'], required: true },
    ],
    columns: [
      { key: 'title', label: 'Course' },
      { key: 'category', label: 'Category' },
      { key: 'studentsCount', label: 'Students' },
      { key: 'price', label: 'Price' },
      { key: 'status', label: 'Status' },
    ],
  },
  workshops: {
    title: 'Workshops',
    description: 'Create and manage the live sessions and events you host.',
    statuses: ['Draft', 'Upcoming', 'Open', 'Closed'],
    sortFields: [
      { value: 'date', label: 'Event date' },
      { value: 'title', label: 'Title' },
      { value: 'status', label: 'Status' },
    ],
    fields: [
      { key: 'title', label: 'Workshop title', required: true },
      { key: 'type', label: 'Event type', type: 'select', options: ['Live Workshop', 'Webinar', 'Hackathon'], required: true },
      { key: 'description', label: 'Description', type: 'textarea', required: true },
      { key: 'date', label: 'Date and time', type: 'datetime-local', required: true },
      { key: 'time', label: 'Display time', required: true },
      { key: 'mode', label: 'Mode', type: 'select', options: ['Online', 'In-person', 'Hybrid'], required: true },
      { key: 'venue', label: 'Venue' },
      { key: 'link', label: 'Meeting link' },
      { key: 'capacity', label: 'Capacity', type: 'number', required: true },
      { key: 'banner', label: 'Banner URL' },
      { key: 'status', label: 'Status', type: 'select', options: ['Draft', 'Upcoming', 'Open', 'Closed'], required: true },
    ],
    columns: [
      { key: 'title', label: 'Workshop' },
      { key: 'type', label: 'Type' },
      { key: 'date', label: 'Date' },
      { key: 'capacity', label: 'Capacity' },
      { key: 'status', label: 'Status' },
    ],
  },
  quizzes: {
    title: 'My Quizzes',
    description: 'Create course quizzes, keep them as drafts, or publish them for learners.',
    statuses: ['Draft', 'Published'],
    sortFields: [
      { value: 'updatedAt', label: 'Recently updated' },
      { value: 'name', label: 'Name' },
      { value: 'status', label: 'Status' },
    ],
    fields: [
      { key: 'name', label: 'Quiz name', required: true },
      { key: 'course', label: 'Course ID (optional)', hint: 'Leave blank for a general quiz. Only your courses can be linked.' },
      { key: 'timeLimit', label: 'Time limit (minutes)', type: 'number', required: true },
      { key: 'maxAttempts', label: 'Maximum attempts (0 = unlimited)', type: 'number', required: true },
      { key: 'questions', label: 'Questions (JSON)', type: 'json', required: true, hint: 'Each question needs text, four options, correctIndex (0-3), and explanation.' },
      { key: 'status', label: 'Status', type: 'select', options: ['Draft', 'Published'], required: true },
    ],
    columns: [
      { key: 'name', label: 'Quiz' },
      { key: 'course', label: 'Course' },
      { key: 'questions', label: 'Questions' },
      { key: 'timeLimit', label: 'Time limit' },
      { key: 'status', label: 'Status' },
    ],
  },
}

function statusTone(value: string): 'green' | 'blue' | 'orange' | 'red' | 'gray' {
  if (['Active', 'Open', 'Published'].includes(value)) return 'green'
  if (['Upcoming', 'Pending'].includes(value)) return 'blue'
  if (value === 'Draft') return 'orange'
  if (value === 'Closed') return 'red'
  return 'gray'
}

function displayDate(value: unknown) {
  if (!value) return '—'
  const date = new Date(String(value))
  return Number.isNaN(date.getTime())
    ? String(value)
    : new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

function initialValues(fields: Field[], row?: EducatorRow) {
  return Object.fromEntries(
    fields.map((field) => {
      let value = row?.[field.key]
      if (field.key === 'status' && value === 'Active') value = 'Pending'
      if (field.type === 'json') value = JSON.stringify(value ?? (field.key === 'modules' || field.key === 'questions' ? [] : {}), null, 2)
      else if (field.type === 'datetime-local' && value) {
        const date = new Date(String(value))
        value = Number.isNaN(date.getTime())
          ? ''
          : `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}T${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
      }
      if (value === undefined || value === null) {
        value =
          field.key === 'status'
            ? field.options?.[0] ?? ''
            : field.type === 'number'
              ? field.key === 'timeLimit'
                ? 30
                : field.key === 'capacity'
                  ? 100
                  : 0
              : ''
      }
      return [field.key, String(value)]
    }),
  )
}

function toPayload(fields: Field[], values: Record<string, string>) {
  const payload: Record<string, unknown> = {}
  for (const field of fields) {
    const value = values[field.key] ?? ''
    if (field.type === 'json') payload[field.key] = JSON.parse(value || '[]') as unknown
    else if (field.type === 'number') payload[field.key] = Number(value)
    else if (field.type === 'datetime-local') payload[field.key] = value ? new Date(value).toISOString() : ''
    else if (field.key === 'course' && !value.trim()) continue
    else payload[field.key] = value
  }
  return payload
}

function ResourceForm({
  config,
  row,
  pending,
  onClose,
  onSave,
}: {
  config: (typeof resourceConfig)[Resource]
  row?: EducatorRow
  pending: boolean
  onClose: () => void
  onSave: (payload: Record<string, unknown>) => void
}) {
  const [values, setValues] = useState<Record<string, string>>(() => initialValues(config.fields, row))
  const [error, setError] = useState('')
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    try {
      onSave(toPayload(config.fields, values))
    } catch (caught) {
      setError(caught instanceof Error ? `Check the JSON fields: ${caught.message}` : 'Check the form fields.')
    }
  }

  return (
    <form className="max-h-[72vh] space-y-4 overflow-y-auto pr-1" onSubmit={submit}>
      {config.fields.map((field) => (
        <label className="block space-y-1.5 text-sm font-medium text-brand-ink" key={field.key}>
          <span>{field.label}{field.required && <span className="ml-1 text-brand-danger">*</span>}</span>
          {field.type === 'select' ? (
            <select
              className="min-h-11 w-full rounded-lg border border-brand-border bg-white px-3 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
              onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))}
              required={field.required}
              value={values[field.key] ?? ''}
            >
              <option value="">Select…</option>
              {field.options?.map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
          ) : field.type === 'textarea' || field.type === 'json' ? (
            <textarea
              aria-label={field.label}
              className="min-h-28 w-full rounded-lg border border-brand-border px-3 py-2 font-mono text-xs focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
              onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))}
              required={field.required}
              value={values[field.key] ?? ''}
            />
          ) : (
            <input
              className="min-h-11 w-full rounded-lg border border-brand-border px-3 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
              onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))}
              required={field.required}
              min={field.type === 'number' && field.key === 'capacity' ? 1 : undefined}
              type={field.type ?? 'text'}
              value={values[field.key] ?? ''}
            />
          )}
          {field.hint && <span className="block text-xs font-normal text-brand-muted">{field.hint}</span>}
        </label>
      ))}
      {error && <p className="text-sm text-brand-danger" role="alert">{error}</p>}
      <div className="sticky bottom-0 flex justify-end gap-2 border-t border-brand-border bg-white pt-4">
        <Button onClick={onClose} type="button" variant="secondary">Cancel</Button>
        <Button disabled={pending} type="submit">{pending ? 'Saving…' : row ? 'Save changes' : 'Create'}</Button>
      </div>
    </form>
  )
}

export function EducatorResourcePage({ resource }: { resource: Resource }) {
  const config = resourceConfig[resource]
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [sortBy, setSortBy] = useState(config.sortFields[0].value)
  const [order, setOrder] = useState<'asc' | 'desc'>('desc')
  const [editorRow, setEditorRow] = useState<EducatorRow | null | undefined>(undefined)
  const [editorOpen, setEditorOpen] = useState(false)

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setPage(1)
      setSearchQuery(search.trim())
    }, 300)
    return () => window.clearTimeout(timeout)
  }, [search])

  const listQuery = useQuery({
    queryKey: ['educator-resource', resource, page, searchQuery, status, sortBy, order],
    queryFn: () =>
      fetchPage<EducatorRow>(`/educator/${resource}`, {
        page,
        limit: 10,
        search: searchQuery || undefined,
        status: status === 'all' ? undefined : status,
        sortBy,
        order,
      }),
  })
  const saveMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      editorRow?._id
        ? updateData(`/educator/${resource}/${editorRow._id}`, payload)
        : submitData(`/educator/${resource}`, payload),
    onSuccess: (result) => {
      toast.success(result.message)
      setEditorOpen(false)
      void queryClient.invalidateQueries({ queryKey: ['educator-resource', resource] })
      void queryClient.invalidateQueries({ queryKey: ['educator-dashboard'] })
    },
    onError: (error) => toast.error(getApiError(error)),
  })
  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteData(`/educator/${resource}/${id}`),
    onSuccess: (result) => {
      toast.success(result.message)
      void queryClient.invalidateQueries({ queryKey: ['educator-resource', resource] })
      void queryClient.invalidateQueries({ queryKey: ['educator-dashboard'] })
    },
    onError: (error) => toast.error(getApiError(error)),
  })
  const columns = useMemo<TableColumn<EducatorRow>[]>(() => [
    ...config.columns.map((column) => ({
      key: column.key,
      header: column.label,
      render: (row: EducatorRow) => {
        const value = row[column.key]
        if (column.key === 'status') return <Badge tone={statusTone(String(value ?? ''))}>{String(value ?? '—')}</Badge>
        if (column.key === 'date') return displayDate(value)
        if (column.key === 'price') return Number(value) === 0 ? 'Free' : `₹${Number(value).toLocaleString('en-IN')}`
        if (column.key === 'questions') return Array.isArray(value) ? value.length : '—'
        if (column.key === 'course' && value && typeof value === 'object') return String((value as { title?: string }).title ?? 'Linked course')
        return String(value ?? '—')
      },
    })),
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div className="flex items-center gap-2">
          <Button className="min-h-8 px-2.5 text-xs" onClick={() => { setEditorRow(row); setEditorOpen(true) }} variant="secondary">Edit</Button>
          <Button
            className="min-h-8 px-2.5 text-xs"
            disabled={deleteMutation.isPending}
            onClick={() => {
              if (window.confirm(`Delete "${String(row.title ?? row.name)}"?`)) deleteMutation.mutate(row._id)
            }}
            variant="danger"
          >
            Delete
          </Button>
        </div>
      ),
    },
  ], [config.columns, deleteMutation])
  const result = listQuery.data as PageData<EducatorRow> | undefined

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">Educator Studio</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-brand-ink sm:text-3xl">{config.title}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-brand-muted">{config.description}</p>
        </div>
        <Button onClick={() => { setEditorRow(null); setEditorOpen(true) }}><Plus size={16} /> Create</Button>
      </header>

      {resource === 'courses' && (
        <NoticeCard
          description="New courses submitted as Pending are reviewed by the platform team before learners can enroll."
          title="Course review process"
          variant="info"
        />
      )}
      <Card className="p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search {config.title}</span>
            <Search aria-hidden="true" className="absolute left-3 top-3 text-brand-muted" size={17} />
            <input
              className="min-h-11 w-full rounded-lg border border-brand-border pl-10 pr-3 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
              onChange={(event) => setSearch(event.target.value)}
              placeholder={`Search ${config.title.toLowerCase()}…`}
              value={search}
            />
          </label>
          <label className="text-xs font-semibold text-brand-muted">
            Status
            <select className="mt-1 block min-h-11 w-full rounded-lg border border-brand-border bg-white px-3 text-sm text-brand-ink" onChange={(event) => { setStatus(event.target.value); setPage(1) }} value={status}>
              <option value="all">All statuses</option>
              {config.statuses.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="text-xs font-semibold text-brand-muted">
            Sort by
            <select className="mt-1 block min-h-11 w-full rounded-lg border border-brand-border bg-white px-3 text-sm text-brand-ink" onChange={(event) => setSortBy(event.target.value)} value={sortBy}>
              {config.sortFields.map((field) => <option key={field.value} value={field.value}>{field.label}</option>)}
            </select>
          </label>
          <Button onClick={() => setOrder((current) => current === 'asc' ? 'desc' : 'asc')} variant="secondary">Order: {order === 'asc' ? 'Ascending' : 'Descending'}</Button>
        </div>
      </Card>

      {listQuery.isLoading ? (
        <div aria-label="Loading educator records" className="space-y-3">
          <CardSkeleton variant="dashboard" />
          <CardSkeleton className="min-h-64" variant="dashboard" />
        </div>
      ) : listQuery.isError ? (
        <NoticeCard
          action={{ label: 'Try again', onClick: () => void listQuery.refetch() }}
          description={`${getApiError(listQuery.error)} Try again to reload your records.`}
          icon={<CircleAlert aria-hidden="true" size={18} />}
          title="Unable to load your records"
          variant="error"
        />
      ) : (
        <>
          <Card className="overflow-hidden p-3 sm:p-5">
            <Table columns={columns} emptyMessage={`No ${config.title.toLowerCase()} match those filters.`} rowKey="_id" rows={result?.data ?? []} />
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-brand-muted">{result?.meta.total ?? 0} records · page {page} of {Math.max(result?.meta.pages ?? 1, 1)}</p>
              <div className="flex gap-2">
                <Button disabled={page <= 1} onClick={() => setPage((current) => current - 1)} variant="secondary">Previous</Button>
                <Button disabled={page >= (result?.meta.pages ?? 1)} onClick={() => setPage((current) => current + 1)} variant="secondary">Next</Button>
              </div>
            </div>
          </Card>
        </>
      )}
      <Modal onClose={() => setEditorOpen(false)} open={editorOpen} title={`${editorRow?._id ? 'Edit' : 'Create'} ${resource === 'courses' ? 'course' : resource === 'workshops' ? 'workshop' : 'quiz'}`}>
        <ResourceForm
          config={config}
          onClose={() => setEditorOpen(false)}
          onSave={(payload) => saveMutation.mutate(payload)}
          pending={saveMutation.isPending}
          row={editorRow?._id ? editorRow : undefined}
        />
      </Modal>
    </div>
  )
}

type EducatorDashboardData = {
  stats: { courses: number; students: number; workshops: number; quizzes: number; estimatedRevenue: number }
  courses: Array<{ _id: string; title: string; status: string }>
  revenueByCourse: Array<{ _id: string; title: string; status: string; students: number; estimatedRevenue: number }>
  recentActivity: Array<{ type: string; title: string; person: string; item: string; occurredAt: string }>
}

export function EducatorDashboardPage() {
  const { user } = useAuth()
  const query = useQuery({
    queryKey: ['educator-dashboard'],
    queryFn: () => fetchData<EducatorDashboardData>('/educator/dashboard'),
  })
  const stats = query.data?.stats
  const maxCourseRevenue = Math.max(...(query.data?.revenueByCourse.map((course) => course.estimatedRevenue) ?? [0]), 1)
  const cards = [
    { label: 'My Courses', value: stats?.courses, icon: BookOpen },
    { label: 'Students', value: stats?.students, icon: Users },
    { label: 'Workshops', value: stats?.workshops, icon: CalendarDays },
    { label: 'Est. Revenue', value: stats ? `₹${stats.estimatedRevenue.toLocaleString('en-IN')}` : undefined, icon: IndianRupee },
  ]

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">Educator Studio</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-brand-ink sm:text-3xl">
          Welcome, {user?.name ?? 'Educator'}!
        </h1>
        <p className="mt-2 text-sm text-brand-muted">Manage your teaching, learners, workshops, and course activity.</p>
      </header>
      {query.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{cards.map((item) => <CardSkeleton key={item.label} variant="stat" />)}</div>
      ) : query.isError ? (
        <NoticeCard
          description={`${getApiError(query.error)} Refresh the page to try again.`}
          title="Unable to load educator dashboard"
          variant="error"
        />
      ) : (
        <>
          <section aria-label="Educator statistics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {cards.map(({ label, value, icon: Icon }) => (
              <UnifiedStatCard
                icon={<Icon aria-hidden="true" size={20} />}
                key={label}
                label={label}
                trend={label === 'Est. Revenue' ? 'Based on current course price × enrollments' : undefined}
                value={value ?? '—'}
              />
            ))}
          </section>
          <div className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
            <UnifiedDashboardCard padding="default" title="My Courses">
              <div className="mt-4 space-y-3">
                {query.data?.courses.length ? query.data.courses.map((course) => (
                  <div className="flex items-center justify-between gap-3 rounded-xl bg-brand-lavender/60 p-3" key={course._id}>
                    <span className="min-w-0 truncate text-sm font-semibold text-brand-ink">{course.title}</span>
                    <Badge tone={statusTone(course.status)}>{course.status}</Badge>
                  </div>
                )) : <p className="rounded-xl bg-brand-lavender/60 p-4 text-sm text-brand-muted">No courses yet. Create your first course to get started.</p>}
              </div>
            </UnifiedDashboardCard>
            <UnifiedDashboardCard padding="default" title="Recent Activity">
              <div className="mt-4 space-y-4">
                {query.data?.recentActivity.length ? query.data.recentActivity.map((item, index) => (
                  <div className="flex gap-3" key={`${item.type}-${item.occurredAt}-${index}`}>
                    <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-brand" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-brand-ink">{item.title}</p>
                      <p className="truncate text-xs text-brand-muted">{item.person || 'Learner'} · {item.item}</p>
                      <p className="mt-1 text-[11px] text-brand-muted">{displayDate(item.occurredAt)}</p>
                    </div>
                  </div>
                )) : <p className="rounded-xl bg-brand-lavender/60 p-4 text-sm text-brand-muted">Activity will appear when students enroll or join a workshop.</p>}
              </div>
            </UnifiedDashboardCard>
          </div>
          <UnifiedDashboardCard padding="default" title="Earnings overview">
            <p className="mt-1 text-xs text-brand-muted">Estimated gross value from current paid-course enrollments. This is not a payment ledger.</p>
            <div className="mt-5 space-y-4">
              {query.data?.revenueByCourse.length ? query.data.revenueByCourse.map((course) => (
                <div key={course._id}>
                  <div className="mb-1 flex justify-between gap-3 text-xs">
                    <span className="truncate font-medium text-brand-ink">{course.title}</span>
                    <span className="shrink-0 font-semibold text-brand-dark">₹{course.estimatedRevenue.toLocaleString('en-IN')}</span>
                  </div>
                  <div aria-label={`${course.title} earnings`} className="h-2 overflow-hidden rounded-full bg-violet-100">
                    <div className="h-full rounded-full bg-brand" style={{ width: `${course.estimatedRevenue ? (course.estimatedRevenue / maxCourseRevenue) * 100 : 0}%` }} />
                  </div>
                </div>
              )) : <p className="text-sm text-brand-muted">No course earnings to summarize yet.</p>}
            </div>
          </UnifiedDashboardCard>
        </>
      )}
    </div>
  )
}

type StudentEnrollment = EducatorRow & {
  user?: { name?: string; email?: string; avatar?: string }
  course?: { title?: string }
  progress: number
  enrolledAt: string
}

export function EducatorStudentsPage() {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const query = useQuery({
    queryKey: ['educator-students', search, page],
    queryFn: () => fetchPage<StudentEnrollment>('/educator/students', { search: search || undefined, page, limit: 10 }),
  })
  const columns: TableColumn<StudentEnrollment>[] = [
    { key: 'student', header: 'Student', render: (row) => <span><strong className="block">{row.user?.name ?? 'Unknown learner'}</strong><small className="text-brand-muted">{row.user?.email}</small></span> },
    { key: 'course', header: 'Course', render: (row) => row.course?.title ?? '—' },
    { key: 'progress', header: 'Progress', render: (row) => <span className="font-semibold">{row.progress}%</span> },
    { key: 'enrolledAt', header: 'Enrolled', render: (row) => displayDate(row.enrolledAt) },
  ]
  return (
    <div className="space-y-6">
      <header><p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">Educator Studio</p><h1 className="mt-2 text-2xl font-bold text-brand-ink sm:text-3xl">My Students</h1><p className="mt-2 text-sm text-brand-muted">Learners enrolled in your courses.</p></header>
      <Card className="p-4">
        <Input label="Search students" onChange={(event) => { setSearch(event.target.value); setPage(1) }} placeholder="Name or email" value={search} />
      </Card>
      {query.isLoading ? <CardSkeleton className="h-64" /> : query.isError ? <NoticeCard description={`${getApiError(query.error)} Refresh the page to try again.`} title="Unable to load enrolled learners" variant="error" /> : (
        <Card className="p-4 sm:p-5">
          <Table columns={columns} emptyMessage="No course enrollments found." rowKey="_id" rows={query.data?.data ?? []} />
          <div className="mt-4 flex items-center justify-between gap-3">
            <p className="text-xs text-brand-muted">{query.data?.meta.total ?? 0} enrollments · page {page} of {Math.max(query.data?.meta.pages ?? 1, 1)}</p>
            <div className="flex gap-2"><Button disabled={page <= 1} onClick={() => setPage((value) => value - 1)} variant="secondary">Previous</Button><Button disabled={page >= (query.data?.meta.pages ?? 1)} onClick={() => setPage((value) => value + 1)} variant="secondary">Next</Button></div>
          </div>
        </Card>
      )}
    </div>
  )
}

type EarningsData = {
  estimatedRevenue: number
  paidEnrollments: number
  currency: string
  courses: Array<{ _id: string; title: string; price: number; status: string; students: number; estimatedRevenue: number }>
}

export function EducatorEarningsPage() {
  const query = useQuery({
    queryKey: ['educator-earnings'],
    queryFn: () => fetchData<EarningsData>('/educator/earnings'),
  })
  const maxRevenue = Math.max(...(query.data?.courses.map((course) => course.estimatedRevenue) ?? [0]), 1)
  return (
    <div className="space-y-6">
      <header><p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">Educator Studio</p><h1 className="mt-2 text-2xl font-bold text-brand-ink sm:text-3xl">Earnings</h1><p className="mt-2 text-sm text-brand-muted">A transparent estimate based on enrollments in paid courses.</p></header>
      {query.isLoading ? <div className="grid gap-4 sm:grid-cols-2"><CardSkeleton variant="stat" /><CardSkeleton variant="stat" /></div> : query.isError ? <NoticeCard description={`${getApiError(query.error)} Refresh the page to try again.`} title="Unable to load educator earnings" variant="error" /> : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <UnifiedStatCard
              label="Estimated gross course revenue"
              trend="Current price multiplied by active enrollments; not a payment ledger."
              value={`₹${query.data.estimatedRevenue.toLocaleString('en-IN')}`}
            />
            <UnifiedStatCard
              icon={<Users aria-hidden="true" size={20} />}
              label="Paid-course enrollments"
              value={query.data.paidEnrollments}
            />
          </div>
          <UnifiedDashboardCard padding="default" title="Course revenue breakdown">
            <div className="mt-5 space-y-5">
              {query.data?.courses.length ? query.data.courses.map((course) => (
                <div key={course._id}>
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="font-semibold text-brand-ink">{course.title}</span>
                    <span className="text-brand-muted">{course.students} learners · {course.price === 0 ? 'Free' : `₹${course.price.toLocaleString('en-IN')}/learner`}</span>
                  </div>
                  <div aria-label={`${course.title}: ₹${course.estimatedRevenue.toLocaleString('en-IN')} estimated`} className="h-3 overflow-hidden rounded-full bg-violet-100">
                    <div className="h-full rounded-full bg-gradient-to-r from-brand-dark to-brand" style={{ width: `${Math.max((course.estimatedRevenue / maxRevenue) * 100, course.estimatedRevenue ? 4 : 0)}%` }} />
                  </div>
                  <p className="mt-1 text-right text-xs font-semibold text-brand-dark">₹{course.estimatedRevenue.toLocaleString('en-IN')}</p>
                </div>
              )) : <NoticeCard description="Course earnings will appear when paid enrollments are available." title="No course revenue yet" variant="empty" />}
            </div>
          </UnifiedDashboardCard>
        </>
      )}
    </div>
  )
}
