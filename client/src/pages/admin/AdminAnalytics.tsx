import type { ReactElement } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  DashboardCard as UnifiedDashboardCard,
} from '../../components/cards'

type RechartsClassComponent = (props: Record<string, unknown>) => ReactElement
const ChartArea = Area as unknown as RechartsClassComponent
const ChartBar = Bar as unknown as RechartsClassComponent
const ChartCell = Cell as unknown as RechartsClassComponent
const ChartLegend = Legend as unknown as RechartsClassComponent
const ChartLine = Line as unknown as RechartsClassComponent
const ChartPie = Pie as unknown as RechartsClassComponent
const ChartTooltip = Tooltip as unknown as RechartsClassComponent
const ChartXAxis = XAxis as unknown as RechartsClassComponent
const ChartYAxis = YAxis as unknown as RechartsClassComponent

type UserGrowthPoint = { month: string; users: number }
type PlatformStat = { name: string; value: number }
type ReportPoint = { month: string; users: number; registrations: number }
type ParticipationPoint = { name: string; value: number }

export function AdminDashboardCharts({
  userGrowth,
  platformStats,
  counts,
}: {
  userGrowth: UserGrowthPoint[]
  platformStats: PlatformStat[]
  counts: Record<string, number>
}) {
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(280px,1fr)]">
      <UnifiedDashboardCard padding="default" title="User Growth Overview">
        <p className="text-xs text-brand-muted">New registrations by month</p>
        <div className="h-72">
          <ResponsiveContainer height="100%" width="100%">
            <AreaChart data={userGrowth} margin={{ left: -20, right: 12, top: 8 }}>
              <defs>
                <linearGradient id="growthFill" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="5%" stopColor="#0F9585" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#0F9585" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#E9E2D6" strokeDasharray="4 4" />
              <ChartXAxis dataKey="month" tick={{ fontSize: 12 }} />
              <ChartYAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <ChartTooltip />
              <ChartArea
                dataKey="users"
                fill="url(#growthFill)"
                stroke="#0F9585"
                strokeWidth={2.5}
                type="monotone"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </UnifiedDashboardCard>
      <UnifiedDashboardCard padding="default" title="Platform Statistics">
        <p className="mt-1 text-xs text-brand-muted">Average learner course progress</p>
        <div aria-label="Course progress chart" className="h-56">
          <ResponsiveContainer height="100%" width="100%">
            <PieChart>
              <ChartPie
                data={platformStats}
                dataKey="value"
                innerRadius={58}
                outerRadius={82}
                paddingAngle={4}
              >
                {platformStats.map((entry, index) => (
                  <ChartCell fill={index === 0 ? '#0F9585' : '#E9E2D6'} key={entry.name} />
                ))}
              </ChartPie>
              <ChartTooltip formatter={(value: string | number) => `${value}%`} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <p className="text-center text-2xl font-bold text-brand-dark">
          {platformStats[0]?.value ?? 0}%
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 text-center text-xs text-brand-muted">
          <span>{counts.courses ?? 0} courses</span>
          <span>{counts.events ?? 0} events</span>
          <span>{counts.jobs ?? 0} jobs</span>
          <span>{counts.applications ?? 0} applications</span>
        </div>
      </UnifiedDashboardCard>
    </div>
  )
}

export function AdminReportCharts({
  chartData,
  participationData,
  participationRate,
}: {
  chartData: ReportPoint[]
  participationData: ParticipationPoint[]
  participationRate: number
}) {
  return (
    <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
      <UnifiedDashboardCard padding="default" title="User Growth">
        <p className="mt-1 text-xs text-brand-muted">New users by month</p>
        <div className="mt-4 h-72">
          <ResponsiveContainer height="100%" width="100%">
            <LineChart data={chartData}>
              <CartesianGrid stroke="#E9E2D6" strokeDasharray="4 4" />
              <ChartXAxis dataKey="month" tick={{ fontSize: 11 }} />
              <ChartYAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <ChartTooltip />
              <ChartLine
                dataKey="users"
                name="New users"
                stroke="#0F9585"
                strokeWidth={3}
                type="monotone"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </UnifiedDashboardCard>
      <UnifiedDashboardCard padding="default" title="Event Participation">
        <p className="mt-1 text-xs text-brand-muted">Attendance rate</p>
        <div className="mt-4 h-72">
          <ResponsiveContainer height="100%" width="100%">
            <PieChart>
              <ChartTooltip />
              <ChartLegend />
              <ChartPie
                data={participationData}
                dataKey="value"
                innerRadius="58%"
                nameKey="name"
                outerRadius="82%"
                paddingAngle={3}
              >
                <ChartCell fill="#0F9585" />
                <ChartCell fill="#E9E2D6" />
              </ChartPie>
            </PieChart>
          </ResponsiveContainer>
          <p className="text-center text-sm font-semibold text-brand-ink">
            {participationRate}% attended
          </p>
        </div>
      </UnifiedDashboardCard>
      <UnifiedDashboardCard
        className="md:col-span-2 2xl:col-span-1"
        padding="default"
        title="Registrations"
      >
        <p className="mt-1 text-xs text-brand-muted">Monthly registrations and new users</p>
        <div className="mt-4 h-72">
          <ResponsiveContainer height="100%" width="100%">
            <BarChart data={chartData}>
              <CartesianGrid stroke="#E9E2D6" strokeDasharray="4 4" />
              <ChartXAxis dataKey="month" tick={{ fontSize: 11 }} />
              <ChartYAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <ChartTooltip />
              <ChartLegend />
              <ChartBar
                dataKey="registrations"
                fill="#0F9585"
                name="Registrations"
                radius={[5, 5, 0, 0]}
              />
              <ChartBar dataKey="users" fill="#7BC9BD" name="New users" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </UnifiedDashboardCard>
    </div>
  )
}
