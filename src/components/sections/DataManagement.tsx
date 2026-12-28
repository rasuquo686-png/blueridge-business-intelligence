import React, { useMemo, useState } from 'react';
import { Activity, RefreshCw, ShieldCheck } from 'lucide-react';
import type { BlueRidgeDataset, HealthCheckResponse } from '../../types/blueridge';
import { runDataQualityAudit } from '../../lib/validation';
import { PLATFORM_LOCATION, PLATFORM_NAME, formatDateTime, formatNumber } from '../../lib/format';
import { KpiCard, SectionCard, StatusText } from '../ui';

interface Props {
  dataset: BlueRidgeDataset | null;
  connected: boolean;
  error: string | null;
  healthResult: HealthCheckResponse | null;
  checkingHealth: boolean;
  isRefreshing: boolean;
  onRunHealthCheck: () => void;
  onRefresh: () => void;
}

export function DataManagement({
  dataset,
  connected,
  error,
  healthResult,
  checkingHealth,
  isRefreshing,
  onRunHealthCheck,
  onRefresh,
}: Props) {
  const [issueCategory, setIssueCategory] = useState('ALL');

  const audit = useMemo(
    () => (dataset ? runDataQualityAudit(dataset) : null),
    [dataset]
  );

  const visibleIssues = useMemo(() => {
    if (!audit) return [];
    return issueCategory === 'ALL'
      ? audit.issues
      : audit.issues.filter((i) => i.category === issueCategory);
  }, [audit, issueCategory]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="API Connection Status"
          value={connected ? 'Connected' : 'Disconnected'}
          subtext={dataset ? `Latency: ${dataset.latencyMs} ms` : 'Awaiting connection'}
          tone={connected ? 'positive' : 'danger'}
        />
        <KpiCard
          label="Data Classification"
          value={dataset?.dataClassification || 'SIMULATED'}
          subtext="Read-only Google Sheets source"
          tone="gold"
        />
        <KpiCard
          label="Last Successful Refresh"
          value={dataset ? formatDateTime(dataset.fetchedAt).split(',')[0] : '—'}
          subtext={dataset ? formatDateTime(dataset.fetchedAt) : 'Not yet loaded'}
        />
        <KpiCard
          label="Worksheets Loaded"
          value={dataset ? `${dataset.worksheetSummary.length} / 6` : '0 / 6'}
          subtext={
            dataset?.worksheetSummary.every((w) => w.count_matches)
              ? 'All API record counts match'
              : 'Review record counts below'
          }
        />
      </div>

      <SectionCard
        title="Google Sheets API Connection & Health Check"
        subtitle="Configured securely via server-side environment variable APPS_SCRIPT_URL (read-only access)"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onRunHealthCheck}
              disabled={checkingHealth}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-[12px] font-medium text-navy-900 border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 rounded-md cursor-pointer"
            >
              <Activity className={`w-3.5 h-3.5 ${checkingHealth ? 'animate-pulse' : ''}`} />
              {checkingHealth ? 'Checking…' : 'Run Health Check'}
            </button>
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[12px] font-medium text-white bg-navy-900 hover:bg-navy-800 disabled:opacity-50 rounded-md cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              {isRefreshing ? 'Refreshing…' : 'Refresh Dataset'}
            </button>
          </div>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-[12.5px]">
          <dl className="space-y-2">
            <div className="flex justify-between gap-4 py-1.5 border-b border-slate-100">
              <dt className="text-slate-500">Access Mode</dt>
              <dd className="font-medium text-navy-900">Read-Only Proxy (/api/data, /api/health)</dd>
            </div>
            <div className="flex justify-between gap-4 py-1.5 border-b border-slate-100">
              <dt className="text-slate-500">Endpoint Configuration</dt>
              <dd className="font-mono text-navy-900">
                {dataset?.configSource === 'environment'
                  ? 'APPS_SCRIPT_URL env var'
                  : 'Default BlueRidge endpoint'}
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-1.5 border-b border-slate-100">
              <dt className="text-slate-500">API Reported Updated Time</dt>
              <dd className="font-mono text-navy-900">
                {dataset ? formatDateTime(dataset.lastUpdated) : '—'}
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-1.5">
              <dt className="text-slate-500">Platform</dt>
              <dd className="font-medium text-gold-600 text-right">
                {PLATFORM_NAME} · {PLATFORM_LOCATION}
              </dd>
            </div>
          </dl>

          <div className="bg-slate-50 border border-slate-200 rounded-md p-4">
            <div className="text-[12px] font-semibold text-navy-900 mb-1.5">Latest Health-Check Result</div>
            {healthResult ? (
              <div className="space-y-1.5 text-[12px]">
                <div className="flex justify-between">
                  <span className="text-slate-500">Status</span>
                  <StatusText status={healthResult.connected ? 'Connected' : 'Disconnected'} />
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Message</span>
                  <span className="text-navy-900 text-right">{healthResult.message}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Response Latency</span>
                  <span className="font-mono text-navy-900 tabular-nums">{healthResult.latency_ms} ms</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Checked At</span>
                  <span className="font-mono text-slate-700">{formatDateTime(healthResult.checked_at)}</span>
                </div>
                <div className="pt-1.5 text-[11.5px] text-slate-500">
                  Worksheets returned: {healthResult.worksheets.join(', ') || 'None'}
                </div>
                {healthResult.error && (
                  <div className="text-rose-700 mt-1">{healthResult.error}</div>
                )}
              </div>
            ) : error ? (
              <p className="text-[12px] text-rose-700">{error}</p>
            ) : (
              <p className="text-[12px] text-slate-500">
                Click "Run Health Check" to verify live availability of the Google Apps Script endpoint.
              </p>
            )}
          </div>
        </div>
      </SectionCard>

      {dataset && (
        <SectionCard
          title="Worksheet Inventory & Record Count Verification"
          subtitle="Confirms every worksheet returned by the API matches the number of records parsed client-side"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-[12.5px] min-w-[600px]">
              <thead>
                <tr className="border-b border-slate-200 text-left text-slate-500">
                  <th className="py-2 pr-3 font-medium">Worksheet</th>
                  <th className="py-2 px-3 font-medium text-right">API record_count</th>
                  <th className="py-2 px-3 font-medium text-right">Parsed Rows</th>
                  <th className="py-2 px-3 font-medium text-right">Columns</th>
                  <th className="py-2 pl-3 font-medium">Integrity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dataset.worksheetSummary.map((ws) => (
                  <tr key={ws.name}>
                    <td className="py-2.5 pr-3 font-mono font-medium text-navy-900">{ws.name}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {formatNumber(ws.api_record_count)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {formatNumber(ws.actual_record_count)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                      {ws.header_count}
                    </td>
                    <td className="py-2.5 pl-3">
                      <StatusText status={ws.count_matches ? 'Pass' : 'Review'} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}

      {audit && (
        <SectionCard
          title="Data Quality Validation Summary"
          subtitle="Automated read-only checks — source Google Sheets records are never modified"
          action={
            <div className="inline-flex items-center gap-1.5 text-[12px] text-slate-600">
              <ShieldCheck className="w-4 h-4 text-navy-700" />
              {audit.totalIssues === 0
                ? 'Zero issues detected'
                : `${audit.errorCount} errors · ${audit.warningCount} warnings`}
            </div>
          }
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
            {audit.checks.map((check) => (
              <div key={check.category} className="bg-slate-50 border border-slate-200 rounded-md px-3.5 py-3">
                <div className="flex items-center justify-between gap-2 text-[12px]">
                  <span className="font-medium text-navy-900">{check.label}</span>
                  <StatusText status={check.status} />
                </div>
                <div className="mt-1 font-mono text-[16px] font-semibold text-navy-900 tabular-nums">
                  {check.count}
                </div>
              </div>
            ))}
          </div>

          {audit.issues.length > 0 && (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="text-[12.5px] font-medium text-navy-900">
                  Flagged Records ({visibleIssues.length})
                </div>
                <select
                  aria-label="Filter validation issues"
                  value={issueCategory}
                  onChange={(e) => setIssueCategory(e.target.value)}
                  className="text-[12px] bg-white border border-slate-200 rounded-md px-2.5 py-1.5"
                >
                  <option value="ALL">All Categories</option>
                  {audit.checks
                    .filter((c) => c.count > 0)
                    .map((c) => (
                      <option key={c.category} value={c.category}>
                        {c.label} ({c.count})
                      </option>
                    ))}
                </select>
              </div>
              <div className="overflow-x-auto border border-slate-200 rounded-md max-h-80 overflow-y-auto">
                <table className="w-full text-[12px]">
                  <thead className="bg-slate-50 border-b border-slate-200 text-left text-slate-600 sticky top-0">
                    <tr>
                      <th className="py-2 px-3 font-medium">Severity</th>
                      <th className="py-2 px-3 font-medium">Worksheet</th>
                      <th className="py-2 px-3 font-medium">Record</th>
                      <th className="py-2 px-3 font-medium">Category</th>
                      <th className="py-2 px-3 font-medium">Detail</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleIssues.slice(0, 100).map((issue, idx) => (
                      <tr key={`${issue.worksheet}-${issue.recordId}-${idx}`}>
                        <td className="py-2 px-3"><StatusText status={issue.severity} /></td>
                        <td className="py-2 px-3 font-mono text-slate-700">{issue.worksheet}</td>
                        <td className="py-2 px-3 font-mono text-navy-900">{issue.recordId}</td>
                        <td className="py-2 px-3 text-slate-700">{issue.category}</td>
                        <td className="py-2 px-3 text-slate-600">{issue.detail}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </SectionCard>
      )}
    </div>
  );
}
