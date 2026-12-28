export interface RideRecord {
  Ride_ID: string;
  Booking_Date: string;
  Service_Date: string;
  Service_Time: string;
  Customer_ID: string;
  Customer_Name: string;
  Service_Type: string;
  Pickup_Location: string;
  Dropoff_Location: string;
  Pickup_City: string;
  Dropoff_City: string;
  Airport_Code: string;
  County: string;
  Distance_Miles: number;
  Duration_Hours: number;
  Driver_ID: string;
  Driver_Name: string;
  Vehicle: string;
  Vehicle_Class: string;
  Ride_Status: string;
  Base_Fare_USD: number;
  Discount_USD: number;
  Final_Fare_USD: number;
  Payment_Method: string;
  Payment_Status: string;
  Booking_Channel: string;
  Follow_Up_Sent: string;
  Data_Classification: string;
}

export interface CustomerRecord {
  Customer_ID: string;
  Customer_Name: string;
  Account_Type: string;
  Customer_Tier: string;
  Email: string;
  Phone: string;
  Home_City: string;
  Home_County: string;
  Preferred_Airport: string;
  Joined_Date: string;
  Customer_Status: string;
}

export interface DriverRecord {
  Driver_ID: string;
  Driver_Name: string;
  Driver_Email: string;
  Driver_Phone: string;
  Home_Base: string;
  License_Tier: string;
  Vehicle_Assigned: string;
  Hire_Date: string;
  Driver_Status: string;
}

export interface ExpenseRecord {
  Expense_ID: string;
  Expense_Date: string;
  Expense_Category: string;
  Description: string;
  Vendor: string;
  Amount_USD: number;
  Payment_Method: string;
  Driver_ID: string;
  Related_Ride_ID: string;
  Expense_Status: string;
  Data_Classification: string;
}

export interface FeedbackRecord {
  Feedback_ID: string;
  Ride_ID: string;
  Customer_ID: string;
  Feedback_Date: string;
  Rating: number;
  Review: string;
  Would_Recommend: string;
  Feedback_Channel: string;
  Data_Classification: string;
}

export interface WorksheetSummary {
  name: string;
  api_record_count: number;
  actual_record_count: number;
  header_count: number;
  count_matches: boolean;
}

export interface HealthCheckResponse {
  success: boolean;
  connected: boolean;
  message: string;
  worksheets: string[];
  missing_worksheets: string[];
  checked_at: string;
  latency_ms: number;
  config_source: 'environment' | 'default';
  error?: string;
}

export interface BlueRidgeApiResponse {
  success: boolean;
  project: string;
  data_classification: string;
  last_updated: string;
  fetched_at: string;
  latency_ms: number;
  config_source: 'environment' | 'default';
  cached: boolean;
  worksheets: Record<
    string,
    {
      headers: string[];
      records: Record<string, unknown>[];
      record_count: number;
    }
  >;
  worksheet_summary: WorksheetSummary[];
}

export interface BlueRidgeDataset {
  project: string;
  dataClassification: string;
  lastUpdated: string;
  fetchedAt: string;
  latencyMs: number;
  configSource: 'environment' | 'default';
  cached: boolean;
  worksheetSummary: WorksheetSummary[];
  worksheetHeaders: Record<string, string[]>;
  startHereRows: Array<Record<string, unknown>>;
  rides: RideRecord[];
  customers: CustomerRecord[];
  drivers: DriverRecord[];
  expenses: ExpenseRecord[];
  feedback: FeedbackRecord[];
}

export type NavSection =
  | 'overview'
  | 'rides'
  | 'financials'
  | 'customers'
  | 'drivers'
  | 'experience'
  | 'insights'
  | 'reports'
  | 'data'
  | 'automation';
