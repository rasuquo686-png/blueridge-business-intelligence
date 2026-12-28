import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Search } from 'lucide-react';
import type { BlueRidgeDataset } from '../../types/blueridge';
import { buildCustomerAnalytics, type CustomerAnalyticsRow } from '../../lib/analytics';
import {
  formatCurrency,
  formatCurrencyCompact,
  formatDate,
  formatNumber,
  formatPercent,
} from '../../lib/format';
import { csvNumber, downloadCsv } from '../../lib/export';
import { EmptyState, KpiCard, SectionCard, SlideOverDrawer, StatusText } from '../ui';

const TIER_COLORS: Record<string, string> = {
  Executive: '#0B1F3A',
  Preferred: '#B8923A',
  Standard: '#64748B',
};

export function CustomerIntelligence({ dataset }: { dataset: BlueRidgeDataset }) {
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [accountFilter, setAccountFilter] = useState('ALL');
  const [selected, setSelected] = useState<CustomerAnalyticsRow | null>(null);

  const customers = useMemo(() => buildCustomerAnalytics(dataset), [dataset]);

  const activeCount = customers.filter((c) => c.Customer_Status === 'Active').length;
  const inactiveCount = customers.length - activeCount;
  const repeatCount = customers.filter((c) => c.isRepeat).length;
  const totalRevenue = customers.reduce((s, c) => s + c.lifetimeRevenue, 0);

  const tierStats = useMemo(() => {
    const map = new Map<string, { name: string; count: number; revenue: number }>();
    for (const c of customers) {
      const cur = map.get(c.Customer_Tier) ?? { name: c.Customer_Tier, count: 0, revenue: 0 };
      cur.count += 1;
      cur.revenue += c.lifetimeRevenue;
      map.set(c.Customer_Tier, cur);
    }
    return [...map.values()].sort((a, b) => b.revenue - a.revenue);
  }, [customers]);

  const accountStats = useMemo(() => {
    const map = new Map<string, { name: string; count: number; revenue: number }>();
    for (const c of customers) {
      const cur = map.get(c.Account_Type) ?? { name: c.Account_Type, count: 0, revenue: 0 };
      cur.count += 1;
      cur.revenue += c.lifetimeRevenue;
      map.set(c.Account_Type, cur);
    }
    return [...map.values()].sort((a, b) => b.revenue - a.revenue);
  }, [customers]);

  const locationStats = useMemo(() => {
    const map = new Map<string, { name: string; count: number; revenue: number }>();
    for (const c of customers) {
      const cur = map.get(c.Home_City) ?? { name: c.Home_City, count: 0, revenue: 0 };
      cur.count += 1;
      cur.revenue += c.lifetimeRevenue;
      map.set(c.Home_City, cur);
    }
    return [...map.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 10);
  }, [customers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers
      .filter((c) => {
        if (tierFilter !== 'ALL' && c.Customer_Tier !== tierFilter) return false;
        if (statusFilter !== 'ALL' && c.Customer_Status !== statusFilter) return false;
        if (accountFilter !== 'ALL' && c.Account_Type !== accountFilter) return false;
        if (q) {
          const hay = [c.Customer_ID, c.Customer_Name, c.Home_City, c.Home_County, c.Email, c.Account_Type]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.lifetimeRevenue - a.lifetimeRevenue);
  }, [customers, search, tierFilter, statusFilter, accountFilter]);

  const selectedRides = useMemo(() => {
    if (!selected) return [];
    return dataset.rides
      .filter((r) => r.Customer_ID === selected.Customer_ID)
      .sort((a, b) => b.Service_Date.localeCompare(a.Service_Date));
  }, [dataset.rides, selected]);

  const selectedFeedback = useMemo(() => {
    if (!selected) return [];
    return dataset.feedback.filter((f) => f.Customer_ID === selected.Customer_ID);
  }, [dataset.feedback, selected]);

  const handleExport = () => {
    downloadCsv(
      'blueridge-customers.csv',
      [
        'Customer_ID',
        'Customer_Name',
        'Account_Type',
        'Customer_Tier',
        'Status',
        'Home_City',
        'Total_Bookings',
        'Completed_Rides',
        'Lifetime_Completed_Revenue_USD',
        'Avg_Rating',
      ],
      filtered.map((c) => [
        c.Customer_ID,
        c.Customer_Name,
        c.Account_Type,
        c.Customer_Tier,
        c.Customer_Status,
        c.Home_City,
        c.totalBookings,
        c.completedRides,
        csvNumber(c.lifetimeRevenue, 2),
        c.avgRating !== null ? csvNumber(c.avgRating, 2) : '',
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Total Customers"
          value={formatNumber(customers.length)}
          subtext={`${activeCount} active · ${inactiveCount} inactive`}
        />
        <KpiCard
          label="Repeat Booking Rate"
          value={formatPercent(customers.length > 0 ? (repeatCount / customers.length) * 100 : 0)}
          subtext={`${repeatCount} customers with 2+ bookings`}
          tone="positive"
        />
        <KpiCard
          label="Lifetime Completed Revenue"
          value={formatCurrency(totalRevenue)}
          subtext="Sum of Completed + Paid rides"
        />
        <KpiCard
          label="Avg Revenue per Customer"
          value={formatCurrency(customers.length > 0 ? totalRevenue / customers.length : 0)}
          subtext="Based on completed paid rides"
          tone="gold"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <SectionCard title="Revenue by Customer Tier" subtitle="Completed paid revenue per tier">
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={tierStats} dataKey="revenue" nameKey="name" innerRadius={48} outerRadius={76} paddingAngle={2}>
                  {tierStats.map((t) => (
                    <Cell key={t.name} fill={TIER_COLORS[t.name] ?? '#64748B'} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v: unknown) => [formatCurrency(Number(v ?? 0)), 'Revenue']}
                  contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-1.5 text-[12px] mt-2">
            {tierStats.map((t) => (
              <div key={t.name} className="flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-sm"
                    style={{ backgroundColor: TIER_COLORS[t.name] ?? '#64748B' }}
                  />
                  <span className="text-slate-700">{t.name} ({t.count})</span>
                </div>
                <span className="font-mono tabular-nums text-navy-900">{formatCurrency(t.revenue)}</span>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard title="Account Type Analysis" subtitle="Revenue and customer count by account type">
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={accountStats} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11.5, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis
                  tickFormatter={(v) => formatCurrencyCompact(Number(v))}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  width={54}
                />
                <Tooltip
                  formatter={(v: unknown) => [formatCurrency(Number(v ?? 0)), 'Revenue']}
                  contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
                />
                <Bar dataKey="revenue" fill="#1B4079" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>

        <SectionCard title="Top Home Cities" subtitle="Completed revenue by customer home city">
          <div className="space-y-2 text-[12px]">
            {locationStats.slice(0, 8).map((loc) => (
              <div key={loc.name} className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 last:border-0">
                <span className="text-navy-900 truncate">
                  {loc.name} <span className="text-slate-400">({loc.count})</span>
                </span>
                <span className="font-mono tabular-nums text-navy-900 shrink-0">{formatCurrency(loc.revenue)}</span>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>

      <SectionCard
        title="Customer Directory"
        subtitle="Select any customer row to inspect booking history and feedback"
        action={
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-navy-900 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 mb-4">
          <div className="relative sm:col-span-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customers…"
              className="w-full pl-9 pr-3 py-2 text-[12.5px] bg-white border border-slate-200 rounded-md"
            />
          </div>
          <select
            aria-label="Filter by customer tier"
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value)}
            className="text-[12.5px] bg-white border border-slate-200 rounded-md px-3 py-2"
          >
            <option value="ALL">All Tiers</option>
            <option value="Executive">Executive</option>
            <option value="Preferred">Preferred</option>
            <option value="Standard">Standard</option>
          </select>
          <select
            aria-label="Filter by account type"
            value={accountFilter}
            onChange={(e) => setAccountFilter(e.target.value)}
            className="text-[12.5px] bg-white border border-slate-200 rounded-md px-3 py-2"
          >
            <option value="ALL">All Account Types</option>
            <option value="Corporate">Corporate</option>
            <option value="Individual">Individual</option>
            <option value="Travel Partner">Travel Partner</option>
          </select>
          <select
            aria-label="Filter by customer status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-[12.5px] bg-white border border-slate-200 rounded-md px-3 py-2"
          >
            <option value="ALL">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title="No matching customers"
            description="Adjust the search query or filters to view customer profiles."
            actionLabel="Clear filters"
            onAction={() => {
              setSearch('');
              setTierFilter('ALL');
              setAccountFilter('ALL');
              setStatusFilter('ALL');
            }}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[12.5px] min-w-[820px]">
              <thead className="bg-slate-50 border-b border-slate-200 text-left text-slate-600">
                <tr>
                  <th className="py-2.5 px-3 font-medium">Customer</th>
                  <th className="py-2.5 px-3 font-medium">Type / Tier</th>
                  <th className="py-2.5 px-3 font-medium">Home City</th>
                  <th className="py-2.5 px-3 font-medium">Status</th>
                  <th className="py-2.5 px-3 font-medium text-right">Bookings</th>
                  <th className="py-2.5 px-3 font-medium text-right">Completed</th>
                  <th className="py-2.5 px-3 font-medium text-right">Avg Rating</th>
                  <th className="py-2.5 px-3 font-medium text-right">Lifetime Rev.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((c) => (
                  <tr
                    key={c.Customer_ID}
                    onClick={() => setSelected(c)}
                    className="hover:bg-slate-50 cursor-pointer"
                  >
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-navy-900">{c.Customer_Name}</div>
                      <div className="text-[11px] text-slate-500 font-mono">{c.Customer_ID}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="text-slate-800">{c.Account_Type}</div>
                      <div className="text-[11px]"><StatusText status={c.Customer_Tier} /></div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">{c.Home_City}</td>
                    <td className="py-2.5 px-3"><StatusText status={c.Customer_Status} /></td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">{c.totalBookings}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">{c.completedRides}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {c.avgRating !== null ? c.avgRating.toFixed(2) : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-navy-900">
                      {formatCurrency(c.lifetimeRevenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      <SlideOverDrawer
        open={Boolean(selected)}
        title={selected?.Customer_Name ?? ''}
        subtitle={
          selected
            ? `${selected.Customer_ID} · ${selected.Account_Type} · ${selected.Customer_Tier}`
            : ''
        }
        onClose={() => setSelected(null)}
      >
        {selected && (
          <div className="space-y-6 text-[13px]">
            <dl className="grid grid-cols-2 gap-3 pb-4 border-b border-slate-200">
              <div>
                <dt className="text-[11.5px] text-slate-500">Status</dt>
                <dd className="mt-0.5"><StatusText status={selected.Customer_Status} /></dd>
              </div>
              <div>
                <dt className="text-[11.5px] text-slate-500">Joined</dt>
                <dd className="font-mono text-navy-900 mt-0.5">{formatDate(selected.Joined_Date)}</dd>
              </div>
              <div>
                <dt className="text-[11.5px] text-slate-500">Home Location</dt>
                <dd className="text-navy-900">{selected.Home_City}, {selected.Home_County}</dd>
              </div>
              <div>
                <dt className="text-[11.5px] text-slate-500">Preferred Airport</dt>
                <dd className="font-mono text-navy-900">{selected.Preferred_Airport || '—'}</dd>
              </div>
              <div>
                <dt className="text-[11.5px] text-slate-500">Email (Simulated)</dt>
                <dd className="text-slate-700 break-all">{selected.Email}</dd>
              </div>
              <div>
                <dt className="text-[11.5px] text-slate-500">Phone (Simulated)</dt>
                <dd className="font-mono text-slate-700">{selected.Phone}</dd>
              </div>
            </dl>

            <div className="grid grid-cols-3 gap-3 bg-slate-50 border border-slate-200 rounded-md p-3.5 text-center">
              <div>
                <div className="text-[11px] text-slate-500">Completed Revenue</div>
                <div className="font-mono font-semibold text-navy-900 mt-0.5">{formatCurrency(selected.lifetimeRevenue)}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Bookings</div>
                <div className="font-mono font-semibold text-navy-900 mt-0.5">{selected.totalBookings}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Avg Rating</div>
                <div className="font-mono font-semibold text-navy-900 mt-0.5">
                  {selected.avgRating !== null ? selected.avgRating.toFixed(2) : '—'}
                </div>
              </div>
            </div>

            <div>
              <h4 className="text-[12px] font-semibold text-slate-500 uppercase tracking-wide mb-2">
                Booking History ({selectedRides.length})
              </h4>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
                {selectedRides.map((r) => (
                  <div key={r.Ride_ID} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-[12px]">
                    <div className="min-w-0">
                      <div className="font-medium text-navy-900 truncate">
                        {r.Ride_ID} · {r.Pickup_City} → {r.Dropoff_City}
                      </div>
                      <div className="text-slate-500">
                        {formatDate(r.Service_Date)} · {r.Service_Type}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono text-navy-900 tabular-nums">{formatCurrency(r.Final_Fare_USD)}</div>
                      <StatusText status={r.Ride_Status} />
                    </div>
                  </div>
                ))}
                {selectedRides.length === 0 && (
                  <div className="p-4 text-center text-slate-500 text-[12px]">No rides linked to this customer.</div>
                )}
              </div>
            </div>

            {selectedFeedback.length > 0 && (
              <div>
                <h4 className="text-[12px] font-semibold text-slate-500 uppercase tracking-wide mb-2">
                  Feedback ({selectedFeedback.length})
                </h4>
                <div className="space-y-2">
                  {selectedFeedback.map((f) => (
                    <div key={f.Feedback_ID} className="p-3 bg-slate-50 border border-slate-200 rounded-md text-[12px]">
                      <div className="flex justify-between font-medium text-navy-900">
                        <span>{f.Rating} / 5 · Recommend: {f.Would_Recommend}</span>
                        <span className="text-slate-500 font-normal">{formatDate(f.Feedback_Date)}</span>
                      </div>
                      <p className="text-slate-700 mt-1">{f.Review}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </SlideOverDrawer>
    </div>
  );
}
