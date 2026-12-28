import React, { useMemo, useState } from 'react';
import type { BlueRidgeDataset } from '../../types/blueridge';
import { generateDataDrivenInsights, type DataInsight } from '../../lib/analytics';
import { StatusText } from '../ui';

const CATEGORIES: Array<'ALL' | DataInsight['category']> = [
  'ALL',
  'Revenue Opportunity',
  'Booking Trends',
  'Customer Retention',
  'Cancellation & No-Show',
  'Driver Operations',
  'Expense Management',
  'Customer Experience',
];

export function BusinessInsights({ dataset }: { dataset: BlueRidgeDataset }) {
  const [category, setCategory] = useState<'ALL' | DataInsight['category']>('ALL');
  const insights = useMemo(() => generateDataDrivenInsights(dataset), [dataset]);

  const filtered = useMemo(
    () => (category === 'ALL' ? insights : insights.filter((i) => i.category === category)),
    [insights, category]
  );

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg px-5 py-4">
        <h2 className="text-[15px] font-semibold text-navy-900">
          Evidence-Backed Executive Insights
        </h2>
        <p className="text-[12.5px] text-slate-600 mt-1 max-w-3xl leading-relaxed">
          Every insight below is computed deterministically from the live BlueRidge Google Sheets dataset. No AI-fabricated
          numbers, projections, or unverified assumptions are used.
        </p>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 text-[12px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-navy-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-navy-900'
                }`}
              >
                {cat === 'ALL' ? `All Findings (${insights.length})` : cat}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {filtered.map((item) => (
          <article
            key={item.id}
            className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-4"
          >
            <div>
              <div className="flex items-center justify-between gap-2 text-[11.5px] text-slate-500 mb-2">
                <span>{item.category}</span>
                <span>
                  Priority: <StatusText status={item.priority} />
                </span>
              </div>
              <h3 className="text-[15px] font-semibold text-navy-900 leading-snug">
                {item.title}
              </h3>
              <p className="mt-2 text-[13px] text-slate-700 leading-relaxed">{item.finding}</p>
            </div>

            <div className="space-y-2.5 pt-3 border-t border-slate-100">
              <div className="text-[11.5px] font-mono text-slate-600 bg-slate-50 border border-slate-200 rounded-md px-3 py-2">
                {item.evidence}
              </div>
              <div>
                <div className="text-[11px] font-semibold text-navy-700 uppercase tracking-wide">
                  Recommended Action
                </div>
                <p className="text-[12.5px] text-slate-700 mt-0.5 leading-relaxed">
                  {item.recommendation}
                </p>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
