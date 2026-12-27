import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Activity,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Award,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  GraduationCap,
  Plus,
  Search,
  Settings,
  Trash2,
  Users,
} from 'lucide-react'
import {
  lazy,
  Suspense,
  type FormEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../context/useAuth'
import { navigationGroups, type NavigationKey, type NavigationSettings } from '../../lib/navigation'
import toast from 'react-hot-toast'
import {
  Badge,
  Button,
  Modal,
  Skeleton,
  Table,
  Tabs,
  Toggle,
  type TableColumn,
} from '../../components/ui'
import {
  Card,
  CardSkeleton,
  DashboardCard as UnifiedDashboardCard,
  FeatureCard as UnifiedFeatureCard,
  NoticeCard,
  StatCard as UnifiedStatCard,
} from '../../components/cards'
import {
  api,
  deleteData,
  fetchData,
  fetchPage,
  fetchQueryData,
  getApiError,
  getResumeUrl,
  putData,
  submitData,
  updateData,
} from '../../services/publicApi'

const AdminDashboardCharts = lazy(() =>
  import('./AdminAnalytics').then(({ AdminDashboardCharts }) => ({
    default: AdminDashboardCharts,
  })),
)
const AdminReportCharts = lazy(() =>
  import('./AdminAnalytics').then(({ AdminReportCharts }) => ({ default: AdminReportCharts })),
)

type AdminResource =
  'internships' | 'jobs' | 'courses' | 'events' | 'tests' | 'quizzes' | 'certificates'
type AdminRow = Record<string, unknown> & { _id: string; status?: string }
type AdminUser = {
  _id: string
  name: string
  email: string
  role: 'SuperAdmin' | 'Admin' | 'Educator' | 'Recruiter' | 'Student'
  status: 'Active' | 'Inactive' | 'Banned'
  createdAt: string
  lastLogin?: string
}
type AdminSettings = {
  jobsModule: boolean
  eventsModule: boolean
  notifications: boolean
  allowRegistrations: boolean
  studentPortalEnabled: boolean
  educatorPortalEnabled: boolean
  recruiterPortalEnabled: boolean
  maintenanceMode: boolean
  navigation: NavigationSettings
  siteName: string
  contactEmail: string
}
type AdminQuestion = {
  text: string
  options: string[]
  correctIndex: number
  explanation: string
}
type EditorField = {
  key: string
  label: string
  type?:
    | 'text'
    | 'textarea'
    | 'number'
    | 'date'
    | 'datetime'
    | 'select'
    | 'tags'
    | 'json'
    | 'questions'
    | 'person'
  required?: boolean
  options?: string[]
  hint?: string
}
type PersonOption = { id: string; name: string; email: string }
type InternshipCertificateOption = { id: string; title: string; company: string }
type EligibleCertificateStudent = { id: string; name: string; email: string; rank: number }

const resourceTitles: Record<AdminResource, string> = {
  internships: 'Internship Management',
  jobs: 'Job Management',
  courses: 'Course Management',
  events: 'Tech Events',
  tests: 'Test / Assessment Scheduler',
  quizzes: 'Quiz Management',
  certificates: 'Certificate Management',
}

const resourceFilters: Record<AdminResource, string[]> = {
  internships: ['Active', 'Closed', 'Draft', 'Archived'],
  jobs: ['Active', 'Closed'],
  courses: ['Active', 'Draft', 'Pending'],
  events: ['Open', 'Closed', 'Upcoming', 'Draft'],
  tests: ['Upcoming', 'Live', 'Completed'],
  quizzes: ['Published', 'Draft'],
  certificates: [],
}

const resourceFields: Record<AdminResource, EditorField[]> = {
  internships: [
    { key: 'title', label: 'Internship title', required: true },
    { key: 'company', label: 'Company', required: true },
    { key: 'description', label: 'Description', type: 'textarea', required: true },
    { key: 'skills', label: 'Skills (comma separated)', type: 'tags' },
    { key: 'eligibility', label: 'Eligibility (comma separated)', type: 'tags' },
    { key: 'responsibilities', label: 'Responsibilities (comma separated)', type: 'tags' },
    { key: 'duration', label: 'Duration', required: true },
    { key: 'startDate', label: 'Start date', type: 'date' },
    { key: 'endDate', label: 'End date', type: 'date' },
    {
      key: 'mode',
      label: 'Work mode',
      type: 'select',
      options: ['Remote', 'Hybrid', 'On-site'],
      required: true,
    },
    {
      key: 'compensationType',
      label: 'Compensation',
      type: 'select',
      options: ['Paid', 'Unpaid'],
      required: true,
    },
    { key: 'stipend', label: 'Stipend amount / details' },
    { key: 'category', label: 'Category', required: true },
    { key: 'openings', label: 'Openings', type: 'number', required: true },
    { key: 'deadline', label: 'Application deadline', type: 'date', required: true },
    {
      key: 'status',
      label: 'Status',
      type: 'select',
      options: ['Active', 'Closed', 'Draft', 'Archived'],
      required: true,
    },
  ],
  jobs: [
    { key: 'title', label: 'Job title', required: true },
    { key: 'company', label: 'Company', required: true },
    { key: 'logo', label: 'Company logo URL' },
    { key: 'location', label: 'Location', required: true },
    {
      key: 'mode',
      label: 'Work mode',
      type: 'select',
      options: ['Remote', 'Hybrid', 'On-site'],
      required: true,
    },
    {
      key: 'type',
      label: 'Employment type',
      type: 'select',
      options: ['Full Time', 'Part Time'],
      required: true,
    },
    { key: 'salary', label: 'Salary range', required: true },
    { key: 'department', label: 'Department', required: true },
    { key: 'description', label: 'Description', type: 'textarea', required: true },
    { key: 'requirements', label: 'Requirements (comma separated)', type: 'tags' },
    {
      key: 'status',
      label: 'Status',
      type: 'select',
      options: ['Active', 'Closed'],
      required: true,
    },
  ],
  courses: [
    { key: 'title', label: 'Course title', required: true },
    { key: 'instructor', label: 'Instructor', type: 'person', required: true },
    { key: 'description', label: 'Description', type: 'textarea', required: true },
    { key: 'category', label: 'Category', required: true },
    {
      key: 'level',
      label: 'Level',
      type: 'select',
      options: ['Beginner', 'Intermediate', 'Expert'],
      required: true,
    },
    { key: 'price', label: 'Price (0 for free)', type: 'number', required: true },
    { key: 'thumbnail', label: 'Thumbnail URL' },
    {
      key: 'modules',
      label: 'Modules and lessons (JSON)',
      type: 'json',
      hint: 'Use [{"title":"Module 1","lessons":[{"title":"Lesson 1","videoUrl":"","duration":"10 min"}]}].',
    },
    {
      key: 'status',
      label: 'Status',
      type: 'select',
      options: ['Active', 'Draft', 'Pending'],
      required: true,
    },
  ],
  events: [
    { key: 'title', label: 'Event title', required: true },
    {
      key: 'type',
      label: 'Type',
      type: 'select',
      options: ['Live Workshop', 'Webinar', 'Hackathon'],
      required: true,
    },
    { key: 'description', label: 'Description', type: 'textarea', required: true },
    { key: 'date', label: 'Date', type: 'date', required: true },
    { key: 'time', label: 'Time', required: true },
    {
      key: 'mode',
      label: 'Mode',
      type: 'select',
      options: ['Online', 'In-person', 'Hybrid'],
      required: true,
    },
    { key: 'venue', label: 'Venue' },
    { key: 'link', label: 'Meeting link' },
    { key: 'capacity', label: 'Capacity', type: 'number', required: true },
    { key: 'banner', label: 'Banner URL' },
    {
      key: 'status',
      label: 'Status',
      type: 'select',
      options: ['Open', 'Closed', 'Upcoming', 'Draft'],
      required: true,
    },
  ],
  tests: [
    { key: 'name', label: 'Test name', required: true },
    { key: 'scheduledAt', label: 'Opens at', type: 'datetime', required: true },
    { key: 'duration', label: 'Duration (minutes)', type: 'number', required: true },
    { key: 'passingScore', label: 'Passing score (%)', type: 'number', required: true },
    {
      key: 'maxAttempts',
      label: 'Maximum attempts (0 = unlimited)',
      type: 'number',
      required: true,
    },
    {
      key: 'status',
      label: 'Status',
      type: 'select',
      options: ['Upcoming', 'Live', 'Completed'],
      required: true,
    },
    {
      key: 'assignedUsers',
      label: 'Assigned student IDs (JSON array)',
      type: 'json',
      hint: 'Use [] to make the test available to every student.',
    },
    { key: 'questions', label: 'Questions', type: 'questions', required: true },
  ],
  quizzes: [
    { key: 'name', label: 'Quiz name', required: true },
    { key: 'course', label: 'Course ID (optional)', hint: 'Leave blank for a general quiz.' },
    { key: 'timeLimit', label: 'Time limit (minutes)', type: 'number', required: true },
    {
      key: 'maxAttempts',
      label: 'Maximum attempts (0 = unlimited)',
      type: 'number',
      required: true,
    },
    {
      key: 'status',
      label: 'Status',
      type: 'select',
      options: ['Draft', 'Published'],
      required: true,
    },
    { key: 'questions', label: 'Questions', type: 'questions', required: true },
  ],
  certificates: [
    { key: 'user', label: 'Recipient', type: 'person', required: true },
    {
      key: 'type',
      label: 'Certificate type',
      type: 'select',
      options: ['Course', 'Internship', 'Event', 'Quiz'],
      required: true,
    },
    {
      key: 'referenceId',
      label: 'Reference record ID',
      required: true,
      hint: 'Paste the MongoDB ID of the completed course, internship, event, or quiz.',
    },
    { key: 'template', label: 'Template name', required: true },
  ],
}

function PageHeader({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">Administration</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-brand-ink sm:text-3xl">
          {title}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-brand-muted">{description}</p>
      </div>
      {action}
    </header>
  )
}

function PageLoading() {
  return (
    <div aria-label="Loading administration data" className="space-y-4">
      <CardSkeleton className="h-24" />
      <CardSkeleton className="h-64" />
    </div>
  )
}

function ErrorCard({ error }: { error: unknown }) {
  return (
    <NoticeCard
      description={`${getApiError(error)} Refresh the page to try again.`}
      title="Unable to load administration data"
      variant="error"
    />
  )
}

function formatDate(value: unknown) {
  if (!value) return '—'
  const date = new Date(String(value))
  return Number.isNaN(date.getTime())
    ? String(value)
    : new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(date)
}

function badgeTone(status: string): 'green' | 'blue' | 'orange' | 'red' | 'gray' | 'purple' {
  if (
    ['Active', 'Open', 'Published', 'Shortlisted', 'Selected', 'Offer', 'Hired', 'Attended'].includes(
      status,
    )
  )
    return 'green'
  if (['Upcoming', 'Under Review', 'Interviewed'].includes(status)) return 'blue'
  if (['Draft', 'Pending', 'Applied', 'Live'].includes(status)) return 'orange'
  if (['Closed', 'Archived', 'Rejected', 'Banned', 'Cancelled'].includes(status)) return 'red'
  return 'gray'
}

function downloadCsv(filename: string, rows: Record<string, unknown>[]) {
  if (!rows.length) {
    toast.error('There are no rows to export.')
    return
  }
  const keys = [...new Set(rows.flatMap((row) => Object.keys(row)))]
  const escape = (value: unknown) =>
    `"${String(value ?? '')
      .replace(/"/g, '""')
      .replace(/\r?\n/g, ' ')}"`
  const content = [
    keys.map(escape).join(','),
    ...rows.map((row) => keys.map((key) => escape(row[key])).join(',')),
  ].join('\r\n')
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

function dataForEditor(fields: EditorField[], row?: AdminRow) {
  const values: Record<string, unknown> = {}
  fields.forEach((field) => {
    let value = row?.[field.key]
    if (field.type === 'person' && value && typeof value === 'object') {
      value = (value as { _id?: unknown; id?: unknown })._id ?? (value as { id?: unknown }).id ?? ''
    }
    if (field.type === 'questions' && !value) value = []
    if (field.type === 'json' && value === undefined)
      value = field.key === 'modules' || field.key === 'assignedUsers' ? [] : {}
    if (field.type === 'date' && value) value = String(value).slice(0, 10)
    if (field.type === 'datetime' && value) {
      const date = new Date(String(value))
      value = Number.isNaN(date.getTime())
        ? ''
        : `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}T${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
    }
    if (field.type === 'json') value = JSON.stringify(value, null, 2)
    if (field.type === 'tags' && Array.isArray(value)) value = value.join(', ')
    if (value === undefined || value === null) {
      value =
        field.type === 'questions'
          ? []
          : field.type === 'json'
            ? '[]'
            : field.type === 'number'
              ? field.key === 'openings' || field.key === 'capacity'
                ? 1
                : field.key === 'maxAttempts'
                ? 0
                : field.key === 'passingScore'
                  ? 60
                  : 0
              : field.key === 'status'
                ? (field.options?.[0] ?? '')
                : ''
    }
    values[field.key] = value
  })
  return values
}

function toApiPayload(fields: EditorField[], values: Record<string, unknown>) {
  const payload: Record<string, unknown> = {}
  fields.forEach((field) => {
    const value = values[field.key]
    if (field.type === 'tags') {
      payload[field.key] = String(value ?? '')
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
    } else if (field.type === 'json') {
      payload[field.key] = JSON.parse(String(value || '[]')) as unknown
    } else if (field.type === 'number') {
      payload[field.key] = Number(value)
    } else if (field.type === 'date' || field.type === 'datetime') {
      payload[field.key] = value ? new Date(String(value)).toISOString() : ''
    } else if (field.type === 'questions') {
      payload[field.key] = value
    } else {
      payload[field.key] = value
    }
  })
  return payload
}

function QuestionBuilder({
  value,
  onChange,
}: {
  value: AdminQuestion[]
  onChange: (value: AdminQuestion[]) => void
}) {
  const changeQuestion = (index: number, patch: Partial<AdminQuestion>) => {
    onChange(
      value.map((question, itemIndex) =>
        itemIndex === index ? { ...question, ...patch } : question,
      ),
    )
  }
  return (
    <div className="space-y-4">
      {value.map((question, index) => (
        <fieldset className="space-y-3 rounded-xl border border-brand-border p-4" key={index}>
          <div className="flex items-center justify-between gap-3">
            <legend className="text-sm font-bold text-brand-ink">Question {index + 1}</legend>
            <Button
              aria-label={`Remove question ${index + 1}`}
              className="min-h-8 px-2 text-xs"
              onClick={() => onChange(value.filter((_entry, itemIndex) => index !== itemIndex))}
              type="button"
              variant="ghost"
            >
              Remove
            </Button>
          </div>
          <textarea
            aria-label={`Question ${index + 1} text`}
            className="min-h-20 w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
            onChange={(event) => changeQuestion(index, { text: event.target.value })}
            placeholder="Write the question"
            value={question.text}
          />
          <div className="grid gap-2 sm:grid-cols-2">
            {question.options.map((option, optionIndex) => (
              <label className="flex items-center gap-2" key={optionIndex}>
                <input
                  aria-label={`Correct answer for question ${index + 1}`}
                  checked={question.correctIndex === optionIndex}
                  className="h-4 w-4 accent-violet-700"
                  name={`correct-${index}`}
                  onChange={() => changeQuestion(index, { correctIndex: optionIndex })}
                  type="radio"
                />
                <input
                  aria-label={`Question ${index + 1} option ${optionIndex + 1}`}
                  className="min-h-10 min-w-0 flex-1 rounded-lg border border-brand-border px-3 text-sm focus:border-brand focus:outline-none"
                  onChange={(event) => {
                    const options = [...question.options]
                    options[optionIndex] = event.target.value
                    changeQuestion(index, { options })
                  }}
                  placeholder={`Option ${String.fromCharCode(65 + optionIndex)}`}
                  value={option}
                />
              </label>
            ))}
          </div>
          <input
            aria-label={`Question ${index + 1} explanation`}
            className="min-h-10 w-full rounded-lg border border-brand-border px-3 text-sm focus:border-brand focus:outline-none"
            onChange={(event) => changeQuestion(index, { explanation: event.target.value })}
            placeholder="Explanation (optional)"
            value={question.explanation}
          />
        </fieldset>
      ))}
      <Button
        onClick={() =>
          onChange([
            ...value,
            { text: '', options: ['', '', '', ''], correctIndex: 0, explanation: '' },
          ])
        }
        type="button"
        variant="secondary"
      >
        <Plus size={15} /> Add question
      </Button>
      {!value.length && (
        <p className="text-xs text-brand-muted">Add at least one four-option question.</p>
      )}
    </div>
  )
}

function ResourceEditor({
  fields,
  row,
  people,
  pending,
  onClose,
  onSave,
}: {
  fields: EditorField[]
  row?: AdminRow
  people: PersonOption[]
  pending: boolean
  onClose: () => void
  onSave: (payload: Record<string, unknown>) => void
}) {
  const [values, setValues] = useState<Record<string, unknown>>(() => dataForEditor(fields, row))
  const [formError, setFormError] = useState('')
  const setValue = (key: string, value: unknown) =>
    setValues((current) => ({ ...current, [key]: value }))
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError('')
    try {
      onSave(toApiPayload(fields, values))
    } catch (error) {
      setFormError(
        error instanceof Error ? `Invalid JSON: ${error.message}` : 'Check the JSON fields.',
      )
    }
  }

  return (
    <form className="max-h-[75vh] space-y-4 overflow-y-auto pr-1" onSubmit={handleSubmit}>
      {fields.map((field) => (
        <label className="block space-y-1.5 text-sm font-medium text-brand-ink" key={field.key}>
          <span>
            {field.label}
            {field.required && <span className="ml-1 text-brand-danger">*</span>}
          </span>
          {field.type === 'questions' ? (
            <QuestionBuilder
              onChange={(questions) => setValue(field.key, questions)}
              value={values[field.key] as AdminQuestion[]}
            />
          ) : field.type === 'select' ? (
            <select
              className="min-h-11 w-full rounded-lg border border-brand-border bg-white px-3 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
              onChange={(event) => setValue(field.key, event.target.value)}
              required={field.required}
              value={String(values[field.key] ?? '')}
            >
              <option value="">Select…</option>
              {field.options?.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          ) : field.type === 'person' ? (
            <select
              className="min-h-11 w-full rounded-lg border border-brand-border bg-white px-3 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
              onChange={(event) => setValue(field.key, event.target.value)}
              required={field.required}
              value={String(values[field.key] ?? '')}
            >
              <option value="">Select a person…</option>
              {people.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name} · {person.email}
                </option>
              ))}
            </select>
          ) : field.type === 'textarea' || field.type === 'json' ? (
            <textarea
              className="min-h-28 w-full rounded-lg border border-brand-border px-3 py-2 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
              onChange={(event) => setValue(field.key, event.target.value)}
              required={field.required}
              value={String(values[field.key] ?? '')}
            />
          ) : (
            <input
              className="min-h-11 w-full rounded-lg border border-brand-border px-3 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
              onChange={(event) =>
                setValue(
                  field.key,
                  field.type === 'number' ? event.target.value : event.target.value,
                )
              }
              required={field.required}
              type={
                field.type === 'number'
                  ? 'number'
                  : field.type === 'date'
                    ? 'date'
                    : field.type === 'datetime'
                      ? 'datetime-local'
                      : 'text'
              }
              min={
                field.type === 'number' && ['openings', 'capacity'].includes(field.key)
                  ? 1
                  : undefined
              }
              value={String(
                field.type === 'tags' && Array.isArray(values[field.key])
                  ? (values[field.key] as string[]).join(', ')
                  : (values[field.key] ?? ''),
              )}
            />
          )}
          {field.hint && (
            <span className="block text-xs font-normal text-brand-muted">{field.hint}</span>
          )}
          {field.type === 'tags' && (
            <span className="block text-xs font-normal text-brand-muted">
              Separate values with commas.
            </span>
          )}
        </label>
      ))}
      {formError && (
        <p className="text-sm text-brand-danger" role="alert">
          {formError}
        </p>
      )}
      <div className="sticky bottom-0 flex justify-end gap-2 border-t border-brand-border bg-white pt-4">
        <Button onClick={onClose} type="button" variant="secondary">
          Cancel
        </Button>
        <Button disabled={pending} type="submit">
          {pending ? 'Saving…' : row ? 'Save changes' : 'Create record'}
        </Button>
      </div>
    </form>
  )
}

function resourceColumns(
  resource: AdminResource,
): Array<{ key: string; label: string; sortable?: boolean }> {
  const columns: Record<
    AdminResource,
    Array<{ key: string; label: string; sortable?: boolean }>
  > = {
    internships: [
      { key: 'title', label: 'Internship', sortable: true },
      { key: 'company', label: 'Company', sortable: true },
      { key: 'applicants', label: 'Applicants' },
      { key: 'deadline', label: 'Deadline', sortable: true },
      { key: 'status', label: 'Status', sortable: true },
    ],
    jobs: [
      { key: 'title', label: 'Job title', sortable: true },
      { key: 'company', label: 'Company', sortable: true },
      { key: 'department', label: 'Department', sortable: true },
      { key: 'applicants', label: 'Applicants' },
      { key: 'status', label: 'Status', sortable: true },
    ],
    courses: [
      { key: 'title', label: 'Course', sortable: true },
      { key: 'instructor', label: 'Instructor' },
      { key: 'enrollmentCount', label: 'Students' },
      { key: 'status', label: 'Status', sortable: true },
    ],
    events: [
      { key: 'title', label: 'Event', sortable: true },
      { key: 'date', label: 'Date & time', sortable: true },
      { key: 'registrationCount', label: 'Registrations' },
      { key: 'status', label: 'Status', sortable: true },
    ],
    tests: [
      { key: 'name', label: 'Test name', sortable: true },
      { key: 'scheduledAt', label: 'Date & time', sortable: true },
      { key: 'duration', label: 'Duration' },
      { key: 'status', label: 'Status', sortable: true },
    ],
    quizzes: [
      { key: 'name', label: 'Quiz name', sortable: true },
      { key: 'questions', label: 'Questions' },
      { key: 'timeLimit', label: 'Time limit' },
      { key: 'status', label: 'Status', sortable: true },
    ],
    certificates: [
      { key: 'certificateId', label: 'Certificate ID', sortable: true },
      { key: 'user', label: 'Recipient' },
      { key: 'type', label: 'Type', sortable: true },
      { key: 'issuedAt', label: 'Issued', sortable: true },
      { key: 'revokedAt', label: 'Status' },
    ],
  }
  return columns[resource]
}

function cellValue(resource: AdminResource, row: AdminRow, key: string) {
  if (key === 'status' && resource === 'certificates') {
    return row.revokedAt ? 'Revoked' : String(row.status ?? 'Approved')
  }
  const value = row[key]
  if (key === 'instructor' || key === 'user') {
    if (value && typeof value === 'object') {
      const person = value as { name?: string; email?: string }
      return person.name ?? person.email ?? '—'
    }
    return '—'
  }
  if (['deadline', 'date', 'startDate', 'endDate', 'scheduledAt', 'issuedAt'].includes(key)) {
    return formatDate(value)
  }
  if (key === 'questions' && Array.isArray(value)) return value.length
  return String(value ?? '—')
}

function ResourceApplicantsModal({
  target,
  onClose,
}: {
  target: { type: 'internship' | 'job'; id: string; title: string } | null
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [exporting, setExporting] = useState(false)
  const [selectionState, setSelectionState] = useState<{ targetId?: string; ids: string[] }>({
    targetId: target?.id,
    ids: [],
  })
  const selectedApplicantIds =
    selectionState.targetId === target?.id ? selectionState.ids : []
  const setSelectedApplicantIds = (update: string[] | ((current: string[]) => string[])) => {
    setSelectionState((current) => {
      const currentIds = current.targetId === target?.id ? current.ids : []
      return {
        targetId: target?.id,
        ids: typeof update === 'function' ? update(currentIds) : update,
      }
    })
  }
  const query = useQuery({
    queryKey: ['admin-applicants', target?.type, target?.id, search, status, page],
    queryFn: () =>
      fetchPage<AdminRow>('/admin/applications', {
        targetType: target?.type,
        targetId: target?.id,
        search: search.trim() || undefined,
        status: status || undefined,
        page,
        limit: 20,
      }),
    enabled: Boolean(target),
  })
  const pageRows = query.data?.data ?? []
  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      updateData(`/admin/applications/${id}`, { status }),
    onSuccess: (response) => {
      if (/failed|could not/i.test(response.message)) toast.error(response.message)
      else toast.success(response.message)
      void queryClient.invalidateQueries({ queryKey: ['admin-applicants', target?.type, target?.id] })
    },
    onError: (error) => toast.error(getApiError(error)),
  })
  const bulkOfferMutation = useMutation({
    mutationFn: (applicationIds: string[]) =>
      submitData<{
        generated: number
        failed: number
        results: { applicationId: string; generated: boolean; emailStatus?: string; error?: string }[]
      }>('/admin/offer-letters/bulk', { applicationIds }),
    onSuccess: async (response) => {
      if (response.data.failed) toast.error(response.message)
      else toast.success(response.message)
      setSelectedApplicantIds([])
      await queryClient.invalidateQueries({
        queryKey: ['admin-applicants', target?.type, target?.id],
      })
    },
    onError: (error) => toast.error(getApiError(error)),
  })
  const retryOfferMutation = useMutation({
    mutationFn: (id: string) => api.post(`/admin/offer-letters/${id}/retry`),
    onSuccess: async (response) => {
      const { success, message } = response.data as { success: boolean; message: string }
      if (success) toast.success(message)
      else toast.error(message)
      await queryClient.invalidateQueries({
        queryKey: ['admin-applicants', target?.type, target?.id],
      })
    },
    onError: (error) => toast.error(getApiError(error)),
  })
  async function exportApplicants() {
    if (!target) return
    setExporting(true)
    try {
      const applicants: AdminRow[] = []
      let exportPage = 1
      let pages = 1
      do {
        const result = await fetchPage<AdminRow>('/admin/applications', {
          targetType: target.type,
          targetId: target.id,
          search: search.trim() || undefined,
          status: status || undefined,
          page: exportPage,
          limit: 100,
        })
        applicants.push(...result.data)
        pages = result.meta.pages
        exportPage += 1
      } while (exportPage <= pages)

      downloadCsv(
        'internship-applications.csv',
        applicants.map((row) => {
          const user = row.user as { name?: string; email?: string } | undefined
          const snapshot = row.applicantSnapshot as
            | {
                name?: string
                email?: string
                phone?: string
                collegeName?: string
                degree?: string
                graduationYear?: string
                skills?: string[]
              }
            | undefined
          return {
            Name: snapshot?.name ?? user?.name ?? '',
            Email: snapshot?.email ?? user?.email ?? '',
            Phone: snapshot?.phone ?? '',
            College: snapshot?.collegeName ?? '',
            Degree: snapshot?.degree ?? '',
            'Graduation year': snapshot?.graduationYear ?? '',
            Skills: snapshot?.skills?.join('; ') ?? '',
            Status: row.status ?? '',
            'Applied at': row.appliedAt ?? '',
            'Why interested': row.whyInterested ?? '',
            'Relevant projects': row.relevantProjects ?? '',
            Resume: row.resumeUrl ?? '',
          }
        }),
      )
    } catch (error) {
      toast.error(getApiError(error))
    } finally {
      setExporting(false)
    }
  }
  const selectionColumn: TableColumn<AdminRow> | null =
    target?.type === 'internship'
      ? {
          key: 'select',
          header: (
            <input
              aria-label="Select all applicants on this page"
              checked={pageRows.length > 0 && pageRows.every((row) => selectedApplicantIds.includes(row._id))}
              onChange={(event) =>
                setSelectedApplicantIds((current) =>
                  event.target.checked
                    ? [...new Set([...current, ...pageRows.map((row) => row._id)])]
                    : current.filter((id) => !pageRows.some((row) => row._id === id)),
                )
              }
              type="checkbox"
            />
          ),
          render: (row) => (
            <input
              aria-label={`Select applicant ${(row.user as { name?: string } | undefined)?.name ?? ''}`}
              checked={selectedApplicantIds.includes(row._id)}
              onChange={(event) =>
                setSelectedApplicantIds((current) =>
                  event.target.checked
                    ? [...current, row._id]
                    : current.filter((id) => id !== row._id),
                )
              }
              type="checkbox"
            />
          ),
        }
      : null
  const columns: TableColumn<AdminRow>[] = [
    ...(selectionColumn ? [selectionColumn] : []),
    {
      key: 'user',
      header: 'Applicant',
      render: (row) => {
        const user = row.user as { name?: string; email?: string } | undefined
        const snapshot = row.applicantSnapshot as
          | {
              name?: string
              email?: string
              phone?: string
              collegeName?: string
              degree?: string
              graduationYear?: string
              skills?: string[]
            }
          | undefined
        return (
          <span>
            <strong className="block">{snapshot?.name ?? user?.name ?? 'Unknown applicant'}</strong>
            <small className="text-brand-muted">{snapshot?.email ?? user?.email}</small>
            <details className="mt-2 text-xs text-brand-muted">
              <summary className="cursor-pointer font-semibold text-brand">Application details</summary>
              <div className="mt-2 space-y-1">
                <p>Phone: {snapshot?.phone ?? '—'}</p>
                <p>College: {snapshot?.collegeName ?? '—'}</p>
                <p>Degree: {snapshot?.degree ?? '—'}</p>
                <p>Graduation: {snapshot?.graduationYear ?? '—'}</p>
                <p>Skills: {snapshot?.skills?.join(', ') || '—'}</p>
                <p>Why interested: {String(row.whyInterested ?? '—')}</p>
                <p>Projects: {String(row.relevantProjects ?? '—')}</p>
              </div>
            </details>
          </span>
        )
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <Badge tone={badgeTone(String(row.status))}>{String(row.status)}</Badge>,
    },
    {
      key: 'offerLetter',
      header: 'Offer letter',
      render: (row) => {
        const offer = row.offerLetter as
          | {
              _id: string
              offerLetterId: string
              deliveryStatus: 'Pending' | 'Sent' | 'Failed'
              revokedAt?: string
            }
          | undefined
        if (!offer) return '—'
        return (
          <div className="space-y-1">
            <Badge tone={offer.revokedAt ? 'red' : offer.deliveryStatus === 'Sent' ? 'green' : 'orange'}>
              {offer.revokedAt ? 'Revoked' : offer.deliveryStatus}
            </Badge>
            <p className="text-xs text-brand-muted">{offer.offerLetterId}</p>
            {!offer.revokedAt && (
              <div className="flex flex-wrap gap-2">
                <a
                  className="font-semibold text-brand hover:underline"
                  href={`${api.defaults.baseURL}/offer-letters/${offer._id}/pdf`}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  PDF
                </a>
                {offer.deliveryStatus === 'Failed' && (
                  <button
                    className="font-semibold text-brand hover:underline"
                    disabled={retryOfferMutation.isPending}
                    onClick={() => retryOfferMutation.mutate(offer._id)}
                    type="button"
                  >
                    Retry email
                  </button>
                )}
              </div>
            )}
          </div>
        )
      },
    },
    {
      key: 'resumeUrl',
      header: 'Resume',
      render: (row) => {
        const resumeUrl = getResumeUrl(row.resumeUrl)
        return resumeUrl ? (
          <a
            className="font-semibold text-brand hover:underline"
            href={resumeUrl}
            rel="noopener noreferrer"
            target="_blank"
          >
            View resume
          </a>
        ) : (
          '—'
        )
      },
    },
    {
      key: 'email',
      header: 'Email',
      render: (row) => {
        const email = (row.user as { email?: string } | undefined)?.email
        return email ? (
          <a className="font-semibold text-brand hover:underline" href={`mailto:${email}`}>
            Email applicant
          </a>
        ) : (
          '—'
        )
      },
    },
    {
      key: 'action',
      header: 'Update status',
      render: (row) => (
        <select
          aria-label={`Status for ${(row.user as { name?: string } | undefined)?.name ?? 'applicant'}`}
          className="min-h-9 rounded-lg border border-brand-border px-2 text-xs"
          disabled={statusMutation.isPending}
          onChange={(event) =>
            statusMutation.mutate({ id: String(row._id), status: event.target.value })
          }
          value={String(row.status)}
        >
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
          ].map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
      ),
    },
  ]
  return (
    <Modal onClose={onClose} open={Boolean(target)} title={`Applicants · ${target?.title ?? ''}`}>
      {query.isPending ? (
        <Skeleton className="h-36 w-full" />
      ) : query.isError ? (
        <ErrorCard error={query.error} />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <label className="block flex-1 space-y-1.5 text-sm font-medium text-brand-ink">
              <span>Search applicants</span>
              <input
                className="min-h-10 w-full rounded-lg border border-brand-border px-3 text-sm"
                onChange={(event) => {
                  setSearch(event.target.value)
                  setPage(1)
                }}
                placeholder="Name, email, college, internship…"
                type="search"
                value={search}
              />
            </label>
            <label className="block space-y-1.5 text-sm font-medium text-brand-ink">
              <span>Filter status</span>
              <select
                className="min-h-10 min-w-44 rounded-lg border border-brand-border bg-white px-3 text-sm"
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
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
            {target?.type === 'internship' && selectedApplicantIds.length > 0 && (
              <Button
                disabled={bulkOfferMutation.isPending}
                onClick={() => {
                  if (
                    window.confirm(
                      `Select ${selectedApplicantIds.length} applicant(s) and generate their offer letters?`,
                    )
                  ) {
                    bulkOfferMutation.mutate(selectedApplicantIds)
                  }
                }}
              >
                {bulkOfferMutation.isPending
                  ? 'Generating…'
                  : `Select & issue offers (${selectedApplicantIds.length})`}
              </Button>
            )}
            <Button disabled={exporting} onClick={() => void exportApplicants()} variant="secondary">
              <Download size={15} /> {exporting ? 'Exporting…' : 'Export all matching'}
            </Button>
          </div>
          <Table
            columns={columns}
            emptyMessage="No applications have been received."
            rowKey="_id"
            rows={query.data.data}
          />
          <div className="flex items-center justify-between gap-3 text-sm text-brand-muted">
            <span>
              {query.data.meta.total} applicants · Page {query.data.meta.page} of{' '}
              {Math.max(query.data.meta.pages, 1)}
            </span>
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
          <p className="text-xs text-brand-muted">
            Selecting an internship applicant creates a private offer PDF and records email delivery status.
          </p>
        </div>
      )}
    </Modal>
  )
}

function EventRegistrationsModal({
  event,
  onClose,
}: {
  event: AdminRow | null
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const eventId = event?._id
  const query = useQuery({
    queryKey: ['admin-event-registrations', eventId],
    queryFn: () => fetchData<AdminRow[]>(`/admin/events/${eventId}/registrations`),
    enabled: Boolean(eventId),
  })
  const mutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      updateData(`/admin/registrations/${id}`, { status }),
    onSuccess: () => {
      toast.success('Attendance updated.')
      void queryClient.invalidateQueries({ queryKey: ['admin-event-registrations', eventId] })
    },
    onError: (error) => toast.error(getApiError(error)),
  })
  const columns: TableColumn<AdminRow>[] = [
    {
      key: 'user',
      header: 'Attendee',
      render: (row) => {
        const user = row.user as { name?: string; email?: string } | undefined
        return (
          <span>
            <strong className="block">{user?.name ?? 'Unknown attendee'}</strong>
            <small className="text-brand-muted">{user?.email}</small>
          </span>
        )
      },
    },
    { key: 'registeredAt', header: 'Registered', render: (row) => formatDate(row.registeredAt) },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <Badge tone={badgeTone(String(row.status))}>{String(row.status)}</Badge>,
    },
    {
      key: 'action',
      header: 'Attendance',
      render: (row) => (
        <Button
          className="min-h-8 px-2 text-xs"
          disabled={row.status === 'Attended' || mutation.isPending}
          onClick={() => mutation.mutate({ id: String(row._id), status: 'Attended' })}
        >
          <Check size={14} /> Mark attended
        </Button>
      ),
    },
  ]
  const registrations = query.data ?? []
  const exportRows = registrations.map((row) => {
    const user = row.user as { name?: string; email?: string } | undefined
    return {
      name: user?.name ?? '',
      email: user?.email ?? '',
      status: String(row.status ?? ''),
      registeredAt: String(row.registeredAt ?? ''),
    }
  })
  return (
    <Modal
      onClose={onClose}
      open={Boolean(event)}
      title={`Registrations · ${String(event?.title ?? '')}`}
    >
      {query.isPending ? (
        <Skeleton className="h-36 w-full" />
      ) : query.isError ? (
        <ErrorCard error={query.error} />
      ) : (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button
              disabled={!exportRows.length}
              onClick={() => downloadCsv('event-registrations.csv', exportRows)}
              variant="secondary"
            >
              <Download size={15} /> Export registrations
            </Button>
          </div>
          <Table
            columns={columns}
            emptyMessage="There are no registrations yet."
            rowKey="_id"
            rows={registrations}
          />
        </div>
      )}
    </Modal>
  )
}

function InternshipCertificateBatchEditor({
  pending,
  onClose,
  onIssue,
}: {
  pending: boolean
  onClose: () => void
  onIssue: (payload: { internshipId: string; studentIds: string[] }) => void
}) {
  const [internshipId, setInternshipId] = useState('')
  const [studentIds, setStudentIds] = useState<string[]>([])
  const internshipsQuery = useQuery({
    queryKey: ['certificate-internships'],
    queryFn: () => fetchData<InternshipCertificateOption[]>('/admin/certificates/internships'),
  })
  const studentsQuery = useQuery({
    queryKey: ['certificate-eligible-students', internshipId],
    queryFn: () =>
      fetchData<EligibleCertificateStudent[]>(
        `/admin/certificates/internships/${internshipId}/students`,
      ),
    enabled: Boolean(internshipId),
  })
  const students = studentsQuery.data ?? []

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault()
        onIssue({ internshipId, studentIds })
      }}
    >
      <label className="block space-y-1.5 text-sm font-medium text-brand-ink">
        <span>Internship</span>
        {internshipsQuery.isPending ? (
          <Skeleton className="h-11 w-full" />
        ) : internshipsQuery.isError ? (
          <ErrorCard error={internshipsQuery.error} />
        ) : (
          <select
            className="min-h-11 w-full rounded-lg border border-brand-border bg-white px-3 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
            onChange={(event) => {
              setInternshipId(event.target.value)
              setStudentIds([])
            }}
            required
            value={internshipId}
          >
            <option value="">Select an internship…</option>
            {(internshipsQuery.data ?? []).map((internship) => (
              <option key={internship.id} value={internship.id}>
                {internship.title} · {internship.company}
              </option>
            ))}
          </select>
        )}
      </label>

      {internshipId &&
        (studentsQuery.isPending ? (
          <Skeleton className="h-24 w-full" />
        ) : studentsQuery.isError ? (
          <ErrorCard error={studentsQuery.error} />
        ) : students.length ? (
          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold text-brand-ink">
              Eligible students (Selected/Hired with a top-three rank)
            </legend>
            <label className="flex items-center gap-2 text-sm text-brand-ink">
              <input
                checked={studentIds.length === students.length}
                onChange={(event) =>
                  setStudentIds(event.target.checked ? students.map(({ id }) => id) : [])
                }
                type="checkbox"
              />
              Select all {students.length}
            </label>
            <div className="max-h-64 space-y-2 overflow-y-auto rounded-lg border border-brand-border p-3">
              {students.map((student) => (
                <label
                  className="flex items-center gap-3 rounded-md p-2 text-sm hover:bg-brand-lavender/50"
                  key={student.id}
                >
                  <input
                    checked={studentIds.includes(student.id)}
                    onChange={(event) =>
                      setStudentIds((current) =>
                        event.target.checked
                          ? [...current, student.id]
                          : current.filter((id) => id !== student.id),
                      )
                    }
                    type="checkbox"
                  />
                  <span>
                    <span className="block font-medium text-brand-ink">{student.name}</span>
                    <span className="text-brand-muted">
                      {student.email} · Rank {student.rank}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        ) : (
          <p className="rounded-lg border border-brand-border p-4 text-sm text-brand-muted">
            No eligible students found. Interns must be Selected/Hired, have a manually assigned
            top-three rank, and not already have a certificate for this internship.
          </p>
        ))}

      <div className="flex justify-end gap-2">
        <Button onClick={onClose} type="button" variant="secondary">
          Cancel
        </Button>
        <Button disabled={pending || !internshipId || studentIds.length === 0} type="submit">
          {pending ? 'Issuing…' : `Generate ${studentIds.length} certificate(s)`}
        </Button>
      </div>
    </form>
  )
}

export function AdminResourcePage({ resource }: { resource: AdminResource }) {
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [sortBy, setSortBy] = useState('')
  const [order, setOrder] = useState<'asc' | 'desc'>('desc')
  const [editorRow, setEditorRow] = useState<AdminRow | null | undefined>(undefined)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [applicantTarget, setApplicantTarget] = useState<{
    type: 'internship' | 'job'
    id: string
    title: string
  } | null>(null)
  const [eventTarget, setEventTarget] = useState<AdminRow | null>(null)
  const listQuery = useQuery({
    queryKey: ['admin-resource', resource, page, search, status, sortBy, order],
    queryFn: () =>
      fetchPage<AdminRow>(`/admin/resources/${resource}`, {
        page,
        limit: 10,
        search,
        status: status || undefined,
        sortBy: sortBy || undefined,
        order,
      }),
  })
  const peopleQuery = useQuery({
    queryKey: ['admin-form-people', resource],
    queryFn: () =>
      fetchData<PersonOption[]>(resource === 'courses' ? '/admin/educators' : '/admin/recipients'),
    enabled: resource === 'courses',
  })
  const saveMutation = useMutation({
    mutationFn: ({ id, body }: { id?: string; body: Record<string, unknown> }) =>
      id
        ? updateData(`/admin/resources/${resource}/${id}`, body)
        : submitData(`/admin/resources/${resource}`, body),
    onSuccess: () => {
      toast.success(editorRow ? 'Record updated.' : 'Record created.')
      setEditorRow(undefined)
      setSelectedIds([])
      void queryClient.invalidateQueries({ queryKey: ['admin-resource', resource] })
    },
    onError: (error) => toast.error(getApiError(error)),
  })
  const batchCertificateMutation = useMutation({
    mutationFn: (payload: { internshipId: string; studentIds: string[] }) =>
      api.post('/admin/certificates/batch', payload),
    onSuccess: async (response) => {
      toast.success(response.data.message)
      setEditorRow(undefined)
      await queryClient.invalidateQueries({ queryKey: ['admin-resource', 'certificates'] })
    },
    onError: (error) => toast.error(getApiError(error)),
  })
  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteData(`/admin/resources/${resource}/${id}`),
    onSuccess: () => {
      toast.success(resource === 'certificates' ? 'Certificate revoked.' : 'Record deleted.')
      void queryClient.invalidateQueries({ queryKey: ['admin-resource', resource] })
    },
    onError: (error) => toast.error(getApiError(error)),
  })
  const certificateApprovalMutation = useMutation({
    mutationFn: ({
      id,
      action,
      feedback,
    }: {
      id: string
      action: 'approve' | 'reject'
      feedback?: string
    }) => api.post(`/admin/certificates/${id}/${action}`, feedback ? { feedback } : {}),
    onSuccess: async (response) => {
      toast.success(response.data.message)
      await queryClient.invalidateQueries({ queryKey: ['admin-resource', 'certificates'] })
    },
    onError: (error) => toast.error(getApiError(error)),
  })
  const rows = useMemo(() => listQuery.data?.data ?? [], [listQuery.data?.data])
  const meta = listQuery.data?.meta
  const columns = useMemo((): TableColumn<AdminRow>[] => {
    const selectedColumn: TableColumn<AdminRow> = {
      key: 'select',
      header: (
        <input
          aria-label="Select all records on this page"
          checked={rows.length > 0 && rows.every((row) => selectedIds.includes(row._id))}
          onChange={(event) =>
            setSelectedIds((current) =>
              event.target.checked
                ? [...new Set([...current, ...rows.map((row) => row._id)])]
                : current.filter((id) => !rows.some((row) => row._id === id)),
            )
          }
          type="checkbox"
        />
      ),
      render: (row) => (
        <input
          aria-label={`Select ${String(row.title ?? row.name ?? row.certificateId ?? row._id)}`}
          checked={selectedIds.includes(row._id)}
          onChange={(event) =>
            setSelectedIds((current) =>
              event.target.checked ? [...current, row._id] : current.filter((id) => id !== row._id),
            )
          }
          type="checkbox"
        />
      ),
    }
    const listingColumns = resourceColumns(resource).map(({ key, label }) => ({
      key,
      header: label,
      render: (row: AdminRow) =>
        key === 'status' ? (
          <Badge tone={badgeTone(String(cellValue(resource, row, key)))}>
            {cellValue(resource, row, key)}
          </Badge>
        ) : (
          cellValue(resource, row, key)
        ),
    }))
    const actionColumn: TableColumn<AdminRow> = {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          {(resource === 'internships' || resource === 'jobs') && user?.role !== 'Recruiter' && (
            <Button
              className="min-h-8 px-2 text-xs"
              onClick={() =>
                setApplicantTarget({
                  type: resource === 'jobs' ? 'job' : 'internship',
                  id: row._id,
                  title: String(row.title),
                })
              }
              variant="secondary"
            >
              Applicants
            </Button>
          )}
          {resource === 'events' && (
            <Button
              className="min-h-8 px-2 text-xs"
              onClick={() => setEventTarget(row)}
              variant="secondary"
            >
              Registrations
            </Button>
          )}
          {resource !== 'certificates' && (
            <Button
              className="min-h-8 px-2 text-xs"
              onClick={() => setEditorRow(row)}
              variant="secondary"
            >
              Edit
            </Button>
          )}
          {resource === 'certificates' && (
            <>
              {!row.revokedAt && String(row.status ?? 'Approved') === 'Approved' && (
                <>
                  <a
                    className="inline-flex min-h-8 items-center rounded-lg border border-brand-border px-2 text-xs font-semibold text-brand-dark hover:bg-brand-lavender"
                    href={`${api.defaults.baseURL}/certificates/${String(row.certificateId)}/pdf`}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    Download
                  </a>
                  <Button
                    className="min-h-8 px-2 text-xs"
                    onClick={() => {
                      void api
                        .post(`/admin/certificates/${row._id}/resend`)
                        .then((response) => toast.success(response.data.message))
                        .catch((error: unknown) => toast.error(getApiError(error)))
                    }}
                    variant="secondary"
                  >
                    Resend
                  </Button>
                </>
              )}
              {row.status === 'PendingApproval' && user?.role === 'SuperAdmin' && (
                <>
                  <Button
                    className="min-h-8 px-2 text-xs"
                    disabled={certificateApprovalMutation.isPending}
                    onClick={() =>
                      certificateApprovalMutation.mutate({
                        id: row._id,
                        action: 'approve',
                      })
                    }
                    variant="secondary"
                  >
                    Approve
                  </Button>
                  <Button
                    className="min-h-8 px-2 text-xs"
                    disabled={certificateApprovalMutation.isPending}
                    onClick={() => {
                      const feedback = window.prompt('Reason for rejecting this certificate request:')
                      if (feedback?.trim()) {
                        certificateApprovalMutation.mutate({
                          id: row._id,
                          action: 'reject',
                          feedback: feedback.trim(),
                        })
                      }
                    }}
                    variant="danger"
                  >
                    Reject
                  </Button>
                </>
              )}
            </>
          )}
          <Button
            aria-label={resource === 'certificates' ? 'Revoke certificate' : 'Delete record'}
            className="min-h-8 px-2 text-xs"
            disabled={deleteMutation.isPending}
            onClick={() => {
              const label = String(row.title ?? row.name ?? row.certificateId ?? 'this record')
              const action = resource === 'certificates' ? 'revoke' : 'delete'
              if (window.confirm(`Are you sure you want to ${action} ${label}?`)) {
                deleteMutation.mutate(row._id)
              }
            }}
            variant="danger"
          >
            {resource === 'certificates' ? 'Revoke' : <Trash2 size={14} />}
          </Button>
        </div>
      ),
    }
    return [selectedColumn, ...listingColumns, actionColumn]
  }, [certificateApprovalMutation, deleteMutation, resource, rows, selectedIds, user?.role])

  if (listQuery.isPending) return <PageLoading />
  if (listQuery.isError) return <ErrorCard error={listQuery.error} />

  const fields = resourceFields[resource]
  const editorOpen = editorRow !== undefined
  const people = peopleQuery.data ?? []

  return (
    <div className="space-y-6">
      <PageHeader
        action={
          <div className="flex flex-wrap gap-2">
            {selectedIds.length > 0 && (
              <Button
                disabled={deleteMutation.isPending}
                onClick={() => {
                  if (window.confirm(`Delete/revoke ${selectedIds.length} selected records?`)) {
                    void Promise.all(
                      selectedIds.map((id) => deleteData(`/admin/resources/${resource}/${id}`)),
                    )
                      .then(() => {
                        toast.success('Selected records updated.')
                        setSelectedIds([])
                        void queryClient.invalidateQueries({
                          queryKey: ['admin-resource', resource],
                        })
                      })
                      .catch((error: unknown) => toast.error(getApiError(error)))
                  }
                }}
                variant="danger"
              >
                <Trash2 size={15} /> Delete selected ({selectedIds.length})
              </Button>
            )}
            <Button onClick={() => downloadCsv(`${resource}.csv`, rows)} variant="secondary">
              <Download size={15} /> Export CSV
            </Button>
            <Button onClick={() => setEditorRow(null)}>
              <Plus size={16} />{' '}
              {resource === 'jobs'
                ? 'Post Job'
                : resource === 'certificates'
                  ? 'Generate Internship Certificates'
                  : 'Create'}
            </Button>
          </div>
        }
        description={`Search, filter, sort, and manage ${resource} with updates saved to the platform database.`}
        title={resourceTitles[resource]}
      />
      <Card className="space-y-4 p-4 sm:p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <label className="block w-full space-y-1.5 text-sm font-medium text-brand-ink md:max-w-sm">
            <span>Search {resource}</span>
            <span className="relative block">
              <Search
                aria-hidden="true"
                className="absolute left-3 top-3 text-brand-muted"
                size={16}
              />
              <input
                className="min-h-10 w-full rounded-lg border border-brand-border pl-9 pr-3 text-sm focus:border-brand focus:outline-none"
                onChange={(event) => {
                  setSearch(event.target.value)
                  setPage(1)
                }}
                placeholder="Search by name, title, company…"
                value={search}
              />
            </span>
          </label>
          {resourceFilters[resource].length > 0 && (
            <label className="block space-y-1.5 text-sm font-medium text-brand-ink">
              <span>Filter status</span>
              <select
                className="min-h-10 min-w-40 rounded-lg border border-brand-border bg-white px-3 text-sm"
                onChange={(event) => {
                  setStatus(event.target.value)
                  setPage(1)
                }}
                value={status}
              >
                <option value="">All statuses</option>
                {resourceFilters[resource].map((filter) => (
                  <option key={filter} value={filter}>
                    {filter}
                  </option>
                ))}
              </select>
            </label>
          )}
          {sortBy && (
            <Button
              onClick={() => setOrder((current) => (current === 'asc' ? 'desc' : 'asc'))}
              variant="secondary"
            >
              {order === 'asc' ? <ArrowUp size={15} /> : <ArrowDown size={15} />} Sort direction
            </Button>
          )}
        </div>
        <div className="overflow-x-auto">
          <div className="mb-2 flex flex-wrap gap-2 text-xs text-brand-muted">
            {resourceColumns(resource)
              .filter((column) => column.sortable)
              .map((column) => (
                <button
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 hover:bg-brand-lavender ${sortBy === column.key ? 'font-bold text-brand-dark' : ''}`}
                  key={column.key}
                  onClick={() => {
                    if (sortBy === column.key)
                      setOrder((current) => (current === 'asc' ? 'desc' : 'asc'))
                    else {
                      setSortBy(column.key)
                      setOrder('asc')
                    }
                  }}
                  type="button"
                >
                  Sort by {column.label}
                  {sortBy === column.key ? (
                    order === 'asc' ? (
                      <ArrowUp size={12} />
                    ) : (
                      <ArrowDown size={12} />
                    )
                  ) : (
                    <ArrowUpDown size={12} />
                  )}
                </button>
              ))}
          </div>
          <Table
            columns={columns}
            emptyMessage={`No ${resource} match these filters.`}
            rowKey="_id"
            rows={rows}
          />
        </div>
        <div className="flex flex-col justify-between gap-3 text-sm text-brand-muted sm:flex-row sm:items-center">
          <span>
            {meta?.total ?? 0} records · Page {meta?.page ?? 1} of {Math.max(meta?.pages ?? 1, 1)}
          </span>
          <div className="flex gap-2">
            <Button
              disabled={page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              variant="secondary"
            >
              <ChevronLeft size={15} /> Previous
            </Button>
            <Button
              disabled={page >= (meta?.pages ?? 1)}
              onClick={() => setPage((current) => current + 1)}
              variant="secondary"
            >
              Next <ChevronRight size={15} />
            </Button>
          </div>
        </div>
      </Card>

      <Modal
        onClose={() => setEditorRow(undefined)}
        open={editorOpen}
        title={
          resource === 'certificates'
            ? 'Generate internship certificates'
            : `${editorRow ? 'Edit' : 'Create'} ${resourceTitles[resource].replace(' Management', '').replace('Scheduler', '').trim()}`
        }
      >
        {resource === 'certificates' ? (
          <InternshipCertificateBatchEditor
            onClose={() => setEditorRow(undefined)}
            onIssue={(payload) => batchCertificateMutation.mutate(payload)}
            pending={batchCertificateMutation.isPending}
          />
        ) : peopleQuery.isError ? (
          <ErrorCard error={peopleQuery.error} />
        ) : (
          <ResourceEditor
            fields={fields}
            onClose={() => setEditorRow(undefined)}
            onSave={(body) => saveMutation.mutate({ id: editorRow?._id, body })}
            people={people}
            pending={saveMutation.isPending}
            row={editorRow ?? undefined}
          />
        )}
      </Modal>
      <ResourceApplicantsModal target={applicantTarget} onClose={() => setApplicantTarget(null)} />
      <EventRegistrationsModal event={eventTarget} onClose={() => setEventTarget(null)} />
    </div>
  )
}

type UserModalProps = {
  user?: AdminUser
  open: boolean
  pending: boolean
  onClose: () => void
  onSave: (payload: Record<string, unknown>) => void
}

function UserEditor({ user, open, pending, onClose, onSave }: UserModalProps) {
  const [name, setName] = useState(user?.name ?? '')
  const [email, setEmail] = useState(user?.email ?? '')
  const [role, setRole] = useState<AdminUser['role']>(user?.role ?? 'Student')
  const [status, setStatus] = useState<AdminUser['status']>(user?.status ?? 'Active')
  const [password, setPassword] = useState('')
  return (
    <Modal onClose={onClose} open={open} title={user ? 'Edit user' : 'Add user'}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault()
          onSave(user ? { name, email, role, status } : { name, email, role, status, password })
        }}
      >
        <label className="block space-y-1.5 text-sm font-medium text-brand-ink">
          Full name
          <input
            className="min-h-11 w-full rounded-lg border border-brand-border px-3"
            minLength={2}
            onChange={(event) => setName(event.target.value)}
            required
            value={name}
          />
        </label>
        <label className="block space-y-1.5 text-sm font-medium text-brand-ink">
          Email
          <input
            className="min-h-11 w-full rounded-lg border border-brand-border px-3"
            onChange={(event) => setEmail(event.target.value)}
            required
            type="email"
            value={email}
          />
        </label>
        {!user && (
          <label className="block space-y-1.5 text-sm font-medium text-brand-ink">
            Temporary password
            <input
              className="min-h-11 w-full rounded-lg border border-brand-border px-3"
              minLength={8}
              onChange={(event) => setPassword(event.target.value)}
              required
              type="password"
              value={password}
            />
          </label>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1.5 text-sm font-medium text-brand-ink">
            Role
            <select
              className="min-h-11 w-full rounded-lg border border-brand-border bg-white px-3"
              onChange={(event) => setRole(event.target.value as AdminUser['role'])}
              value={role}
            >
              {['SuperAdmin', 'Admin', 'Educator', 'Recruiter', 'Student'].map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1.5 text-sm font-medium text-brand-ink">
            Status
            <select
              className="min-h-11 w-full rounded-lg border border-brand-border bg-white px-3"
              onChange={(event) => setStatus(event.target.value as AdminUser['status'])}
              value={status}
            >
              {['Active', 'Inactive', 'Banned'].map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="flex justify-end gap-2 border-t border-brand-border pt-4">
          <Button onClick={onClose} type="button" variant="secondary">
            Cancel
          </Button>
          <Button disabled={pending} type="submit">
            {pending ? 'Saving…' : user ? 'Save changes' : 'Create user'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

type Permission = {
  resource: string
  create: boolean
  read: boolean
  update: boolean
  delete: boolean
}
type RoleMatrix = { role: string; permissions: Permission[] }

function RolePermissionsPanel() {
  const queryClient = useQueryClient()
  const [role, setRole] = useState('Admin')
  const [changed, setChanged] = useState<RoleMatrix | null>(null)
  const query = useQuery({
    queryKey: ['role-permissions'],
    queryFn: () => fetchData<RoleMatrix[]>('/roles'),
  })
  const save = useMutation({
    mutationFn: (matrix: RoleMatrix) =>
      putData(`/roles/${matrix.role}`, { permissions: matrix.permissions }),
    onSuccess: () => {
      toast.success('Permission matrix saved.')
      setChanged(null)
      void queryClient.invalidateQueries({ queryKey: ['role-permissions'] })
    },
    onError: (error) => toast.error(getApiError(error)),
  })
  const matrix = changed?.role === role ? changed : query.data?.find((item) => item.role === role)
  if (query.isPending) return <Skeleton className="h-64 w-full" />
  if (query.isError) return <ErrorCard error={query.error} />
  const updatePermission = (
    resource: string,
    action: keyof Omit<Permission, 'resource'>,
    checked: boolean,
  ) => {
    if (!matrix) return
    setChanged({
      ...matrix,
      permissions: matrix.permissions.map((permission) =>
        permission.resource === resource ? { ...permission, [action]: checked } : permission,
      ),
    })
  }
  return (
    <div className="space-y-5">
      <Tabs
        activeKey={role}
        items={query.data.map((item) => ({ key: item.role, label: item.role }))}
        onChange={(key) => {
          setRole(key)
          setChanged(null)
        }}
      />
      <div className="overflow-x-auto rounded-xl border border-brand-border">
        <table className="w-full min-w-[700px] text-left text-sm">
          <thead className="bg-brand-lavender/70 text-xs uppercase text-brand-muted">
            <tr>
              <th className="px-4 py-3">Resource</th>
              {(['create', 'read', 'update', 'delete'] as const).map((action) => (
                <th className="px-4 py-3" key={action}>
                  {action}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-border">
            {matrix?.permissions.map((permission) => (
              <tr key={permission.resource}>
                <th className="px-4 py-3 font-semibold capitalize text-brand-ink">
                  {permission.resource}
                </th>
                {(['create', 'read', 'update', 'delete'] as const).map((action) => (
                  <td className="px-4 py-3" key={action}>
                    <input
                      aria-label={`${permission.resource} ${action}`}
                      checked={permission[action]}
                      className="h-4 w-4 accent-violet-700"
                      onChange={(event) =>
                        updatePermission(permission.resource, action, event.target.checked)
                      }
                      type="checkbox"
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex justify-end">
        <Button
          disabled={!changed || save.isPending}
          onClick={() => changed && save.mutate(changed)}
        >
          {save.isPending ? 'Saving…' : 'Save permissions'}
        </Button>
      </div>
    </div>
  )
}

export function AdminUsersTable() {
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [editing, setEditing] = useState<AdminUser | undefined>()
  const [createOpen, setCreateOpen] = useState(false)
  const query = useQuery({
    queryKey: ['admin-users', page, search, status, roleFilter],
    queryFn: () =>
      fetchPage<AdminUser>('/admin/users', {
        page,
        limit: 10,
        search,
        status: status || undefined,
        role: roleFilter || undefined,
      }),
  })
  const save = useMutation({
    mutationFn: ({ id, body }: { id?: string; body: Record<string, unknown> }) =>
      id ? updateData(`/admin/users/${id}`, body) : submitData('/admin/users', body),
    onSuccess: () => {
      toast.success('User saved.')
      setEditing(undefined)
      setCreateOpen(false)
      void queryClient.invalidateQueries({ queryKey: ['admin-users'] })
    },
    onError: (error) => toast.error(getApiError(error)),
  })
  const remove = useMutation({
    mutationFn: (id: string) => deleteData(`/admin/users/${id}`),
    onSuccess: () => {
      toast.success('User deleted.')
      void queryClient.invalidateQueries({ queryKey: ['admin-users'] })
    },
    onError: (error) => toast.error(getApiError(error)),
  })
  const reset = useMutation({
    mutationFn: (id: string) => submitData(`/admin/users/${id}/password-reset`, {}),
    onSuccess: () => toast.success('Password reset instructions sent.'),
    onError: (error) => toast.error(getApiError(error)),
  })
  const rows = query.data?.data ?? []
  const columns: TableColumn<AdminUser>[] = [
    {
      key: 'name',
      header: 'Name',
      render: (row) => (
        <span>
          <strong className="block">{row.name}</strong>
          <small className="text-brand-muted">{row.email}</small>
        </span>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      render: (row) => (
        <Badge
          tone={
            row.role === 'Admin' || row.role === 'SuperAdmin'
              ? 'purple'
              : row.role === 'Educator'
                ? 'blue'
                : 'green'
          }
        >
          {row.role}
        </Badge>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <Badge tone={badgeTone(row.status)}>{row.status}</Badge>,
    },
    { key: 'createdAt', header: 'Joined', render: (row) => formatDate(row.createdAt) },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          <Button
            className="min-h-8 px-2 text-xs"
            onClick={() => setEditing(row)}
            variant="secondary"
          >
            Edit
          </Button>
          <Button
            className="min-h-8 px-2 text-xs"
            disabled={reset.isPending || row.status !== 'Active'}
            onClick={() => reset.mutate(row._id)}
            variant="secondary"
          >
            Reset password
          </Button>
          <Button
            aria-label={`Delete ${row.name}`}
            className="min-h-8 px-2"
            disabled={remove.isPending || row.role === 'SuperAdmin'}
            onClick={() => {
              if (window.confirm(`Delete ${row.name}'s account? This cannot be undone.`))
                remove.mutate(row._id)
            }}
            variant="danger"
          >
            <Trash2 size={14} />
          </Button>
        </div>
      ),
    },
  ]
  if (query.isPending) return <PageLoading />
  if (query.isError) return <ErrorCard error={query.error} />
  const exportRows = rows.map(
    ({ name, email, role, status: userStatus, createdAt, lastLogin }) => ({
      name,
      email,
      role,
      status: userStatus,
      joined: createdAt,
      lastLogin,
    }),
  )
  return (
    <div className="space-y-5">
      <Card className="space-y-4 p-4 sm:p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-end">
          <label className="block flex-1 space-y-1.5 text-sm font-medium text-brand-ink">
            Search users
            <span className="relative block">
              <Search
                aria-hidden="true"
                className="absolute left-3 top-3 text-brand-muted"
                size={16}
              />
              <input
                className="min-h-10 w-full rounded-lg border border-brand-border pl-9 pr-3"
                onChange={(event) => {
                  setSearch(event.target.value)
                  setPage(1)
                }}
                placeholder="Name or email"
                value={search}
              />
            </span>
          </label>
          <label className="block space-y-1.5 text-sm font-medium text-brand-ink">
            Role
            <select
              className="min-h-10 min-w-36 rounded-lg border border-brand-border bg-white px-3"
              onChange={(event) => {
                setRoleFilter(event.target.value)
                setPage(1)
              }}
              value={roleFilter}
            >
              <option value="">All roles</option>
              {['SuperAdmin', 'Admin', 'Educator', 'Recruiter', 'Student'].map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label className="block space-y-1.5 text-sm font-medium text-brand-ink">
            Status
            <select
              className="min-h-10 min-w-36 rounded-lg border border-brand-border bg-white px-3"
              onChange={(event) => {
                setStatus(event.target.value)
                setPage(1)
              }}
              value={status}
            >
              <option value="">All statuses</option>
              {['Active', 'Inactive', 'Banned'].map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
        </div>
        <Table
          columns={columns}
          emptyMessage="No users match these filters."
          rowKey="_id"
          rows={rows}
        />
      </Card>
      <div className="flex flex-col justify-between gap-3 text-sm text-brand-muted sm:flex-row sm:items-center">
        <span>
          {query.data.meta.total} users · Page {query.data.meta.page} of{' '}
          {Math.max(query.data.meta.pages, 1)}
        </span>
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={page <= 1}
            onClick={() => setPage((current) => current - 1)}
            variant="secondary"
          >
            <ChevronLeft size={15} /> Previous
          </Button>
          <Button
            disabled={page >= query.data.meta.pages}
            onClick={() => setPage((current) => current + 1)}
            variant="secondary"
          >
            Next <ChevronRight size={15} />
          </Button>
          <Button
            onClick={() => downloadCsv('techsprout-users.csv', exportRows)}
            variant="secondary"
          >
            <Download size={15} /> Export CSV
          </Button>
        </div>
      </div>
      <UserEditor
        open={createOpen || Boolean(editing)}
        onClose={() => {
          setCreateOpen(false)
          setEditing(undefined)
        }}
        onSave={(body) => save.mutate({ id: editing?._id, body })}
        pending={save.isPending}
        user={editing}
      />
    </div>
  )
}

export function AdminUsersPageLegacy() {
  const [tab, setTab] = useState('users')
  return (
    <div className="space-y-6">
      <PageHeader
        action={
          tab === 'users' ? (
            <Button onClick={() => window.dispatchEvent(new Event('techsprout:admin-add-user'))}>
              <Plus size={15} /> Add User
            </Button>
          ) : undefined
        }
        description="Manage accounts and review role-based access controls."
        title="User Management & RBAC"
      />
      <Tabs
        activeKey={tab}
        items={[
          { key: 'users', label: 'Users' },
          { key: 'roles', label: 'Roles & Permissions' },
        ]}
        onChange={setTab}
      />
      {tab === 'users' ? <UsersTabWithAddButton /> : <RolePermissionsPanel />}
    </div>
  )
}

function UsersTabWithAddButton() {
  const [createOpen, setCreateOpen] = useState(false)
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [editing, setEditing] = useState<AdminUser | undefined>()
  const query = useQuery({
    queryKey: ['admin-users', page, search, status, roleFilter],
    queryFn: () =>
      fetchPage<AdminUser>('/admin/users', {
        page,
        limit: 10,
        search,
        status: status || undefined,
        role: roleFilter || undefined,
      }),
  })
  const save = useMutation({
    mutationFn: ({ id, body }: { id?: string; body: Record<string, unknown> }) =>
      id ? updateData(`/admin/users/${id}`, body) : submitData('/admin/users', body),
    onSuccess: () => {
      toast.success('User saved.')
      setEditing(undefined)
      setCreateOpen(false)
      void queryClient.invalidateQueries({ queryKey: ['admin-users'] })
    },
    onError: (error) => toast.error(getApiError(error)),
  })
  const remove = useMutation({
    mutationFn: (id: string) => deleteData(`/admin/users/${id}`),
    onSuccess: () => {
      toast.success('User deleted.')
      void queryClient.invalidateQueries({ queryKey: ['admin-users'] })
    },
    onError: (error) => toast.error(getApiError(error)),
  })
  const reset = useMutation({
    mutationFn: (id: string) => submitData(`/admin/users/${id}/password-reset`, {}),
    onSuccess: () => toast.success('Password reset instructions sent.'),
    onError: (error) => toast.error(getApiError(error)),
  })
  const rows = query.data?.data ?? []
  const columns: TableColumn<AdminUser>[] = [
    {
      key: 'name',
      header: 'Name',
      render: (row) => (
        <span>
          <strong className="block">{row.name}</strong>
          <small className="text-brand-muted">{row.email}</small>
        </span>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      render: (row) => (
        <Badge
          tone={
            row.role === 'Admin' || row.role === 'SuperAdmin'
              ? 'purple'
              : row.role === 'Educator'
                ? 'blue'
                : 'green'
          }
        >
          {row.role}
        </Badge>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <Badge tone={badgeTone(row.status)}>{row.status}</Badge>,
    },
    { key: 'createdAt', header: 'Joined', render: (row) => formatDate(row.createdAt) },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          <Button
            className="min-h-8 px-2 text-xs"
            onClick={() => setEditing(row)}
            variant="secondary"
          >
            Edit
          </Button>
          <Button
            className="min-h-8 px-2 text-xs"
            disabled={reset.isPending || row.status !== 'Active'}
            onClick={() => reset.mutate(row._id)}
            variant="secondary"
          >
            Reset password
          </Button>
          <Button
            aria-label={`Delete ${row.name}`}
            className="min-h-8 px-2"
            disabled={remove.isPending || row.role === 'SuperAdmin'}
            onClick={() => {
              if (window.confirm(`Delete ${row.name}'s account? This cannot be undone.`))
                remove.mutate(row._id)
            }}
            variant="danger"
          >
            <Trash2 size={14} />
          </Button>
        </div>
      ),
    },
  ]
  if (query.isPending) return <PageLoading />
  if (query.isError) return <ErrorCard error={query.error} />
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-end">
        <label className="block flex-1 space-y-1.5 text-sm font-medium text-brand-ink">
          Search users
          <span className="relative block">
            <Search
              aria-hidden="true"
              className="absolute left-3 top-3 text-brand-muted"
              size={16}
            />
            <input
              className="min-h-10 w-full rounded-lg border border-brand-border pl-9 pr-3"
              onChange={(event) => {
                setSearch(event.target.value)
                setPage(1)
              }}
              placeholder="Name or email"
              value={search}
            />
          </span>
        </label>
        <label className="block space-y-1.5 text-sm font-medium text-brand-ink">
          Role
          <select
            className="min-h-10 min-w-36 rounded-lg border border-brand-border bg-white px-3"
            onChange={(event) => {
              setRoleFilter(event.target.value)
              setPage(1)
            }}
            value={roleFilter}
          >
            <option value="">All roles</option>
            {['SuperAdmin', 'Admin', 'Educator', 'Recruiter', 'Student'].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <label className="block space-y-1.5 text-sm font-medium text-brand-ink">
          Status
          <select
            className="min-h-10 min-w-36 rounded-lg border border-brand-border bg-white px-3"
            onChange={(event) => {
              setStatus(event.target.value)
              setPage(1)
            }}
            value={status}
          >
            <option value="">All statuses</option>
            {['Active', 'Inactive', 'Banned'].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <Button onClick={() => downloadCsv('techsprout-users.csv', rows)} variant="secondary">
          <Download size={15} /> Export CSV
        </Button>
      </div>
      <Table
        columns={columns}
        emptyMessage="No users match these filters."
        rowKey="_id"
        rows={rows}
      />
      <div className="flex items-center justify-between gap-3 text-sm text-brand-muted">
        <span>
          {query.data.meta.total} users · Page {query.data.meta.page} of{' '}
          {Math.max(query.data.meta.pages, 1)}
        </span>
        <div className="flex gap-2">
          <Button
            disabled={page <= 1}
            onClick={() => setPage((current) => current - 1)}
            variant="secondary"
          >
            <ChevronLeft size={15} /> Previous
          </Button>
          <Button
            disabled={page >= query.data.meta.pages}
            onClick={() => setPage((current) => current + 1)}
            variant="secondary"
          >
            Next <ChevronRight size={15} />
          </Button>
        </div>
      </div>
      <div className="hidden">
        <AdminAddUserEvent onAdd={() => setCreateOpen(true)} />
      </div>
      <UserEditor
        open={createOpen || Boolean(editing)}
        onClose={() => {
          setCreateOpen(false)
          setEditing(undefined)
        }}
        onSave={(body) => save.mutate({ id: editing?._id, body })}
        pending={save.isPending}
        user={editing}
      />
    </div>
  )
}

function AdminAddUserEvent({ onAdd }: { onAdd: () => void }) {
  useEffect(() => {
    const listener = () => onAdd()
    window.addEventListener('techsprout:admin-add-user', listener)
    return () => window.removeEventListener('techsprout:admin-add-user', listener)
  }, [onAdd])
  return null
}

export function RecruiterDashboardPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        description="Manage the internship and job listings assigned to your recruiter account."
        title="Recruiter Dashboard"
      />
      <div className="grid gap-4 md:grid-cols-2">
        {[
          {
            title: 'Internships',
            description: 'Create and manage internship opportunities for students.',
            to: '/recruiter/internships',
          },
          {
            title: 'Jobs',
            description: 'Create and manage open job opportunities.',
            to: '/recruiter/jobs',
          },
        ].map((item) => (
          <UnifiedFeatureCard
            description={item.description}
            href={item.to}
            icon={<BriefcaseBusiness aria-hidden="true" size={25} />}
            key={item.to}
            linkLabel={`Open ${item.title.toLowerCase()}`}
            title={item.title}
            headingAs="h2"
          />
        ))}
      </div>
    </div>
  )
}

export function AdminDashboardPage() {
  const { user } = useAuth()
  const query = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: () =>
      fetchData<{
        kpis: { totalUsers: number; students: number; interns: number; educators: number }
        userGrowth: { month: string; users: number }[]
        platformStats: { name: string; value: number }[]
        counts: Record<string, number>
        recentActivity: Record<string, unknown>[]
      }>('/admin/dashboard'),
  })
  if (query.isPending) return <PageLoading />
  if (query.isError) return <ErrorCard error={query.error} />
  const { kpis, userGrowth, platformStats, counts, recentActivity } = query.data
  const kpiCards = [
    { label: 'Total Users', value: kpis.totalUsers, icon: Users, tone: 'bg-violet-100 text-brand' },
    {
      label: 'Students',
      value: kpis.students,
      icon: GraduationCap,
      tone: 'bg-green-100 text-green-700',
    },
    {
      label: 'Interns Hired',
      value: kpis.interns,
      icon: BriefcaseBusiness,
      tone: 'bg-blue-100 text-blue-700',
    },
    { label: 'Educators', value: kpis.educators, icon: Award, tone: 'bg-amber-100 text-amber-700' },
  ]
  return (
    <div className="space-y-6">
      <PageHeader
        description="Live activity and platform health at a glance."
        title={user?.role === 'SuperAdmin' ? 'Super Admin Dashboard' : 'Admin Dashboard'}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map(({ label, value, icon: Icon, tone }) => (
          <UnifiedStatCard
            icon={<span className={`grid h-12 w-12 place-items-center rounded-xl ${tone}`}><Icon aria-hidden="true" size={22} /></span>}
            key={label}
            label={label}
            value={value}
          />
        ))}
      </div>
      <Suspense
        fallback={
          <div
            aria-label="Loading dashboard charts"
            className="grid min-h-[22rem] animate-pulse gap-5 rounded-xl bg-brand-border/30 xl:grid-cols-[minmax(0,1.7fr)_minmax(280px,1fr)]"
            role="status"
          />
        }
      >
        <AdminDashboardCharts
          counts={counts}
          platformStats={platformStats}
          userGrowth={userGrowth}
        />
      </Suspense>
      <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        <UnifiedDashboardCard padding="default" title="Recent activity">
          <div className="mt-4 divide-y divide-brand-border">
            {recentActivity.length ? (
              recentActivity.map((item, index) => {
                const actor = item.actor as { name?: string } | undefined
                return (
                  <div
                    className="flex gap-3 py-3 first:pt-0 last:pb-0"
                    key={String(item._id ?? index)}
                  >
                    <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-lavender text-brand">
                      <Activity size={15} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <strong className="block text-sm text-brand-ink">
                        {String(item.action).replace(/_/g, ' ').toLowerCase()}
                      </strong>
                      <small className="text-brand-muted">
                        {actor?.name ?? 'Admin'} · {String(item.resource)}
                      </small>
                    </span>
                    <small className="shrink-0 text-xs text-brand-muted">
                      {formatDate(item.timestamp)}
                    </small>
                  </div>
                )
              })
            ) : (
              <p className="py-6 text-sm text-brand-muted">
                No administration activity has been recorded yet.
              </p>
            )}
          </div>
        </UnifiedDashboardCard>
        <UnifiedDashboardCard padding="default" title="Quick actions">
          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
            {[
              { to: '/admin/users', label: 'Manage users', icon: Users },
              { to: '/admin/internships', label: 'Create internship', icon: BriefcaseBusiness },
              { to: '/admin/events', label: 'Create event', icon: CalendarDays },
              { to: '/admin/reports', label: 'Open reports', icon: FileText },
            ]
              .filter(({ to }) => user?.role === 'SuperAdmin' || to !== '/admin/users')
              .map(({ to, label, icon: Icon }) => (
                <Link
                  className="flex min-h-11 items-center gap-3 rounded-xl border border-brand-border px-3 text-sm font-semibold text-brand-dark transition hover:border-brand hover:bg-brand-lavender/50"
                  key={to}
                  to={to}
                >
                  <Icon size={17} />
                  {label}
                </Link>
              ))}
          </div>
        </UnifiedDashboardCard>
      </div>
    </div>
  )
}

export function AdminUsersPageEntry() {
  const [tab, setTab] = useState('users')
  return (
    <div className="space-y-6">
      <PageHeader
        description="Manage accounts and review role-based access controls."
        title="User Management & RBAC"
      />
      <Tabs
        activeKey={tab}
        items={[
          { key: 'users', label: 'Users' },
          { key: 'roles', label: 'Roles & Permissions' },
        ]}
        onChange={setTab}
      />
      {tab === 'users' ? <UsersTab /> : <RolePermissionsPanel />}
    </div>
  )
}

function UsersTab() {
  const [createOpen, setCreateOpen] = useState(false)
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [sortBy, setSortBy] = useState<
    'name' | 'email' | 'role' | 'status' | 'createdAt' | 'lastLogin'
  >('createdAt')
  const [order, setOrder] = useState<'asc' | 'desc'>('desc')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [editing, setEditing] = useState<AdminUser | undefined>()
  const query = useQuery({
    queryKey: ['admin-users', page, search, status, roleFilter, sortBy, order],
    queryFn: () =>
      fetchPage<AdminUser>('/admin/users', {
        page,
        limit: 10,
        search,
        status: status || undefined,
        role: roleFilter || undefined,
        sortBy,
        order,
      }),
  })
  const save = useMutation({
    mutationFn: ({ id, body }: { id?: string; body: Record<string, unknown> }) =>
      id ? updateData(`/admin/users/${id}`, body) : submitData('/admin/users', body),
    onSuccess: () => {
      toast.success('User saved.')
      setEditing(undefined)
      setCreateOpen(false)
      void queryClient.invalidateQueries({ queryKey: ['admin-users'] })
    },
    onError: (error) => toast.error(getApiError(error)),
  })
  const remove = useMutation({
    mutationFn: (id: string) => deleteData(`/admin/users/${id}`),
    onSuccess: () => {
      toast.success('User deleted.')
      void queryClient.invalidateQueries({ queryKey: ['admin-users'] })
    },
    onError: (error) => toast.error(getApiError(error)),
  })
  const reset = useMutation({
    mutationFn: (id: string) => submitData(`/admin/users/${id}/password-reset`, {}),
    onSuccess: () => toast.success('Password reset instructions sent.'),
    onError: (error) => toast.error(getApiError(error)),
  })
  const rows = useMemo(() => query.data?.data ?? [], [query.data?.data])
  const selectedRows = rows.filter((row) => selectedIds.includes(row._id))
  const sortableHeader = (key: typeof sortBy, label: string) => (
    <button
      className="inline-flex items-center gap-1 font-semibold"
      onClick={() => {
        if (sortBy === key) setOrder((current) => (current === 'asc' ? 'desc' : 'asc'))
        else {
          setSortBy(key)
          setOrder('asc')
        }
        setSelectedIds([])
      }}
      type="button"
    >
      {label}
      {sortBy === key ? (
        order === 'asc' ? (
          <ArrowUp size={13} />
        ) : (
          <ArrowDown size={13} />
        )
      ) : (
        <ArrowUpDown size={13} />
      )}
    </button>
  )
  const columns: TableColumn<AdminUser>[] = [
    {
      key: 'select',
      header: (
        <input
          aria-label="Select all users on this page"
          checked={rows.length > 0 && rows.every((row) => selectedIds.includes(row._id))}
          onChange={(event) =>
            setSelectedIds((current) =>
              event.target.checked
                ? [...new Set([...current, ...rows.map((row) => row._id)])]
                : current.filter((id) => !rows.some((row) => row._id === id)),
            )
          }
          type="checkbox"
        />
      ),
      render: (row) => (
        <input
          aria-label={`Select ${row.name}`}
          checked={selectedIds.includes(row._id)}
          onChange={(event) =>
            setSelectedIds((current) =>
              event.target.checked ? [...current, row._id] : current.filter((id) => id !== row._id),
            )
          }
          type="checkbox"
        />
      ),
    },
    {
      key: 'name',
      header: sortableHeader('name', 'Name'),
      render: (row) => (
        <span>
          <strong className="block">{row.name}</strong>
          <small className="text-brand-muted">{row.email}</small>
        </span>
      ),
    },
    {
      key: 'role',
      header: sortableHeader('role', 'Role'),
      render: (row) => (
        <Badge
          tone={
            row.role === 'Admin' || row.role === 'SuperAdmin'
              ? 'purple'
              : row.role === 'Educator'
                ? 'blue'
                : 'green'
          }
        >
          {row.role}
        </Badge>
      ),
    },
    {
      key: 'status',
      header: sortableHeader('status', 'Status'),
      render: (row) => <Badge tone={badgeTone(row.status)}>{row.status}</Badge>,
    },
    {
      key: 'createdAt',
      header: sortableHeader('createdAt', 'Joined'),
      render: (row) => formatDate(row.createdAt),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          <Button
            className="min-h-8 px-2 text-xs"
            onClick={() => setEditing(row)}
            variant="secondary"
          >
            Edit
          </Button>
          <Button
            className="min-h-8 px-2 text-xs"
            disabled={reset.isPending || row.status !== 'Active'}
            onClick={() => reset.mutate(row._id)}
            variant="secondary"
          >
            Reset password
          </Button>
          <Button
            aria-label={`Delete ${row.name}`}
            className="min-h-8 px-2"
            disabled={remove.isPending || row.role === 'SuperAdmin'}
            onClick={() => {
              if (window.confirm(`Delete ${row.name}'s account? This cannot be undone.`))
                remove.mutate(row._id)
            }}
            variant="danger"
          >
            <Trash2 size={14} />
          </Button>
        </div>
      ),
    },
  ]
  if (query.isPending) return <PageLoading />
  if (query.isError) return <ErrorCard error={query.error} />
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-end">
        <label className="block flex-1 space-y-1.5 text-sm font-medium text-brand-ink">
          Search users
          <span className="relative block">
            <Search
              aria-hidden="true"
              className="absolute left-3 top-3 text-brand-muted"
              size={16}
            />
            <input
              className="min-h-10 w-full rounded-lg border border-brand-border pl-9 pr-3"
              onChange={(event) => {
                setSearch(event.target.value)
                setPage(1)
                setSelectedIds([])
              }}
              placeholder="Name or email"
              value={search}
            />
          </span>
        </label>
        <label className="block space-y-1.5 text-sm font-medium text-brand-ink">
          Role
          <select
            className="min-h-10 min-w-36 rounded-lg border border-brand-border bg-white px-3"
            onChange={(event) => {
              setRoleFilter(event.target.value)
              setPage(1)
              setSelectedIds([])
            }}
            value={roleFilter}
          >
            <option value="">All roles</option>
            {['SuperAdmin', 'Admin', 'Educator', 'Recruiter', 'Student'].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <label className="block space-y-1.5 text-sm font-medium text-brand-ink">
          Status
          <select
            className="min-h-10 min-w-36 rounded-lg border border-brand-border bg-white px-3"
            onChange={(event) => {
              setStatus(event.target.value)
              setPage(1)
              setSelectedIds([])
            }}
            value={status}
          >
            <option value="">All statuses</option>
            {['Active', 'Inactive', 'Banned'].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <Button
          disabled={!selectedRows.length}
          onClick={() => downloadCsv('techsprout-selected-users.csv', selectedRows)}
          variant="secondary"
        >
          <Download size={15} /> Export selected ({selectedRows.length})
        </Button>
        <Button onClick={() => downloadCsv('techsprout-users.csv', rows)} variant="secondary">
          <Download size={15} /> Export CSV
        </Button>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus size={15} /> Add User
        </Button>
      </div>
      <Table
        columns={columns}
        emptyMessage="No users match these filters."
        rowKey="_id"
        rows={rows}
      />
      <div className="flex items-center justify-between gap-3 text-sm text-brand-muted">
        <span>
          {query.data.meta.total} users · Page {query.data.meta.page} of{' '}
          {Math.max(query.data.meta.pages, 1)}
        </span>
        <div className="flex gap-2">
          <Button
            disabled={page <= 1}
            onClick={() => {
              setPage((current) => current - 1)
              setSelectedIds([])
            }}
            variant="secondary"
          >
            <ChevronLeft size={15} /> Previous
          </Button>
          <Button
            disabled={page >= query.data.meta.pages}
            onClick={() => {
              setPage((current) => current + 1)
              setSelectedIds([])
            }}
            variant="secondary"
          >
            Next <ChevronRight size={15} />
          </Button>
        </div>
      </div>
      <UserEditor
        open={createOpen || Boolean(editing)}
        onClose={() => {
          setCreateOpen(false)
          setEditing(undefined)
        }}
        onSave={(body) => save.mutate({ id: editing?._id, body })}
        pending={save.isPending}
        user={editing}
      />
    </div>
  )
}

export function AdminUsersPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        description="Manage accounts and review role-based access controls."
        title="User Management & RBAC"
      />
      <AdminUsersTabs />
    </div>
  )
}

function AdminUsersTabs() {
  const [tab, setTab] = useState('users')
  return (
    <>
      <Tabs
        activeKey={tab}
        items={[
          { key: 'users', label: 'Users' },
          { key: 'roles', label: 'Roles & Permissions' },
        ]}
        onChange={setTab}
      />
      {tab === 'users' ? <UsersTab /> : <RolePermissionsPanel />}
    </>
  )
}

export function AdminSettingsPage() {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: ['admin-settings'],
    queryFn: () => fetchData<AdminSettings>('/admin/settings'),
  })
  const [siteName, setSiteName] = useState('')
  const [contactEmail, setContactEmail] = useState('')
  const save = useMutation({
    mutationFn: (body: Partial<AdminSettings>) =>
      updateData<AdminSettings>('/admin/settings', body),
    onSuccess: (response) => {
      toast.success('Platform settings saved.')
      void queryClient.invalidateQueries({ queryKey: ['admin-settings'] })
      void queryClient.invalidateQueries({ queryKey: ['public-settings'] })
      if (response.data) {
        setSiteName(response.data.siteName)
        setContactEmail(response.data.contactEmail)
      }
    },
    onError: (error) => toast.error(getApiError(error)),
  })
  const smtp = useMutation({
    mutationFn: () => submitData('/admin/settings/test-smtp', {}),
    onSuccess: (response) => toast.success(response.message),
    onError: (error) => toast.error(getApiError(error)),
  })
  if (query.isPending) return <PageLoading />
  if (query.isError) return <ErrorCard error={query.error} />
  const settings = query.data
  const toggles: Array<{ key: keyof AdminSettings; label: string; description: string }> = [
    {
      key: 'jobsModule',
      label: 'Jobs Module',
      description: 'Hide jobs and block public job browsing and applications.',
    },
    {
      key: 'eventsModule',
      label: 'Events Module',
      description: 'Hide events and block public registration endpoints.',
    },
    {
      key: 'notifications',
      label: 'Notifications',
      description: 'Enable in-app and email notifications.',
    },
    {
      key: 'allowRegistrations',
      label: 'Allow Registrations',
      description: 'Allow new accounts for enabled portal roles to sign up.',
    },
    {
      key: 'studentPortalEnabled',
      label: 'Student Portal',
      description: 'Show Student on sign-up and login, and allow Student accounts to authenticate.',
    },
    {
      key: 'educatorPortalEnabled',
      label: 'Educator Portal',
      description:
        'Show Educator on sign-up and login, and allow Educator accounts to authenticate.',
    },
    {
      key: 'recruiterPortalEnabled',
      label: 'Recruiter Portal',
      description:
        'Show Recruiter on sign-up and login, and allow Recruiter accounts to authenticate.',
    },
    {
      key: 'maintenanceMode',
      label: 'Maintenance Mode',
      description: 'Temporarily block public APIs while retaining admin access.',
    },
  ]
  return (
    <div className="space-y-6">
      <PageHeader
        description="Control platform modules, registration, notifications, and branding."
        title="Platform Settings"
      />
      <div className="grid gap-5 xl:grid-cols-[1.2fr_1fr]">
        <Card className="divide-y divide-brand-border p-5">
          <h2 className="pb-4 font-bold text-brand-ink">Platform modules</h2>
          {toggles.map(({ key, label, description }) => (
            <div className="flex items-center justify-between gap-5 py-4" key={key}>
              <div>
                <h3 className="text-sm font-semibold text-brand-ink">{label}</h3>
                <p className="mt-1 text-xs leading-5 text-brand-muted">{description}</p>
              </div>
              <Toggle
                checked={Boolean(settings[key])}
                label={label}
                onCheckedChange={(checked) => save.mutate({ [key]: checked })}
              />
            </div>
          ))}
          {save.isPending && (
            <p className="pt-3 text-xs text-brand-muted" role="status">
              Saving setting…
            </p>
          )}
        </Card>
        <div className="space-y-5">
          <Card className="p-5">
            <h2 className="font-bold text-brand-ink">Branding & contact</h2>
            <form
              className="mt-4 space-y-4"
              onSubmit={(event) => {
                event.preventDefault()
                save.mutate({ siteName, contactEmail })
              }}
            >
              <label className="block space-y-1.5 text-sm font-medium text-brand-ink">
                Site name
                <input
                  className="min-h-11 w-full rounded-lg border border-brand-border px-3"
                  minLength={2}
                  onChange={(event) => setSiteName(event.target.value)}
                  required
                  value={siteName || settings.siteName}
                />
              </label>
              <label className="block space-y-1.5 text-sm font-medium text-brand-ink">
                Contact email
                <input
                  className="min-h-11 w-full rounded-lg border border-brand-border px-3"
                  onChange={(event) => setContactEmail(event.target.value)}
                  required
                  type="email"
                  value={contactEmail || settings.contactEmail}
                />
              </label>
              <Button disabled={save.isPending} type="submit">
                Save branding
              </Button>
            </form>
          </Card>
          <Card className="p-5">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-100 text-brand">
                <Settings size={19} />
              </span>
              <div>
                <h2 className="font-bold text-brand-ink">Email delivery</h2>
                <p className="mt-1 text-sm leading-6 text-brand-muted">
                  Send a diagnostic message to the configured contact email address.
                </p>
              </div>
            </div>
            <Button
              className="mt-4"
              disabled={smtp.isPending}
              onClick={() => smtp.mutate()}
              variant="secondary"
            >
              <Activity size={15} />
              {smtp.isPending ? 'Testing…' : 'Test SMTP connection'}
            </Button>
          </Card>
        </div>
      </div>
      <Card className="p-5">
        <div className="mb-5">
          <h2 className="font-bold text-brand-ink">Navigation visibility</h2>
          <p className="mt-1 text-sm leading-6 text-brand-muted">
            Turn sections on or off for everyone. Disabled sections disappear from menus and their
            pages and related APIs are blocked. Platform Settings stays available to Super Admins.
          </p>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          {navigationGroups.map((group) => (
            <section
              aria-label={group.label}
              className="rounded-xl border border-brand-border p-4"
              key={group.label}
            >
              <h3 className="mb-2 text-sm font-bold text-brand-ink">{group.label}</h3>
              <div className="divide-y divide-brand-border">
                {group.options.map(({ key, label }) => (
                  <div className="flex items-center justify-between gap-4 py-3" key={key}>
                    <span className="text-sm text-brand-ink">{label}</span>
                    <Toggle
                      checked={settings.navigation[key as NavigationKey] !== false}
                      disabled={save.isPending}
                      label={`${label} navigation`}
                      onCheckedChange={(checked) =>
                        save.mutate({
                          navigation: { ...settings.navigation, [key]: checked },
                        })
                      }
                    />
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
        {save.isPending && (
          <p className="pt-4 text-xs text-brand-muted" role="status">
            Saving navigation setting…
          </p>
        )}
      </Card>
    </div>
  )
}

type ReportData = {
  metrics: {
    users: number
    events: number
    registrations: number
    participationRate: number
    courses: number
    enrollments: number
    estimatedRevenue: number
  }
  userGrowth: { _id: string; users: number }[]
  registrations: { _id: string; registrations: number }[]
}

export function AdminReportsPage() {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const query = useQuery({
    queryKey: ['admin-reports', from, to],
    queryFn: () =>
      fetchQueryData<ReportData>('/admin/reports', {
        from: from || undefined,
        to: to ? `${to}T23:59:59.999` : undefined,
      } as Record<string, unknown>),
  })
  if (query.isPending) return <PageLoading />
  if (query.isError) return <ErrorCard error={query.error} />
  const report = query.data
  const registrationsByMonth = new Map(
    report.registrations.map((item) => [item._id, item.registrations]),
  )
  const chartData = report.userGrowth.map((item) => ({
    month: item._id,
    users: item.users,
    registrations: registrationsByMonth.get(item._id) ?? 0,
  }))
  const participationRate = Math.min(100, Math.max(0, report.metrics.participationRate))
  const participationData = [
    { name: 'Attended', value: participationRate },
    { name: 'Not attended', value: 100 - participationRate },
  ]
  const exportRows = chartData.map((item) => ({
    month: item.month,
    newUsers: item.users,
    eventRegistrations: item.registrations,
  }))
  const metrics = [
    { label: 'Users in range', value: report.metrics.users.toLocaleString(), icon: Users },
    {
      label: 'Event participation',
      value: `${report.metrics.participationRate}%`,
      icon: CalendarDays,
    },
    {
      label: 'Course enrollments',
      value: report.metrics.enrollments.toLocaleString(),
      icon: GraduationCap,
    },
    {
      label: 'Estimated course revenue',
      value: `₹${report.metrics.estimatedRevenue.toLocaleString('en-IN')}`,
      icon: Activity,
    },
  ]
  return (
    <div className="space-y-6 print:space-y-4">
      <PageHeader
        action={
          <div className="flex flex-wrap gap-2 print:hidden">
            <Button
              onClick={() => downloadCsv('techsprout-report.csv', exportRows)}
              variant="secondary"
            >
              <Download size={15} /> Export CSV
            </Button>
            <Button onClick={() => window.print()}>
              <FileText size={15} /> Print / Save PDF
            </Button>
          </div>
        }
        description="Platform growth, event participation, course activity, and estimated revenue."
        title="Reports & Analytics"
      />
      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end print:hidden">
        <label className="block space-y-1.5 text-sm font-medium text-brand-ink">
          From
          <input
            className="min-h-10 rounded-lg border border-brand-border px-3"
            onChange={(event) => setFrom(event.target.value)}
            type="date"
            value={from}
          />
        </label>
        <label className="block space-y-1.5 text-sm font-medium text-brand-ink">
          To
          <input
            className="min-h-10 rounded-lg border border-brand-border px-3"
            onChange={(event) => setTo(event.target.value)}
            type="date"
            value={to}
          />
        </label>
        <Button
          onClick={() => {
            setFrom('')
            setTo('')
          }}
          variant="secondary"
        >
          Clear range
        </Button>
      </Card>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(({ label, value, icon: Icon }) => (
          <UnifiedStatCard
            icon={<Icon size={18} />}
            key={label}
            label={label}
            value={value}
          />
        ))}
      </div>
      <Suspense
        fallback={
          <div
            aria-label="Loading report charts"
            className="grid min-h-[22rem] animate-pulse gap-5 rounded-xl bg-brand-border/30 md:grid-cols-2 2xl:grid-cols-3"
            role="status"
          />
        }
      >
        <AdminReportCharts
          chartData={chartData}
          participationData={participationData}
          participationRate={participationRate}
        />
      </Suspense>
      <UnifiedDashboardCard padding="default" title="Report summary">
        <div className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
          <span className="rounded-xl bg-brand-lavender/60 p-4">
            Active events<strong className="mt-1 block text-lg">{report.metrics.events}</strong>
          </span>
          <span className="rounded-xl bg-brand-lavender/60 p-4">
            Event registrations
            <strong className="mt-1 block text-lg">{report.metrics.registrations}</strong>
          </span>
          <span className="rounded-xl bg-brand-lavender/60 p-4">
            Courses<strong className="mt-1 block text-lg">{report.metrics.courses}</strong>
          </span>
        </div>
      </UnifiedDashboardCard>
    </div>
  )
}

export function AdminApplicationsPage() {
  const [searchParams] = useSearchParams()
  const targetType = searchParams.get('targetType') as 'internship' | 'job' | null
  const targetId = searchParams.get('targetId')
  return (
    <div className="space-y-6">
      <PageHeader
        description="Review applicant documents and update application outcomes."
        title="Applicants"
      />
      <ResourceApplicantsModal
        onClose={() => window.history.back()}
        target={
          targetType && targetId
            ? { type: targetType, id: targetId, title: 'Selected opportunity' }
            : null
        }
      />
      {!(targetType && targetId) && (
        <Card className="p-6 text-sm text-brand-muted">
          Select an internship or job applicant count to review its applications.
        </Card>
      )}
    </div>
  )
}

type AdminInternshipTask = {
  _id: string
  title: string
  description: string
  dueAt: string
  status: 'Published' | 'Closed'
  assignedCount: number
  attachment?: { originalName: string }
}

export function AdminInternshipTasksPage() {
  const queryClient = useQueryClient()
  const [internshipId, setInternshipId] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [instructions, setInstructions] = useState('')
  const [dueAt, setDueAt] = useState(
    () => new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
  )
  const [attachment, setAttachment] = useState<File | undefined>()
  const internshipsQuery = useQuery({
    queryKey: ['admin-task-internships'],
    queryFn: () =>
      fetchPage<AdminRow>('/admin/resources/internships', {
        page: 1,
        limit: 100,
        sortBy: 'createdAt',
        order: 'desc',
      }),
  })
  const tasksQuery = useQuery({
    queryKey: ['admin-internship-tasks', internshipId],
    queryFn: () =>
      fetchData<AdminInternshipTask[]>(
        `/admin/internship-tasks?internshipId=${encodeURIComponent(internshipId)}`,
      ),
    enabled: Boolean(internshipId),
  })
  const createTaskMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      const response = await api.post('/admin/internship-tasks', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      return response.data as { message: string }
    },
    onSuccess: async (response) => {
      toast.success(response.message)
      setTitle('')
      setDescription('')
      setInstructions('')
      setAttachment(undefined)
      await queryClient.invalidateQueries({ queryKey: ['admin-internship-tasks', internshipId] })
    },
    onError: (error) => toast.error(getApiError(error)),
  })
  const taskStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'Published' | 'Closed' }) =>
      api.patch(`/admin/internship-tasks/${id}`, { status }),
    onSuccess: async (response) => {
      toast.success(response.data.message)
      await queryClient.invalidateQueries({ queryKey: ['admin-internship-tasks', internshipId] })
    },
    onError: (error) => toast.error(getApiError(error)),
  })

  function createTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!internshipId || !dueAt) {
      toast.error('Choose an internship and a due date.')
      return
    }
    const formData = new FormData()
    formData.append('internshipId', internshipId)
    formData.append('title', title)
    formData.append('description', description)
    formData.append('instructions', instructions)
    formData.append('dueAt', new Date(`${dueAt}T23:59:59`).toISOString())
    if (attachment) formData.append('attachment', attachment)
    createTaskMutation.mutate(formData)
  }

  const internships = internshipsQuery.data?.data ?? []
  return (
    <div className="space-y-6">
      <PageHeader
        description="Publish internship assignments for students selected into a program. Tasks are visible only to assigned students."
        title="Internship Tasks"
      />
      <Card className="space-y-5 p-5">
        <label className="block space-y-1.5 text-sm font-medium text-brand-ink">
          <span>Internship cohort</span>
          <select
            className="min-h-11 w-full rounded-lg border border-brand-border bg-white px-3"
            onChange={(event) => setInternshipId(event.target.value)}
            value={internshipId}
          >
            <option value="">Choose an internship</option>
            {internships.map((internship) => (
              <option key={internship._id} value={internship._id}>
                {String(internship.title ?? 'Untitled internship')}
              </option>
            ))}
          </select>
        </label>
        {internshipsQuery.isError && <ErrorCard error={internshipsQuery.error} />}
        <p className="text-sm text-brand-muted">
          Each task is assigned to all applicants currently marked Selected for this internship.
        </p>
        <form className="grid gap-4 md:grid-cols-2" onSubmit={createTask}>
          <label className="space-y-1.5 text-sm font-medium text-brand-ink">
            <span>Task title</span>
            <input
              className="min-h-11 w-full rounded-lg border border-brand-border px-3"
              maxLength={160}
              minLength={3}
              onChange={(event) => setTitle(event.target.value)}
              required
              value={title}
            />
          </label>
          <label className="space-y-1.5 text-sm font-medium text-brand-ink">
            <span>Due date</span>
            <input
              className="min-h-11 w-full rounded-lg border border-brand-border px-3"
              min={new Date().toISOString().slice(0, 10)}
              onChange={(event) => setDueAt(event.target.value)}
              required
              type="date"
              value={dueAt}
            />
          </label>
          <label className="space-y-1.5 text-sm font-medium text-brand-ink md:col-span-2">
            <span>Description</span>
            <textarea
              className="min-h-24 w-full rounded-lg border border-brand-border px-3 py-2"
              maxLength={4000}
              minLength={5}
              onChange={(event) => setDescription(event.target.value)}
              required
              value={description}
            />
          </label>
          <label className="space-y-1.5 text-sm font-medium text-brand-ink md:col-span-2">
            <span>Instructions (optional)</span>
            <textarea
              className="min-h-20 w-full rounded-lg border border-brand-border px-3 py-2"
              maxLength={4000}
              onChange={(event) => setInstructions(event.target.value)}
              value={instructions}
            />
          </label>
          <label className="space-y-1.5 text-sm font-medium text-brand-ink">
            <span>Reference PDF (optional, max 10 MB)</span>
            <input
              accept="application/pdf,.pdf"
              className="block w-full text-sm"
              onChange={(event) => setAttachment(event.target.files?.[0])}
              type="file"
            />
          </label>
          <div className="flex items-end">
            <Button disabled={!internshipId || createTaskMutation.isPending} type="submit">
              {createTaskMutation.isPending ? 'Publishing…' : 'Publish task'}
            </Button>
          </div>
        </form>
      </Card>

      {tasksQuery.isPending && internshipId ? (
        <Skeleton className="h-32" />
      ) : tasksQuery.isError ? (
        <ErrorCard error={tasksQuery.error} />
      ) : (
        <div className="space-y-3">
          {(tasksQuery.data ?? []).map((task) => (
            <Card className="flex flex-wrap items-start justify-between gap-4 p-5" key={task._id}>
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-bold text-brand-ink">{task.title}</h2>
                  <Badge tone={task.status === 'Published' ? 'green' : 'orange'}>
                    {task.status}
                  </Badge>
                </div>
                <p className="text-sm text-brand-muted">{task.description}</p>
                <p className="text-xs text-brand-muted">
                  Due {new Date(task.dueAt).toLocaleDateString()} · Assigned to{' '}
                  {task.assignedCount} intern(s)
                  {task.attachment ? ` · ${task.attachment.originalName}` : ''}
                </p>
              </div>
              <Button
                disabled={taskStatusMutation.isPending}
                onClick={() =>
                  taskStatusMutation.mutate({
                    id: task._id,
                    status: task.status === 'Published' ? 'Closed' : 'Published',
                  })
                }
                variant="secondary"
              >
                {task.status === 'Published' ? 'Close task' : 'Reopen task'}
              </Button>
            </Card>
          ))}
          {internshipId && !tasksQuery.data?.length && (
            <NoticeCard
              description="Published assignments for this internship will be listed here."
              icon={<FileText aria-hidden="true" size={30} />}
              title="No internship tasks yet"
              variant="empty"
            />
          )}
        </div>
      )}
    </div>
  )
}

type AdminInternshipSubmission = {
  _id: string
  status: 'Submitted' | 'Under Review' | 'Accepted' | 'Needs Changes' | 'Rejected'
  submissionText: string
  projectUrl?: string
  reviewFeedback?: string
  submittedAt: string
  attachment?: { originalName: string }
  user?: { name?: string; email?: string } | null
  task?: { title?: string; dueAt?: string } | null
  internship?: { title?: string; company?: string } | null
}

export function AdminInternshipSubmissionsPage() {
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState('')
  const [selected, setSelected] = useState<AdminInternshipSubmission | null>(null)
  const [reviewStatus, setReviewStatus] = useState<
    'Under Review' | 'Accepted' | 'Needs Changes' | 'Rejected'
  >('Under Review')
  const [feedback, setFeedback] = useState('')
  const query = useQuery({
    queryKey: ['admin-internship-submissions', page, status],
    queryFn: () =>
      fetchPage<AdminInternshipSubmission>('/admin/internship-submissions', {
        page,
        limit: 25,
        status: status || undefined,
      }),
  })
  const reviewMutation = useMutation({
    mutationFn: ({ id, status, feedback }: { id: string; status: string; feedback: string }) =>
      updateData(`/admin/internship-submissions/${id}`, { status, feedback }),
    onSuccess: async (response) => {
      toast.success(response.message)
      setSelected(null)
      await queryClient.invalidateQueries({ queryKey: ['admin-internship-submissions'] })
    },
    onError: (error) => toast.error(getApiError(error)),
  })
  const columns: TableColumn<AdminInternshipSubmission>[] = [
    {
      key: 'student',
      header: 'Student',
      render: (submission) => (
        <span>
          <strong className="block">{submission.user?.name ?? 'Unknown student'}</strong>
          <small className="text-brand-muted">{submission.user?.email}</small>
        </span>
      ),
    },
    {
      key: 'task',
      header: 'Task',
      render: (submission) => (
        <span>
          <strong className="block">{submission.task?.title ?? 'Internship task'}</strong>
          <small className="text-brand-muted">{submission.internship?.title}</small>
        </span>
      ),
    },
    {
      key: 'submittedAt',
      header: 'Submitted',
      render: (submission) => new Date(submission.submittedAt).toLocaleString(),
    },
    {
      key: 'project',
      header: 'Project',
      render: (submission) => (
        <div className="max-w-72 space-y-1">
          <p className="line-clamp-3 text-xs text-brand-muted">{submission.submissionText}</p>
          {submission.projectUrl && (
            <a
              className="font-semibold text-brand hover:underline"
              href={submission.projectUrl}
              rel="noopener noreferrer"
              target="_blank"
            >
              Open link
            </a>
          )}
          {submission.attachment && (
            <a
              className="block font-semibold text-brand hover:underline"
              href={`${api.defaults.baseURL}/internship-submissions/${submission._id}/attachment`}
            >
              Download {submission.attachment.originalName}
            </a>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Review status',
      render: (submission) => (
        <Badge
          tone={
            submission.status === 'Accepted'
              ? 'green'
              : submission.status === 'Rejected'
                ? 'red'
                : submission.status === 'Needs Changes'
                  ? 'orange'
                  : 'gray'
          }
        >
          {submission.status}
        </Badge>
      ),
    },
    {
      key: 'review',
      header: 'Review',
      render: (submission) => (
        <Button
          onClick={() => {
            setSelected(submission)
            setReviewStatus(
              submission.status === 'Submitted' ? 'Under Review' : submission.status,
            )
            setFeedback(submission.reviewFeedback ?? '')
          }}
          variant="secondary"
        >
          Review
        </Button>
      ),
    },
  ]

  function saveReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selected) return
    reviewMutation.mutate({ id: selected._id, status: reviewStatus, feedback })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        description="Review project submissions, provide feedback, and record decisions."
        title="Internship Submissions"
      />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <label className="block max-w-xs space-y-1.5 text-sm font-medium text-brand-ink">
          <span>Filter review status</span>
          <select
            className="min-h-10 w-full rounded-lg border border-brand-border bg-white px-3"
            onChange={(event) => {
              setStatus(event.target.value)
              setPage(1)
            }}
            value={status}
          >
            <option value="">All statuses</option>
            {['Submitted', 'Under Review', 'Accepted', 'Needs Changes', 'Rejected'].map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
      </div>
      {query.isPending ? (
        <Skeleton className="h-48" />
      ) : query.isError ? (
        <ErrorCard error={query.error} />
      ) : (
        <>
          <Table
            columns={columns}
            emptyMessage="No project submissions match this filter."
            rowKey="_id"
            rows={query.data.data}
          />
          <div className="flex items-center justify-between gap-3 text-sm text-brand-muted">
            <span>
              {query.data.meta.total} submissions · Page {query.data.meta.page} of{' '}
              {Math.max(query.data.meta.pages, 1)}
            </span>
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
        </>
      )}
      <Modal onClose={() => setSelected(null)} open={Boolean(selected)} title="Review project">
        {selected && (
          <form className="space-y-4" onSubmit={saveReview}>
            <div>
              <p className="font-semibold text-brand-ink">{selected.task?.title}</p>
              <p className="text-sm text-brand-muted">
                {selected.user?.name} · {selected.internship?.title}
              </p>
            </div>
            <label className="block space-y-1.5 text-sm font-medium text-brand-ink">
              <span>Decision</span>
              <select
                className="min-h-10 w-full rounded-lg border border-brand-border bg-white px-3"
                onChange={(event) =>
                  setReviewStatus(event.target.value as typeof reviewStatus)
                }
                value={reviewStatus}
              >
                {['Under Review', 'Accepted', 'Needs Changes', 'Rejected'].map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1.5 text-sm font-medium text-brand-ink">
              <span>Feedback (required for changes or rejection)</span>
              <textarea
                className="min-h-28 w-full rounded-lg border border-brand-border px-3 py-2"
                maxLength={4000}
                onChange={(event) => setFeedback(event.target.value)}
                value={feedback}
              />
            </label>
            <Button disabled={reviewMutation.isPending} type="submit">
              {reviewMutation.isPending ? 'Saving…' : 'Save review'}
            </Button>
          </form>
        )}
      </Modal>
    </div>
  )
}

type AdminInternshipEvaluation = {
  _id: string
  score: number
  feedback: string
  rank?: 1 | 2 | 3
  criteria: {
    quality: number
    timeliness: number
    communication: number
    initiative: number
  }
}
type AdminEvaluationCandidate = {
  _id: string
  applicationStatus: string
  user: { _id: string; name: string; email: string } | null
  evaluation: AdminInternshipEvaluation | null
}

export function AdminInternshipEvaluationsPage() {
  const queryClient = useQueryClient()
  const [internshipId, setInternshipId] = useState('')
  const [selected, setSelected] = useState<AdminEvaluationCandidate | null>(null)
  const [criteria, setCriteria] = useState({
    quality: 5,
    timeliness: 5,
    communication: 5,
    initiative: 5,
  })
  const [feedback, setFeedback] = useState('')
  const [rank, setRank] = useState('')
  const internshipsQuery = useQuery({
    queryKey: ['admin-evaluation-internships'],
    queryFn: () =>
      fetchPage<AdminRow>('/admin/resources/internships', {
        page: 1,
        limit: 100,
        sortBy: 'createdAt',
        order: 'desc',
      }),
  })
  const evaluationsQuery = useQuery({
    queryKey: ['admin-internship-evaluations', internshipId],
    queryFn: async () => {
      const candidates = await fetchData<Omit<AdminEvaluationCandidate, '_id'>[]>(
        `/admin/internship-evaluations?internshipId=${encodeURIComponent(internshipId)}`,
      )
      return candidates.map((candidate) => ({
        ...candidate,
        _id: candidate.user?._id ?? candidate.applicationStatus,
      }))
    },
    enabled: Boolean(internshipId),
  })
  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!selected?.user) throw new Error('Choose an eligible intern.')
      const response = await api.put(`/admin/internship-evaluations/${selected.user._id}`, {
        internshipId,
        criteria,
        feedback,
        rank: rank ? Number(rank) : null,
      })
      return response.data as { message: string }
    },
    onSuccess: async (response) => {
      toast.success(response.message)
      setSelected(null)
      await queryClient.invalidateQueries({ queryKey: ['admin-internship-evaluations', internshipId] })
    },
    onError: (error) => toast.error(getApiError(error)),
  })
  const columns: TableColumn<AdminEvaluationCandidate>[] = [
    {
      key: 'intern',
      header: 'Intern',
      render: (candidate) => (
        <span>
          <strong className="block">{candidate.user?.name ?? 'Unknown student'}</strong>
          <small className="text-brand-muted">{candidate.user?.email}</small>
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Application',
      render: (candidate) => candidate.applicationStatus,
    },
    {
      key: 'score',
      header: 'Score',
      render: (candidate) => candidate.evaluation?.score ?? 'Not evaluated',
    },
    {
      key: 'rank',
      header: 'Manual rank',
      render: (candidate) =>
        candidate.evaluation?.rank ? `Top ${candidate.evaluation.rank}` : '—',
    },
    {
      key: 'action',
      header: 'Evaluation',
      render: (candidate) => (
        <Button
          disabled={!candidate.user}
          onClick={() => {
            setSelected(candidate)
            setCriteria(
              candidate.evaluation?.criteria ?? {
                quality: 5,
                timeliness: 5,
                communication: 5,
                initiative: 5,
              },
            )
            setFeedback(candidate.evaluation?.feedback ?? '')
            setRank(candidate.evaluation?.rank ? String(candidate.evaluation.rank) : '')
          }}
          variant="secondary"
        >
          {candidate.evaluation ? 'Edit evaluation' : 'Evaluate'}
        </Button>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        description="Score selected interns against consistent criteria and manually assign the top three ranks."
        title="Intern Evaluations"
      />
      <label className="block max-w-xl space-y-1.5 text-sm font-medium text-brand-ink">
        <span>Internship cohort</span>
        <select
          className="min-h-11 w-full rounded-lg border border-brand-border bg-white px-3"
          onChange={(event) => setInternshipId(event.target.value)}
          value={internshipId}
        >
          <option value="">Choose an internship</option>
          {(internshipsQuery.data?.data ?? []).map((internship) => (
            <option key={internship._id} value={internship._id}>
              {String(internship.title ?? 'Untitled internship')}
            </option>
          ))}
        </select>
      </label>
      {internshipsQuery.isError && <ErrorCard error={internshipsQuery.error} />}
      {evaluationsQuery.isPending && internshipId ? (
        <Skeleton className="h-48" />
      ) : evaluationsQuery.isError ? (
        <ErrorCard error={evaluationsQuery.error} />
      ) : (
        <Table
          columns={columns}
          emptyMessage="No selected interns are available to evaluate."
          rowKey="_id"
          rows={evaluationsQuery.data ?? []}
        />
      )}
      <Modal onClose={() => setSelected(null)} open={Boolean(selected)} title="Evaluate intern">
        {selected?.user && (
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault()
              saveMutation.mutate()
            }}
          >
            <div>
              <p className="font-semibold text-brand-ink">{selected.user.name}</p>
              <p className="text-sm text-brand-muted">{selected.user.email}</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  ['quality', 'Work quality'],
                  ['timeliness', 'Timeliness'],
                  ['communication', 'Communication'],
                  ['initiative', 'Initiative'],
                ] as const
              ).map(([key, label]) => (
                <label className="space-y-1.5 text-sm font-medium text-brand-ink" key={key}>
                  <span>{label} (1-10)</span>
                  <input
                    className="min-h-10 w-full rounded-lg border border-brand-border px-3"
                    max={10}
                    min={1}
                    onChange={(event) =>
                      setCriteria((current) => ({ ...current, [key]: Number(event.target.value) }))
                    }
                    required
                    type="number"
                    value={criteria[key]}
                  />
                </label>
              ))}
            </div>
            <p className="text-sm text-brand-muted">
              Composite score: {Math.round(
                ((criteria.quality +
                  criteria.timeliness +
                  criteria.communication +
                  criteria.initiative) /
                  4) *
                  10,
              )}
              /100
            </p>
            <label className="block space-y-1.5 text-sm font-medium text-brand-ink">
              <span>Manual rank</span>
              <select
                className="min-h-10 w-full rounded-lg border border-brand-border bg-white px-3"
                onChange={(event) => setRank(event.target.value)}
                value={rank}
              >
                <option value="">Unranked</option>
                <option value="1">Top 1</option>
                <option value="2">Top 2</option>
                <option value="3">Top 3</option>
              </select>
            </label>
            <label className="block space-y-1.5 text-sm font-medium text-brand-ink">
              <span>Reviewer feedback</span>
              <textarea
                className="min-h-24 w-full rounded-lg border border-brand-border px-3 py-2"
                maxLength={4000}
                onChange={(event) => setFeedback(event.target.value)}
                value={feedback}
              />
            </label>
            <Button disabled={saveMutation.isPending} type="submit">
              {saveMutation.isPending ? 'Saving…' : 'Save evaluation'}
            </Button>
          </form>
        )}
      </Modal>
    </div>
  )
}

type AdminNotificationDelivery = {
  _id: string
  status: 'Pending' | 'Sent' | 'Failed'
  attemptCount: number
  emailSubject: string
  deliveryError?: string
  lastAttemptAt?: string
  updatedAt?: string
  notification?: { title: string; body: string } | null
  user?: { name: string; email: string } | null
}

export function AdminNotificationDeliveriesPage() {
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<'Failed' | 'Pending' | 'Sent'>('Failed')
  const [now] = useState(() => Date.now())
  const query = useQuery({
    queryKey: ['admin-notification-deliveries', status],
    queryFn: () =>
      fetchData<AdminNotificationDelivery[]>(
        `/admin/notification-deliveries?status=${status}`,
      ),
  })
  const retryMutation = useMutation({
    mutationFn: (id: string) => api.post(`/admin/notification-deliveries/${id}/retry`),
    onSuccess: async (response) => {
      toast.success(response.data.message)
      await queryClient.invalidateQueries({ queryKey: ['admin-notification-deliveries'] })
    },
    onError: (error) => toast.error(getApiError(error)),
  })
  const columns: TableColumn<AdminNotificationDelivery>[] = [
    {
      key: 'recipient',
      header: 'Recipient',
      render: (delivery) => (
        <span>
          <strong className="block">{delivery.user?.name ?? 'Unknown recipient'}</strong>
          <small className="text-brand-muted">{delivery.user?.email}</small>
        </span>
      ),
    },
    {
      key: 'notification',
      header: 'Notification',
      render: (delivery) => (
        <div className="max-w-sm">
          <strong className="block">{delivery.emailSubject}</strong>
          <p className="line-clamp-2 text-xs text-brand-muted">{delivery.notification?.body}</p>
        </div>
      ),
    },
    {
      key: 'deliveryError',
      header: 'Last error',
      render: (delivery) => (
        <span className="max-w-64 text-xs text-red-700">{delivery.deliveryError ?? '—'}</span>
      ),
    },
    {
      key: 'attemptCount',
      header: 'Attempts',
      render: (delivery) => `${delivery.attemptCount}/5`,
    },
    {
      key: 'lastAttemptAt',
      header: 'Last attempt',
      render: (delivery) =>
        delivery.lastAttemptAt ? new Date(delivery.lastAttemptAt).toLocaleString() : 'Not attempted',
    },
    {
      key: 'retry',
      header: 'Action',
      render: (delivery) =>
        delivery.status === 'Failed' ||
        (delivery.status === 'Pending' &&
          now -
            new Date(delivery.lastAttemptAt ?? delivery.updatedAt ?? now).getTime() >=
            5 * 60 * 1000) ? (
          <Button
            disabled={retryMutation.isPending || delivery.attemptCount >= 5}
            onClick={() => retryMutation.mutate(delivery._id)}
            variant="secondary"
          >
            {delivery.attemptCount >= 5 ? 'Limit reached' : 'Retry email'}
          </Button>
        ) : (
          '—'
        ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        description="Inspect failed notification emails and retry delivery. Each message is capped at five attempts."
        title="Email Delivery"
      />
      <label className="block max-w-xs space-y-1.5 text-sm font-medium text-brand-ink">
        <span>Delivery status</span>
        <select
          className="min-h-10 w-full rounded-lg border border-brand-border bg-white px-3"
          onChange={(event) => setStatus(event.target.value as typeof status)}
          value={status}
        >
          {['Failed', 'Pending', 'Sent'].map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
      </label>
      {query.isPending ? (
        <Skeleton className="h-48" />
      ) : query.isError ? (
        <ErrorCard error={query.error} />
      ) : (
        <Table
          columns={columns}
          emptyMessage={`No ${status.toLowerCase()} email deliveries.`}
          rowKey="_id"
          rows={query.data}
        />
      )}
    </div>
  )
}
