import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowUpRight } from 'lucide-react';
import type {
  BlueRidgeDataset,
  ExpenseRecord,
  FeedbackRecord,
  NavSection,
  RideRecord,
} from '../../types/blueridge';
import {
  calculateFeedbackMetrics,
  calculateFinancialSummary,
  calculateMonthlyMetrics,
  groupRevenueByField,
} from '../../lib/analytics';
import {
  formatCurrency,
  formatCurrencyCompact,
  formatMonthShort,
  formatNumber,
  formatPercent,
} from '../../lib/format';
import { EmptyState, KpiCard, SectionCard } from '../ui';

const STATUS_COLORS: Record<string, string> = {
  Completed: '#0B1F3A',
  Scheduled: '#B8923A',
  Cancelled: '#BE123C',
  'No-Show': '#64748B',
};

const CHANNEL_COLORS = ['#0B1F3A', '#1B4079', '#B8923A', '#4B74A6', '#64748B'];

interface Props {
  dataset: BlueRidgeDataset;
  rides: RideRecord[];
  expenses: ExpenseRecord[];
  feedback: FeedbackRecord[];
  periodLabel: string;
  onNavigate: (section: NavSection) => void;
}

export function ExecutiveOverview({
  dataset,
  rides,
  expenses,
  feedback,
  periodLabel,
  onNavigate,
}: Props) {
  const fin = useMemo(() => calculateFinancialSummary(rides, expenses), [rides, expenses]);
  const fb = useMemo(() => calculateFeedbackMetrics(feedback), [feedback]);
  const monthly = useMemo(
    () => calculateMonthlyMetrics(rides, expenses, feedback),
    [rides, expenses, feedback]
  );
  const serviceRev = useMemo(() => groupRevenueByField(rides, (r) => r.Service_Type), [rides]);
  const countyRev = useMemo(
    () => groupRevenueByField(rides, (r) => r.County).slice(0, 8),
    [rides]
  );
  const channelRev = useMemo(
    () => groupRevenueByField(rides, (r) => r.Booking_Channel),
    [rides]
  );

  const statusDistribution = useMemo(
    () =>
      [
        { name: 'Completed', value: fin.completedRides },
        { name: 'Scheduled', value: fin.scheduledRides },
        { name: 'Cancelled', value: fin.cancelledRides },
        { name: 'No-Show', value: fin.noShowRides },
      ].filter((d) => d.value > 0),
    [fin]
  );

  const activeDrivers = useMemo(
    () => dataset.drivers.filter((d) => d.Driver_Status === 'Active').length,
    [dataset.drivers]
  );

  const monthComparison = useMemo(() => {
    const withActivity = monthly.filter((m) => m.completed > 0 || m.expenses > 0);
    if (withActivity.length < 2) return null;
    const latest = withActivity[withActivity.length - 1];
    const prev = withActivity[withActivity.length - 2];
    const revDelta = prev.revenue > 0 ? ((latest.revenue - prev.revenue) / prev.revenue) * 100 : null;
    const expDelta = prev.expenses > 0 ? ((latest.expenses - prev.expenses) / prev.expenses) * 100 : null;
    return { latest, prev, revDelta, expDelta };
  }, [monthly]);

  const highlights = useMemo(() => {
    const items: Array<{ label: string; value: string; detail: string }> = [];
    if (serviceRev[0]) {
      items.push({
        label: 'Leading Service Line',
        value: serviceRev[0].name,
        detail: `${formatCurrency(serviceRev[0].revenue)} (${formatPercent(serviceRev[0].share)} of completed revenue)`,
      });
    }
    if (countyRev[0]) {
      items.push({
        label: 'Top Service County',
        value: countyRev[0].name,
        detail: `${formatCurrency(countyRev[0].revenue)} across ${countyRev[0].completedPaid} paid rides`,
      });
    }
    if (channelRev[0]) {
      items.push({
        label: 'Top Booking Channel',
        value: channelRev[0].name,
        detail: `${channelRev[0].totalBookings} bookings · ${formatCurrency(channelRev[0].revenue)} completed`,
      });
    }
    items.push({
      label: 'Non-Revenue Values Separated',
      value: formatCurrency(fin.refundedAmount + fin.scheduledBookingValue + fin.noShowBookingValue),
      detail: `Refunded ${formatCurrencyCompact(fin.refundedAmount)} · Scheduled ${formatCurrencyCompact(fin.scheduledBookingValue)} · No-Show ${formatCurrencyCompact(fin.noShowBookingValue)}`,
    });
    return items;
  }, [serviceRev, countyRev, channelRev, fin]);

  if (rides.length === 0 && expenses.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg">
        <EmptyState
          title="No records in the selected period"
          description={`There are no rides or expenses recorded for ${periodLabel}. Select "Full Dataset (All Months)" to inspect the complete BlueRidge database.`}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Row 1: Primary Executive Financial & Operational KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Completed Revenue"
          value={formatCurrency(fin.completedRevenue)}
          subtext={`${formatNumber(fin.completedPaidRides)} completed & paid rides`}
          tooltip="Sum of Final_Fare_USD where Ride_Status = Completed and Payment_Status = Paid. Excludes cancelled, refunded, scheduled, and no-show bookings."
          tone="default"
        />
        <KpiCard
          label="Total Expenses"
          value={formatCurrency(fin.totalExpenses)}
          subtext={`${formatNumber(expenses.length)} recorded expense entries`}
          tooltip="Sum of Expenses.Amount_USD across the selected reporting period."
        />
        <KpiCard
          label="Estimated Operating Surplus"
          value={formatCurrency(fin.estimatedOperatingSurplus)}
          subtext="Dataset-level estimate (rev. minus exp.)"
          tooltip="Overall dataset-level estimate: Completed Paid Revenue minus Total Recorded Expenses. Not profit attributable to individual rides."
          tone={fin.estimatedOperatingSurplus >= 0 ? 'positive' : 'danger'}
        />
        <KpiCard
          label="Avg Fare (Completed Paid)"
          value={formatCurrency(fin.averageFareCompletedPaid)}
          subtext={`Discounts: ${formatCurrency(fin.totalDiscountsOnCompletedPaid)}`}
          tooltip="Completed paid revenue divided by the count of completed paid rides."
          tone="gold"
        />
      </div>

      {/* Row 2: Booking Funnel & Experience KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <KpiCard
          label="Total Bookings"
          value={formatNumber(fin.totalBookings)}
          subtext={`${formatNumber(fin.completedRides)} completed · ${formatNumber(fin.scheduledRides)} scheduled`}
        />
        <KpiCard
          label="Completion Rate"
          value={formatPercent(fin.completionRate)}
          subtext={`${formatNumber(fin.completedRides)} of ${formatNumber(fin.totalBookings)} bookings`}
          tone="positive"
        />
        <KpiCard
          label="Cancellation Rate"
          value={formatPercent(fin.cancellationRate)}
          subtext={`${formatNumber(fin.cancelledRides)} cancelled rides`}
          tone="warning"
        />
        <KpiCard
          label="No-Show Rate"
          value={formatPercent(fin.noShowRate)}
          subtext={`${formatNumber(fin.noShowRides)} no-show rides`}
          tone="danger"
        />
        <KpiCard
          label="Customer Rating"
          value={fb.count > 0 ? `${fb.averageRating.toFixed(2)} / 5` : '—'}
          subtext={`${formatPercent(fb.recommendationRate)} recommend (${fb.count} reviews)`}
          tooltip="Mean rating from linked Customer_Feedback records in the selected period."
        />
      </div>

      {/* Secondary context strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 bg-white border border-slate-200 rounded-lg px-5 py-3.5 text-[12.5px]">
        <div>
          <span className="text-slate-500">Total Customers</span>
          <div className="font-semibold text-navy-900 tabular-nums mt-0.5">
            {formatNumber(dataset.customers.length)}
            <span className="font-normal text-slate-500 ml-1.5">
              ({dataset.customers.filter((c) => c.Customer_Status === 'Active').length} active)
            </span>
          </div>
        </div>
        <div>
          <span className="text-slate-500">Active Drivers</span>
          <div className="font-semibold text-navy-900 tabular-nums mt-0.5">
            {formatNumber(activeDrivers)}
            <span className="font-normal text-slate-500 ml-1.5">
              of {formatNumber(dataset.drivers.length)} roster
            </span>
          </div>
        </div>
        <div>
          <span className="text-slate-500">Recommendation Rate</span>
          <div className="font-semibold text-navy-900 tabular-nums mt-0.5">
            {formatPercent(fb.recommendationRate)}
            <span className="font-normal text-slate-500 ml-1.5">
              ({fb.recommendedCount} Yes / {fb.notRecommendedCount} No)
            </span>
          </div>
        </div>
        <div>
          <span className="text-slate-500">Reporting Scope</span>
          <div className="font-semibold text-navy-900 mt-0.5 truncate">{periodLabel}</div>
        </div>
      </div>

      {/* Charts Row 1: Revenue & Expenses Trend + Ride Status Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <SectionCard
          title="Revenue & Expense Trend"
          subtitle="Completed paid revenue (by service date) vs. recorded expenses"
          className="lg:col-span-2"
          action={
            <button
              type="button"
              onClick={() => onNavigate('financials')}
              className="inline-flex items-center gap-1 text-[12px] font-medium text-navy-700 hover:text-navy-900 cursor-pointer"
            >
              Financials <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          }
        >
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthly} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0B1F3A" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#0B1F3A" stopOpacity={0.01} />
                  </linearGradient>
                  <linearGradient id="expGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#B8923A" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#B8923A" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="month"
                  tickFormatter={formatMonthShort}
                  tick={{ fontSize: 11.5, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => formatCurrencyCompact(Number(v))}
                  tick={{ fontSize: 11.5, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                />
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    formatCurrency(Number(value ?? 0)),
                    String(name ?? ''),
                  ]}
                  labelFormatter={(label) => `Month: ${label}`}
                  contentStyle={{
                    borderRadius: 8,
                    border: '1px solid #E2E8F0',
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name="Completed Revenue"
                  stroke="#0B1F3A"
                  strokeWidth={2}
                  fill="url(#revGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="expenses"
                  name="Recorded Expenses"
                  stroke="#B8923A"
                  strokeWidth={2}
                  fill="url(#expGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>

        <SectionCard
          title="Ride Status Distribution"
          subtitle="Breakdown of all bookings in scope"
          action={
            <button
              type="button"
              onClick={() => onNavigate('rides')}
              className="inline-flex items-center gap-1 text-[12px] font-medium text-navy-700 hover:text-navy-900 cursor-pointer"
            >
              Rides <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          }
        >
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusDistribution}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={80}
                  paddingAngle={2}
                >
                  {statusDistribution.map((entry) => (
                    <Cell key={entry.name} fill={STATUS_COLORS[entry.name] ?? '#64748B'} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: unknown) => [`${formatNumber(Number(value ?? 0))} rides`, 'Count']}
                  contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 space-y-1.5 text-[12.5px]">
            {statusDistribution.map((s) => (
              <div key={s.name} className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: STATUS_COLORS[s.name] ?? '#64748B' }}
                    aria-hidden="true"
                  />
                  <span className="text-slate-700 truncate">{s.name}</span>
                </div>
                <span className="font-mono text-[12px] text-navy-900 tabular-nums shrink-0">
                  {formatNumber(s.value)} ({formatPercent(fin.totalBookings > 0 ? (s.value / fin.totalBookings) * 100 : 0)})
                </span>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>

      {/* Charts Row 2: Ride Volume Trend + Revenue by Service Type */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <SectionCard
          title="Ride Volume by Month"
          subtitle="Completed vs. scheduled, cancelled, and no-show rides (by service date)"
        >
          <div className="h-68 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthly} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="month"
                  tickFormatter={formatMonthShort}
                  tick={{ fontSize: 11.5, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11.5, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  width={36}
                />
                <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="completed" name="Completed" stackId="a" fill="#0B1F3A" />
                <Bar dataKey="scheduled" name="Scheduled" stackId="a" fill="#B8923A" />
                <Bar dataKey="cancelled" name="Cancelled" stackId="a" fill="#BE123C" />
                <Bar dataKey="noShow" name="No-Show" stackId="a" fill="#94A3B8" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>

        <SectionCard
          title="Revenue by Service Type"
          subtitle="Completed paid rides only (Final_Fare_USD)"
        >
          <div className="h-68 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={serviceRev}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 8, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis
                  type="number"
                  tickFormatter={(v) => formatCurrencyCompact(Number(v))}
                  tick={{ fontSize: 11.5, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={126}
                  tick={{ fontSize: 11.5, fill: '#334155' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value: unknown) => [formatCurrency(Number(value ?? 0)), 'Completed Revenue']}
                  contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
                />
                <Bar dataKey="revenue" fill="#1B4079" radius={[0, 3, 3, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>
      </div>

      {/* Charts Row 3: Revenue by County + Booking Channel Analysis */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <SectionCard
          title="Revenue by California County"
          subtitle="Top counties by completed paid ride revenue"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-[12.5px]">
              <thead>
                <tr className="border-b border-slate-200 text-left text-slate-500">
                  <th className="py-2 pr-3 font-medium">County</th>
                  <th className="py-2 px-3 font-medium text-right">Paid Rides</th>
                  <th className="py-2 px-3 font-medium text-right">Revenue</th>
                  <th className="py-2 pl-3 font-medium text-right">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {countyRev.map((row) => (
                  <tr key={row.name} className="hover:bg-slate-50/80">
                    <td className="py-2.5 pr-3 text-navy-900 font-medium">{row.name}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                      {formatNumber(row.completedPaid)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-navy-900">
                      {formatCurrency(row.revenue)}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-slate-500">
                      {formatPercent(row.share)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard
          title="Booking Channel Analysis"
          subtitle="Completed paid revenue and booking volume by acquisition channel"
        >
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={channelRev} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={false}
                  tickLine={false}
                  interval={0}
                  angle={-12}
                  textAnchor="end"
                  height={44}
                />
                <YAxis
                  tickFormatter={(v) => formatCurrencyCompact(Number(v))}
                  tick={{ fontSize: 11.5, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  width={54}
                />
                <Tooltip
                  formatter={(value: unknown) => [formatCurrency(Number(value ?? 0)), 'Completed Revenue']}
                  contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
                />
                <Bar dataKey="revenue" radius={[3, 3, 0, 0]}>
                  {channelRev.map((entry, idx) => (
                    <Cell key={entry.name} fill={CHANNEL_COLORS[idx % CHANNEL_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>
      </div>

      {/* Bottom Row: Monthly Comparison & Key Business Highlights */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <SectionCard
          title="Monthly Performance Comparison"
          subtitle={
            monthComparison
              ? `Comparing ${monthComparison.latest.month} vs. ${monthComparison.prev.month}`
              : 'Select a multi-month period to compare consecutive months'
          }
        >
          {monthComparison ? (
            <div className="overflow-x-auto">
              <table className="w-full text-[12.5px]">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-500">
                    <th className="py-2 pr-3 font-medium">Metric</th>
                    <th className="py-2 px-3 font-medium text-right">{monthComparison.prev.month}</th>
                    <th className="py-2 px-3 font-medium text-right">{monthComparison.latest.month}</th>
                    <th className="py-2 pl-3 font-medium text-right">Change</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums font-mono text-[12px]">
                  <tr>
                    <td className="py-2.5 pr-3 font-sans text-navy-900 font-medium">Completed Revenue</td>
                    <td className="py-2.5 px-3 text-right text-slate-600">{formatCurrency(monthComparison.prev.revenue)}</td>
                    <td className="py-2.5 px-3 text-right text-navy-900">{formatCurrency(monthComparison.latest.revenue)}</td>
                    <td className={`py-2.5 pl-3 text-right ${monthComparison.revDelta !== null && monthComparison.revDelta >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {monthComparison.revDelta !== null ? `${monthComparison.revDelta >= 0 ? '+' : ''}${monthComparison.revDelta.toFixed(1)}%` : '—'}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 font-sans text-navy-900 font-medium">Recorded Expenses</td>
                    <td className="py-2.5 px-3 text-right text-slate-600">{formatCurrency(monthComparison.prev.expenses)}</td>
                    <td className="py-2.5 px-3 text-right text-navy-900">{formatCurrency(monthComparison.latest.expenses)}</td>
                    <td className="py-2.5 pl-3 text-right text-slate-600">
                      {monthComparison.expDelta !== null ? `${monthComparison.expDelta >= 0 ? '+' : ''}${monthComparison.expDelta.toFixed(1)}%` : '—'}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 font-sans text-navy-900 font-medium">Completed Rides</td>
                    <td className="py-2.5 px-3 text-right text-slate-600">{monthComparison.prev.completed}</td>
                    <td className="py-2.5 px-3 text-right text-navy-900">{monthComparison.latest.completed}</td>
                    <td className="py-2.5 pl-3 text-right text-slate-600">
                      {monthComparison.latest.completed - monthComparison.prev.completed >= 0 ? '+' : ''}
                      {monthComparison.latest.completed - monthComparison.prev.completed}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 font-sans text-navy-900 font-medium">Estimated Surplus</td>
                    <td className="py-2.5 px-3 text-right text-slate-600">{formatCurrency(monthComparison.prev.surplus)}</td>
                    <td className="py-2.5 px-3 text-right text-navy-900">{formatCurrency(monthComparison.latest.surplus)}</td>
                    <td className="py-2.5 pl-3 text-right text-slate-600">
                      {formatCurrency(monthComparison.latest.surplus - monthComparison.prev.surplus)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-[12.5px] text-slate-500 py-4">
              At least two active months are needed to compute a month-over-month comparison.
            </p>
          )}
        </SectionCard>

        <SectionCard
          title="Key Business Highlights"
          subtitle="Computed directly from the connected BlueRidge dataset"
          action={
            <button
              type="button"
              onClick={() => onNavigate('insights')}
              className="inline-flex items-center gap-1 text-[12px] font-medium text-navy-700 hover:text-navy-900 cursor-pointer"
            >
              All Insights <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          }
        >
          <dl className="divide-y divide-slate-100">
            {highlights.map((h) => (
              <div key={h.label} className="py-2.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
                <dt className="text-[12px] text-slate-500">{h.label}</dt>
                <dd className="sm:text-right">
                  <div className="text-[13.5px] font-semibold text-navy-900">{h.value}</div>
                  <div className="text-[11.5px] text-slate-500">{h.detail}</div>
                </dd>
              </div>
            ))}
          </dl>
        </SectionCard>
      </div>
    </div>
  );
}
