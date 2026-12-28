import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { fetchSheetsData, fetchSheetsHealth } from './server/sheetsService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  app.get('/api/health', async (_req, res) => {
    const result = await fetchSheetsHealth();
    res.setHeader('Cache-Control', 'no-store');
    res.status(result.connected ? 200 : 503).json(result);
  });

  app.get('/api/data', async (req, res) => {
    try {
      const forceRefresh = req.query.refresh === 'true' || req.query.refresh === '1';
      const data = await fetchSheetsData({ forceRefresh });
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(data);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to load data from the Google Sheets API.';
      res.setHeader('Cache-Control', 'no-store');
      res.status(502).json({
        success: false,
        error: message,
        checked_at: new Date().toISOString(),
      });
    }
  });

  app.all('/api/*', (_req, res) => {
    res.status(404).json({ success: false, error: 'API endpoint not found.' });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath, { index: false }));
      app.get('*', (_req, res) => {
        res.sendFile(path.resolve(distPath, 'index.html'));
      });
    } else {
      app.get('*', (_req, res) => {
        res.status(500).send('Production build not found. Run npm run build first.');
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BlueRidge BI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start BlueRidge BI server:', err);
  process.exit(1);
});
