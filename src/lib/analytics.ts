import type {
  BlueRidgeApiResponse,
  BlueRidgeDataset,
  CustomerRecord,
  DriverRecord,
  ExpenseRecord,
  FeedbackRecord,
  RideRecord,
} from '../types/blueridge';
import { formatCurrency, formatPercent, safeNumber, safeString, toMonthKey } from './format';

export function normalizeDataset(api: BlueRidgeApiResponse): BlueRidgeDataset {
  const rides: RideRecord[] = (api.worksheets.Rides?.records ?? []).map((r) => ({
    Ride_ID: safeString(r.Ride_ID),
    Booking_Date: safeString(r.Booking_Date),
    Service_Date: safeString(r.Service_Date),
    Service_Time: safeString(r.Service_Time),
    Customer_ID: safeString(r.Customer_ID),
    Customer_Name: safeString(r.Customer_Name),
    Service_Type: safeString(r.Service_Type),
    Pickup_Location: safeString(r.Pickup_Location),
    Dropoff_Location: safeString(r.Dropoff_Location),
    Pickup_City: safeString(r.Pickup_City),
    Dropoff_City: safeString(r.Dropoff_City),
    Airport_Code: safeString(r.Airport_Code),
    County: safeString(r.County),
    Distance_Miles: safeNumber(r.Distance_Miles),
    Duration_Hours: safeNumber(r.Duration_Hours),
    Driver_ID: safeString(r.Driver_ID),
    Driver_Name: safeString(r.Driver_Name),
    Vehicle: safeString(r.Vehicle),
    Vehicle_Class: safeString(r.Vehicle_Class),
    Ride_Status: safeString(r.Ride_Status),
    Base_Fare_USD: safeNumber(r.Base_Fare_USD),
    Discount_USD: safeNumber(r.Discount_USD),
    Final_Fare_USD: safeNumber(r.Final_Fare_USD),
    Payment_Method: safeString(r.Payment_Method),
    Payment_Status: safeString(r.Payment_Status),
    Booking_Channel: safeString(r.Booking_Channel),
    Follow_Up_Sent: safeString(r.Follow_Up_Sent),
    Data_Classification: safeString(r.Data_Classification),
  }));

  const customers: CustomerRecord[] = (api.worksheets.Customers?.records ?? []).map((c) => ({
    Customer_ID: safeString(c.Customer_ID),
    Customer_Name: safeString(c.Customer_Name),
    Account_Type: safeString(c.Account_Type),
    Customer_Tier: safeString(c.Customer_Tier),
    Email: safeString(c.Email),
    Phone: safeString(c.Phone),
    Home_City: safeString(c.Home_City),
    Home_County: safeString(c.Home_County),
    Preferred_Airport: safeString(c.Preferred_Airport),
    Joined_Date: safeString(c.Joined_Date),
    Customer_Status: safeString(c.Customer_Status),
  }));

  const drivers: DriverRecord[] = (api.worksheets.Drivers?.records ?? []).map((d) => ({
    Driver_ID: safeString(d.Driver_ID),
    Driver_Name: safeString(d.Driver_Name),
    Driver_Email: safeString(d.Driver_Email),
    Driver_Phone: safeString(d.Driver_Phone),
    Home_Base: safeString(d.Home_Base),
    License_Tier: safeString(d.License_Tier),
    Vehicle_Assigned: safeString(d.Vehicle_Assigned),
    Hire_Date: safeString(d.Hire_Date),
    Driver_Status: safeString(d.Driver_Status),
  }));

  const expenses: ExpenseRecord[] = (api.worksheets.Expenses?.records ?? []).map((e) => ({
    Expense_ID: safeString(e.Expense_ID),
    Expense_Date: safeString(e.Expense_Date),
    Expense_Category: safeString(e.Expense_Category),
    Description: safeString(e.Description),
    Vendor: safeString(e.Vendor),
    Amount_USD: safeNumber(e.Amount_USD),
    Payment_Method: safeString(e.Payment_Method),
    Driver_ID: safeString(e.Driver_ID),
    Related_Ride_ID: safeString(e.Related_Ride_ID),
    Expense_Status: safeString(e.Expense_Status),
    Data_Classification: safeString(e.Data_Classification),
  }));

  const feedback: FeedbackRecord[] = (api.worksheets.Customer_Feedback?.records ?? []).map((f) => ({
    Feedback_ID: safeString(f.Feedback_ID),
    Ride_ID: safeString(f.Ride_ID),
    Customer_ID: safeString(f.Customer_ID),
    Feedback_Date: safeString(f.Feedback_Date),
    Rating: safeNumber(f.Rating),
    Review: safeString(f.Review),
    Would_Recommend: safeString(f.Would_Recommend),
    Feedback_Channel: safeString(f.Feedback_Channel),
    Data_Classification: safeString(f.Data_Classification),
  }));

  const worksheetHeaders: Record<string, string[]> = {};
  for (const [k, v] of Object.entries(api.worksheets)) {
    worksheetHeaders[k] = v.headers ?? [];
  }

  return {
    project: api.project,
    dataClassification: api.data_classification,
    lastUpdated: api.last_updated,
    fetchedAt: api.fetched_at,
    latencyMs: api.latency_ms,
    configSource: api.config_source,
    cached: api.cached,
    worksheetSummary: api.worksheet_summary,
    worksheetHeaders,
    startHereRows: api.worksheets.START_HERE?.records ?? [],
    rides,
    customers,
    drivers,
    expenses,
    feedback,
  };
}

export function isCompletedPaid(ride: RideRecord): boolean {
  return ride.Ride_Status === 'Completed' && ride.Payment_Status === 'Paid';
}

export function isRefundedCancellation(ride: RideRecord): boolean {
  return ride.Ride_Status === 'Cancelled' && ride.Payment_Status === 'Refunded';
}

export function isOutstandingCompleted(ride: RideRecord): boolean {
  return ride.Ride_Status === 'Completed' && ride.Payment_Status !== 'Paid';
}

export interface FinancialSummary {
  totalBookings: number;
  completedRides: number;
  completedPaidRides: number;
  cancelledRides: number;
  refundedCancellations: number;
  unrefundedCancellations: number;
  noShowRides: number;
  scheduledRides: number;
  completionRate: number;
  cancellationRate: number;
  noShowRate: number;
  completedRevenue: number;
  totalDiscountsOnCompletedPaid: number;
  grossBaseFareCompletedPaid: number;
  refundedAmount: number;
  cancelledUnrefundedValue: number;
  outstandingPaymentsValue: number;
  outstandingPaymentsCount: number;
  scheduledBookingValue: number;
  noShowBookingValue: number;
  totalExpenses: number;
  paidExpenses: number;
  pendingExpenses: number;
  estimatedOperatingSurplus: number;
  averageFareCompletedPaid: number;
}

export function calculateFinancialSummary(
  rides: RideRecord[],
  expenses: ExpenseRecord[]
): FinancialSummary {
  let completedRides = 0;
  let completedPaidRides = 0;
  let cancelledRides = 0;
  let refundedCancellations = 0;
  let unrefundedCancellations = 0;
  let noShowRides = 0;
  let scheduledRides = 0;

  let completedRevenue = 0;
  let totalDiscountsOnCompletedPaid = 0;
  let grossBaseFareCompletedPaid = 0;
  let refundedAmount = 0;
  let cancelledUnrefundedValue = 0;
  let outstandingPaymentsValue = 0;
  let outstandingPaymentsCount = 0;
  let scheduledBookingValue = 0;
  let noShowBookingValue = 0;

  for (const r of rides) {
    if (r.Ride_Status === 'Completed') {
      completedRides += 1;
      if (r.Payment_Status === 'Paid') {
        completedPaidRides += 1;
        completedRevenue += r.Final_Fare_USD;
        totalDiscountsOnCompletedPaid += r.Discount_USD;
        grossBaseFareCompletedPaid += r.Base_Fare_USD;
      } else {
        outstandingPaymentsCount += 1;
        outstandingPaymentsValue += r.Final_Fare_USD;
      }
    } else if (r.Ride_Status === 'Cancelled') {
      cancelledRides += 1;
      if (r.Payment_Status === 'Refunded') {
        refundedCancellations += 1;
        refundedAmount += r.Final_Fare_USD;
      } else {
        unrefundedCancellations += 1;
        cancelledUnrefundedValue += r.Final_Fare_USD;
      }
    } else if (r.Ride_Status === 'No-Show') {
      noShowRides += 1;
      noShowBookingValue += r.Final_Fare_USD;
    } else if (r.Ride_Status === 'Scheduled') {
      scheduledRides += 1;
      scheduledBookingValue += r.Final_Fare_USD;
    }
  }

  let totalExpenses = 0;
  let paidExpenses = 0;
  let pendingExpenses = 0;
  for (const e of expenses) {
    totalExpenses += e.Amount_USD;
    if (e.Expense_Status === 'Paid') {
      paidExpenses += e.Amount_USD;
    } else {
      pendingExpenses += e.Amount_USD;
    }
  }

  const totalBookings = rides.length;
  return {
    totalBookings,
    completedRides,
    completedPaidRides,
    cancelledRides,
    refundedCancellations,
    unrefundedCancellations,
    noShowRides,
    scheduledRides,
    completionRate: totalBookings > 0 ? (completedRides / totalBookings) * 100 : 0,
    cancellationRate: totalBookings > 0 ? (cancelledRides / totalBookings) * 100 : 0,
    noShowRate: totalBookings > 0 ? (noShowRides / totalBookings) * 100 : 0,
    completedRevenue,
    totalDiscountsOnCompletedPaid,
    grossBaseFareCompletedPaid,
    refundedAmount,
    cancelledUnrefundedValue,
    outstandingPaymentsValue,
    outstandingPaymentsCount,
    scheduledBookingValue,
    noShowBookingValue,
    totalExpenses,
    paidExpenses,
    pendingExpenses,
    estimatedOperatingSurplus: completedRevenue - totalExpenses,
    averageFareCompletedPaid: completedPaidRides > 0 ? completedRevenue / completedPaidRides : 0,
  };
}

export function calculateFeedbackMetrics(feedback: FeedbackRecord[]) {
  if (feedback.length === 0) {
    return {
      count: 0,
      averageRating: 0,
      recommendationRate: 0,
      recommendedCount: 0,
      notRecommendedCount: 0,
      distribution: [5, 4, 3, 2, 1].map((rating) => ({ rating, count: 0, share: 0 })),
    };
  }

  let sum = 0;
  let validRatingCount = 0;
  let recYes = 0;
  let recNo = 0;
  const dist = new Map<number, number>([
    [5, 0],
    [4, 0],
    [3, 0],
    [2, 0],
    [1, 0],
  ]);

  for (const f of feedback) {
    const r = Math.round(f.Rating);
    if (r >= 1 && r <= 5) {
      sum += f.Rating;
      validRatingCount += 1;
      dist.set(r, (dist.get(r) ?? 0) + 1);
    }
    if (f.Would_Recommend.toLowerCase() === 'yes') recYes += 1;
    else if (f.Would_Recommend.toLowerCase() === 'no') recNo += 1;
  }

  const recTotal = recYes + recNo;
  return {
    count: feedback.length,
    averageRating: validRatingCount > 0 ? sum / validRatingCount : 0,
    recommendationRate: recTotal > 0 ? (recYes / recTotal) * 100 : 0,
    recommendedCount: recYes,
    notRecommendedCount: recNo,
    distribution: [5, 4, 3, 2, 1].map((rating) => {
      const count = dist.get(rating) ?? 0;
      return {
        rating,
        count,
        share: validRatingCount > 0 ? (count / validRatingCount) * 100 : 0,
      };
    }),
  };
}

export interface MonthlyMetric {
  month: string;
  revenue: number;
  expenses: number;
  surplus: number;
  bookings: number;
  completed: number;
  cancelled: number;
  noShow: number;
  scheduled: number;
  refunded: number;
  feedbackCount: number;
  avgRating: number | null;
}

export function calculateMonthlyMetrics(
  rides: RideRecord[],
  expenses: ExpenseRecord[],
  feedback: FeedbackRecord[]
): MonthlyMetric[] {
  const map = new Map<
    string,
    {
      revenue: number;
      expenses: number;
      bookings: number;
      completed: number;
      cancelled: number;
      noShow: number;
      scheduled: number;
      refunded: number;
      feedbackSum: number;
      feedbackCount: number;
    }
  >();

  const ensure = (month: string) => {
    let entry = map.get(month);
    if (!entry) {
      entry = {
        revenue: 0,
        expenses: 0,
        bookings: 0,
        completed: 0,
        cancelled: 0,
        noShow: 0,
        scheduled: 0,
        refunded: 0,
        feedbackSum: 0,
        feedbackCount: 0,
      };
      map.set(month, entry);
    }
    return entry;
  };

  for (const r of rides) {
    const m = toMonthKey(r.Service_Date);
    if (!m) continue;
    const e = ensure(m);
    e.bookings += 1;
    if (r.Ride_Status === 'Completed') {
      e.completed += 1;
      if (r.Payment_Status === 'Paid') e.revenue += r.Final_Fare_USD;
    } else if (r.Ride_Status === 'Cancelled') {
      e.cancelled += 1;
      if (r.Payment_Status === 'Refunded') e.refunded += r.Final_Fare_USD;
    } else if (r.Ride_Status === 'No-Show') {
      e.noShow += 1;
    } else if (r.Ride_Status === 'Scheduled') {
      e.scheduled += 1;
    }
  }

  for (const ex of expenses) {
    const m = toMonthKey(ex.Expense_Date);
    if (!m) continue;
    ensure(m).expenses += ex.Amount_USD;
  }

  for (const f of feedback) {
    const m = toMonthKey(f.Feedback_Date);
    if (!m) continue;
    const e = ensure(m);
    if (f.Rating >= 1 && f.Rating <= 5) {
      e.feedbackSum += f.Rating;
      e.feedbackCount += 1;
    }
  }

  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, v]) => ({
      month,
      revenue: Number(v.revenue.toFixed(2)),
      expenses: Number(v.expenses.toFixed(2)),
      surplus: Number((v.revenue - v.expenses).toFixed(2)),
      bookings: v.bookings,
      completed: v.completed,
      cancelled: v.cancelled,
      noShow: v.noShow,
      scheduled: v.scheduled,
      refunded: Number(v.refunded.toFixed(2)),
      feedbackCount: v.feedbackCount,
      avgRating: v.feedbackCount > 0 ? Number((v.feedbackSum / v.feedbackCount).toFixed(2)) : null,
    }));
}

export function groupRevenueByField(
  rides: RideRecord[],
  getter: (r: RideRecord) => string
): Array<{ name: string; revenue: number; completedPaid: number; totalBookings: number; share: number }> {
  const map = new Map<string, { revenue: number; completedPaid: number; totalBookings: number }>();
  let totalRev = 0;

  for (const r of rides) {
    const key = getter(r) || 'Unspecified';
    const entry = map.get(key) ?? { revenue: 0, completedPaid: 0, totalBookings: 0 };
    entry.totalBookings += 1;
    if (isCompletedPaid(r)) {
      entry.revenue += r.Final_Fare_USD;
      entry.completedPaid += 1;
      totalRev += r.Final_Fare_USD;
    }
    map.set(key, entry);
  }

  return [...map.entries()]
    .map(([name, v]) => ({
      name,
      revenue: Number(v.revenue.toFixed(2)),
      completedPaid: v.completedPaid,
      totalBookings: v.totalBookings,
      share: totalRev > 0 ? (v.revenue / totalRev) * 100 : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);
}

export function groupExpensesByCategory(
  expenses: ExpenseRecord[]
): Array<{ name: string; amount: number; count: number; share: number }> {
  const map = new Map<string, { amount: number; count: number }>();
  let total = 0;
  for (const e of expenses) {
    const key = e.Expense_Category || 'Uncategorized';
    const entry = map.get(key) ?? { amount: 0, count: 0 };
    entry.amount += e.Amount_USD;
    entry.count += 1;
    total += e.Amount_USD;
    map.set(key, entry);
  }
  return [...map.entries()]
    .map(([name, v]) => ({
      name,
      amount: Number(v.amount.toFixed(2)),
      count: v.count,
      share: total > 0 ? (v.amount / total) * 100 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);
}

export interface CustomerAnalyticsRow extends CustomerRecord {
  totalBookings: number;
  completedRides: number;
  cancelledRides: number;
  noShowRides: number;
  scheduledRides: number;
  lifetimeRevenue: number;
  avgFare: number;
  avgRating: number | null;
  feedbackCount: number;
  isRepeat: boolean;
  lastServiceDate: string;
}

export function buildCustomerAnalytics(dataset: BlueRidgeDataset): CustomerAnalyticsRow[] {
  const ridesByCustomer = new Map<string, RideRecord[]>();
  for (const r of dataset.rides) {
    const list = ridesByCustomer.get(r.Customer_ID) ?? [];
    list.push(r);
    ridesByCustomer.set(r.Customer_ID, list);
  }

  const feedbackByCustomer = new Map<string, FeedbackRecord[]>();
  for (const f of dataset.feedback) {
    const list = feedbackByCustomer.get(f.Customer_ID) ?? [];
    list.push(f);
    feedbackByCustomer.set(f.Customer_ID, list);
  }

  return dataset.customers.map((c) => {
    const rides = ridesByCustomer.get(c.Customer_ID) ?? [];
    const fb = feedbackByCustomer.get(c.Customer_ID) ?? [];
    let completedRides = 0;
    let completedPaidCount = 0;
    let cancelledRides = 0;
    let noShowRides = 0;
    let scheduledRides = 0;
    let lifetimeRevenue = 0;
    let lastServiceDate = '';

    for (const r of rides) {
      if (r.Service_Date && r.Service_Date > lastServiceDate) {
        lastServiceDate = r.Service_Date;
      }
      if (r.Ride_Status === 'Completed') {
        completedRides += 1;
        if (r.Payment_Status === 'Paid') {
          completedPaidCount += 1;
          lifetimeRevenue += r.Final_Fare_USD;
        }
      } else if (r.Ride_Status === 'Cancelled') {
        cancelledRides += 1;
      } else if (r.Ride_Status === 'No-Show') {
        noShowRides += 1;
      } else if (r.Ride_Status === 'Scheduled') {
        scheduledRides += 1;
      }
    }

    const validRatings = fb.filter((f) => f.Rating >= 1 && f.Rating <= 5);
    const avgRating =
      validRatings.length > 0
        ? validRatings.reduce((s, f) => s + f.Rating, 0) / validRatings.length
        : null;

    return {
      ...c,
      totalBookings: rides.length,
      completedRides,
      cancelledRides,
      noShowRides,
      scheduledRides,
      lifetimeRevenue: Number(lifetimeRevenue.toFixed(2)),
      avgFare: completedPaidCount > 0 ? Number((lifetimeRevenue / completedPaidCount).toFixed(2)) : 0,
      avgRating: avgRating !== null ? Number(avgRating.toFixed(2)) : null,
      feedbackCount: fb.length,
      isRepeat: rides.length >= 2,
      lastServiceDate,
    };
  });
}

export interface DriverAnalyticsRow extends DriverRecord {
  totalAssignedRides: number;
  completedRides: number;
  completedPaidRides: number;
  cancelledRides: number;
  noShowRides: number;
  scheduledRides: number;
  completedRevenue: number;
  averageRideValue: number;
  totalDistanceMiles: number;
  totalDurationHours: number;
  completionRate: number;
  avgRating: number | null;
  feedbackCount: number;
  recommendationRate: number | null;
  linkedExpenses: number;
}

export function buildDriverAnalytics(dataset: BlueRidgeDataset): DriverAnalyticsRow[] {
  const ridesByDriver = new Map<string, RideRecord[]>();
  const rideToDriver = new Map<string, string>();
  for (const r of dataset.rides) {
    rideToDriver.set(r.Ride_ID, r.Driver_ID);
    const list = ridesByDriver.get(r.Driver_ID) ?? [];
    list.push(r);
    ridesByDriver.set(r.Driver_ID, list);
  }

  const fbByDriver = new Map<string, FeedbackRecord[]>();
  for (const f of dataset.feedback) {
    const driverId = rideToDriver.get(f.Ride_ID);
    if (!driverId) continue;
    const list = fbByDriver.get(driverId) ?? [];
    list.push(f);
    fbByDriver.set(driverId, list);
  }

  const expByDriver = new Map<string, number>();
  for (const ex of dataset.expenses) {
    if (!ex.Driver_ID) continue;
    expByDriver.set(ex.Driver_ID, (expByDriver.get(ex.Driver_ID) ?? 0) + ex.Amount_USD);
  }

  return dataset.drivers.map((d) => {
    const rides = ridesByDriver.get(d.Driver_ID) ?? [];
    const fb = fbByDriver.get(d.Driver_ID) ?? [];
    let completedRides = 0;
    let completedPaidRides = 0;
    let cancelledRides = 0;
    let noShowRides = 0;
    let scheduledRides = 0;
    let completedRevenue = 0;
    let totalDistanceMiles = 0;
    let totalDurationHours = 0;

    for (const r of rides) {
      if (r.Ride_Status === 'Completed') {
        completedRides += 1;
        totalDistanceMiles += r.Distance_Miles;
        totalDurationHours += r.Duration_Hours;
        if (r.Payment_Status === 'Paid') {
          completedPaidRides += 1;
          completedRevenue += r.Final_Fare_USD;
        }
      } else if (r.Ride_Status === 'Cancelled') {
        cancelledRides += 1;
      } else if (r.Ride_Status === 'No-Show') {
        noShowRides += 1;
      } else if (r.Ride_Status === 'Scheduled') {
        scheduledRides += 1;
      }
    }

    const validRatings = fb.filter((f) => f.Rating >= 1 && f.Rating <= 5);
    const avgRating =
      validRatings.length > 0
        ? validRatings.reduce((s, f) => s + f.Rating, 0) / validRatings.length
        : null;
    const recYes = fb.filter((f) => f.Would_Recommend.toLowerCase() === 'yes').length;
    const recNo = fb.filter((f) => f.Would_Recommend.toLowerCase() === 'no').length;
    const recTotal = recYes + recNo;

    return {
      ...d,
      totalAssignedRides: rides.length,
      completedRides,
      completedPaidRides,
      cancelledRides,
      noShowRides,
      scheduledRides,
      completedRevenue: Number(completedRevenue.toFixed(2)),
      averageRideValue:
        completedPaidRides > 0 ? Number((completedRevenue / completedPaidRides).toFixed(2)) : 0,
      totalDistanceMiles: Number(totalDistanceMiles.toFixed(1)),
      totalDurationHours: Number(totalDurationHours.toFixed(1)),
      completionRate: rides.length > 0 ? (completedRides / rides.length) * 100 : 0,
      avgRating: avgRating !== null ? Number(avgRating.toFixed(2)) : null,
      feedbackCount: fb.length,
      recommendationRate: recTotal > 0 ? Number(((recYes / recTotal) * 100).toFixed(1)) : null,
      linkedExpenses: Number((expByDriver.get(d.Driver_ID) ?? 0).toFixed(2)),
    };
  });
}

export interface DataInsight {
  id: string;
  category:
    | 'Revenue Opportunity'
    | 'Booking Trends'
    | 'Customer Retention'
    | 'Cancellation & No-Show'
    | 'Driver Operations'
    | 'Expense Management'
    | 'Customer Experience';
  priority: 'High' | 'Medium' | 'Monitor';
  title: string;
  finding: string;
  evidence: string;
  recommendation: string;
}

export function generateDataDrivenInsights(dataset: BlueRidgeDataset): DataInsight[] {
  const insights: DataInsight[] = [];
  const fin = calculateFinancialSummary(dataset.rides, dataset.expenses);
  const monthly = calculateMonthlyMetrics(dataset.rides, dataset.expenses, dataset.feedback);
  const serviceRev = groupRevenueByField(dataset.rides, (r) => r.Service_Type);
  const channelRev = groupRevenueByField(dataset.rides, (r) => r.Booking_Channel);
  const countyRev = groupRevenueByField(dataset.rides, (r) => r.County);
  const expenseCats = groupExpensesByCategory(dataset.expenses);
  const customers = buildCustomerAnalytics(dataset);
  const drivers = buildDriverAnalytics(dataset);
  const fbMetrics = calculateFeedbackMetrics(dataset.feedback);

  // 1. Revenue Opportunity: top service type
  if (serviceRev.length > 0) {
    const top = serviceRev[0];
    const bottom = serviceRev[serviceRev.length - 1];
    insights.push({
      id: 'rev-service-leader',
      category: 'Revenue Opportunity',
      priority: 'High',
      title: `${top.name} drives the largest share of completed revenue`,
      finding: `${top.name} generated ${formatCurrency(top.revenue)} across ${top.completedPaid} completed paid rides (${formatPercent(top.share)} of total completed revenue), while ${bottom.name} generated ${formatCurrency(bottom.revenue)} (${formatPercent(bottom.share)}).`,
      evidence: `${top.name} avg fare: ${formatCurrency(top.completedPaid > 0 ? top.revenue / top.completedPaid : 0)} · ${bottom.name}: ${bottom.completedPaid} completed paid rides`,
      recommendation: `Investigate whether capacity allocation or corporate packaging around ${top.name} could capture further value — without assuming additional capacity is required — and evaluate pricing or marketing visibility for ${bottom.name} before expanding fleet hours.`,
    });
  }

  // 2. Booking Trends: peak vs lowest month (excluding future scheduled-heavy months)
  const activeMonths = monthly.filter((m) => m.completed > 0);
  if (activeMonths.length >= 2) {
    const peak = [...activeMonths].sort((a, b) => b.revenue - a.revenue)[0];
    const trough = [...activeMonths].sort((a, b) => a.revenue - b.revenue)[0];
    insights.push({
      id: 'booking-seasonality',
      category: 'Booking Trends',
      priority: 'Medium',
      title: `Monthly completed revenue spans ${formatCurrency(trough.revenue)} to ${formatCurrency(peak.revenue)}`,
      finding: `${peak.month} recorded the highest completed paid revenue (${formatCurrency(peak.revenue)} from ${peak.completed} completed rides), whereas ${trough.month} recorded the lowest (${formatCurrency(trough.revenue)} from ${trough.completed} completed rides).`,
      evidence: `Peak vs trough delta: ${formatCurrency(peak.revenue - trough.revenue)} · Active service months: ${activeMonths.length}`,
      recommendation: `Align chauffeur scheduling and preventive vehicle maintenance windows with lower-demand months like ${trough.month} to protect availability during peak demand like ${peak.month}.`,
    });
  }

  // 3. Cancellation & No-Show Patterns
  const channelCancelMap = new Map<string, { total: number; lost: number; value: number }>();
  for (const r of dataset.rides) {
    const ch = r.Booking_Channel || 'Unspecified';
    const cur = channelCancelMap.get(ch) ?? { total: 0, lost: 0, value: 0 };
    cur.total += 1;
    if (r.Ride_Status === 'Cancelled' || r.Ride_Status === 'No-Show') {
      cur.lost += 1;
      cur.value += r.Final_Fare_USD;
    }
    channelCancelMap.set(ch, cur);
  }
  const worstChannel = [...channelCancelMap.entries()]
    .filter(([, v]) => v.total >= 20)
    .map(([name, v]) => ({ name, ...v, rate: (v.lost / v.total) * 100 }))
    .sort((a, b) => b.rate - a.rate)[0];

  if (worstChannel) {
    insights.push({
      id: 'cancel-noshow',
      category: 'Cancellation & No-Show',
      priority: fin.cancellationRate + fin.noShowRate >= 8 ? 'High' : 'Medium',
      title: `${fin.cancelledRides} cancellations and ${fin.noShowRides} no-shows total ${formatCurrency(fin.refundedAmount + fin.cancelledUnrefundedValue + fin.noShowBookingValue)} in non-realized booking value`,
      finding: `Combined cancellation (${formatPercent(fin.cancellationRate)}) and no-show (${formatPercent(fin.noShowRate)}) rate is ${formatPercent(fin.cancellationRate + fin.noShowRate)} across ${fin.totalBookings} bookings. Non-realized booking value combines refunded cancellations (${formatCurrency(fin.refundedAmount)} across ${fin.refundedCancellations} rides), non-refunded cancellations (${formatCurrency(fin.cancelledUnrefundedValue)}), and no-show booking values (${formatCurrency(fin.noShowBookingValue)}), and does not imply that the entire total represents cash lost. By channel, ${worstChannel.name} shows the highest combined cancellation and no-show rate at ${formatPercent(worstChannel.rate)} (${worstChannel.lost} of ${worstChannel.total} rides).`,
      evidence: `Non-realized booking value: ${formatCurrency(fin.refundedAmount + fin.cancelledUnrefundedValue + fin.noShowBookingValue)} · Refunded: ${formatCurrency(fin.refundedAmount)} · Cancelled (Not Refunded): ${formatCurrency(fin.cancelledUnrefundedValue)} · No-Show value: ${formatCurrency(fin.noShowBookingValue)}`,
      recommendation: `Introduce automated 24-hour and 2-hour confirmation reminders specifically prioritizing ${worstChannel.name} bookings, and review whether deposit policies should be evaluated outside the dataset.`,
    });
  }

  // 4. Customer Retention
  const activeCustomers = customers.filter((c) => c.Customer_Status === 'Active');
  const repeatCustomers = customers.filter((c) => c.isRepeat);
  const execTier = customers.filter((c) => c.Customer_Tier === 'Executive');
  const execRev = execTier.reduce((s, c) => s + c.lifetimeRevenue, 0);
  const execShare = fin.completedRevenue > 0 ? (execRev / fin.completedRevenue) * 100 : 0;
  insights.push({
    id: 'customer-retention',
    category: 'Customer Retention',
    priority: 'High',
    title: `${execTier.length} Executive-tier accounts generate ${formatPercent(execShare)} of completed revenue`,
    finding: `Repeat Booking Rate — customers with 2 or more bookings: ${formatPercent(customers.length > 0 ? (repeatCustomers.length / customers.length) * 100 : 0)} (${repeatCustomers.length} of ${customers.length} customers). This reflects repeat booking count within the dataset, not proof of long-term customer retention. Active customer records total ${activeCustomers.length}, while ${customers.length - activeCustomers.length} accounts are marked Inactive.`,
    evidence: `Repeat Booking Rate: ${formatPercent(customers.length > 0 ? (repeatCustomers.length / customers.length) * 100 : 0)} · Executive tier revenue: ${formatCurrency(execRev)} · Avg completed fare across fleet: ${formatCurrency(fin.averageFareCompletedPaid)}`,
    recommendation: `Monitor booking cadence for Executive and Preferred accounts to flag inactivity early, and target Inactive profiles with personalized re-engagement outreach.`,
  });

  // 5. Channel & Geographic concentration
  if (countyRev.length > 0 && channelRev.length > 0) {
    const topCounty = countyRev[0];
    const topChannel = channelRev[0];
    insights.push({
      id: 'geo-channel-focus',
      category: 'Revenue Opportunity',
      priority: 'Medium',
      title: `${topCounty.name} and ${topChannel.name} anchor market demand`,
      finding: `${topCounty.name} accounts for ${formatCurrency(topCounty.revenue)} (${formatPercent(topCounty.share)} of completed revenue), and ${topChannel.name} leads booking channels at ${formatCurrency(topChannel.revenue)} (${formatPercent(topChannel.share)}).`,
      evidence: `Counties served: ${countyRev.length} · Channels tracked: ${channelRev.length}`,
      recommendation: `Evaluate whether secondary California counties have unmet demand or lower chauffeur coverage, and benchmark customer acquisition cost for ${topChannel.name} against the other tracked booking channels.`,
    });
  }

  // 6. Driver Operations
  const activeDrivers = drivers.filter((d) => d.Driver_Status === 'Active');
  const ratedDrivers = drivers.filter((d) => d.avgRating !== null && d.feedbackCount >= 5);
  if (ratedDrivers.length >= 2) {
    const highestRated = [...ratedDrivers].sort((a, b) => (b.avgRating ?? 0) - (a.avgRating ?? 0))[0];
    const lowestRated = [...ratedDrivers].sort((a, b) => (a.avgRating ?? 0) - (b.avgRating ?? 0))[0];
    insights.push({
      id: 'driver-consistency',
      category: 'Driver Operations',
      priority: lowestRated.avgRating !== null && lowestRated.avgRating < 4.0 ? 'High' : 'Monitor',
      title: `Driver service ratings span ${lowestRated.avgRating?.toFixed(2)} to ${highestRated.avgRating?.toFixed(2)} across ${ratedDrivers.length} rated chauffeurs`,
      finding: `${activeDrivers.length} of ${drivers.length} drivers are Active (${drivers.length - activeDrivers.length} currently On Leave). Among drivers with 5+ feedback records, ${highestRated.Driver_Name} averages ${highestRated.avgRating?.toFixed(2)} (${highestRated.feedbackCount} reviews) compared to ${lowestRated.Driver_Name} at ${lowestRated.avgRating?.toFixed(2)} (${lowestRated.feedbackCount} reviews).`,
      evidence: `Fleet avg rating: ${fbMetrics.averageRating.toFixed(2)} / 5.00 · Note: Ratings reflect linked customer feedback only, not complete trip quality audits`,
      recommendation: `Review ride-level feedback comments linked to ${lowestRated.Driver_Name} to separate controllable service issues from pickup delays or traffic factors before taking coaching action.`,
    });
  }

  // 7. Expense Management
  if (expenseCats.length >= 2) {
    const topExp = expenseCats[0];
    const secondExp = expenseCats[1];
    const expenseRatio = fin.completedRevenue > 0 ? (fin.totalExpenses / fin.completedRevenue) * 100 : 0;
    insights.push({
      id: 'expense-ratio',
      category: 'Expense Management',
      priority: expenseRatio > 70 ? 'High' : 'Medium',
      title: `Top two expense categories represent ${formatPercent(topExp.share + secondExp.share)} of total spend`,
      finding: `Total recorded expenses are ${formatCurrency(fin.totalExpenses)} (${formatPercent(expenseRatio)} of completed paid revenue), leaving an estimated dataset-level operating surplus of ${formatCurrency(fin.estimatedOperatingSurplus)}. ${topExp.name} (${formatCurrency(topExp.amount)}, ${formatPercent(topExp.share)}) and ${secondExp.name} (${formatCurrency(secondExp.amount)}, ${formatPercent(secondExp.share)}) are the largest categories.`,
      evidence: `Pending expense records: ${formatCurrency(fin.pendingExpenses)} · Paid expense records: ${formatCurrency(fin.paidExpenses)}`,
      recommendation: `Track ${topExp.name} and ${secondExp.name} monthly against completed ride volume to identify vendor consolidation or route-efficiency savings.`,
    });
  }

  // 8. Customer Experience & Follow-up coverage
  const completedFollowUps = dataset.rides.filter((r) => r.Ride_Status === 'Completed');
  const followUpSentCount = completedFollowUps.filter((r) => r.Follow_Up_Sent === 'Yes').length;
  const followUpMissingCount = completedFollowUps.filter((r) => r.Follow_Up_Sent === 'No').length;
  const lowRatingCount = dataset.feedback.filter((f) => f.Rating <= 2).length;
  insights.push({
    id: 'cx-followup',
    category: 'Customer Experience',
    priority: followUpMissingCount > 0 || lowRatingCount > 15 ? 'High' : 'Monitor',
    title: `${formatPercent(fbMetrics.recommendationRate)} recommendation rate; ${followUpMissingCount} completed rides with no follow-up recorded`,
    finding: `Across ${fbMetrics.count} feedback submissions, average rating is ${fbMetrics.averageRating.toFixed(2)} / 5.00 and ${lowRatingCount} submissions rated 1 or 2 stars. Of ${completedFollowUps.length} completed rides, ${followUpSentCount} show Follow_Up_Sent = Yes and ${followUpMissingCount} show No (no follow-up recorded in the dataset, which does not confirm those customers were never contacted).`,
    evidence: `Feedback coverage: ${completedFollowUps.length > 0 ? formatPercent((fbMetrics.count / completedFollowUps.length) * 100) : '0.0%'} of completed rides · No follow-up recorded: ${followUpMissingCount}`,
    recommendation: `Investigate eligibility and follow-up status for the ${followUpMissingCount} completed rides with no follow-up recorded before dispatching messages to avoid duplicate outreach, and prioritize same-day review recovery on 1–2 star feedback.`,
  });

  return insights;
}

export function extractPeriodOptions(dataset: BlueRidgeDataset): Array<{ value: string; label: string }> {
  const months = new Set<string>();
  const quarters = new Set<string>();

  for (const r of dataset.rides) {
    const m = toMonthKey(r.Service_Date);
    if (m) {
      months.add(m);
      const [y, mo] = m.split('-').map(Number);
      const q = Math.ceil(mo / 3);
      quarters.add(`${y}-Q${q}`);
    }
  }
  for (const e of dataset.expenses) {
    const m = toMonthKey(e.Expense_Date);
    if (m) {
      months.add(m);
      const [y, mo] = m.split('-').map(Number);
      const q = Math.ceil(mo / 3);
      quarters.add(`${y}-Q${q}`);
    }
  }

  const options: Array<{ value: string; label: string }> = [
    { value: 'ALL', label: 'Full Dataset (All Months)' },
  ];

  for (const q of [...quarters].sort()) {
    options.push({ value: `Q:${q}`, label: q.replace('-', ' ') });
  }
  for (const m of [...months].sort()) {
    const [y, mo] = m.split('-').map(Number);
    const label = new Intl.DateTimeFormat('en-US', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(Date.UTC(y, mo - 1, 1)));
    options.push({ value: `M:${m}`, label });
  }

  return options;
}

export function matchesPeriod(dateStr: string, period: string): boolean {
  if (period === 'ALL') return true;
  const m = toMonthKey(dateStr);
  if (!m) return false;
  if (period.startsWith('M:')) {
    return m === period.slice(2);
  }
  if (period.startsWith('Q:')) {
    const [y, mo] = m.split('-').map(Number);
    const q = `${y}-Q${Math.ceil(mo / 3)}`;
    return q === period.slice(2);
  }
  return true;
}
