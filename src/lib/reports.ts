import type { BlueRidgeDataset } from '../types/blueridge';
import {
  buildDriverAnalytics,
  calculateFeedbackMetrics,
  calculateFinancialSummary,
  calculateMonthlyMetrics,
  generateDataDrivenInsights,
  groupExpensesByCategory,
  groupRevenueByField,
  matchesPeriod,
} from './analytics';
import { type CsvCellValue, csvNumber } from './export';
import {
  PLATFORM_LOCATION,
  PLATFORM_NAME,
  formatCurrency,
  formatPercent,
} from './format';

export type ReportType =
  | 'monthly-exec'
  | 'revenue-expense'
  | 'ride-performance'
  | 'customer-experience'
  | 'driver-performance'
  | 'business-insights';

export interface ReportTemplateMeta {
  id: ReportType;
  title: string;
  description: string;
}

export const REPORT_TYPES: ReportTemplateMeta[] = [
  {
    id: 'monthly-exec',
    title: 'Monthly Executive Report',
    description: 'High-level snapshot combining revenue, expenses, ride funnel, and customer ratings.',
  },
  {
    id: 'revenue-expense',
    title: 'Revenue & Expense Summary',
    description: 'Full financial reconciliation following strict completed-paid accounting rules.',
  },
  {
    id: 'ride-performance',
    title: 'Ride Performance Report',
    description: 'Booking volumes, status outcomes, service lines, and booking channel contribution.',
  },
  {
    id: 'customer-experience',
    title: 'Customer Experience Report',
    description: 'Rating distribution, recommendation rate, and linked feedback averages by service type.',
  },
  {
    id: 'driver-performance',
    title: 'Driver Performance Report',
    description: 'Side-by-side driver completions, completed paid revenue, avg fare, and linked ratings.',
  },
  {
    id: 'business-insights',
    title: 'Business Insights Report',
    description: 'Data-backed findings and operational recommendations derived from the connected dataset.',
  },
];

export interface BuiltExecutiveReport {
  id: ReportType;
  title: string;
  subtitle: string;
  kpis: Array<{ label: string; value: string; note?: string }>;
  tables: Array<{
    heading: string;
    columns: string[];
    rows: Array<Array<string | number>>;
  }>;
  csvExport: {
    columns: string[];
    rows: CsvCellValue[][];
  };
  footnotes: string[];
}

export function buildExecutiveReport(
  dataset: BlueRidgeDataset,
  reportType: ReportType,
  period: string
): BuiltExecutiveReport {
  const scopedRides = dataset.rides.filter((r) => matchesPeriod(r.Service_Date, period));
  const scopedExpenses = dataset.expenses.filter((e) => matchesPeriod(e.Expense_Date, period));
  const scopedFeedback = dataset.feedback.filter((f) => matchesPeriod(f.Feedback_Date, period));

  const fin = calculateFinancialSummary(scopedRides, scopedExpenses);
  const fb = calculateFeedbackMetrics(scopedFeedback);
  const monthly = calculateMonthlyMetrics(scopedRides, scopedExpenses, scopedFeedback);
  const serviceRev = groupRevenueByField(scopedRides, (r) => r.Service_Type);
  const channelRev = groupRevenueByField(scopedRides, (r) => r.Booking_Channel);
  const expenseCats = groupExpensesByCategory(scopedExpenses);

  const scopedDataset: BlueRidgeDataset = {
    ...dataset,
    rides: scopedRides,
    expenses: scopedExpenses,
    feedback: scopedFeedback,
  };
  const drivers = buildDriverAnalytics(scopedDataset);
  const insights = generateDataDrivenInsights(scopedDataset);

  const platformNote = `${PLATFORM_NAME} · ${PLATFORM_LOCATION}.`;
  const financialNotes = [
    platformNote,
    'Completed revenue includes Final_Fare_USD only where Ride_Status = Completed and Payment_Status = Paid.',
    'Estimated operating surplus is an overall dataset-level calculation (completed revenue minus recorded expenses) and is not profit attributable to individual rides.',
  ];

  if (reportType === 'revenue-expense') {
    return {
      id: 'revenue-expense',
      title: 'Revenue & Expense Summary',
      subtitle: 'Strict financial reconciliation and category spend analysis',
      kpis: [
        { label: 'Completed Revenue', value: formatCurrency(fin.completedRevenue), note: `${fin.completedPaidRides} paid rides` },
        { label: 'Total Expenses', value: formatCurrency(fin.totalExpenses), note: `${scopedExpenses.length} entries` },
        { label: 'Est. Operating Surplus', value: formatCurrency(fin.estimatedOperatingSurplus), note: 'Dataset-level estimate' },
        { label: 'Refunded Amount', value: formatCurrency(fin.refundedAmount), note: 'Excluded from revenue' },
        { label: 'Scheduled Value', value: formatCurrency(fin.scheduledBookingValue), note: `${fin.scheduledRides} future rides` },
        { label: 'No-Show Value', value: formatCurrency(fin.noShowBookingValue), note: `${fin.noShowRides} no-shows` },
      ],
      tables: [
        {
          heading: 'Expenses by Category',
          columns: ['Category', 'Entries', 'Amount (USD)', 'Share'],
          rows: expenseCats.map((c) => [c.name, c.count, formatCurrency(c.amount), formatPercent(c.share)]),
        },
        {
          heading: 'Revenue by Service Type (Completed Paid)',
          columns: ['Service Type', 'Paid Rides', 'Revenue (USD)', 'Share'],
          rows: serviceRev.map((s) => [s.name, s.completedPaid, formatCurrency(s.revenue), formatPercent(s.share)]),
        },
      ],
      csvExport: {
        columns: ['Category', 'Entries', 'Amount (USD)', 'Share (%)'],
        rows: expenseCats.map((c): CsvCellValue[] => [
          c.name,
          c.count,
          csvNumber(c.amount, 2),
          csvNumber(c.share, 1),
        ]),
      },
      footnotes: [
        ...financialNotes,
        'Refunded cancellations, non-refunded cancellations, scheduled bookings, and no-show bookings are reported separately and excluded from completed revenue.',
      ],
    };
  }

  if (reportType === 'ride-performance') {
    return {
      id: 'ride-performance',
      title: 'Ride Performance Report',
      subtitle: 'Booking volume, operational outcomes, and channel mix',
      kpis: [
        { label: 'Total Bookings', value: String(fin.totalBookings) },
        { label: 'Completed Rides', value: String(fin.completedRides), note: formatPercent(fin.completionRate) },
        { label: 'Cancelled Rides', value: String(fin.cancelledRides), note: formatPercent(fin.cancellationRate) },
        { label: 'No-Show Rides', value: String(fin.noShowRides), note: formatPercent(fin.noShowRate) },
        { label: 'Scheduled Rides', value: String(fin.scheduledRides) },
        { label: 'Avg Completed Fare', value: formatCurrency(fin.averageFareCompletedPaid) },
      ],
      tables: [
        {
          heading: 'Service Type Breakdown',
          columns: ['Service Type', 'Total Bookings', 'Paid Rides', 'Revenue (USD)'],
          rows: serviceRev.map((s) => [s.name, s.totalBookings, s.completedPaid, formatCurrency(s.revenue)]),
        },
        {
          heading: 'Booking Channel Breakdown',
          columns: ['Channel', 'Total Bookings', 'Paid Rides', 'Revenue (USD)'],
          rows: channelRev.map((c) => [c.name, c.totalBookings, c.completedPaid, formatCurrency(c.revenue)]),
        },
      ],
      csvExport: {
        columns: ['Service Type', 'Total Bookings', 'Paid Rides', 'Revenue (USD)'],
        rows: serviceRev.map((s): CsvCellValue[] => [
          s.name,
          s.totalBookings,
          s.completedPaid,
          csvNumber(s.revenue, 2),
        ]),
      },
      footnotes: [
        platformNote,
        'Ride period scoping uses Service_Date. Completed revenue reflects Final_Fare_USD only for rides where Ride_Status = Completed and Payment_Status = Paid.',
        'Completion, cancellation, and no-show rates are calculated as a share of total bookings in the selected reporting period.',
      ],
    };
  }

  if (reportType === 'customer-experience') {
    return {
      id: 'customer-experience',
      title: 'Customer Experience Report',
      subtitle: 'Customer satisfaction, rating distribution, and recommendation tracking',
      kpis: [
        { label: 'Average Rating', value: fb.count > 0 ? `${fb.averageRating.toFixed(2)} / 5` : '—' },
        { label: 'Recommendation Rate', value: formatPercent(fb.recommendationRate) },
        { label: 'Total Reviews', value: String(fb.count) },
        { label: 'Recommend: Yes', value: String(fb.recommendedCount) },
        { label: 'Recommend: No', value: String(fb.notRecommendedCount) },
        { label: '1–2 Star Reviews', value: String(scopedFeedback.filter((f) => f.Rating <= 2).length) },
      ],
      tables: [
        {
          heading: 'Rating Distribution',
          columns: ['Rating', 'Responses', 'Share'],
          rows: fb.distribution.map((d) => [`${d.rating} Stars`, d.count, formatPercent(d.share)]),
        },
        {
          heading: 'Monthly Feedback Summary',
          columns: ['Month', 'Feedback Count', 'Avg Rating'],
          rows: monthly
            .filter((m) => m.feedbackCount > 0)
            .map((m) => [m.month, m.feedbackCount, m.avgRating !== null ? m.avgRating.toFixed(2) : '—']),
        },
      ],
      csvExport: {
        columns: ['Rating', 'Responses', 'Share (%)'],
        rows: fb.distribution.map((d): CsvCellValue[] => [
          `${d.rating} Stars`,
          d.count,
          csvNumber(d.share, 1),
        ]),
      },
      footnotes: [
        platformNote,
        'Customer experience metrics are calculated from linked Customer_Feedback records scoped by Feedback_Date.',
        'Recommendation rate equals Yes responses divided by total Yes/No responses to Would_Recommend.',
      ],
    };
  }

  if (reportType === 'driver-performance') {
    return {
      id: 'driver-performance',
      title: 'Driver Performance Report',
      subtitle: 'Chauffeur completions, attributed paid revenue, and linked customer ratings',
      kpis: [
        { label: 'Total Drivers', value: String(drivers.length) },
        { label: 'Active Drivers', value: String(drivers.filter((d) => d.Driver_Status === 'Active').length) },
        { label: 'Completed Rides', value: String(fin.completedRides) },
        { label: 'Completed Revenue', value: formatCurrency(fin.completedRevenue) },
        { label: 'Avg Completed Fare', value: formatCurrency(fin.averageFareCompletedPaid) },
        { label: 'Avg Fleet Rating', value: fb.count > 0 ? `${fb.averageRating.toFixed(2)} / 5` : '—' },
      ],
      tables: [
        {
          heading: 'Driver Comparison Table',
          columns: ['Driver', 'Status', 'Completed', 'Revenue (USD)', 'Avg Fare', 'Rating (n)'],
          rows: [...drivers]
            .sort((a, b) => b.completedRevenue - a.completedRevenue)
            .map((d) => [
              d.Driver_Name,
              d.Driver_Status,
              d.completedRides,
              formatCurrency(d.completedRevenue),
              formatCurrency(d.averageRideValue),
              d.avgRating !== null ? `${d.avgRating.toFixed(2)} (${d.feedbackCount})` : '—',
            ]),
        },
      ],
      csvExport: {
        columns: ['Driver', 'Status', 'Completed', 'Revenue (USD)', 'Avg Fare (USD)', 'Avg Rating', 'Feedback Count'],
        rows: [...drivers]
          .sort((a, b) => b.completedRevenue - a.completedRevenue)
          .map((d): CsvCellValue[] => [
            d.Driver_Name,
            d.Driver_Status,
            d.completedRides,
            csvNumber(d.completedRevenue, 2),
            csvNumber(d.averageRideValue, 2),
            d.avgRating !== null ? csvNumber(d.avgRating, 2) : '',
            d.feedbackCount,
          ]),
      },
      footnotes: [
        platformNote,
        'Completed revenue includes Final_Fare_USD only where Ride_Status = Completed and Payment_Status = Paid.',
        'No arbitrary composite ranking scores are used. Ratings reflect submitted feedback linked via Ride_ID.',
      ],
    };
  }

  if (reportType === 'business-insights') {
    return {
      id: 'business-insights',
      title: 'Business Insights & Recommendations Report',
      subtitle: 'Dataset-derived executive observations and priority actions',
      kpis: [
        { label: 'Findings Identified', value: String(insights.length) },
        { label: 'High Priority', value: String(insights.filter((i) => i.priority === 'High').length) },
        { label: 'Completed Revenue', value: formatCurrency(fin.completedRevenue) },
        { label: 'Total Expenses', value: formatCurrency(fin.totalExpenses) },
        { label: 'Est. Surplus', value: formatCurrency(fin.estimatedOperatingSurplus) },
        { label: 'Recommendation Rate', value: formatPercent(fb.recommendationRate) },
      ],
      tables: [
        {
          heading: 'Summary of Findings & Recommendations',
          columns: ['Category', 'Priority', 'Finding Summary', 'Recommended Action'],
          rows: insights.map((i) => [i.category, i.priority, i.title, i.recommendation]),
        },
      ],
      csvExport: {
        columns: ['Category', 'Priority', 'Finding Summary', 'Recommended Action'],
        rows: insights.map((i): CsvCellValue[] => [i.category, i.priority, i.title, i.recommendation]),
      },
      footnotes: [
        ...financialNotes,
        'All findings and recommendations are computed deterministically from the connected dataset without fabricated projections.',
      ],
    };
  }

  return {
    id: 'monthly-exec',
    title: 'Monthly Executive Report',
    subtitle: 'Integrated overview of BlueRidge operations, finances, and service quality',
    kpis: [
      { label: 'Completed Revenue', value: formatCurrency(fin.completedRevenue), note: `${fin.completedPaidRides} paid rides` },
      { label: 'Total Expenses', value: formatCurrency(fin.totalExpenses) },
      { label: 'Est. Operating Surplus', value: formatCurrency(fin.estimatedOperatingSurplus), note: 'Dataset-level estimate' },
      { label: 'Completion Rate', value: formatPercent(fin.completionRate), note: `${fin.completedRides} of ${fin.totalBookings}` },
      { label: 'Cancellation Rate', value: formatPercent(fin.cancellationRate), note: `Refunded: ${formatCurrency(fin.refundedAmount)}` },
      { label: 'Customer Rating', value: fb.count > 0 ? `${fb.averageRating.toFixed(2)} / 5` : '—', note: `${formatPercent(fb.recommendationRate)} recommend` },
    ],
    tables: [
      {
        heading: 'Monthly Trend Summary',
        columns: ['Month', 'Bookings', 'Completed', 'Revenue (USD)', 'Expenses (USD)', 'Est. Surplus'],
        rows: monthly.map((m) => [
          m.month,
          m.bookings,
          m.completed,
          formatCurrency(m.revenue),
          formatCurrency(m.expenses),
          formatCurrency(m.surplus),
        ]),
      },
      {
        heading: 'Revenue by Service Type',
        columns: ['Service Type', 'Paid Rides', 'Revenue (USD)', 'Share'],
        rows: serviceRev.map((s) => [s.name, s.completedPaid, formatCurrency(s.revenue), formatPercent(s.share)]),
      },
    ],
    csvExport: {
      columns: ['Month', 'Bookings', 'Completed', 'Revenue (USD)', 'Expenses (USD)', 'Est. Surplus (USD)'],
      rows: monthly.map((m): CsvCellValue[] => [
        m.month,
        m.bookings,
        m.completed,
        csvNumber(m.revenue, 2),
        csvNumber(m.expenses, 2),
        csvNumber(m.surplus, 2),
      ]),
    },
    footnotes: financialNotes,
  };
}
