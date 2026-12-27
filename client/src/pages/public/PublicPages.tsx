import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { animate, motion, useInView, useReducedMotion } from 'framer-motion'
import {
  ArrowRight,
  Award,
  BookOpen,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  CircleAlert,
  Code2,
  Laptop,
  Leaf,
  MapPin,
  MonitorPlay,
  Search,
  Send,
  Sparkles,
  Star,
  Users,
  Video,
} from 'lucide-react'
import { toast } from 'react-hot-toast'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Badge, Button, Input, Modal, Skeleton } from '../../components/ui'
import {
  Card,
  CardGrid,
  CardSkeleton,
  CtaCard as UnifiedCtaCard,
  EducatorCard as UnifiedEducatorCard,
  FeatureCard as UnifiedFeatureCard,
  NoticeCard as UnifiedNoticeCard,
  ProgramCard,
  StatCard as UnifiedStatCard,
  TestimonialCard,
  adaptCourseCard,
  adaptInternshipCard,
  adaptJobCard,
  adaptWorkshopCard,
} from '../../components/cards'
import { Hero3D } from '../../components/home/Hero3D'
import { useAuth } from '../../context/useAuth'
import type { NavigationKey } from '../../lib/navigation'
import {
  api,
  fetchData,
  fetchPage,
  fetchRecord,
  getAssetUrl,
  getApiError,
  submitData,
  updateData,
  uploadFile,
  type Course,
  type Listing,
  type TechEvent,
} from '../../services/publicApi'

type CatalogParams = {
  category?: string
  mode?: string
  type?: string
  sortBy?: string
  order?: string
}

type CatalogExtraFilter = {
  key: 'jobType' | 'salaryBand'
  label: string
  options: { label: string; value: string }[]
}

function CatalogSearch({
  currentSearch,
  searchParams,
  setSearchParams,
  title,
}: {
  currentSearch: string
  searchParams: URLSearchParams
  setSearchParams: (searchParams: URLSearchParams) => void
  title: string
}) {
  const [search, setSearch] = useState(currentSearch)

  useEffect(() => {
    if (search === currentSearch) return
    const timer = window.setTimeout(() => {
      const next = new URLSearchParams(searchParams)
      if (search.trim()) next.set('search', search.trim())
      else next.delete('search')
      next.delete('page')
      setSearchParams(next)
    }, 350)
    return () => window.clearTimeout(timer)
  }, [search, currentSearch, searchParams, setSearchParams])

  return (
    <label className="relative block">
      <span className="sr-only">Search {title.toLowerCase()}</span>
      <Search
        aria-hidden="true"
        className="absolute left-4 top-1/2 -translate-y-1/2 text-brand-muted"
        size={18}
      />
      <input
        className="min-h-12 w-full rounded-xl border border-white/15 bg-white px-12 py-3 text-sm text-brand-ink outline-none ring-brand/20 placeholder:text-brand-muted/70 focus:ring-4"
        onChange={(event) => setSearch(event.target.value)}
        placeholder={`Search ${title.toLowerCase()}...`}
        type="search"
        value={search}
      />
    </label>
  )
}

type HeadingRevealDirection = 'word-by-word' | 'top-down' | 'left-right' | 'right-left' | 'bottom-up'

function AnimatedHeading({
  text,
  direction,
  highlightedWord,
}: {
  text: string
  direction: HeadingRevealDirection
  highlightedWord?: string
}) {
  const words = text.trim().split(/\s+/).filter(Boolean)

  return (
    <span className={`public-heading-reveal public-heading-reveal--${direction}`}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {words.map((word, index) => (
          <Fragment key={`${word}-${index}`}>
            {index > 0 ? ' ' : null}
            <span
              className={`public-heading-reveal__word ${word === highlightedWord ? 'text-brand' : ''}`}
              style={{ animationDelay: `${index * 170}ms` }}
            >
              {word}
            </span>
          </Fragment>
        ))}
      </span>
    </span>
  )
}

function PageHero({
  eyebrow,
  title,
  description,
  children,
  direction = 'bottom-up',
}: {
  eyebrow: string
  title: string
  description: string
  children?: ReactNode
  direction?: HeadingRevealDirection
}) {
  return (
    <section className="public-page-hero relative isolate overflow-hidden bg-gradient-to-br from-[#fffdf8] via-brand-lavender to-[#f5eedf] px-4 py-14 text-brand-ink dark:from-brand-deep dark:via-brand-dark dark:to-brand-deep dark:text-white sm:px-6 sm:py-20 lg:px-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-28 -z-10 h-96 w-96 rounded-full border-[52px] border-brand/10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-48 right-[22%] -z-10 h-96 w-96 rounded-full border-[44px] border-white/5"
      />
      <div className="mx-auto max-w-7xl">
        <p className="inline-flex items-center gap-2 rounded-full border border-brand/15 bg-white/75 px-3 py-1.5 text-xs font-semibold tracking-wide text-brand-dark dark:border-white/15">
          <Leaf aria-hidden="true" className="text-brand" size={14} /> {eyebrow}
        </p>
        <h1 className="mt-5 max-w-4xl text-4xl font-bold tracking-tight text-brand-ink sm:text-5xl lg:text-6xl">
          <AnimatedHeading direction={direction} text={title} />
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-brand-muted sm:text-lg">
          {description}
        </p>
        {children}
      </div>
    </section>
  )
}

function SectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow?: string
  title: string
  description?: string
}) {
  return (
    <div className="max-w-2xl">
      {eyebrow && (
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand">{eyebrow}</p>
      )}
      <h2 className="mt-2 text-2xl font-bold tracking-tight text-brand-ink sm:text-3xl">{title}</h2>
      {description && <p className="mt-3 text-sm leading-6 text-brand-muted">{description}</p>}
    </div>
  )
}

function FeatureCard({
  icon,
  title,
  description,
}: {
  icon: ReactNode
  title: string
  description: string
}) {
  return (
    <UnifiedFeatureCard description={description} icon={icon} title={title} />
  )
}

function HomeDepthReveal({
  children,
  className = '',
  delay = 0,
}: {
  children: ReactNode
  className?: string
  delay?: number
}) {
  const reduceMotion = useReducedMotion()

  return (
    <motion.div
      className={`home-depth-reveal ${className}`}
      initial={reduceMotion ? false : { opacity: 0, y: 26, rotateX: 3 }}
      style={{ perspective: 1400, transformStyle: 'preserve-3d' }}
      transition={{ duration: reduceMotion ? 0 : 0.8, delay: reduceMotion ? 0 : delay, ease: 'easeOut' }}
      viewport={{ once: true, amount: 0.14 }}
      whileInView={reduceMotion ? undefined : { opacity: 1, y: 0, rotateX: 0 }}
    >
      {children}
    </motion.div>
  )
}

function usePublicSubmit<T>(path: string) {
  return useMutation({
    mutationFn: (body: unknown) => submitData<T>(path, body),
    onSuccess: (result) => toast.success(result.message),
    onError: (error) => toast.error(getApiError(error)),
  })
}

type ApplicationStatus = {
  target: string
  status: string
}

function useApplicationStatuses(
  targetType: 'internship' | undefined,
  targetIds: string[],
  enabled: boolean,
) {
  const ids = [...new Set(targetIds)].sort()
  return useQuery({
    queryKey: ['student-application-status', targetType, ids.join(',')],
    queryFn: () =>
      fetchPage<ApplicationStatus>('/student/applications', {
        targetType,
        targetIds: ids.join(','),
        page: 1,
        limit: 50,
      }),
    enabled: enabled && targetType !== undefined && ids.length > 0,
  })
}

function formDataObject(form: HTMLFormElement) {
  const values: Record<string, FormDataEntryValue> = {}
  new FormData(form).forEach((value, key) => {
    values[key] = value
  })
  return values
}

export function HomePage() {
  const { user } = useAuth()
  const { data: settings } = useQuery({
    queryKey: ['public-settings', 'navigation-v1'],
    queryFn: () =>
      fetchData<{
        jobsModule: boolean
        eventsModule: boolean
        navigation: Partial<Record<NavigationKey, boolean>>
      }>('/public/settings'),
  })
  const statsQuery = useQuery({
    queryKey: ['public-stats'],
    queryFn: () =>
      fetchData<{ students: number; internships: number; events: number; companies: number }>(
        '/public/stats',
      ),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  })
  const internshipQuery = useQuery({
    queryKey: ['featured-internships'],
    queryFn: () =>
      fetchPage<Listing>('/internships', { limit: 3, sortBy: 'createdAt', order: 'desc' }),
    enabled: settings?.navigation?.publicInternships !== false,
  })
  const courseQuery = useQuery({
    queryKey: ['featured-courses'],
    queryFn: () => fetchPage<Course>('/courses', { limit: 3, sortBy: 'rating', order: 'desc' }),
    enabled: settings?.navigation?.publicCourses !== false,
  })
  const eventQuery = useQuery({
    queryKey: ['featured-events'],
    queryFn: () => fetchPage<TechEvent>('/events', { limit: 3, sortBy: 'date', order: 'asc' }),
    enabled: settings?.navigation?.publicEvents !== false && settings?.eventsModule !== false,
  })
  const internshipApplicationsQuery = useApplicationStatuses(
    'internship',
    internshipQuery.data?.data.map((item) => item._id) ?? [],
    user?.role === 'Student',
  )
  const internshipStatuses = new Map(
    (internshipApplicationsQuery.data?.data ?? []).map(({ target, status }) => [target, status]),
  )

  const shortcuts = [
    {
      title: 'Internships',
      to: '/internships',
      icon: <BriefcaseBusiness size={22} />,
      feature: 'publicInternships',
    },
    { title: 'Courses', to: '/courses', icon: <BookOpen size={22} />, feature: 'publicCourses' },
    { title: 'Workshops', to: '/events', icon: <Video size={22} />, feature: 'publicEvents' },
    {
      title: 'Tech Events',
      to: '/events?type=Hackathon',
      icon: <Sparkles size={22} />,
      feature: 'publicEvents',
    },
  ].filter(({ feature }) => {
    return (
      settings?.navigation?.[feature as NavigationKey] !== false &&
      (feature !== 'publicEvents' || settings?.eventsModule !== false)
    )
  })

  return (
    <div className="home-page-depth pb-16">
      <Hero3D
        showExplore={settings?.navigation?.publicInternships !== false}
        showEducator={settings?.navigation?.publicEducator !== false}
      />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <HomeDepthReveal className="mt-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {shortcuts.map((item) => (
              <Link
                className="ts-home-shortcut-card__link group flex h-full items-center gap-3 p-4 sm:p-5"
                key={item.title}
                to={item.to}
              >
                <Card className="ts-home-shortcut-card h-full w-full" padding="none" radius="standard">
                  <span className="ts-home-shortcut-card__content">
                    <span className="ts-home-shortcut-card__icon">{item.icon}</span>
                    <span className="text-sm font-bold text-brand-ink">{item.title}</span>
                  </span>
                </Card>
              </Link>
            ))}
          </div>
        </HomeDepthReveal>

        <section className="py-16 sm:py-20">
          <SectionHeading
            eyebrow="Why TechSprout"
            title="Everything you need to move forward"
            description="Build practical skills, get guidance from people in the industry, and make your next opportunity count."
          />
          <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <FeatureCard
              description="Apply your skills to portfolio-ready work and real-world challenges."
              icon={<Code2 size={21} />}
              title="Hands-on projects"
            />
            <FeatureCard
              description="Learn from experienced professionals who know the path ahead."
              icon={<Users size={21} />}
              title="Expert mentors"
            />
            <FeatureCard
              description="Showcase your learning with certificates you can share."
              icon={<Award size={21} />}
              title="Verified certificates"
            />
            <FeatureCard
              description="Find internships, jobs, and a community that helps you grow."
              icon={<BriefcaseBusiness size={21} />}
              title="Career support"
            />
          </div>
        </section>

        <HomeDepthReveal>
          <CardGrid className="ts-home-stats-grid" gap={18} min={210}>
            {[
              ['Learners', statsQuery.data?.students],
              ['Internships', statsQuery.data?.internships],
              ['Events', statsQuery.data?.events],
              ['Companies', statsQuery.data?.companies],
            ].map(([label, count]) => (
              count !== undefined ? (
                <UnifiedStatCard key={label} label={String(label)} value={Number(count)} />
              ) : (
                <CardSkeleton key={label} variant="stat" />
              )
            ))}
          </CardGrid>
        </HomeDepthReveal>
        {statsQuery.isError && (
          <UnifiedNoticeCard
            description="Refresh the page to try again."
            title="Live platform statistics are temporarily unavailable."
            variant="error"
          />
        )}

        {settings?.navigation?.publicInternships !== false && (
          <CatalogPreview
            title="Featured internships"
            to="/internships"
            data={internshipQuery.data?.data}
            isLoading={internshipQuery.isLoading}
            isError={internshipQuery.isError}
            render={(item) => (
              <ProgramCard
                {...adaptInternshipCard(item, internshipStatuses.get(item._id))}
                key={item._id}
              />
            )}
            onRetry={() => void internshipQuery.refetch()}
          />
        )}
        {settings?.navigation?.publicCourses !== false && (
          <CatalogPreview
            title="Popular courses"
            to="/courses"
            data={courseQuery.data?.data}
            isLoading={courseQuery.isLoading}
            isError={courseQuery.isError}
            render={(item) => <ProgramCard {...adaptCourseCard(item)} key={item._id} />}
            onRetry={() => void courseQuery.refetch()}
          />
        )}
        {settings?.navigation?.publicEvents !== false && settings?.eventsModule !== false && (
          <CatalogPreview
            title="Upcoming events"
            to="/events"
            data={eventQuery.data?.data}
            isLoading={eventQuery.isLoading}
            isError={eventQuery.isError}
            render={(item) => <ProgramCard {...adaptWorkshopCard(item)} key={item._id} />}
            onRetry={() => void eventQuery.refetch()}
          />
        )}
        <HomeDepthReveal className="pt-16">
          <section>
            <SectionHeading
              eyebrow="Sample learner stories"
              title="Small steps can lead to big changes"
              description="A few examples of the growth TechSprout is designed to support."
            />
            <div className="mt-6 grid gap-4 md:grid-cols-3">
              {[
                [
                  'Anshul Kumar',
                  'Student · React JS Bootcamp',
                  'Building projects helped me connect the ideas I learned with the work I want to do.',
                ],
                [
                  'Priya Sharma',
                  'Student · Frontend internship',
                  'A practical path and clear feedback made it easier to plan my next step.',
                ],
                [
                  'Rohit Verma',
                  'Educator · Programming',
                  'Sharing what I have learned with a community of curious students is rewarding.',
                ],
              ].map(([name, role, quote]) => (
                <TestimonialCard
                  key={name}
                  name={name}
                  quote={quote}
                  rating={5}
                  role={role}
                />
              ))}
            </div>
          </section>
        </HomeDepthReveal>
        <HomeDepthReveal className="mt-14">
          <UnifiedCtaCard
            description="Explore practical learning and opportunities made for your next step."
            heading="Turn your curiosity into a career."
            primary={{ label: 'Browse courses', href: '/courses' }}
            secondary={{ label: 'Explore internships', href: '/internships' }}
          />
        </HomeDepthReveal>
      </div>
    </div>
  )
}

function CatalogPreview<T extends { _id: string }>({
  title,
  to,
  data,
  isLoading,
  isError,
  render,
  onRetry,
}: {
  title: string
  to: string
  data?: T[]
  isLoading: boolean
  isError: boolean
  render: (item: T) => ReactNode
  onRetry: () => void
}) {
  return (
    <HomeDepthReveal className="pt-16">
      <section>
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-2xl font-bold text-brand-ink">{title}</h2>
          <Link
            className="inline-flex items-center gap-1 text-sm font-bold text-brand hover:underline"
            to={to}
          >
            View all <ArrowRight size={15} />
          </Link>
        </div>
        <CardGrid className="mt-5" gap={18} min={260}>
          {isLoading ? (
            [0, 1, 2].map((id) => <CardSkeleton key={id} variant="program" />)
          ) : isError ? (
            <UnifiedNoticeCard
              action={{ label: 'Try again', onClick: onRetry }}
              description="The section could not be loaded. Try again to fetch the latest items."
              title="Unable to load this section"
              variant="error"
            />
          ) : data?.length ? (
            data.map(render)
          ) : (
            <UnifiedNoticeCard
              description="Check back soon for new opportunities."
              title="No items are available yet"
              variant="empty"
            />
          )}
        </CardGrid>
      </section>
    </HomeDepthReveal>
  )
}

function AnimatedStat({ target, compact = true }: { target: number; compact?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null)
  const isInView = useInView(ref, { once: true, amount: 0.75 })
  const reduceMotion = useReducedMotion()
  const [value, setValue] = useState(0)
  const currentValue = useRef(0)

  useEffect(() => {
    if (!isInView) return
    const animation = animate(currentValue.current, target, {
      duration: reduceMotion ? 0 : 1.2,
      ease: 'easeOut',
      onUpdate: (nextValue) => {
        currentValue.current = nextValue
        setValue(nextValue)
      },
    })
    return () => animation.stop()
  }, [isInView, reduceMotion, target])

  const formatted =
    compact && value >= 1_000
      ? `${Math.floor(value / 1_000)}K`
      : Math.floor(value).toLocaleString('en-IN')
  return (
    <span aria-label={String(target)} ref={ref}>
      {formatted}
    </span>
  )
}

export function AboutPage() {
  const values = [
    [
      'Practical learning',
      'We turn concepts into skills through projects and meaningful practice.',
    ],
    ['Community first', 'We believe people grow faster when they learn and build together.'],
    ['Opportunity for all', 'We make quality learning and career pathways easier to access.'],
  ]
  return (
    <>
      <PageHero
        description="Empowering the next generation with skills, opportunities and innovation."
        direction="top-down"
        eyebrow="About us"
        title="About TechSprout"
      />
      <div className="mx-auto max-w-7xl space-y-16 px-4 py-14 sm:px-6 lg:px-8">
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            [50_000, 'Students'],
            [1_000, 'Internships'],
            [500, 'Events'],
            [100, 'Companies'],
          ].map(([value, label]) => (
            <Card className="p-6 text-center" key={label}>
              <p className="text-3xl font-extrabold text-brand">
                <AnimatedStat target={Number(value)} />+
              </p>
              <p className="mt-1 text-sm text-brand-muted">{label}</p>
            </Card>
          ))}
        </section>
        <section className="grid gap-8 md:grid-cols-2">
          <div>
            <SectionHeading
              eyebrow="Our mission"
              title="Learn, grow, and launch with confidence."
            />
            <p className="mt-4 text-sm leading-7 text-brand-muted">
              To build a tech ecosystem that helps students grow, learn and launch their careers.
              TechSprout connects practical education with real opportunities, supportive mentors,
              and the confidence to take the next step.
            </p>
          </div>
          <Card className="!border-white/10 !bg-brand-deep p-6 text-white sm:p-8">
            <p className="text-sm font-semibold text-violet-200">Our vision</p>
            <h2 className="mt-3 text-2xl font-bold">A future where talent finds its path.</h2>
            <p className="mt-3 text-sm leading-6 text-violet-100/75">
              We envision an inclusive technology community where every learner can discover their
              strengths and turn them into lasting impact.
            </p>
          </Card>
        </section>
        <section>
          <SectionHeading eyebrow="What guides us" title="Values that shape every experience" />
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {values.map(([title, description]) => (
              <FeatureCard
                description={description}
                icon={<Sparkles size={21} />}
                key={title}
                title={title}
              />
            ))}
          </div>
        </section>
        <section>
          <SectionHeading eyebrow="Our team" title="People invested in your growth" />
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ['Dr. Sharma', 'Learning & mentorship'],
              ['Rohit Verma', 'Software engineering'],
              ['Priya Sharma', 'Community & student success'],
            ].map(([name, role]) => (
              <UnifiedEducatorCard expertise={role} key={name} name={name} />
            ))}
          </div>
        </section>
      </div>
    </>
  )
}

function Catalog<T extends { _id: string }>({
  path,
  title,
  description,
  eyebrow,
  filters,
  filterName,
  card,
  extraParams = {},
  extraFilters = [],
}: {
  path: string
  title: string
  description: string
  eyebrow: string
  filters: { label: string; value: string }[]
  filterName: 'category' | 'mode' | 'type'
  card: (item: T, applicationStatus?: string) => ReactNode
  extraParams?: CatalogParams
  extraFilters?: CatalogExtraFilter[]
}) {
  const [searchParams, setSearchParams] = useSearchParams()
  const currentSearch = searchParams.get('search') ?? ''
  const currentFilter = searchParams.get(filterName) ?? ''
  const page = Number(searchParams.get('page') ?? '1')
  const sortBy = searchParams.get('sortBy') ?? extraParams.sortBy ?? ''
  const order = searchParams.get('order') ?? extraParams.order
  const extraFilterValues = Object.fromEntries(
    extraFilters.map(({ key }) => [key, searchParams.get(key) ?? '']),
  )

  const query = useQuery({
    queryKey: [
      'catalog',
      path,
      page,
      currentSearch,
      currentFilter,
      sortBy,
      order,
      JSON.stringify(extraFilterValues),
    ],
    queryFn: () =>
      fetchPage<T>(path, {
        page,
        limit: 9,
        search: currentSearch,
        [filterName]: currentFilter || undefined,
        sortBy: sortBy || undefined,
        order,
        ...Object.fromEntries(
          Object.entries(extraFilterValues).map(([key, value]) => [key, value || undefined]),
        ),
      }),
  })
  const { user } = useAuth()
  const applicationStatuses = useApplicationStatuses(
    path === '/internships' ? 'internship' : undefined,
    query.data?.data.map((item) => item._id) ?? [],
    user?.role === 'Student',
  )
  const applicationStatusByTarget = new Map(
    (applicationStatuses.data?.data ?? []).map(({ target, status }) => [target, status]),
  )

  function updateParam(key: string, value: string) {
    const next = new URLSearchParams(searchParams)
    if (value) next.set(key, value)
    else next.delete(key)
    next.delete('page')
    setSearchParams(next)
  }

  function updateSort(value: string) {
    const next = new URLSearchParams(searchParams)
    if (value) next.set('sortBy', value)
    else next.delete('sortBy')
    if (value === 'rating') next.set('order', 'desc')
    else next.delete('order')
    next.delete('page')
    setSearchParams(next)
  }

  const titleDirection: HeadingRevealDirection =
    path === '/internships'
      ? 'left-right'
      : path === '/jobs'
        ? 'right-left'
        : path === '/courses'
          ? 'bottom-up'
          : 'word-by-word'

  return (
    <>
      <PageHero
        description={description}
        direction={titleDirection}
        eyebrow={eyebrow}
        title={title}
      >
        <div className="mt-7 max-w-2xl">
          <CatalogSearch
            currentSearch={currentSearch}
            key={currentSearch}
            searchParams={searchParams}
            setSearchParams={setSearchParams}
            title={title}
          />
        </div>
      </PageHero>
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-2">
              {filters.map((filter) => (
                <button
                  aria-pressed={currentFilter === filter.value}
                  className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${currentFilter === filter.value ? 'border-brand bg-brand text-white' : 'border-brand-border bg-white text-brand-muted hover:border-brand hover:text-brand'}`}
                  key={filter.value}
                  onClick={() => updateParam(filterName, filter.value)}
                  type="button"
                >
                  {filter.label}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-sm text-brand-muted">
              Sort:
              <select
                className="min-h-10 rounded-lg border border-brand-border bg-white px-3 text-sm text-brand-ink outline-none focus:border-brand"
                onChange={(event) => updateSort(event.target.value)}
                value={sortBy}
              >
                <option value="">Recommended</option>
                <option value="title">Title</option>
                {path === '/courses' && <option value="rating">Top rated</option>}
                {path === '/events' && <option value="date">Date</option>}
              </select>
            </label>
          </div>
          {extraFilters.length > 0 && (
            <div className="flex flex-wrap gap-3">
              {extraFilters.map((filter) => (
                <label
                  className="flex items-center gap-2 text-sm text-brand-muted"
                  key={filter.key}
                >
                  {filter.label}
                  <select
                    className="min-h-10 rounded-lg border border-brand-border bg-white px-3 text-sm text-brand-ink outline-none focus:border-brand"
                    onChange={(event) => updateParam(filter.key, event.target.value)}
                    value={extraFilterValues[filter.key]}
                  >
                    {filter.options.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          )}
        </div>
        {query.isError && (
          <div className="mt-7">
            <UnifiedNoticeCard
              action={{ label: 'Try again', onClick: () => void query.refetch() }}
              description={`${getApiError(query.error)} Try again to reload the results.`}
              title="Unable to load catalog results"
              variant="error"
            />
          </div>
        )}
        {query.isLoading ? (
          <CardGrid className="mt-7" gap={16} min={260}>
            {[0, 1, 2, 3, 4, 5].map((id) => (
              <CardSkeleton key={id} variant="program" />
            ))}
          </CardGrid>
        ) : (
          <>
            <CardGrid className="mt-7" gap={16} min={260}>
              {query.data?.data.map((item) =>
                path === '/internships'
                  ? card(item, applicationStatusByTarget.get(item._id))
                  : card(item),
              )}
            </CardGrid>
            {!query.data?.data.length && !query.isError && (
              <div className="mt-7">
                <UnifiedNoticeCard
                  description="Try another search or choose a different filter."
                  icon={<Search aria-hidden="true" size={26} />}
                  title="No matches found"
                  variant="empty"
                />
              </div>
            )}
            {Boolean(query.data?.meta.pages && query.data.meta.pages > 1) && (
              <nav
                aria-label="Catalog pages"
                className="mt-8 flex items-center justify-center gap-3"
              >
                <Button
                  disabled={page <= 1}
                  onClick={() => updateParam('page', String(page - 1))}
                  variant="secondary"
                >
                  <ChevronLeft size={16} /> Previous
                </Button>
                <span className="text-sm text-brand-muted">
                  Page {page} of {query.data?.meta.pages}
                </span>
                <Button
                  disabled={page >= (query.data?.meta.pages ?? 1)}
                  onClick={() => updateParam('page', String(page + 1))}
                  variant="secondary"
                >
                  Next <ChevronRight size={16} />
                </Button>
              </nav>
            )}
          </>
        )}
      </section>
    </>
  )
}

function InternshipCard({ item, appliedStatus }: { item: Listing; appliedStatus?: string }) {
  return (
    <ProgramCard
      {...adaptInternshipCard(item, appliedStatus)}
      headingAs="h2"
    />
  )
}

function JobCard({ item }: { item: Listing }) {
  return <ProgramCard {...adaptJobCard(item)} headingAs="h2" />
}

function CourseCard({ item }: { item: Course }) {
  return <ProgramCard {...adaptCourseCard(item)} headingAs="h2" />
}

function EventCard({ item }: { item: TechEvent }) {
  return <ProgramCard {...adaptWorkshopCard(item)} headingAs="h2" />
}

export function InternshipCatalogPage() {
  return (
    <Catalog<Listing>
      card={(item, appliedStatus) => (
        <InternshipCard appliedStatus={appliedStatus} item={item} key={item._id} />
      )}
      description="Gain hands-on experience with industry-relevant projects."
      eyebrow="Learn by doing"
      filterName="category"
      filters={[
        { label: 'All', value: '' },
        { label: 'Frontend', value: 'Frontend' },
        { label: 'Backend', value: 'Backend' },
        { label: 'Data Science', value: 'Data Science' },
      ]}
      path="/internships"
      title="Internship Programs"
    />
  )
}

export function JobCatalogPage() {
  return (
    <Catalog<Listing>
      card={(item) => <JobCard item={item} key={item._id} />}
      description="Kickstart your career with top companies."
      eyebrow="Your next opportunity"
      filterName="mode"
      filters={[
        { label: 'All', value: '' },
        { label: 'Remote', value: 'Remote' },
        { label: 'Hybrid', value: 'Hybrid' },
        { label: 'On-site', value: 'On-site' },
      ]}
      extraFilters={[
        {
          key: 'jobType',
          label: 'Job type',
          options: [
            { label: 'Any type', value: '' },
            { label: 'Full Time', value: 'Full Time' },
            { label: 'Part Time', value: 'Part Time' },
          ],
        },
        {
          key: 'salaryBand',
          label: 'Salary',
          options: [
            { label: 'Any salary', value: '' },
            { label: 'Under ₹10 LPA', value: 'below10' },
            { label: '₹10 LPA+', value: '10plus' },
          ],
        },
      ]}
      path="/jobs"
      title="Career Opportunities"
    />
  )
}

export function CourseCatalogPage() {
  return (
    <Catalog<Course>
      card={(item) => <CourseCard item={item} key={item._id} />}
      description="Learn at your own pace with practical courses built by industry educators."
      eyebrow="Learn something new"
      filterName="category"
      filters={[
        { label: 'All', value: '' },
        { label: 'Programming', value: 'Programming' },
        { label: 'Cyber Security', value: 'Cyber Security' },
        { label: 'Data Science', value: 'Data Science' },
      ]}
      path="/courses"
      title="Online Courses"
    />
  )
}

export function CertificateVerifyPage() {
  const { certificateId = '' } = useParams()
  const verification = useQuery({
    queryKey: ['certificate-verification', certificateId],
    queryFn: () =>
      fetchRecord<{
        certificateId: string
        type: string
        issuedAt: string
        pdfUrl: string
      }>(`/certificates/verify/${certificateId}`),
  })

  return (
    <main className="bg-brand-lavender px-4 py-16 sm:px-6">
      <Card className="mx-auto max-w-xl p-7 text-center sm:p-10">
        {verification.isPending ? (
          <Skeleton className="mx-auto h-64 max-w-sm" />
        ) : verification.isError ? (
          <>
            <CircleAlert className="mx-auto text-brand-danger" size={48} />
            <h1 className="mt-4 text-2xl font-bold text-brand-ink">Certificate not found</h1>
            <p className="mt-2 text-sm text-brand-muted">
              This certificate ID is invalid or has been revoked.
            </p>
          </>
        ) : (
          <>
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-green-100 text-green-700">
              <Award size={32} />
            </span>
            <span className="mt-5 inline-flex">
              <Badge tone="green">Verified</Badge>
            </span>
            <h1 className="mt-4 text-2xl font-bold text-brand-ink">
              {verification.data.certificateId}
            </h1>
            <p className="mt-2 text-sm text-brand-muted">
              {verification.data.type} certificate issued on{' '}
              {new Date(verification.data.issuedAt).toLocaleDateString('en-IN')}
            </p>
            <a
              className="mt-6 inline-flex min-h-11 items-center justify-center rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white"
              href={`${api.defaults.baseURL}/certificates/${certificateId}/pdf`}
              download
            >
              Download certificate PDF
            </a>
          </>
        )}
      </Card>
    </main>
  )
}

export function EventCatalogPage() {
  return (
    <Catalog<TechEvent>
      card={(item) => <EventCard item={item} key={item._id} />}
      description="Enhance your skills and meet your community through live sessions and events."
      eyebrow="Learn together"
      filterName="type"
      filters={[
        { label: 'All', value: '' },
        { label: 'Workshops', value: 'Live Workshop' },
        { label: 'Webinars', value: 'Webinar' },
        { label: 'Hackathons', value: 'Hackathon' },
      ]}
      path="/events"
      title="Workshops & Events"
    />
  )
}

function ApplyForm({
  targetType,
  targetId,
  onApplied,
}: {
  targetType: 'internship' | 'job'
  targetId: string
  onApplied: () => void
}) {
  const navigate = useNavigate()
  const location = useLocation()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: (body: unknown) => submitData<unknown>('/applications', body),
    onSuccess: async (result) => {
      toast.success(result.message)
      onApplied()
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['student-dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['student-dashboard-internships'] }),
        queryClient.invalidateQueries({ queryKey: ['student-applications'] }),
        queryClient.invalidateQueries({ queryKey: ['student-internships'] }),
        queryClient.invalidateQueries({ queryKey: ['student-application-status'] }),
      ])
      navigate('/student')
    },
    onError: (error) => {
      const code = (error as { response?: { data?: { code?: string } } }).response?.data?.code
      if (code === 'PROFILE_INCOMPLETE' && targetType === 'internship') {
        toast.error('Your profile must be more than 85% complete and your email verified to apply.')
        navigate(`/student/profile?internshipId=${encodeURIComponent(targetId)}`)
        return
      }
      toast.error(getApiError(error))
    },
  })
  const [resumeUrl, setResumeUrl] = useState(
    user?.resumeUrl ? (getAssetUrl(user.resumeUrl) ?? user.resumeUrl) : '',
  )
  const [coverLetter, setCoverLetter] = useState('')
  const [relevantProjects, setRelevantProjects] = useState('')
  const [uploading, setUploading] = useState(false)

  async function handleResume(file: File | undefined) {
    if (!file) return
    if (file.type !== 'application/pdf') {
      toast.error('Please select a PDF resume.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Resume must be 5 MB or smaller.')
      return
    }
    setUploading(true)
    try {
      const uploaded = await uploadFile('resume', file)
      setResumeUrl(getAssetUrl(uploaded.url) ?? uploaded.url)
      toast.success('Resume uploaded.')
    } catch (error) {
      toast.error(getApiError(error))
    } finally {
      setUploading(false)
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(location.pathname)}`)
      return
    }
    if (user.role !== 'Student') {
      toast.error('Only student accounts can apply for opportunities.')
      return
    }
    try {
      await mutation.mutateAsync(
        targetType === 'internship'
          ? { targetType, targetId, resumeUrl, whyInterested: coverLetter, relevantProjects }
          : { targetType, targetId, resumeUrl, coverLetter },
      )
    } catch {
      return
    }
  }
  return (
    <form className="space-y-4" onSubmit={(event) => void submit(event)}>
      {targetType === 'internship' && user && (
        <div className="rounded-xl border border-brand-border bg-brand-lavender/40 p-4">
          <h3 className="font-semibold text-brand-ink">Applicant profile</h3>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            {[
              ['Name', user.name],
              ['Registered email', user.email],
              ['Phone', user.phone],
              ['College', user.collegeName],
              ['Degree', user.degree],
              ['Graduation year', user.educationYear],
              ['Skills', user.skills.join(', ')],
              ['GitHub', user.githubUrl],
              ['LinkedIn', user.linkedInUrl],
              ['Portfolio', user.portfolioUrl],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs font-medium text-brand-muted">{label}</dt>
                <dd className="mt-1 break-words font-medium text-brand-ink">{value || '—'}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      <label className="block space-y-1.5 text-sm font-medium text-brand-ink">
        <span>Resume PDF</span>
        <input
          accept="application/pdf"
          className="block w-full rounded-lg border border-brand-border bg-white px-3 py-2 text-sm"
          disabled={uploading}
          onChange={(event) => void handleResume(event.target.files?.[0])}
          required={!resumeUrl}
          type="file"
        />
      </label>
      <label className="block space-y-1.5 text-sm font-medium text-brand-ink">
        <span>{targetType === 'internship' ? 'Why do you want to join? *' : 'Cover letter'}</span>
        <textarea
          className="min-h-32 w-full rounded-lg border border-brand-border bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
          maxLength={4000}
          onChange={(event) => setCoverLetter(event.target.value)}
          placeholder={
            targetType === 'internship'
              ? 'Tell us why this internship is a good fit for you.'
              : 'Tell the team why you are a good fit.'
          }
          required={targetType === 'internship'}
          value={coverLetter}
        />
      </label>
      {targetType === 'internship' && (
        <label className="block space-y-1.5 text-sm font-medium text-brand-ink">
          <span>Relevant projects or experience</span>
          <textarea
            className="min-h-24 w-full rounded-lg border border-brand-border px-3.5 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
            maxLength={4000}
            onChange={(event) => setRelevantProjects(event.target.value)}
            placeholder="Describe relevant projects, coursework, or experience."
            value={relevantProjects}
          />
        </label>
      )}
      {resumeUrl && <p className="text-xs text-brand-success">Resume uploaded successfully.</p>}
      <Button className="w-full" disabled={mutation.isPending} type="submit">
        {mutation.isPending ? 'Submitting...' : 'Submit application'}
      </Button>
    </form>
  )
}

function ListingDetail({ targetType }: { targetType: 'internship' | 'job' }) {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [applyOpen, setApplyOpen] = useState(
    new URLSearchParams(location.search).get('apply') === '1',
  )
  const endpoint = targetType === 'internship' ? `/internships/${id}` : `/jobs/${id}`
  const query = useQuery({
    queryKey: [targetType, id],
    queryFn: () => fetchRecord<Listing>(endpoint),
  })
  const applicationStatusQuery = useApplicationStatuses(
    targetType === 'internship' ? 'internship' : undefined,
    [id],
    user?.role === 'Student',
  )
  if (query.isLoading)
    return (
      <div className="mx-auto max-w-5xl space-y-4 px-4 py-12">
        <Skeleton className="h-48" />
        <Skeleton className="h-80" />
      </div>
    )
  if (query.isError || !query.data)
    return <LoadError error={query.error} onRetry={() => void query.refetch()} />

  const item = query.data
  const applicationStatus = applicationStatusQuery.data?.data[0]?.status
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <Link
        className="text-sm font-semibold text-brand hover:underline"
        to={targetType === 'internship' ? '/internships' : '/jobs'}
      >
        ← Back to {targetType === 'internship' ? 'internships' : 'jobs'}
      </Link>
      <Card className="mt-5 p-6 sm:p-9">
        <div className="flex flex-col justify-between gap-5 sm:flex-row">
          <div>
            <Badge tone={applicationStatus ? 'blue' : 'green'}>
              {applicationStatus
                ? `Already applied · ${applicationStatus}`
                : 'Now accepting applications'}
            </Badge>
            <h1 className="mt-4 text-3xl font-bold text-brand-ink">{item.title}</h1>
            <p className="mt-2 text-base font-semibold text-brand-muted">{item.company}</p>
          </div>
          {applicationStatus ? (
            <Link
              className="inline-flex min-h-11 shrink-0 items-center justify-center self-start rounded-lg border border-brand/20 px-4 text-sm font-semibold text-brand hover:bg-brand/5"
              to="/student/internships"
            >
              View application status
            </Link>
          ) : (
            <Button
              className="shrink-0 self-start"
              disabled={
                targetType === 'internship' &&
                user?.role === 'Student' &&
                applicationStatusQuery.isPending
              }
              onClick={() => {
                if (!user) {
                  navigate(`/login?next=${encodeURIComponent(location.pathname)}`)
                  return
                }
                if (user.role !== 'Student') {
                  toast.error('Only student accounts can apply for opportunities.')
                  return
                }
                if (targetType === 'internship' && !user.internshipApplicationEligible) {
                  toast.error(
                    'Your profile must be more than 85% complete and your email verified to apply.',
                  )
                  navigate(`/student/profile?internshipId=${encodeURIComponent(item._id)}`)
                  return
                }
                setApplyOpen(true)
              }}
            >
              {targetType === 'internship' &&
              user?.role === 'Student' &&
              applicationStatusQuery.isPending
                ? 'Checking application...'
                : 'Apply Now'}
            </Button>
          )}
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          {item.category && <Badge tone="purple">{item.category}</Badge>}
          {item.mode && <Badge tone="blue">{item.mode}</Badge>}
          {item.duration && <Badge tone="gray">{item.duration}</Badge>}
          {item.type && <Badge tone="blue">{item.type}</Badge>}
        </div>
        <div className="mt-8 grid gap-8 border-t border-brand-border pt-7 sm:grid-cols-[1.4fr_0.8fr]">
          <div>
            <h2 className="text-lg font-bold text-brand-ink">About this opportunity</h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-7 text-brand-muted">
              {item.description}
            </p>
            {item.eligibility?.length ? (
              <>
                <h3 className="mt-7 font-bold text-brand-ink">Eligibility</h3>
                <ul className="mt-3 space-y-2 text-sm text-brand-muted">
                  {item.eligibility.map((requirement) => (
                    <li className="flex items-start gap-2" key={requirement}>
                      <Check className="mt-0.5 shrink-0 text-brand-success" size={16} />{' '}
                      {requirement}
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
            {item.responsibilities?.length ? (
              <>
                <h3 className="mt-7 font-bold text-brand-ink">Responsibilities</h3>
                <ul className="mt-3 space-y-2 text-sm text-brand-muted">
                  {item.responsibilities.map((responsibility) => (
                    <li className="flex items-start gap-2" key={responsibility}>
                      <Check className="mt-0.5 shrink-0 text-brand-success" size={16} />{' '}
                      {responsibility}
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
            {item.requirements?.length ? (
              <>
                <h3 className="mt-7 font-bold text-brand-ink">What you will bring</h3>
                <ul className="mt-3 space-y-2 text-sm text-brand-muted">
                  {item.requirements.map((requirement) => (
                    <li className="flex items-start gap-2" key={requirement}>
                      <Check className="mt-0.5 shrink-0 text-brand-success" size={16} />{' '}
                      {requirement}
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
            {item.skills?.length ? (
              <>
                <h3 className="mt-7 font-bold text-brand-ink">Skills you will develop</h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  {item.skills.map((skill) => (
                    <Badge key={skill} tone="purple">
                      {skill}
                    </Badge>
                  ))}
                </div>
              </>
            ) : null}
          </div>
          <aside className="h-fit rounded-xl bg-brand-lavender p-5">
            <h2 className="font-bold text-brand-ink">Opportunity details</h2>
            <dl className="mt-4 space-y-4 text-sm">
              {[
                [
                  'Compensation',
                  item.compensationType === 'Unpaid' ||
                  (item.compensationType === undefined && item.stipend === 'Unpaid')
                    ? 'Unpaid'
                    : item.stipend && item.stipend !== 'Unpaid'
                      ? item.stipend
                      : item.salary ?? 'Paid',
                ],
                ['Location', item.location ?? item.mode ?? 'Flexible'],
                ['Department', item.department ?? item.category ?? 'Technology'],
                ['Openings', item.openings ? String(item.openings) : 'Open'],
                [
                  'Internship dates',
                  item.startDate && item.endDate
                    ? `${formatDate(item.startDate)} – ${formatDate(item.endDate)}`
                    : item.startDate
                      ? `Starts ${formatDate(item.startDate)}`
                      : item.endDate
                        ? `Ends ${formatDate(item.endDate)}`
                        : 'As scheduled',
                ],
                ['Apply by', item.deadline ? formatDate(item.deadline) : 'Open until filled'],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs font-medium text-brand-muted">{label}</dt>
                  <dd className="mt-1 font-semibold text-brand-ink">{value}</dd>
                </div>
              ))}
            </dl>
          </aside>
        </div>
      </Card>
      <Modal
        onClose={() => setApplyOpen(false)}
        open={applyOpen}
        title="Apply for this opportunity"
      >
        <ApplyForm
          onApplied={() => setApplyOpen(false)}
          targetId={item._id}
          targetType={targetType}
        />
      </Modal>
    </div>
  )
}

export function InternshipDetailPage() {
  return <ListingDetail targetType="internship" />
}

export function JobDetailPage() {
  return <ListingDetail targetType="job" />
}

export function CourseDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const courseQuery = useQuery({
    queryKey: ['course', id],
    queryFn: () => fetchRecord<Course>(`/courses/${id}`),
  })
  const enrollmentQuery = useQuery({
    queryKey: ['enrollment', id],
    queryFn: () => fetchData<{ progress: number } | null>(`/enrollments/${id}`),
    enabled: user?.role === 'Student',
  })
  const enrollMutation = useMutation({
    mutationFn: () => submitData('/enrollments', { courseId: id }),
    onSuccess: async (result) => {
      toast.success(result.message)
      await queryClient.invalidateQueries({ queryKey: ['enrollment', id] })
    },
    onError: (error) => toast.error(getApiError(error)),
  })
  if (courseQuery.isLoading)
    return (
      <div className="mx-auto max-w-5xl space-y-4 px-4 py-12">
        <Skeleton className="h-52" />
        <Skeleton className="h-80" />
      </div>
    )
  if (courseQuery.isError || !courseQuery.data)
    return <LoadError error={courseQuery.error} onRetry={() => void courseQuery.refetch()} />
  const course = courseQuery.data
  const instructor =
    typeof course.instructor === 'string' ? course.instructor : course.instructor.name
  const enrolled = Boolean(enrollmentQuery.data)
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <Card className="overflow-hidden">
        <div className="grid md:grid-cols-[1fr_0.85fr]">
          <div className="bg-gradient-to-br from-brand-deep to-brand p-7 text-white sm:p-10">
            <Badge tone="purple">{course.category}</Badge>
            <h1 className="mt-5 text-3xl font-bold sm:text-4xl">{course.title}</h1>
            <p className="mt-4 max-w-xl text-sm leading-6 text-violet-100/80">
              {course.description}
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Badge tone="blue">{course.level} level</Badge>
              <Badge tone="gray">
                <Star className="mr-1 inline" fill="currentColor" size={12} />{' '}
                {course.rating.toFixed(1)}
              </Badge>
              <Badge tone="green">
                {course.price === 0 ? 'Free' : `₹${course.price.toLocaleString('en-IN')}`}
              </Badge>
            </div>
            <p className="mt-6 text-sm text-violet-100/80">
              Instructor: <span className="font-semibold text-white">{instructor}</span>
            </p>
          </div>
          <div className="flex flex-col justify-between p-7 sm:p-10">
            <div>
              <p className="text-sm font-bold text-brand-ink">Course includes</p>
              <ul className="mt-4 space-y-3 text-sm text-brand-muted">
                <li className="flex gap-2">
                  <Check className="text-brand-success" size={17} /> {course.modules.length}{' '}
                  learning modules
                </li>
                <li className="flex gap-2">
                  <Check className="text-brand-success" size={17} />{' '}
                  {course.modules.reduce((total, module) => total + module.lessons.length, 0)}{' '}
                  guided lessons
                </li>
                <li className="flex gap-2">
                  <Check className="text-brand-success" size={17} /> Learn at your own pace
                </li>
              </ul>
            </div>
            {enrolled ? (
              <Button className="mt-8 w-full" onClick={() => navigate(`/learn/${id}`)}>
                Continue learning <ArrowRight size={16} />
              </Button>
            ) : (
              <Button
                className="mt-8 w-full"
                disabled={enrollMutation.isPending}
                onClick={() => {
                  if (user?.role !== 'Student') {
                    navigate(`/login?next=${encodeURIComponent(location.pathname)}`)
                    return
                  }
                  enrollMutation.mutate()
                }}
              >
                {enrollMutation.isPending ? 'Enrolling...' : 'Enroll now'}
              </Button>
            )}
          </div>
        </div>
      </Card>
      <section className="mt-10">
        <SectionHeading eyebrow="Course syllabus" title="What you will learn" />
        <div className="mt-5 space-y-3">
          {course.modules.map((module, index) => (
            <Card className="p-5" key={module.title}>
              <h2 className="font-bold text-brand-ink">
                Module {index + 1}: {module.title}
              </h2>
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                {module.lessons.map((lesson) => (
                  <li
                    className="flex items-center gap-2 text-sm text-brand-muted"
                    key={lesson.title}
                  >
                    <MonitorPlay className="text-brand" size={16} /> {lesson.title}
                    <span className="ml-auto text-xs">{lesson.duration}</span>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      </section>
    </div>
  )
}

export function CourseLearningPage() {
  const { courseId = '' } = useParams()
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const [selected, setSelected] = useState({ moduleIndex: 0, lessonIndex: 0 })
  const courseQuery = useQuery({
    queryKey: ['course', courseId],
    queryFn: () => fetchRecord<Course>(`/courses/${courseId}`),
  })
  const enrollmentQuery = useQuery({
    queryKey: ['enrollment', courseId],
    queryFn: () =>
      fetchData<{ progress: number; completedLessons: string[] } | null>(
        `/enrollments/${courseId}`,
      ),
    enabled: user?.role === 'Student',
  })
  const completeMutation = useMutation({
    mutationFn: () => updateData(`/enrollments/${courseId}/lessons`, selected),
    onSuccess: async (result) => {
      toast.success(result.message)
      await queryClient.invalidateQueries({ queryKey: ['enrollment', courseId] })
    },
    onError: (error) => toast.error(getApiError(error)),
  })
  const course = courseQuery.data
  const lesson = course?.modules[selected.moduleIndex]?.lessons[selected.lessonIndex]
  const flatLessons = useMemo(
    () =>
      course?.modules.flatMap((module, moduleIndex) =>
        module.lessons.map((item, lessonIndex) => ({ item, moduleIndex, lessonIndex })),
      ) ?? [],
    [course],
  )
  const lessonKey = `${selected.moduleIndex}-${selected.lessonIndex}`
  const completedLessons = enrollmentQuery.data?.completedLessons ?? []

  if (courseQuery.isLoading || enrollmentQuery.isLoading) {
    return (
      <div className="mx-auto max-w-7xl space-y-4 px-4 py-10">
        <Skeleton className="h-14" />
        <Skeleton className="h-[32rem]" />
      </div>
    )
  }
  if (courseQuery.isError || !course)
    return <LoadError error={courseQuery.error} onRetry={() => void courseQuery.refetch()} />
  if (user?.role !== 'Student' || enrollmentQuery.isError || !enrollmentQuery.data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <Card className="p-8">
          <BookOpen className="mx-auto text-brand" size={34} />
          <h1 className="mt-4 text-2xl font-bold text-brand-ink">Enroll to start learning</h1>
          <p className="mt-2 text-sm text-brand-muted">
            Course lessons and progress are available to enrolled learners.
          </p>
          <Link
            className="mt-5 inline-flex font-bold text-brand hover:underline"
            to={`/courses/${courseId}`}
          >
            View course details <ArrowRight className="ml-1" size={16} />
          </Link>
        </Card>
      </div>
    )
  }
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link
            className="text-sm font-semibold text-brand hover:underline"
            to={`/courses/${courseId}`}
          >
            ← Course overview
          </Link>
          <h1 className="mt-3 text-2xl font-bold text-brand-ink">{course.title}</h1>
          <p className="mt-1 text-sm text-brand-muted">{enrollmentQuery.data.progress}% complete</p>
        </div>
        <div className="h-2 w-48 overflow-hidden rounded-full bg-violet-100">
          <div
            className="h-full rounded-full bg-brand"
            style={{ width: `${enrollmentQuery.data.progress}%` }}
          />
        </div>
      </div>
      <div className="mt-6 grid gap-5 lg:grid-cols-[1.5fr_0.75fr]">
        <Card className="overflow-hidden">
          {lesson?.videoUrl ? (
            <video
              className="aspect-video w-full bg-black"
              controls
              key={lesson.videoUrl}
              src={lesson.videoUrl}
            >
              Your browser does not support video playback.
            </video>
          ) : (
            <div className="grid aspect-video place-items-center bg-brand-deep text-center text-white">
              <div>
                <MonitorPlay className="mx-auto text-violet-200" size={42} />
                <p className="mt-3 text-sm font-semibold">Lesson video is not attached yet</p>
              </div>
            </div>
          )}
          <div className="p-5 sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <Badge tone="purple">Module {selected.moduleIndex + 1}</Badge>
                <h2 className="mt-3 text-xl font-bold text-brand-ink">
                  {lesson?.title ?? 'Choose a lesson'}
                </h2>
                <p className="mt-1 text-sm text-brand-muted">{lesson?.duration}</p>
              </div>
              <Button
                disabled={
                  !lesson || completeMutation.isPending || completedLessons.includes(lessonKey)
                }
                onClick={() => completeMutation.mutate()}
              >
                {completedLessons.includes(lessonKey) ? (
                  <>
                    <Check size={16} /> Completed
                  </>
                ) : (
                  'Mark complete'
                )}
              </Button>
            </div>
          </div>
        </Card>
        <Card className="p-5">
          <h2 className="font-bold text-brand-ink">Course lessons</h2>
          <div className="mt-4 max-h-[34rem] space-y-4 overflow-y-auto">
            {course.modules.map((module, moduleIndex) => (
              <div key={module.title}>
                <h3 className="text-xs font-bold uppercase tracking-wide text-brand-muted">
                  {module.title}
                </h3>
                <div className="mt-2 space-y-1">
                  {module.lessons.map((item, lessonIndex) => {
                    const key = `${moduleIndex}-${lessonIndex}`
                    return (
                      <button
                        aria-current={key === lessonKey ? 'true' : undefined}
                        className={`flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm ${key === lessonKey ? 'bg-violet-100 font-semibold text-brand-dark' : 'text-brand-muted hover:bg-brand-lavender'}`}
                        key={item.title}
                        onClick={() => setSelected({ moduleIndex, lessonIndex })}
                        type="button"
                      >
                        {completedLessons.includes(key) ? (
                          <Check className="shrink-0 text-brand-success" size={15} />
                        ) : (
                          <Video className="shrink-0" size={15} />
                        )}
                        <span className="min-w-0 flex-1 truncate">{item.title}</span>
                        <span className="text-xs">{item.duration}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-brand-muted">
            {flatLessons.length} lessons in this course
          </p>
        </Card>
      </div>
    </div>
  )
}

export function EventDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const query = useQuery({
    queryKey: ['event', id],
    queryFn: () => fetchRecord<TechEvent>(`/events/${id}`),
  })
  const mutation = useMutation({
    mutationFn: () => submitData(`/events/${id}/register`, {}),
    onSuccess: async (result) => {
      toast.success(result.message)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['student-dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['student-events'] }),
      ])
      navigate('/student')
    },
    onError: (error) => toast.error(getApiError(error)),
  })
  if (query.isLoading)
    return (
      <div className="mx-auto max-w-5xl space-y-4 px-4 py-12">
        <Skeleton className="h-52" />
        <Skeleton className="h-72" />
      </div>
    )
  if (query.isError || !query.data)
    return <LoadError error={query.error} onRetry={() => void query.refetch()} />
  const event = query.data
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <Link className="text-sm font-semibold text-brand hover:underline" to="/events">
        ← Back to events
      </Link>
      <Card className="mt-5 overflow-hidden">
        <div className="bg-gradient-to-r from-brand-deep to-brand p-7 text-white sm:p-10">
          <Badge tone="blue">{event.type}</Badge>
          <h1 className="mt-4 text-3xl font-bold sm:text-4xl">{event.title}</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-violet-100/85">{event.description}</p>
        </div>
        <div className="grid gap-7 p-6 sm:grid-cols-[1fr_auto] sm:p-8">
          <div className="grid gap-4 sm:grid-cols-2">
            <InfoItem
              icon={<CalendarDays size={17} />}
              label="Date"
              value={formatDate(event.date)}
            />
            <InfoItem icon={<Clock3 size={17} />} label="Time" value={event.time} />
            <InfoItem icon={<Laptop size={17} />} label="Format" value={event.mode} />
            <InfoItem
              icon={<MapPin size={17} />}
              label="Venue"
              value={event.venue ?? event.link ?? 'Online'}
            />
          </div>
          <Button
            className="self-center"
            disabled={mutation.isPending}
            onClick={() => {
              if (user?.role !== 'Student') {
                navigate(`/login?next=${encodeURIComponent(location.pathname)}`)
                return
              }
              mutation.mutate()
            }}
          >
            {mutation.isPending ? 'Registering...' : 'Register Now'}
          </Button>
        </div>
      </Card>
    </div>
  )
}

function InfoItem({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-violet-100 text-brand">
        {icon}
      </span>
      <div>
        <p className="text-xs text-brand-muted">{label}</p>
        <p className="mt-1 text-sm font-semibold text-brand-ink">{value}</p>
      </div>
    </div>
  )
}

export function EducatorPage() {
  const mutation = usePublicSubmit<unknown>('/educator-requests')
  const [values, setValues] = useState({
    name: '',
    email: '',
    expertise: '',
    experience: '',
    message: '',
    demoUrl: '',
    resumeUrl: '',
  })
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    try {
      await mutation.mutateAsync(values)
      setValues({
        name: '',
        email: '',
        expertise: '',
        experience: '',
        message: '',
        demoUrl: '',
        resumeUrl: '',
      })
    } catch {
      return
    }
  }
  return (
    <>
      <PageHero
        description="Share your knowledge and inspire learners. Help people turn their curiosity into practical skills."
        direction="right-left"
        eyebrow="Teach with TechSprout"
        title="Become an Educator"
      >
        <ul className="mt-6 grid gap-3 text-sm text-violet-100 sm:grid-cols-3">
          {['Reach more students', 'Create courses', 'Grow your community'].map((item) => (
            <li className="flex items-center gap-2" key={item}>
              <Check className="text-emerald-300" size={17} /> {item}
            </li>
          ))}
        </ul>
      </PageHero>
      <section className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:px-8">
        <div className="space-y-5">
          <SectionHeading
            eyebrow="Teach what you know"
            title="Make your experience count."
            description="Submit your details and our team will review your educator application."
          />
          <Card className="overflow-hidden">
            <img
              alt="Educator presenting a lesson"
              className="h-64 w-full object-cover"
              loading="lazy"
              src="https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=900&q=85"
            />
            <div className="p-5">
              <p className="text-sm leading-6 text-brand-muted">
                Bring your perspective, design hands-on lessons, and support the next generation of
                technology professionals.
              </p>
            </div>
          </Card>
        </div>
        <Card className="p-6 sm:p-8">
          <h2 className="text-xl font-bold text-brand-ink">Educator application</h2>
          <p className="mt-1 text-sm text-brand-muted">Fields marked required must be completed.</p>
          <form className="mt-6 grid gap-4 sm:grid-cols-2" onSubmit={(event) => void submit(event)}>
            <Input
              label="Full name"
              onChange={(event) => setValues({ ...values, name: event.target.value })}
              required
              value={values.name}
            />
            <Input
              label="Email address"
              onChange={(event) => setValues({ ...values, email: event.target.value })}
              required
              type="email"
              value={values.email}
            />
            <Input
              label="Area of expertise"
              onChange={(event) => setValues({ ...values, expertise: event.target.value })}
              required
              value={values.expertise}
            />
            <Input
              label="Teaching / industry experience"
              onChange={(event) => setValues({ ...values, experience: event.target.value })}
              value={values.experience}
            />
            <Input
              label="Demo or portfolio link"
              onChange={(event) => setValues({ ...values, demoUrl: event.target.value })}
              type="url"
              value={values.demoUrl}
            />
            <Input
              label="Resume link (optional)"
              onChange={(event) => setValues({ ...values, resumeUrl: event.target.value })}
              type="url"
              value={values.resumeUrl}
            />
            <label className="block space-y-1.5 text-sm font-medium text-brand-ink sm:col-span-2">
              <span>How would you like to contribute?</span>
              <textarea
                className="min-h-32 w-full rounded-lg border border-brand-border px-3.5 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                maxLength={5000}
                onChange={(event) => setValues({ ...values, message: event.target.value })}
                required
                value={values.message}
              />
            </label>
            <Button className="sm:col-span-2" disabled={mutation.isPending} type="submit">
              {mutation.isPending ? 'Sending application...' : 'Register as an educator'}{' '}
              <ArrowRight size={16} />
            </Button>
          </form>
        </Card>
      </section>
    </>
  )
}

const serviceOptions = [
  'Web Development',
  'App Development',
  'UI/UX Design',
  'Custom Software',
] as const

export function ServicesPage() {
  const [quoteOpen, setQuoteOpen] = useState(false)
  const mutation = usePublicSubmit<unknown>('/inquiries')
  const services = [
    {
      title: 'Web Development',
      icon: <Code2 size={23} />,
      description: 'Fast, accessible web experiences built around your users.',
    },
    {
      title: 'App Development',
      icon: <Laptop size={23} />,
      description: 'Mobile applications designed to scale with your business.',
    },
    {
      title: 'UI/UX Design',
      icon: <Sparkles size={23} />,
      description: 'Thoughtful product design from research through prototype.',
    },
    {
      title: 'Custom Software',
      icon: <MonitorPlay size={23} />,
      description: 'Purpose-built tools that streamline your work.',
    },
  ]
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    try {
      await mutation.mutateAsync(formDataObject(form))
      form.reset()
      setQuoteOpen(false)
    } catch {
      return
    }
  }
  return (
    <>
      <PageHero
        description="Build, innovate and scale with us."
        direction="bottom-up"
        eyebrow="Technology services"
        title="Our Software Services"
      >
        <Button
          className="mt-7 bg-white text-brand-dark hover:bg-violet-100"
          onClick={() => setQuoteOpen(true)}
        >
          Get a Quote <ArrowRight size={16} />
        </Button>
      </PageHero>
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="What we do"
          title="Technology that moves your business forward"
          description="From the first idea to a dependable product, work with a team focused on clarity and real outcomes."
        />
        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {services.map((service) => (
            <Card className="p-6" key={service.title}>
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-violet-100 text-brand">
                {service.icon}
              </span>
              <h2 className="mt-4 font-bold text-brand-ink">{service.title}</h2>
              <p className="mt-2 text-sm leading-6 text-brand-muted">{service.description}</p>
              <Button className="mt-5 px-0" onClick={() => setQuoteOpen(true)} variant="ghost">
                Discuss a project <ArrowRight size={15} />
              </Button>
            </Card>
          ))}
        </div>
      </section>
      <Modal onClose={() => setQuoteOpen(false)} open={quoteOpen} title="Request a project quote">
        <form className="space-y-4" onSubmit={(event) => void submit(event)}>
          <Input label="Your name" name="name" required />
          <Input label="Email address" name="email" required type="email" />
          <label className="block space-y-1.5 text-sm font-medium text-brand-ink">
            <span>Service</span>
            <select
              className="min-h-11 w-full rounded-lg border border-brand-border bg-white px-3.5 text-sm outline-none focus:border-brand"
              name="service"
              required
            >
              {serviceOptions.map((service) => (
                <option key={service}>{service}</option>
              ))}
            </select>
          </label>
          <label className="block space-y-1.5 text-sm font-medium text-brand-ink">
            <span>Budget range (optional)</span>
            <select
              className="min-h-11 w-full rounded-lg border border-brand-border bg-white px-3.5 text-sm outline-none focus:border-brand"
              name="budget"
            >
              <option value="">Select a range</option>
              <option>Under ₹50,000</option>
              <option>₹50,000 – ₹2,00,000</option>
              <option>₹2,00,000+</option>
              <option>Not sure yet</option>
            </select>
          </label>
          <label className="block space-y-1.5 text-sm font-medium text-brand-ink">
            <span>Project details</span>
            <textarea
              className="min-h-28 w-full rounded-lg border border-brand-border px-3.5 py-2.5 text-sm outline-none focus:border-brand"
              maxLength={5000}
              name="details"
              required
            />
          </label>
          <Button className="w-full" disabled={mutation.isPending} type="submit">
            {mutation.isPending ? 'Sending...' : 'Send quote request'}
          </Button>
        </form>
      </Modal>
    </>
  )
}

export function ContactPage() {
  const mutation = usePublicSubmit<unknown>('/contact')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const payload = formDataObject(form)
    try {
      await mutation.mutateAsync(payload)
      form.reset()
    } catch {
      return
    }
  }
  return (
    <>
      <PageHero
        description="We'd love to hear from you!"
        direction="right-left"
        eyebrow="Contact"
        title="Contact Us"
      />
      <section className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:px-8">
        <div className="space-y-5">
          <SectionHeading
            eyebrow="Get in touch"
            title="We are here to help."
            description="Have a question about a course, internship, or partnership? Send us a message."
          />
          <Card className="grid gap-5 p-6">
            <InfoItem icon={<Send size={17} />} label="Email" value="hello@techsprout.in" />
            <InfoItem icon={<BriefcaseBusiness size={17} />} label="Call" value="+91 98765 43210" />
            <InfoItem icon={<MapPin size={17} />} label="Visit" value="Najibabad, Bijnor (UP)" />
          </Card>
          <Card className="overflow-hidden" padding="none">
            <iframe
              className="h-56 w-full border-0"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              src="https://www.google.com/maps?q=Najibabad%2C%20Bijnor%2C%20Uttar%20Pradesh&output=embed"
              title="Map showing Najibabad, Bijnor"
            />
          </Card>
        </div>
        <Card className="p-6 sm:p-8">
          <h2 className="text-xl font-bold text-brand-ink">Send us a message</h2>
          <p className="mt-1 text-sm text-brand-muted">
            We usually respond within one business day.
          </p>
          <form className="mt-6 space-y-4" onSubmit={(event) => void submit(event)}>
            <Input autoComplete="name" label="Your Name" name="name" required />
            <Input autoComplete="email" label="Email Address" name="email" required type="email" />
            <label className="block space-y-1.5 text-sm font-medium text-brand-ink">
              <span>Message</span>
              <textarea
                className="min-h-36 w-full rounded-lg border border-brand-border px-3.5 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                maxLength={5000}
                minLength={10}
                name="message"
                required
              />
            </label>
            <Button className="w-full" disabled={mutation.isPending} type="submit">
              {mutation.isPending ? 'Sending...' : 'Send Message'} <Send size={15} />
            </Button>
          </form>
        </Card>
      </section>
    </>
  )
}

function LoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <UnifiedNoticeCard
        action={{ label: 'Try again', onClick: onRetry }}
        description={`${getApiError(error)} Try again to reload this page.`}
        title="Unable to load this page"
        variant="error"
      />
    </div>
  )
}

function formatDate(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}
