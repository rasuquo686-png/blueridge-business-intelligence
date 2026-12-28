import { fetchSheetsHealth } from '../server/sheetsService.ts';

interface ApiRequest {
  method?: string;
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

  const result = await fetchSheetsHealth();
  res.status(result.connected ? 200 : 503).json(result);
}
