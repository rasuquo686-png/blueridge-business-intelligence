import { fetchSheetsData } from '../server/sheetsService.ts';

interface ApiRequest {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
}

interface ApiResponse {
  setHeader(name: string, value: string): void;
  status(code: number): { json(body: unknown): void };
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method && req.method !== 'GET') {
    res.status(405).json({ success: false, error: 'Method not allowed. This API is read-only.' });
    return;
  }

  try {
    const refreshParam = req.query?.refresh;
    const forceRefresh =
      refreshParam === 'true' ||
      refreshParam === '1' ||
      (Array.isArray(refreshParam) && (refreshParam[0] === 'true' || refreshParam[0] === '1'));

    const data = await fetchSheetsData({ forceRefresh });
    res.status(200).json(data);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unable to load data from the Google Sheets API.';
    res.status(502).json({
      success: false,
      error: message,
      checked_at: new Date().toISOString(),
    });
  }
}
