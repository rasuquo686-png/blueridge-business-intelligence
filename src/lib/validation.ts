import type { BlueRidgeDataset } from '../types/blueridge';
import { toDateKey } from './format';

export interface QualityIssue {
  category:
    | 'Missing Identifier'
    | 'Duplicate Record'
    | 'Invalid Relationship'
    | 'Missing Value'
    | 'Invalid Numeric Value'
    | 'Inconsistent Date'
    | 'Unexpected Status';
  severity: 'Error' | 'Warning';
  worksheet: string;
  recordId: string;
  field: string;
  detail: string;
}

export interface DataQualityReport {
  totalIssues: number;
  errorCount: number;
  warningCount: number;
  checks: Array<{
    category: QualityIssue['category'];
    label: string;
    count: number;
    status: 'Pass' | 'Review';
  }>;
  issues: QualityIssue[];
}

const VALID_RIDE_STATUSES = new Set(['Completed', 'Cancelled', 'No-Show', 'Scheduled']);
const VALID_PAYMENT_STATUSES = new Set(['Paid', 'Refunded', 'Not Applicable', 'Pending', 'Unpaid']);

export function runDataQualityAudit(dataset: BlueRidgeDataset): DataQualityReport {
  const issues: QualityIssue[] = [];

  const checkUniqueIds = (
    worksheet: string,
    records: Array<{ id: string }>,
    idField: string
  ) => {
    const seen = new Set<string>();
    for (let i = 0; i < records.length; i += 1) {
      const id = records[i].id;
      if (!id) {
        issues.push({
          category: 'Missing Identifier',
          severity: 'Error',
          worksheet,
          recordId: `Row ${i + 1}`,
          field: idField,
          detail: `Missing primary identifier ${idField}.`,
        });
      } else if (seen.has(id)) {
        issues.push({
          category: 'Duplicate Record',
          severity: 'Error',
          worksheet,
          recordId: id,
          field: idField,
          detail: `Duplicate ${idField} detected (${id}).`,
        });
      } else {
        seen.add(id);
      }
    }
  };

  checkUniqueIds('Rides', dataset.rides.map((r) => ({ id: r.Ride_ID })), 'Ride_ID');
  checkUniqueIds('Customers', dataset.customers.map((c) => ({ id: c.Customer_ID })), 'Customer_ID');
  checkUniqueIds('Drivers', dataset.drivers.map((d) => ({ id: d.Driver_ID })), 'Driver_ID');
  checkUniqueIds('Expenses', dataset.expenses.map((e) => ({ id: e.Expense_ID })), 'Expense_ID');
  checkUniqueIds('Customer_Feedback', dataset.feedback.map((f) => ({ id: f.Feedback_ID })), 'Feedback_ID');

  const customerIds = new Set(dataset.customers.map((c) => c.Customer_ID).filter(Boolean));
  const driverIds = new Set(dataset.drivers.map((d) => d.Driver_ID).filter(Boolean));
  const rideMap = new Map(dataset.rides.map((r) => [r.Ride_ID, r]));

  for (const r of dataset.rides) {
    if (!r.Customer_ID || !customerIds.has(r.Customer_ID)) {
      issues.push({
        category: 'Invalid Relationship',
        severity: 'Error',
        worksheet: 'Rides',
        recordId: r.Ride_ID || 'Unknown',
        field: 'Customer_ID',
        detail: `Customer_ID "${r.Customer_ID || '(blank)'}" not found in Customers worksheet.`,
      });
    }
    if (!r.Driver_ID || !driverIds.has(r.Driver_ID)) {
      issues.push({
        category: 'Invalid Relationship',
        severity: 'Error',
        worksheet: 'Rides',
        recordId: r.Ride_ID || 'Unknown',
        field: 'Driver_ID',
        detail: `Driver_ID "${r.Driver_ID || '(blank)'}" not found in Drivers worksheet.`,
      });
    }

    if (!r.Service_Type || !r.Pickup_City || !r.Dropoff_City) {
      issues.push({
        category: 'Missing Value',
        severity: 'Warning',
        worksheet: 'Rides',
        recordId: r.Ride_ID || 'Unknown',
        field: 'Service_Type / Cities',
        detail: 'Missing service type, pickup city, or drop-off city.',
      });
    }

    if (r.Final_Fare_USD < 0 || r.Base_Fare_USD < 0 || r.Discount_USD < 0 || r.Distance_Miles < 0) {
      issues.push({
        category: 'Invalid Numeric Value',
        severity: 'Error',
        worksheet: 'Rides',
        recordId: r.Ride_ID || 'Unknown',
        field: 'Fare / Distance',
        detail: 'Negative numeric value found in fare or distance field.',
      });
    }

    const expectedFare = Number((r.Base_Fare_USD - r.Discount_USD).toFixed(2));
    if (Math.abs(expectedFare - r.Final_Fare_USD) > 0.05) {
      issues.push({
        category: 'Invalid Numeric Value',
        severity: 'Warning',
        worksheet: 'Rides',
        recordId: r.Ride_ID || 'Unknown',
        field: 'Final_Fare_USD',
        detail: `Final fare (${r.Final_Fare_USD.toFixed(2)}) differs from Base - Discount (${expectedFare.toFixed(2)}).`,
      });
    }

    const bDate = toDateKey(r.Booking_Date);
    const sDate = toDateKey(r.Service_Date);
    if (!bDate || !sDate) {
      issues.push({
        category: 'Inconsistent Date',
        severity: 'Error',
        worksheet: 'Rides',
        recordId: r.Ride_ID || 'Unknown',
        field: 'Booking_Date / Service_Date',
        detail: 'Missing or unparseable booking or service date.',
      });
    } else if (sDate < bDate) {
      issues.push({
        category: 'Inconsistent Date',
        severity: 'Warning',
        worksheet: 'Rides',
        recordId: r.Ride_ID || 'Unknown',
        field: 'Service_Date',
        detail: `Service date (${sDate}) precedes booking date (${bDate}).`,
      });
    }

    if (!VALID_RIDE_STATUSES.has(r.Ride_Status)) {
      issues.push({
        category: 'Unexpected Status',
        severity: 'Warning',
        worksheet: 'Rides',
        recordId: r.Ride_ID || 'Unknown',
        field: 'Ride_Status',
        detail: `Unexpected Ride_Status "${r.Ride_Status}".`,
      });
    }
    if (!VALID_PAYMENT_STATUSES.has(r.Payment_Status)) {
      issues.push({
        category: 'Unexpected Status',
        severity: 'Warning',
        worksheet: 'Rides',
        recordId: r.Ride_ID || 'Unknown',
        field: 'Payment_Status',
        detail: `Unexpected Payment_Status "${r.Payment_Status}".`,
      });
    }
  }

  for (const e of dataset.expenses) {
    if (e.Driver_ID && !driverIds.has(e.Driver_ID)) {
      issues.push({
        category: 'Invalid Relationship',
        severity: 'Warning',
        worksheet: 'Expenses',
        recordId: e.Expense_ID || 'Unknown',
        field: 'Driver_ID',
        detail: `Optional Driver_ID "${e.Driver_ID}" not found in Drivers.`,
      });
    }
    if (e.Related_Ride_ID && !rideMap.has(e.Related_Ride_ID)) {
      issues.push({
        category: 'Invalid Relationship',
        severity: 'Warning',
        worksheet: 'Expenses',
        recordId: e.Expense_ID || 'Unknown',
        field: 'Related_Ride_ID',
        detail: `Optional Related_Ride_ID "${e.Related_Ride_ID}" not found in Rides.`,
      });
    }
    if (e.Amount_USD <= 0) {
      issues.push({
        category: 'Invalid Numeric Value',
        severity: 'Error',
        worksheet: 'Expenses',
        recordId: e.Expense_ID || 'Unknown',
        field: 'Amount_USD',
        detail: `Non-positive expense amount (${e.Amount_USD}).`,
      });
    }
    if (!toDateKey(e.Expense_Date)) {
      issues.push({
        category: 'Inconsistent Date',
        severity: 'Error',
        worksheet: 'Expenses',
        recordId: e.Expense_ID || 'Unknown',
        field: 'Expense_Date',
        detail: 'Missing or invalid expense date.',
      });
    }
    if (!e.Expense_Category || !e.Vendor) {
      issues.push({
        category: 'Missing Value',
        severity: 'Warning',
        worksheet: 'Expenses',
        recordId: e.Expense_ID || 'Unknown',
        field: 'Category / Vendor',
        detail: 'Missing expense category or vendor.',
      });
    }
  }

  for (const f of dataset.feedback) {
    const ride = rideMap.get(f.Ride_ID);
    if (!f.Ride_ID || !ride) {
      issues.push({
        category: 'Invalid Relationship',
        severity: 'Error',
        worksheet: 'Customer_Feedback',
        recordId: f.Feedback_ID || 'Unknown',
        field: 'Ride_ID',
        detail: `Ride_ID "${f.Ride_ID || '(blank)'}" not found in Rides.`,
      });
    }
    if (!f.Customer_ID || !customerIds.has(f.Customer_ID)) {
      issues.push({
        category: 'Invalid Relationship',
        severity: 'Error',
        worksheet: 'Customer_Feedback',
        recordId: f.Feedback_ID || 'Unknown',
        field: 'Customer_ID',
        detail: `Customer_ID "${f.Customer_ID || '(blank)'}" not found in Customers.`,
      });
    }
    if (f.Rating < 1 || f.Rating > 5) {
      issues.push({
        category: 'Invalid Numeric Value',
        severity: 'Error',
        worksheet: 'Customer_Feedback',
        recordId: f.Feedback_ID || 'Unknown',
        field: 'Rating',
        detail: `Rating (${f.Rating}) falls outside the expected 1–5 scale.`,
      });
    }
    const fDate = toDateKey(f.Feedback_Date);
    if (!fDate) {
      issues.push({
        category: 'Inconsistent Date',
        severity: 'Error',
        worksheet: 'Customer_Feedback',
        recordId: f.Feedback_ID || 'Unknown',
        field: 'Feedback_Date',
        detail: 'Missing or invalid feedback date.',
      });
    } else if (ride) {
      const sDate = toDateKey(ride.Service_Date);
      if (sDate && fDate < sDate) {
        issues.push({
          category: 'Inconsistent Date',
          severity: 'Warning',
          worksheet: 'Customer_Feedback',
          recordId: f.Feedback_ID || 'Unknown',
          field: 'Feedback_Date',
          detail: `Feedback date (${fDate}) precedes ride service date (${sDate}).`,
        });
      }
    }
  }

  const categories: QualityIssue['category'][] = [
    'Missing Identifier',
    'Duplicate Record',
    'Invalid Relationship',
    'Missing Value',
    'Invalid Numeric Value',
    'Inconsistent Date',
    'Unexpected Status',
  ];

  const checks = categories.map((category) => {
    const count = issues.filter((i) => i.category === category).length;
    return {
      category,
      label: category,
      count,
      status: (count === 0 ? 'Pass' : 'Review') as 'Pass' | 'Review',
    };
  });

  return {
    totalIssues: issues.length,
    errorCount: issues.filter((i) => i.severity === 'Error').length,
    warningCount: issues.filter((i) => i.severity === 'Warning').length,
    checks,
    issues,
  };
}
