import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CircleAlert, Search } from 'lucide-react'
import toast from 'react-hot-toast'
import { Badge, Button, Table, type TableColumn } from '../../components/ui'
import { Card, CardSkeleton, NoticeCard } from '../../components/cards'
import { safeHttpUrl } from '../../lib/url'
import { fetchPage, getApiError, getResumeUrl, updateData } from '../../services/publicApi'

type EducatorRequestRow = Record<string, unknown> & {
  _id: string
  name: string
  email: string
  expertise: string
  experience?: string
  message: string
  demoUrl?: string
  resumeUrl?: string
  status: 'Pending' | 'Approved' | 'Rejected'
  createdAt: string
}

function formatDate(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(date)
}

export function AdminEducatorRequestsPage() {
  const queryClient = useQueryClient()
  const [status, setStatus] = useState('Pending')
  const [search, setSearch] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [page, setPage] = useState(1)

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setPage(1)
      setSearchQuery(search.trim())
    }, 300)
    return () => window.clearTimeout(timeout)
  }, [search])

  const query = useQuery({
    queryKey: ['admin-educator-requests', status, searchQuery, page],
    queryFn: () =>
      fetchPage<EducatorRequestRow>('/admin/educator-requests', {
        status: status === 'all' ? undefined : status,
        search: searchQuery || undefined,
        page,
        limit: 10,
      }),
  })
  const reviewMutation = useMutation({
    mutationFn: ({ id, nextStatus }: { id: string; nextStatus: 'Approved' | 'Rejected' }) =>
      updateData<{ request: EducatorRequestRow; educator: { id: string; email: string } }>(
        `/admin/educator-requests/${id}`,
        { status: nextStatus },
      ),
    onSuccess: (result) => {
      toast.success(result.message)
      void queryClient.invalidateQueries({ queryKey: ['admin-educator-requests'] })
      void queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] })
    },
    onError: (error) => toast.error(getApiError(error)),
  })

  const columns: TableColumn<EducatorRequestRow>[] = [
    {
      key: 'applicant',
      header: 'Applicant',
      render: (row) => (
        <span>
          <strong className="block">{row.name}</strong>
          <a className="text-xs text-brand hover:underline" href={`mailto:${row.email}`}>{row.email}</a>
        </span>
      ),
    },
    { key: 'expertise', header: 'Expertise' },
    {
      key: 'experience',
      header: 'Experience',
      render: (row) => <span className="block max-w-[220px] whitespace-normal">{row.experience || '—'}</span>,
    },
    {
      key: 'application',
      header: 'Application',
      render: (row) => {
        const demoUrl = safeHttpUrl(row.demoUrl)
        const resumeUrl = getResumeUrl(row.resumeUrl)
        return (
          <div className="max-w-[260px] space-y-2 whitespace-normal">
            <p>{row.message}</p>
            <div className="flex flex-wrap gap-3 text-xs">
              {demoUrl && <a className="font-semibold text-brand hover:underline" href={demoUrl} rel="noopener noreferrer" target="_blank">Demo link</a>}
              {resumeUrl && <a className="font-semibold text-brand hover:underline" href={resumeUrl} rel="noopener noreferrer" target="_blank">Resume</a>}
            </div>
          </div>
        )
      },
    },
    { key: 'createdAt', header: 'Applied', render: (row) => formatDate(row.createdAt) },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <Badge tone={row.status === 'Approved' ? 'green' : row.status === 'Rejected' ? 'red' : 'orange'}>
          {row.status}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => row.status !== 'Pending' ? 'Reviewed' : (
        <div className="flex flex-wrap gap-2">
          <Button
            className="min-h-8 px-2.5 text-xs"
            disabled={reviewMutation.isPending}
            onClick={() => reviewMutation.mutate({ id: row._id, nextStatus: 'Approved' })}
          >
            Approve
          </Button>
          <Button
            className="min-h-8 px-2.5 text-xs"
            disabled={reviewMutation.isPending}
            onClick={() => {
              if (window.confirm(`Reject ${row.name}'s educator application?`)) {
                reviewMutation.mutate({ id: row._id, nextStatus: 'Rejected' })
              }
            }}
            variant="danger"
          >
            Reject
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">Administration</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-brand-ink sm:text-3xl">Educator Applications</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-brand-muted">
          Review applicants and grant educator access. Applicants without accounts receive a secure password setup link after approval.
        </p>
      </header>
      <Card className="p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-[1fr_auto]">
          <label className="relative">
            <span className="sr-only">Search educator applications</span>
            <Search aria-hidden="true" className="absolute left-3 top-3 text-brand-muted" size={17} />
            <input
              className="min-h-11 w-full rounded-lg border border-brand-border pl-10 pr-3 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, email, or expertise…"
              value={search}
            />
          </label>
          <label className="text-xs font-semibold text-brand-muted">
            Status
            <select
              className="mt-1 block min-h-11 w-full rounded-lg border border-brand-border bg-white px-3 text-sm text-brand-ink"
              onChange={(event) => { setStatus(event.target.value); setPage(1) }}
              value={status}
            >
              <option value="Pending">Pending</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
              <option value="all">All applications</option>
            </select>
          </label>
        </div>
      </Card>
      {query.isLoading ? (
        <div aria-label="Loading educator applications" className="space-y-3">
          <CardSkeleton variant="dashboard" />
          <CardSkeleton variant="dashboard" className="min-h-64" />
        </div>
      ) : query.isError ? (
        <NoticeCard
          action={{ label: 'Try again', onClick: () => void query.refetch() }}
          description={`${getApiError(query.error)} Try again to reload educator applications.`}
          icon={<CircleAlert aria-hidden="true" size={18} />}
          title="Unable to load educator applications"
          variant="error"
        />
      ) : (
        <Card className="p-4 sm:p-5">
          <Table columns={columns} emptyMessage="No educator applications match the selected filters." rowKey="_id" rows={query.data?.data ?? []} />
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-brand-muted">{query.data?.meta.total ?? 0} applications · page {page} of {Math.max(query.data?.meta.pages ?? 1, 1)}</p>
            <div className="flex gap-2">
              <Button disabled={page <= 1} onClick={() => setPage((value) => value - 1)} variant="secondary">Previous</Button>
              <Button disabled={page >= (query.data?.meta.pages ?? 1)} onClick={() => setPage((value) => value + 1)} variant="secondary">Next</Button>
            </div>
          </div>
        </Card>
      )}
    </div>
  )
}
