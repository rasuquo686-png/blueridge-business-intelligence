import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Search, Star } from 'lucide-react';
import type { BlueRidgeDataset, FeedbackRecord } from '../../types/blueridge';
import { calculateFeedbackMetrics, calculateMonthlyMetrics } from '../../lib/analytics';
import { formatDate, formatMonthShort, formatNumber, formatPercent } from '../../lib/format';
import { EmptyState, KpiCard, SectionCard, StatusText } from '../ui';

interface EnrichedFeedback extends FeedbackRecord {
  customerName: string;
  driverName: string;
  serviceType: string;
  pickupCity: string;
  county: string;
}

export function CustomerExperience({
  dataset,
  feedback,
}: {
  dataset: BlueRidgeDataset;
  feedback: FeedbackRecord[];
}) {
  const [search, setSearch] = useState('');
  const [ratingFilter, setRatingFilter] = useState('ALL');
  const [recFilter, setRecFilter] = useState('ALL');
  const [channelFilter, setChannelFilter] = useState('ALL');

  const metrics = useMemo(() => calculateFeedbackMetrics(feedback), [feedback]);
  const monthly = useMemo(
    () => calculateMonthlyMetrics(dataset.rides, dataset.expenses, feedback).filter((m) => m.feedbackCount > 0),
    [dataset.rides, dataset.expenses, feedback]
  );

  const enriched: EnrichedFeedback[] = useMemo(() => {
    const rideMap = new Map(dataset.rides.map((r) => [r.Ride_ID, r]));
    const custMap = new Map(dataset.customers.map((c) => [c.Customer_ID, c]));
    return feedback
      .map((f) => {
        const ride = rideMap.get(f.Ride_ID);
        const cust = custMap.get(f.Customer_ID);
        return {
          ...f,
          customerName: cust?.Customer_Name ?? ride?.Customer_Name ?? f.Customer_ID,
          driverName: ride?.Driver_Name ?? 'Unlinked',
          serviceType: ride?.Service_Type ?? 'Unlinked',
          pickupCity: ride?.Pickup_City ?? 'Unlinked',
          county: ride?.County ?? 'Unlinked',
        };
      })
      .sort((a, b) => b.Feedback_Date.localeCompare(a.Feedback_Date));
  }, [dataset.rides, dataset.customers, feedback]);

  const groupAvg = (keyFn: (f: EnrichedFeedback) => string) => {
    const map = new Map<string, { sum: number; count: number; recYes: number }>();
    for (const f of enriched) {
      const k = keyFn(f);
      if (!k || k === 'Unlinked') continue;
      const cur = map.get(k) ?? { sum: 0, count: 0, recYes: 0 };
      cur.sum += f.Rating;
      cur.count += 1;
      if (f.Would_Recommend.toLowerCase() === 'yes') cur.recYes += 1;
      map.set(k, cur);
    }
    return [...map.entries()]
      .map(([name, v]) => ({
        name,
        avgRating: Number((v.sum / v.count).toFixed(2)),
        count: v.count,
        recRate: Number(((v.recYes / v.count) * 100).toFixed(1)),
      }))
      .sort((a, b) => b.avgRating - a.avgRating);
  };

  const byDriver = useMemo(() => groupAvg((f) => f.driverName), [enriched]);
  const byService = useMemo(() => groupAvg((f) => f.serviceType), [enriched]);
  const byLocation = useMemo(() => groupAvg((f) => f.county).slice(0, 10), [enriched]);

  const channels = useMemo(
    () => [...new Set(feedback.map((f) => f.Feedback_Channel).filter(Boolean))].sort(),
    [feedback]
  );

  const filteredReviews = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enriched.filter((f) => {
      if (ratingFilter !== 'ALL' && Math.round(f.Rating) !== Number(ratingFilter)) return false;
      if (recFilter !== 'ALL' && f.Would_Recommend !== recFilter) return false;
      if (channelFilter !== 'ALL' && f.Feedback_Channel !== channelFilter) return false;
      if (q) {
        const hay = [f.Review, f.customerName, f.driverName, f.Ride_ID, f.serviceType, f.pickupCity]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enriched, search, ratingFilter, recFilter, channelFilter]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Average Customer Rating"
          value={metrics.count > 0 ? `${metrics.averageRating.toFixed(2)} / 5.00` : '—'}
          subtext={`Based on ${formatNumber(metrics.count)} feedback records`}
          tone="gold"
        />
        <KpiCard
          label="Recommendation Rate"
          value={formatPercent(metrics.recommendationRate)}
          subtext={`${metrics.recommendedCount} Yes · ${metrics.notRecommendedCount} No`}
          tone="positive"
        />
        <KpiCard
          label="Feedback Volume"
          value={formatNumber(metrics.count)}
          subtext="Linked to rides & customers"
        />
        <KpiCard
          label="1–2 Star Reviews"
          value={formatNumber(feedback.filter((f) => f.Rating <= 2).length)}
          subtext="Flagged for service recovery review"
          tone="danger"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <SectionCard title="Rating Distribution" subtitle="Count of responses across the 1–5 star scale">
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.distribution} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="rating"
                  tickFormatter={(v) => `${v} ★`}
                  tick={{ fontSize: 12, fill: '#334155' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis tick={{ fontSize: 11.5, fill: '#64748B' }} axisLine={false} tickLine={false} width={36} />
                <Tooltip
                  formatter={(v: unknown) => [`${formatNumber(Number(v ?? 0))} reviews`, 'Count']}
                  contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
                />
                <Bar dataKey="count" fill="#0B1F3A" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>

        <SectionCard title="Monthly Rating Trend" subtitle="Average customer rating by feedback date">
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthly} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="month"
                  tickFormatter={formatMonthShort}
                  tick={{ fontSize: 11.5, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis domain={[1, 5]} tick={{ fontSize: 11.5, fill: '#64748B' }} axisLine={false} tickLine={false} width={32} />
                <Tooltip
                  formatter={(v: unknown) => [`${Number(v ?? 0).toFixed(2)} / 5`, 'Avg Rating']}
                  contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
                />
                <Line type="monotone" dataKey="avgRating" stroke="#B8923A" strokeWidth={2.2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <SectionCard title="Ratings by Service Type" subtitle="Joined via Feedback.Ride_ID → Rides">
          <div className="divide-y divide-slate-100 text-[12px]">
            {byService.map((row) => (
              <div key={row.name} className="py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-navy-900 font-medium truncate">{row.name}</div>
                  <div className="text-[11px] text-slate-500">{row.count} reviews · {formatPercent(row.recRate)} rec.</div>
                </div>
                <span className="font-mono font-semibold text-navy-900 tabular-nums shrink-0">{row.avgRating.toFixed(2)}</span>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard title="Ratings by Driver" subtitle="Joined via Feedback.Ride_ID → Rides">
          <div className="divide-y divide-slate-100 text-[12px] max-h-72 overflow-y-auto pr-1">
            {byDriver.map((row) => (
              <div key={row.name} className="py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-navy-900 font-medium truncate">{row.name}</div>
                  <div className="text-[11px] text-slate-500">{row.count} reviews · {formatPercent(row.recRate)} rec.</div>
                </div>
                <span className="font-mono font-semibold text-navy-900 tabular-nums shrink-0">{row.avgRating.toFixed(2)}</span>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard title="Ratings by Location (County)" subtitle="Top counties by linked feedback">
          <div className="divide-y divide-slate-100 text-[12px] max-h-72 overflow-y-auto pr-1">
            {byLocation.map((row) => (
              <div key={row.name} className="py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-navy-900 font-medium truncate">{row.name}</div>
                  <div className="text-[11px] text-slate-500">{row.count} reviews · {formatPercent(row.recRate)} rec.</div>
                </div>
                <span className="font-mono font-semibold text-navy-900 tabular-nums shrink-0">{row.avgRating.toFixed(2)}</span>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>

      <SectionCard
        title="Customer Reviews"
        subtitle={`Showing ${Math.min(filteredReviews.length, 40)} of ${filteredReviews.length} matching reviews linked to rides, customers, and drivers`}
      >
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 mb-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search reviews, riders, drivers…"
              className="w-full pl-9 pr-3 py-2 text-[12.5px] bg-white border border-slate-200 rounded-md"
            />
          </div>
          <select
            aria-label="Filter by rating"
            value={ratingFilter}
            onChange={(e) => setRatingFilter(e.target.value)}
            className="text-[12.5px] bg-white border border-slate-200 rounded-md px-3 py-2"
          >
            <option value="ALL">All Ratings</option>
            {[5, 4, 3, 2, 1].map((n) => (
              <option key={n} value={n}>{n} Stars</option>
            ))}
          </select>
          <select
            aria-label="Filter by recommendation"
            value={recFilter}
            onChange={(e) => setRecFilter(e.target.value)}
            className="text-[12.5px] bg-white border border-slate-200 rounded-md px-3 py-2"
          >
            <option value="ALL">All Recommendations</option>
            <option value="Yes">Would Recommend: Yes</option>
            <option value="No">Would Recommend: No</option>
          </select>
          <select
            aria-label="Filter by feedback channel"
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value)}
            className="text-[12.5px] bg-white border border-slate-200 rounded-md px-3 py-2"
          >
            <option value="ALL">All Feedback Channels</option>
            {channels.map((ch) => (
              <option key={ch} value={ch}>{ch}</option>
            ))}
          </select>
        </div>

        {filteredReviews.length === 0 ? (
          <EmptyState
            title="No reviews match these filters"
            description="Clear filters to inspect linked customer feedback across the dataset."
            actionLabel="Clear filters"
            onAction={() => {
              setSearch('');
              setRatingFilter('ALL');
              setRecFilter('ALL');
              setChannelFilter('ALL');
            }}
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredReviews.slice(0, 40).map((f) => (
              <article key={f.Feedback_ID} className="py-3.5 first:pt-1 last:pb-1">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="inline-flex items-center gap-1 font-mono font-semibold text-navy-900">
                      <Star className="w-3.5 h-3.5 text-gold-500 fill-gold-400" />
                      {f.Rating.toFixed(0)} / 5
                    </span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="font-medium text-navy-900">{f.customerName}</span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="text-slate-500 font-mono text-[11px]">{f.Ride_ID}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[11.5px] text-slate-500">
                    <span>Recommend: <StatusText status={f.Would_Recommend} /></span>
                    <span aria-hidden="true">·</span>
                    <span>{formatDate(f.Feedback_Date)}</span>
                  </div>
                </div>
                <p className="mt-1.5 text-[13px] text-slate-700 leading-relaxed">{f.Review}</p>
                <div className="mt-1.5 text-[11.5px] text-slate-500">
                  Driver: {f.driverName} · {f.serviceType} · {f.pickupCity} · {f.Feedback_Channel}
                </div>
              </article>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
