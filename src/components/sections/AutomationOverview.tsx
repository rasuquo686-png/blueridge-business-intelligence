import React, { useMemo } from 'react';
import type { BlueRidgeDataset } from '../../types/blueridge';
import { calculateFinancialSummary } from '../../lib/analytics';
import { formatCurrency, formatPercent } from '../../lib/format';
import { KpiCard, SectionCard, StatusText } from '../ui';

interface WorkflowItem {
  name: string;
  status: 'Implemented' | 'Simulated' | 'Planned';
  trigger: string;
  scope: string;
  evidence: string;
  note: string;
}

export function AutomationOverview({ dataset }: { dataset: BlueRidgeDataset }) {
  const fin = useMemo(
    () => calculateFinancialSummary(dataset.rides, dataset.expenses),
    [dataset.rides, dataset.expenses]
  );

  const followUpMetrics = useMemo(() => {
    const completed = dataset.rides.filter((r) => r.Ride_Status === 'Completed');
    const sent = completed.filter((r) => r.Follow_Up_Sent === 'Yes').length;
    const pending = completed.filter((r) => r.Follow_Up_Sent === 'No').length;
    return {
      completedCount: completed.length,
      sent,
      pending,
      rate: completed.length > 0 ? (sent / completed.length) * 100 : 0,
    };
  }, [dataset.rides]);

  const feedbackCoverage = useMemo(() => {
    const completed = dataset.rides.filter((r) => r.Ride_Status === 'Completed').length;
    return completed > 0 ? (dataset.feedback.length / completed) * 100 : 0;
  }, [dataset.rides, dataset.feedback.length]);

  const workflows: WorkflowItem[] = [
    {
      name: 'New Ride Booking Intake',
      status: 'Planned',
      trigger: 'Webhook / website booking form submission',
      scope: 'Capture booking request, validate required trip fields, and write record to operations database.',
      evidence: `${dataset.rides.length} bookings currently ingested read-only via Google Sheets API.`,
      note: 'Read-only API integration is active; live write-back intake automation is not connected in this portfolio build.',
    },
    {
      name: 'Booking Confirmation',
      status: 'Simulated',
      trigger: 'Ride_Status changes to Scheduled',
      scope: 'Send itinerary confirmation email/SMS with chauffeur details and pickup time.',
      evidence: `${fin.scheduledRides} scheduled rides (${formatCurrency(fin.scheduledBookingValue)}) currently present in dataset.`,
      note: 'Workflow behavior is modeled for demonstration; no external email/SMS provider is connected.',
    },
    {
      name: 'Ride Completion Follow-Up',
      status: 'Simulated',
      trigger: 'Ride_Status = Completed',
      scope: 'Dispatch post-trip thank-you message and record Follow_Up_Sent flag.',
      evidence: `${followUpMetrics.sent} of ${followUpMetrics.completedCount} completed rides marked Yes (${formatPercent(followUpMetrics.rate)}); ${followUpMetrics.pending} marked No.`,
      note: 'Reflects the simulated Follow_Up_Sent column returned by the Google Sheets database.',
    },
    {
      name: 'Customer Feedback Collection',
      status: 'Simulated',
      trigger: 'Post-ride follow-up survey link (Email / SMS / Web)',
      scope: 'Collect 1–5 star rating, written review, and recommendation response linked to Ride_ID.',
      evidence: `${dataset.feedback.length} feedback records received (${formatPercent(feedbackCoverage)} relative to completed rides).`,
      note: 'Surveys are represented by simulated Customer_Feedback records, not live outbound dispatches.',
    },
    {
      name: 'Payment Monitoring & Reconciliation',
      status: 'Implemented',
      trigger: 'Dataset load / manual refresh in this platform',
      scope: 'Automatically flags Completed rides where Payment_Status ≠ Paid and separates refunded cancellations.',
      evidence: `${fin.outstandingPaymentsCount} unpaid completed rides (${formatCurrency(fin.outstandingPaymentsValue)}) · ${fin.refundedCancellations} refunded (${formatCurrency(fin.refundedAmount)}).`,
      note: 'Actively computed inside this dashboard on every live API refresh.',
    },
    {
      name: 'Executive Reporting & Data Audit',
      status: 'Implemented',
      trigger: 'On-demand generation in Executive Reports & Data Management',
      scope: 'Produces period-scoped executive reports (PDF/CSV/Print) and read-only relational data validation checks.',
      evidence: `6 report templates and 7 automated validation rule categories active on ${dataset.worksheetSummary.length} worksheets.`,
      note: 'Implemented in the application; scheduled email delivery of PDFs is planned for production deployment.',
    },
  ];

  const implementedCount = workflows.filter((w) => w.status === 'Implemented').length;
  const simulatedCount = workflows.filter((w) => w.status === 'Simulated').length;
  const plannedCount = workflows.filter((w) => w.status === 'Planned').length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Implemented Workflows"
          value={String(implementedCount)}
          subtext="Active inside this application"
          tone="positive"
        />
        <KpiCard
          label="Simulated Workflows"
          value={String(simulatedCount)}
          subtext="Modeled in portfolio dataset"
          tone="gold"
        />
        <KpiCard
          label="Planned Workflows"
          value={String(plannedCount)}
          subtext="Future external integrations"
        />
        <KpiCard
          label="Follow-Up Flag Rate"
          value={formatPercent(followUpMetrics.rate)}
          subtext={`${followUpMetrics.sent} Yes · ${followUpMetrics.pending} No (completed rides)`}
        />
      </div>

      <div className="bg-slate-50 border border-slate-200 rounded-lg px-5 py-3.5 text-[12.5px] text-slate-600 leading-relaxed">
        <strong className="text-navy-900">Transparency Notice:</strong> This section distinguishes between analytics
        checks that are genuinely <strong>Implemented</strong> inside the BlueRidge web app, workflows whose outcomes are{' '}
        <strong>Simulated</strong> in the Google Sheets dataset, and external webhook/messaging automations that remain{' '}
        <strong>Planned</strong>. No third-party email, SMS, or write-back automation is falsely claimed as connected.
      </div>

      <SectionCard
        title="Workflow Status Matrix"
        subtitle="Operational and reporting automation roadmap tied to live dataset metrics"
      >
        <div className="divide-y divide-slate-200">
          {workflows.map((wf) => (
            <div key={wf.name} className="py-4 first:pt-1 last:pb-1 grid grid-cols-1 lg:grid-cols-12 gap-3">
              <div className="lg:col-span-3">
                <div className="text-[14px] font-semibold text-navy-900">{wf.name}</div>
                <div className="mt-1">
                  Status: <StatusText status={wf.status} />
                </div>
              </div>
              <div className="lg:col-span-5 text-[12.5px] space-y-1">
                <div className="text-slate-700">
                  <span className="font-medium text-navy-900">Scope:</span> {wf.scope}
                </div>
                <div className="text-slate-500">
                  <span className="font-medium text-slate-700">Trigger:</span> {wf.trigger}
                </div>
              </div>
              <div className="lg:col-span-4 text-[12px] bg-slate-50 border border-slate-200 rounded-md p-3 space-y-1">
                <div className="text-navy-900 font-medium">{wf.evidence}</div>
                <div className="text-slate-500">{wf.note}</div>
              </div>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}
