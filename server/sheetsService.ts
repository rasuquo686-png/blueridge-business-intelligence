export const REQUIRED_WORKSHEETS = [
  'START_HERE',
  'Rides',
  'Customers',
  'Drivers',
  'Expenses',
  'Customer_Feedback',
] as const;

const DEFAULT_APPS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbxRXwGkRXF0cPd0D2C3bFCI_u6W3okEMaw3kFMvvUkilDDimuD_crJB-OPOXw3FA3kzhw/exec';

const REQUEST_TIMEOUT_MS = 18000;
const CACHE_TTL_MS = 30000;

export interface WorksheetPayload {
  headers: string[];
  records: Record<string, unknown>[];
  record_count: number;
}

export interface HealthResult {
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

export interface DataResult {
  success: boolean;
  project: string;
  data_classification: string;
  last_updated: string;
  fetched_at: string;
  latency_ms: number;
  config_source: 'environment' | 'default';
  cached: boolean;
  worksheets: Record<string, WorksheetPayload>;
  worksheet_summary: Array<{
    name: string;
    api_record_count: number;
    actual_record_count: number;
    header_count: number;
    count_matches: boolean;
  }>;
}

let cachedData: { expiresAt: number; payload: DataResult } | null = null;

function resolveAppsScriptUrl(): { url: URL; source: 'environment' | 'default' } {
  const envUrl = process.env.APPS_SCRIPT_URL?.trim();
  const raw = envUrl && envUrl.length > 0 ? envUrl : DEFAULT_APPS_SCRIPT_URL;
  const source: 'environment' | 'default' = envUrl && envUrl.length > 0 ? 'environment' : 'default';

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error('APPS_SCRIPT_URL is not a valid URL.');
  }

  if (parsed.protocol !== 'https:') {
    throw new Error('APPS_SCRIPT_URL must use HTTPS.');
  }

  const allowedHosts = new Set(['script.google.com', 'script.googleusercontent.com']);
  if (!allowedHosts.has(parsed.hostname)) {
    throw new Error('APPS_SCRIPT_URL must point to an approved Google Apps Script host.');
  }

  if (parsed.hostname === 'script.google.com' && !parsed.pathname.startsWith('/macros/s/')) {
    throw new Error('APPS_SCRIPT_URL must reference a deployed Google Apps Script web app endpoint.');
  }

  return { url: parsed, source };
}

async function fetchJsonWithTimeout(targetUrl: string): Promise<{ json: unknown; latencyMs: number }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const startedAt = Date.now();

  try {
    const response = await fetch(targetUrl, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      redirect: 'follow',
      signal: controller.signal,
    });

    const latencyMs = Date.now() - startedAt;

    if (!response.ok) {
      throw new Error(`Google Sheets API responded with HTTP ${response.status}.`);
    }

    const text = await response.text();
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      throw new Error('Google Sheets API returned a non-JSON response. Verify the Apps Script deployment permissions.');
    }

    return { json, latencyMs };
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('Connection to the Google Sheets API timed out. Please retry.');
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchSheetsHealth(): Promise<HealthResult> {
  const checkedAt = new Date().toISOString();
  try {
    const { url, source } = resolveAppsScriptUrl();
    url.searchParams.set('action', 'health');

    const { json, latencyMs } = await fetchJsonWithTimeout(url.toString());
    if (!json || typeof json !== 'object') {
      throw new Error('Invalid health-check response structure.');
    }

    const record = json as Record<string, unknown>;
    const worksheets = Array.isArray(record.worksheets)
      ? record.worksheets.filter((w): w is string => typeof w === 'string')
      : [];
    const missingWorksheets = REQUIRED_WORKSHEETS.filter((req) => !worksheets.includes(req));
    const apiSuccess = Boolean(record.success);

    return {
      success: apiSuccess && missingWorksheets.length === 0,
      connected: apiSuccess,
      message:
        typeof record.message === 'string' && record.message.trim().length > 0
          ? record.message
          : apiSuccess
            ? 'BlueRidge Google Sheets API is reachable.'
            : 'API responded without success confirmation.',
      worksheets,
      missing_worksheets: missingWorksheets,
      checked_at: checkedAt,
      latency_ms: latencyMs,
      config_source: source,
      error:
        missingWorksheets.length > 0
          ? `Missing expected worksheets: ${missingWorksheets.join(', ')}`
          : undefined,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to reach Google Sheets API.';
    const source: 'environment' | 'default' =
      process.env.APPS_SCRIPT_URL?.trim() ? 'environment' : 'default';
    return {
      success: false,
      connected: false,
      message: 'Connection to the Google Sheets API failed.',
      worksheets: [],
      missing_worksheets: [...REQUIRED_WORKSHEETS],
      checked_at: checkedAt,
      latency_ms: 0,
      config_source: source,
      error: message,
    };
  }
}

export async function fetchSheetsData(options?: { forceRefresh?: boolean }): Promise<DataResult> {
  const forceRefresh = Boolean(options?.forceRefresh);
  if (!forceRefresh && cachedData && cachedData.expiresAt > Date.now()) {
    return { ...cachedData.payload, cached: true };
  }

  const { url, source } = resolveAppsScriptUrl();
  url.searchParams.set('action', 'data');

  const { json, latencyMs } = await fetchJsonWithTimeout(url.toString());
  if (!json || typeof json !== 'object') {
    throw new Error('Invalid dataset response from Google Sheets API.');
  }

  const raw = json as Record<string, unknown>;
  if (raw.success !== true) {
    throw new Error(
      typeof raw.message === 'string' ? raw.message : 'Google Sheets API reported an unsuccessful response.'
    );
  }

  if (!raw.worksheets || typeof raw.worksheets !== 'object') {
    throw new Error('Google Sheets API response is missing the worksheets object.');
  }

  const rawWorksheets = raw.worksheets as Record<string, unknown>;
  const worksheets: Record<string, WorksheetPayload> = {};
  const worksheetSummary: DataResult['worksheet_summary'] = [];

  for (const name of REQUIRED_WORKSHEETS) {
    const sheet = rawWorksheets[name];
    if (!sheet || typeof sheet !== 'object') {
      throw new Error(`Required worksheet "${name}" is missing from the API response.`);
    }

    const s = sheet as Record<string, unknown>;
    const headers = Array.isArray(s.headers)
      ? s.headers.map((h) => String(h ?? ''))
      : [];
    const records = Array.isArray(s.records)
      ? s.records.filter((r): r is Record<string, unknown> => Boolean(r) && typeof r === 'object')
      : [];
    const apiRecordCount = typeof s.record_count === 'number' ? s.record_count : records.length;

    worksheets[name] = {
      headers,
      records,
      record_count: apiRecordCount,
    };

    worksheetSummary.push({
      name,
      api_record_count: apiRecordCount,
      actual_record_count: records.length,
      header_count: headers.length,
      count_matches: apiRecordCount === records.length,
    });
  }

  const payload: DataResult = {
    success: true,
    project:
      typeof raw.project === 'string' && raw.project.trim().length > 0
        ? raw.project
        : 'BlueRidge Business Intelligence Platform',
    data_classification:
      typeof raw.data_classification === 'string' && raw.data_classification.trim().length > 0
        ? raw.data_classification
        : 'SIMULATED',
    last_updated:
      typeof raw.last_updated === 'string' && raw.last_updated.trim().length > 0
        ? raw.last_updated
        : new Date().toISOString(),
    fetched_at: new Date().toISOString(),
    latency_ms: latencyMs,
    config_source: source,
    cached: false,
    worksheets,
    worksheet_summary: worksheetSummary,
  };

  cachedData = {
    expiresAt: Date.now() + CACHE_TTL_MS,
    payload,
  };

  return payload;
}
