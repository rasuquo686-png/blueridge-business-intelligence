import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowUpDown, Download } from 'lucide-react';
import type { BlueRidgeDataset } from '../../types/blueridge';
import { buildDriverAnalytics, type DriverAnalyticsRow } from '../../lib/analytics';
import {
  formatCurrency,
  formatCurrencyCompact,
  formatDate,
  formatNumber,
  formatPercent,
} from '../../lib/format';
import { csvNumber, downloadCsv } from '../../lib/export';
import { KpiCard, SectionCard, SlideOverDrawer, StatusText } from '../ui';

type SortKey = 'completedRevenue' | 'completedRides' | 'averageRideValue' | 'avgRating' | 'completionRate';

export function DriverPerformance({ dataset }: { dataset: BlueRidgeDataset }) {
  const [sortKey, setSortKey] = useState<SortKey>('completedRevenue');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selected, setSelected] = useState<DriverAnalyticsRow | null>(null);

  const drivers = useMemo(() => buildDriverAnalytics(dataset), [dataset]);
  const activeCount = drivers.filter((d) => d.Driver_Status === 'Active').length;
  const nonActiveCount = drivers.length - activeCount;
  const totalCompletedPaidRev = drivers.reduce((s, d) => s + d.completedRevenue, 0);
  const totalCompleted = drivers.reduce((s, d) => s + d.completedRides, 0);

  const filtered = useMemo(() => {
    return drivers
      .filter((d) => (statusFilter === 'ALL' ? true : d.Driver_Status === statusFilter))
      .sort((a, b) => {
        const av = a[sortKey] ?? -1;
        const bv = b[sortKey] ?? -1;
        return sortDir === 'asc' ? av - bv : bv - av;
      });
  }, [drivers, statusFilter, sortKey, sortDir]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const selectedRides = useMemo(() => {
    if (!selected) return [];
    return dataset.rides
      .filter((r) => r.Driver_ID === selected.Driver_ID)
      .sort((a, b) => b.Service_Date.localeCompare(a.Service_Date));
  }, [dataset.rides, selected]);

  const handleExport = () => {
    downloadCsv(
      'blueridge-driver-performance.csv',
      [
        'Driver_ID',
        'Driver_Name',
        'Status',
        'Home_Base',
        'Vehicle_Assigned',
        'Completed_Rides',
        'Completed_Paid_Rides',
        'Completed_Revenue_USD',
        'Average_Ride_Value_USD',
        'Avg_Customer_Rating',
        'Feedback_Count',
      ],
      filtered.map((d) => [
        d.Driver_ID,
        d.Driver_Name,
        d.Driver_Status,
        d.Home_Base,
        d.Vehicle_Assigned,
        d.completedRides,
        d.completedPaidRides,
        csvNumber(d.completedRevenue, 2),
        csvNumber(d.averageRideValue, 2),
        d.avgRating !== null ? csvNumber(d.avgRating, 2) : '',
        d.feedbackCount,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Total Drivers"
          value={formatNumber(drivers.length)}
          subtext={`${activeCount} Active · ${nonActiveCount} On Leave / Inactive`}
        />
        <KpiCard
          label="Completed Rides"
          value={formatNumber(totalCompleted)}
          subtext="Across all drivers in dataset"
        />
        <KpiCard
          label="Completed Paid Revenue"
          value={formatCurrency(totalCompletedPaidRev)}
          subtext="Attributed to assigned chauffeur"
        />
        <KpiCard
          label="Avg Completed Paid Rides / Driver"
          value={drivers.length > 0 ? (totalCompleted / drivers.length).toFixed(1) : '0.0'}
          subtext="No composite ranking assumptions applied"
          tone="gold"
        />
      </div>

      <div className="bg-slate-50 border border-slate-200 rounded-lg px-5 py-3.5 text-[12px] text-slate-600 leading-relaxed">
        <strong className="text-navy-900">Metric Methodology:</strong> Metrics are shown side by side without a
        weighted ranking score. Revenue counts only <span className="font-mono">Completed + Paid</span> rides assigned to each
        driver. Average ride value is completed paid revenue divided by completed paid rides. Ratings reflect only rides
        with submitted <span className="font-mono">Customer_Feedback</span> records and may vary by sample size.
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <SectionCard
          title="Completed Paid Revenue by Driver"
          subtitle="Direct sum of Final_Fare_USD for Completed + Paid rides"
        >
          <div className="h-76 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={[...drivers].sort((a, b) => b.completedRevenue - a.completedRevenue)}
                layout="vertical"
                margin={{ top: 0, right: 16, left: 10, bottom: 0 }}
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
                  dataKey="Driver_Name"
                  width={118}
                  tick={{ fontSize: 11, fill: '#334155' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(v: unknown) => [formatCurrency(Number(v ?? 0)), 'Completed Revenue']}
                  contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
                />
                <Bar dataKey="completedRevenue" fill="#0B1F3A" radius={[0, 3, 3, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>

        <SectionCard
          title="Completed Rides by Driver"
          subtitle="Total completed rides regardless of payment state"
        >
          <div className="h-76 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={[...drivers].sort((a, b) => b.completedRides - a.completedRides)}
                layout="vertical"
                margin={{ top: 0, right: 16, left: 10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="Driver_Name"
                  width={118}
                  tick={{ fontSize: 11, fill: '#334155' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(v: unknown) => [`${formatNumber(Number(v ?? 0))} rides`, 'Completed']}
                  contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
                />
                <Bar dataKey="completedRides" fill="#B8923A" radius={[0, 3, 3, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>
      </div>

      <SectionCard
        title="Driver Comparison Table"
        subtitle="Click any column header to sort or select a driver to inspect linked rides"
        action={
          <div className="flex items-center gap-2">
            <select
              aria-label="Filter by driver status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-[12px] bg-white border border-slate-200 rounded-md px-2.5 py-1.5"
            >
              <option value="ALL">All Statuses</option>
              <option value="Active">Active</option>
              <option value="On Leave">On Leave</option>
            </select>
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-navy-900 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
          </div>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full text-[12.5px] min-w-[900px]">
            <thead className="bg-slate-50 border-b border-slate-200 text-left text-slate-600">
              <tr>
                <th className="py-2.5 px-3 font-medium">Chauffeur</th>
                <th className="py-2.5 px-3 font-medium">Home Base / Vehicle</th>
                <th className="py-2.5 px-3 font-medium">Status</th>
                <th className="py-2.5 px-3 font-medium text-right">
                  <button type="button" onClick={() => toggleSort('completedRides')} className="inline-flex items-center gap-1 cursor-pointer hover:text-navy-900">
                    Completed <ArrowUpDown className="w-3 h-3 opacity-60" />
                  </button>
                </th>
                <th className="py-2.5 px-3 font-medium text-right">
                  <button type="button" onClick={() => toggleSort('completionRate')} className="inline-flex items-center gap-1 cursor-pointer hover:text-navy-900">
                    Comp. Rate <ArrowUpDown className="w-3 h-3 opacity-60" />
                  </button>
                </th>
                <th className="py-2.5 px-3 font-medium text-right">
                  <button type="button" onClick={() => toggleSort('completedRevenue')} className="inline-flex items-center gap-1 cursor-pointer hover:text-navy-900">
                    Revenue <ArrowUpDown className="w-3 h-3 opacity-60" />
                  </button>
                </th>
                <th className="py-2.5 px-3 font-medium text-right">
                  <button type="button" onClick={() => toggleSort('averageRideValue')} className="inline-flex items-center gap-1 cursor-pointer hover:text-navy-900">
                    Avg Fare <ArrowUpDown className="w-3 h-3 opacity-60" />
                  </button>
                </th>
                <th className="py-2.5 px-3 font-medium text-right">
                  <button type="button" onClick={() => toggleSort('avgRating')} className="inline-flex items-center gap-1 cursor-pointer hover:text-navy-900">
                    Rating (n) <ArrowUpDown className="w-3 h-3 opacity-60" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((d) => (
                <tr
                  key={d.Driver_ID}
                  onClick={() => setSelected(d)}
                  className="hover:bg-slate-50 cursor-pointer"
                >
                  <td className="py-2.5 px-3">
                    <div className="font-medium text-navy-900">{d.Driver_Name}</div>
                    <div className="text-[11px] text-slate-500 font-mono">{d.Driver_ID}</div>
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="text-slate-800">{d.Home_Base}</div>
                    <div className="text-[11px] text-slate-500">{d.Vehicle_Assigned}</div>
                  </td>
                  <td className="py-2.5 px-3"><StatusText status={d.Driver_Status} /></td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-navy-900">
                    {d.completedRides} <span className="text-slate-400 text-[11px]">/ {d.totalAssignedRides}</span>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                    {formatPercent(d.completionRate)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-navy-900">
                    {formatCurrency(d.completedRevenue)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                    {formatCurrency(d.averageRideValue)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-navy-900">
                    {d.avgRating !== null ? (
                      <>
                        {d.avgRating.toFixed(2)}{' '}
                        <span className="text-slate-400 text-[11px]">({d.feedbackCount})</span>
                      </>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SlideOverDrawer
        open={Boolean(selected)}
        title={selected?.Driver_Name ?? ''}
        subtitle={selected ? `${selected.Driver_ID} · ${selected.License_Tier}` : ''}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <div className="space-y-6 text-[13px]">
            <dl className="grid grid-cols-2 gap-3 pb-4 border-b border-slate-200">
              <div>
                <dt className="text-[11.5px] text-slate-500">Status</dt>
                <dd className="mt-0.5"><StatusText status={selected.Driver_Status} /></dd>
              </div>
              <div>
                <dt className="text-[11.5px] text-slate-500">Hire Date</dt>
                <dd className="font-mono text-navy-900 mt-0.5">{formatDate(selected.Hire_Date)}</dd>
              </div>
              <div>
                <dt className="text-[11.5px] text-slate-500">Home Base</dt>
                <dd className="text-navy-900">{selected.Home_Base}</dd>
              </div>
              <div>
                <dt className="text-[11.5px] text-slate-500">Assigned Vehicle</dt>
                <dd className="text-navy-900">{selected.Vehicle_Assigned}</dd>
              </div>
              <div>
                <dt className="text-[11.5px] text-slate-500">Distance / Hours (Completed)</dt>
                <dd className="font-mono text-navy-900 tabular-nums">
                  {selected.totalDistanceMiles.toFixed(1)} mi · {selected.totalDurationHours.toFixed(1)} hrs
                </dd>
              </div>
              <div>
                <dt className="text-[11.5px] text-slate-500">Optional Linked Expenses</dt>
                <dd className="font-mono text-navy-900 tabular-nums">{formatCurrency(selected.linkedExpenses)}</dd>
              </div>
            </dl>

            <div>
              <h4 className="text-[12px] font-semibold text-slate-500 uppercase tracking-wide mb-2">
                Recent Assigned Rides ({selectedRides.length})
              </h4>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-md max-h-96 overflow-y-auto">
                {selectedRides.slice(0, 25).map((r) => (
                  <div key={r.Ride_ID} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-[12px]">
                    <div className="min-w-0">
                      <div className="font-medium text-navy-900 truncate">
                        {r.Ride_ID} · {r.Customer_Name}
                      </div>
                      <div className="text-slate-500 truncate">
                        {formatDate(r.Service_Date)} · {r.Pickup_City} → {r.Dropoff_City}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono text-navy-900">{formatCurrency(r.Final_Fare_USD)}</div>
                      <StatusText status={r.Ride_Status} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </SlideOverDrawer>
    </div>
  );
}
