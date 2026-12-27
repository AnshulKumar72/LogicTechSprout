import { ArrowRight, BookOpenCheck, CircleCheck, Leaf } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '../components/ui'
import { Card } from '../components/cards'

export type PhasePageInfo = {
  title: string
  description: string
  phase: number
  path: string
  welcome?: string
}

export function PhasePage({ page }: { page: PhasePageInfo }) {
  return (
    <div className="space-y-6">
      <Card className="relative isolate overflow-hidden bg-gradient-to-br from-brand-deep via-brand-dark to-brand p-6 text-white shadow-soft sm:p-9">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-20 -z-10 h-64 w-64 rounded-full border-[34px] border-violet-300/10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 right-36 -z-10 h-64 w-64 rounded-full border-[28px] border-white/5"
        />
        <Badge tone="purple">TechSprout · Phase 0</Badge>
        <h1 className="mt-5 max-w-3xl text-3xl font-bold tracking-tight sm:text-4xl">
          {page.welcome ?? page.title}
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-violet-100/85 sm:text-base">
          {page.description}
        </p>
        <p className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-white/85">
          <BookOpenCheck aria-hidden="true" size={15} />
          Route foundation ready · {page.path}
        </p>
      </Card>

      <div className="grid gap-5 lg:grid-cols-[1.4fr_0.8fr]">
        <Card className="p-5 sm:p-7">
          <div className="flex items-start gap-4">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-violet-100 text-brand">
              <Leaf aria-hidden="true" size={21} />
            </span>
            <div>
              <h2 className="text-lg font-bold text-brand-ink">
                A solid foundation for every learner
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-brand-muted">
                This screen is connected to the shared TechSprout layout and route map. Its full
                workflows and live data are scheduled for Phase {page.phase}.
              </p>
            </div>
          </div>
          <div className="mt-6 space-y-3 rounded-xl bg-brand-lavender/70 p-4">
            <div className="flex items-center gap-3 text-sm text-brand-ink">
              <CircleCheck aria-hidden="true" className="shrink-0 text-brand-success" size={17} />
              Responsive navigation and page shell are active
            </div>
            <div className="flex items-center gap-3 text-sm text-brand-ink">
              <CircleCheck aria-hidden="true" className="shrink-0 text-brand-success" size={17} />
              Shared purple theme and accessible UI primitives are ready
            </div>
            <div className="flex items-center gap-3 text-sm text-brand-ink">
              <CircleCheck aria-hidden="true" className="shrink-0 text-brand-success" size={17} />
              Page feature work is queued for build phase {page.phase}
            </div>
          </div>
        </Card>

        <Card className="flex flex-col justify-between p-5 sm:p-7">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-muted">
              Explore the platform
            </p>
            <h2 className="mt-2 text-lg font-bold text-brand-ink">Choose your next step</h2>
            <p className="mt-2 text-sm leading-6 text-brand-muted">
              Browse the connected sections while the feature flows are built phase by phase.
            </p>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
              to="/internships"
            >
              Explore internships <ArrowRight size={15} />
            </Link>
            <Link
              className="inline-flex min-h-10 items-center justify-center rounded-lg border border-brand-border bg-white px-4 py-2 text-sm font-semibold text-brand-dark transition-colors hover:border-brand hover:bg-brand-lavender focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
              to="/courses"
            >
              Browse courses
            </Link>
          </div>
        </Card>
      </div>
    </div>
  )
}
