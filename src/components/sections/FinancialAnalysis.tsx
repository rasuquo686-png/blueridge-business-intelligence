import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import type { ExpenseRecord, FeedbackRecord, RideRecord } from '../../types/blueridge';
import {
  calculateFinancialSummary,
  calculateMonthlyMetrics,
  groupExpensesByCategory,
  groupRevenueByField,
} from '../../lib/analytics';
import {
  formatCurrency,
  formatCurrencyCompact,
  formatMonthShort,
  formatPercent,
} from '../../lib/format';
import { csvNumber, downloadCsv } from '../../lib/export';
import { KpiCard, SectionCard } from '../ui';

interface Props {
  rides: RideRecord[];
  expenses: ExpenseRecord[];
  feedback: FeedbackRecord[];
  periodLabel: string;
}

export function FinancialAnalysis({ rides, expenses, feedback, periodLabel }: Props) {
  const fin = useMemo(() => calculateFinancialSummary(rides, expenses), [rides, expenses]);
  const monthly = useMemo(
    () => calculateMonthlyMetrics(rides, expenses, feedback),
    [rides, expenses, feedback]
  );
  const expenseCategories = useMemo(() => groupExpensesByCategory(expenses), [expenses]);
  const serviceRev = useMemo(() => groupRevenueByField(rides, (r) => r.Service_Type), [rides]);
  const cityRev = useMemo(
    () => groupRevenueByField(rides, (r) => r.Pickup_City).slice(0, 12),
    [rides]
  );
  const countyRev = useMemo(() => groupRevenueByField(rides, (r) => r.County), [rides]);

  const reconciliationRows = [
    {
      label: 'Completed Revenue (Completed + Paid)',
      count: fin.completedPaidRides,
      amount: fin.completedRevenue,
      treatment: 'Included in retained revenue',
      emphasis: 'revenue',
    },
    {
      label: 'Outstanding Payments (Completed, Not Paid)',
      count: fin.outstandingPaymentsCount,
      amount: fin.outstandingPaymentsValue,
      treatment: 'Excluded — awaiting payment',
      emphasis: 'neutral',
    },
    {
      label: 'Refunded Amount (Cancelled + Refunded)',
      count: fin.refundedCancellations,
      amount: fin.refundedAmount,
      treatment: 'Excluded — returned to customer',
      emphasis: 'muted',
    },
    {
      label: 'Cancelled (Not Refunded)',
      count: fin.unrefundedCancellations,
      amount: fin.cancelledUnrefundedValue,
      treatment: 'Excluded — not realized as paid revenue',
      emphasis: 'muted',
    },
    {
      label: 'Scheduled Booking Value',
      count: fin.scheduledRides,
      amount: fin.scheduledBookingValue,
      treatment: 'Excluded — future service not yet delivered',
      emphasis: 'muted',
    },
    {
      label: 'No-Show Booking Value',
      count: fin.noShowRides,
      amount: fin.noShowBookingValue,
      treatment: 'Excluded — no cancellation fee assumed',
      emphasis: 'muted',
    },
    {
      label: 'Total Recorded Expenses (Amount_USD)',
      count: expenses.length,
      amount: fin.totalExpenses,
      treatment: 'Deducted at dataset level',
      emphasis: 'expense',
    },
    {
      label: 'Estimated Operating Surplus (Dataset-Level)',
      count: null,
      amount: fin.estimatedOperatingSurplus,
      treatment: 'Completed Revenue minus Total Expenses',
      emphasis: 'surplus',
    },
  ];

  const handleExportSummary = () => {
    downloadCsv(
      'blueridge-financial-summary.csv',
      ['Line Item', 'Record Count', 'Amount (USD)', 'Accounting Treatment'],
      reconciliationRows.map((r) => [
        r.label,
        r.count !== null ? csvNumber(r.count) : '',
        csvNumber(r.amount, 2),
        r.treatment,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="bg-navy-900 text-white rounded-lg px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-[14.5px] font-semibold text-gold-400">
            Strict Financial Accounting Basis · {periodLabel}
          </h2>
          <p className="text-[12px] text-slate-300 mt-0.5 leading-relaxed max-w-3xl">
            Completed revenue counts only <span className="font-mono text-white">Final_Fare_USD</span> for rides where{' '}
            <span className="font-mono text-white">Ride_Status = Completed</span> and{' '}
            <span className="font-mono text-white">Payment_Status = Paid</span>. Operating surplus is an overall
            dataset-level estimate (completed revenue minus recorded expenses), not profit attributable to individual rides.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportSummary}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[12px] font-medium bg-white/10 hover:bg-white/20 text-white rounded-md cursor-pointer shrink-0 whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" /> Export CSV
        </button>
      </div>

      {/* Primary Financial KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Completed Revenue"
          value={formatCurrency(fin.completedRevenue)}
          subtext={`${fin.completedPaidRides} completed paid rides`}
          tooltip="Sum of Final_Fare_USD for Completed + Paid rides only."
        />
        <KpiCard
          label="Total Expenses"
          value={formatCurrency(fin.totalExpenses)}
          subtext={`Paid ${formatCurrencyCompact(fin.paidExpenses)} · Pending ${formatCurrencyCompact(fin.pendingExpenses)}`}
          tooltip="Sum of Expenses.Amount_USD."
        />
        <KpiCard
          label="Estimated Operating Surplus"
          value={formatCurrency(fin.estimatedOperatingSurplus)}
          subtext="Overall dataset-level estimate"
          tooltip="Completed Revenue minus Total Recorded Expenses. Not profit per ride."
          tone={fin.estimatedOperatingSurplus >= 0 ? 'positive' : 'danger'}
        />
        <KpiCard
          label="Refunded Amount"
          value={formatCurrency(fin.refundedAmount)}
          subtext={`${fin.refundedCancellations} cancelled refunded rides`}
          tooltip="Never counted as retained business revenue."
          tone="danger"
        />
      </div>

      {/* Separate Non-Revenue & Pending Balances */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiCard
          label="Outstanding Payments"
          value={formatCurrency(fin.outstandingPaymentsValue)}
          subtext={
            fin.outstandingPaymentsCount === 0
              ? 'No unpaid completed rides'
              : `${fin.outstandingPaymentsCount} completed rides not paid`
          }
          tone={fin.outstandingPaymentsCount > 0 ? 'warning' : 'positive'}
        />
        <KpiCard
          label="Scheduled Booking Value"
          value={formatCurrency(fin.scheduledBookingValue)}
          subtext={`${fin.scheduledRides} future bookings (excluded from revenue)`}
          tone="gold"
        />
        <KpiCard
          label="No-Show Booking Value"
          value={formatCurrency(fin.noShowBookingValue)}
          subtext={`${fin.noShowRides} no-show bookings (no fee assumed)`}
        />
      </div>

      {/* Reconciliation Table */}
      <SectionCard
        title="Revenue & Expense Reconciliation"
        subtitle="Explicit separation of realized revenue, expenses, refunded rides, and non-revenue booking values"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-[12.5px] min-w-[640px]">
            <thead>
              <tr className="border-b border-slate-200 text-left text-slate-500">
                <th className="py-2 pr-3 font-medium">Financial Line Item</th>
                <th className="py-2 px-3 font-medium text-right">Records</th>
                <th className="py-2 px-3 font-medium text-right">Amount (USD)</th>
                <th className="py-2 pl-3 font-medium">Accounting Treatment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {reconciliationRows.map((row) => (
                <tr
                  key={row.label}
                  className={
                    row.emphasis === 'surplus'
                      ? 'bg-slate-50 font-semibold text-navy-900'
                      : 'hover:bg-slate-50/70'
                  }
                >
                  <td className="py-2.5 pr-3 text-navy-900">{row.label}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                    {row.count !== null ? row.count : '—'}
                  </td>
                  <td
                    className={`py-2.5 px-3 text-right font-mono tabular-nums ${
                      row.emphasis === 'surplus'
                        ? row.amount >= 0
                          ? 'text-emerald-700'
                          : 'text-rose-700'
                        : row.emphasis === 'expense'
                          ? 'text-rose-700'
                          : 'text-navy-900'
                    }`}
                  >
                    {formatCurrency(row.amount)}
                  </td>
                  <td className="py-2.5 pl-3 text-slate-500">{row.treatment}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>

      {/* Monthly Revenue, Expenses & Surplus */}
      <SectionCard
        title="Monthly Revenue, Expenses & Estimated Surplus"
        subtitle="Revenue grouped by service date; expenses grouped by expense date"
      >
        <div className="h-76 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={monthly} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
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
                contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="revenue" name="Completed Revenue" fill="#0B1F3A" radius={[3, 3, 0, 0]} />
              <Bar dataKey="expenses" name="Recorded Expenses" fill="#B8923A" radius={[3, 3, 0, 0]} />
              <Line
                type="monotone"
                dataKey="surplus"
                name="Estimated Surplus"
                stroke="#059669"
                strokeWidth={2}
                dot={{ r: 3 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </SectionCard>

      {/* Expenses by Category & Revenue by Service Type */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <SectionCard
          title="Expenses by Category"
          subtitle="Ranked by recorded Amount_USD"
        >
          <div className="h-64 w-full mb-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={expenseCategories}
                layout="vertical"
                margin={{ top: 0, right: 16, left: 6, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis
                  type="number"
                  tickFormatter={(v) => formatCurrencyCompact(Number(v))}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={142}
                  tick={{ fontSize: 11, fill: '#334155' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value: unknown) => [formatCurrency(Number(value ?? 0)), 'Amount']}
                  contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
                />
                <Bar dataKey="amount" fill="#B8923A" radius={[0, 3, 3, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[12px]">
              <thead>
                <tr className="border-b border-slate-200 text-left text-slate-500">
                  <th className="py-1.5 font-medium">Category</th>
                  <th className="py-1.5 text-right font-medium">Entries</th>
                  <th className="py-1.5 text-right font-medium">Total</th>
                  <th className="py-1.5 text-right font-medium">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {expenseCategories.map((c) => (
                  <tr key={c.name}>
                    <td className="py-1.5 text-navy-900">{c.name}</td>
                    <td className="py-1.5 text-right font-mono tabular-nums text-slate-600">{c.count}</td>
                    <td className="py-1.5 text-right font-mono tabular-nums text-navy-900">{formatCurrency(c.amount)}</td>
                    <td className="py-1.5 text-right font-mono tabular-nums text-slate-500">{formatPercent(c.share)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard
          title="Revenue by Service Type & County"
          subtitle="Completed paid revenue breakdown"
        >
          <div className="space-y-5">
            <div>
              <h4 className="text-[12px] font-semibold text-slate-600 mb-2">By Service Type</h4>
              <table className="w-full text-[12px]">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-500">
                    <th className="py-1.5 font-medium">Service Type</th>
                    <th className="py-1.5 text-right font-medium">Paid Rides</th>
                    <th className="py-1.5 text-right font-medium">Revenue</th>
                    <th className="py-1.5 text-right font-medium">Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {serviceRev.map((s) => (
                    <tr key={s.name}>
                      <td className="py-1.5 text-navy-900 font-medium">{s.name}</td>
                      <td className="py-1.5 text-right font-mono tabular-nums text-slate-600">{s.completedPaid}</td>
                      <td className="py-1.5 text-right font-mono tabular-nums text-navy-900">{formatCurrency(s.revenue)}</td>
                      <td className="py-1.5 text-right font-mono tabular-nums text-slate-500">{formatPercent(s.share)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div>
              <h4 className="text-[12px] font-semibold text-slate-600 mb-2">By County</h4>
              <table className="w-full text-[12px]">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-500">
                    <th className="py-1.5 font-medium">County</th>
                    <th className="py-1.5 text-right font-medium">Paid Rides</th>
                    <th className="py-1.5 text-right font-medium">Revenue</th>
                    <th className="py-1.5 text-right font-medium">Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {countyRev.slice(0, 8).map((c) => (
                    <tr key={c.name}>
                      <td className="py-1.5 text-navy-900">{c.name}</td>
                      <td className="py-1.5 text-right font-mono tabular-nums text-slate-600">{c.completedPaid}</td>
                      <td className="py-1.5 text-right font-mono tabular-nums text-navy-900">{formatCurrency(c.revenue)}</td>
                      <td className="py-1.5 text-right font-mono tabular-nums text-slate-500">{formatPercent(c.share)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </SectionCard>
      </div>

      {/* Pickup City Breakdown */}
      <SectionCard
        title="Revenue by Pickup City"
        subtitle="Top pickup cities by completed paid ride revenue"
      >
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={cityRev} margin={{ top: 8, right: 12, left: 0, bottom: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 11, fill: '#475569' }}
                axisLine={false}
                tickLine={false}
                angle={-20}
                textAnchor="end"
                interval={0}
              />
              <YAxis
                tickFormatter={(v) => formatCurrencyCompact(Number(v))}
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={false}
                tickLine={false}
                width={56}
              />
              <Tooltip
                formatter={(value: unknown) => [formatCurrency(Number(value ?? 0)), 'Completed Revenue']}
                contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
              />
              <Bar dataKey="revenue" fill="#1B4079" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </SectionCard>
    </div>
  );
}
