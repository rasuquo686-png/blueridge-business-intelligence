// server.ts
import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

// server/sheetsService.ts
var REQUIRED_WORKSHEETS = [
  "START_HERE",
  "Rides",
  "Customers",
  "Drivers",
  "Expenses",
  "Customer_Feedback"
];
var DEFAULT_APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbxRXwGkRXF0cPd0D2C3bFCI_u6W3okEMaw3kFMvvUkilDDimuD_crJB-OPOXw3FA3kzhw/exec";
var REQUEST_TIMEOUT_MS = 18e3;
var CACHE_TTL_MS = 3e4;
var cachedData = null;
function resolveAppsScriptUrl() {
  const envUrl = process.env.APPS_SCRIPT_URL?.trim();
  const raw = envUrl && envUrl.length > 0 ? envUrl : DEFAULT_APPS_SCRIPT_URL;
  const source = envUrl && envUrl.length > 0 ? "environment" : "default";
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error("APPS_SCRIPT_URL is not a valid URL.");
  }
  if (parsed.protocol !== "https:") {
    throw new Error("APPS_SCRIPT_URL must use HTTPS.");
  }
  const allowedHosts = /* @__PURE__ */ new Set(["script.google.com", "script.googleusercontent.com"]);
  if (!allowedHosts.has(parsed.hostname)) {
    throw new Error("APPS_SCRIPT_URL must point to an approved Google Apps Script host.");
  }
  if (parsed.hostname === "script.google.com" && !parsed.pathname.startsWith("/macros/s/")) {
    throw new Error("APPS_SCRIPT_URL must reference a deployed Google Apps Script web app endpoint.");
  }
  return { url: parsed, source };
}
async function fetchJsonWithTimeout(targetUrl) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const startedAt = Date.now();
  try {
    const response = await fetch(targetUrl, {
      method: "GET",
      headers: {
        Accept: "application/json"
      },
      redirect: "follow",
      signal: controller.signal
    });
    const latencyMs = Date.now() - startedAt;
    if (!response.ok) {
      throw new Error(`Google Sheets API responded with HTTP ${response.status}.`);
    }
    const text = await response.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      throw new Error("Google Sheets API returned a non-JSON response. Verify the Apps Script deployment permissions.");
    }
    return { json, latencyMs };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("Connection to the Google Sheets API timed out. Please retry.");
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
async function fetchSheetsHealth() {
  const checkedAt = (/* @__PURE__ */ new Date()).toISOString();
  try {
    const { url, source } = resolveAppsScriptUrl();
    url.searchParams.set("action", "health");
    const { json, latencyMs } = await fetchJsonWithTimeout(url.toString());
    if (!json || typeof json !== "object") {
      throw new Error("Invalid health-check response structure.");
    }
    const record = json;
    const worksheets = Array.isArray(record.worksheets) ? record.worksheets.filter((w) => typeof w === "string") : [];
    const missingWorksheets = REQUIRED_WORKSHEETS.filter((req) => !worksheets.includes(req));
    const apiSuccess = Boolean(record.success);
    return {
      success: apiSuccess && missingWorksheets.length === 0,
      connected: apiSuccess,
      message: typeof record.message === "string" && record.message.trim().length > 0 ? record.message : apiSuccess ? "BlueRidge Google Sheets API is reachable." : "API responded without success confirmation.",
      worksheets,
      missing_worksheets: missingWorksheets,
      checked_at: checkedAt,
      latency_ms: latencyMs,
      config_source: source,
      error: missingWorksheets.length > 0 ? `Missing expected worksheets: ${missingWorksheets.join(", ")}` : void 0
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to reach Google Sheets API.";
    const source = process.env.APPS_SCRIPT_URL?.trim() ? "environment" : "default";
    return {
      success: false,
      connected: false,
      message: "Connection to the Google Sheets API failed.",
      worksheets: [],
      missing_worksheets: [...REQUIRED_WORKSHEETS],
      checked_at: checkedAt,
      latency_ms: 0,
      config_source: source,
      error: message
    };
  }
}
async function fetchSheetsData(options) {
  const forceRefresh = Boolean(options?.forceRefresh);
  if (!forceRefresh && cachedData && cachedData.expiresAt > Date.now()) {
    return { ...cachedData.payload, cached: true };
  }
  const { url, source } = resolveAppsScriptUrl();
  url.searchParams.set("action", "data");
  const { json, latencyMs } = await fetchJsonWithTimeout(url.toString());
  if (!json || typeof json !== "object") {
    throw new Error("Invalid dataset response from Google Sheets API.");
  }
  const raw = json;
  if (raw.success !== true) {
    throw new Error(
      typeof raw.message === "string" ? raw.message : "Google Sheets API reported an unsuccessful response."
    );
  }
  if (!raw.worksheets || typeof raw.worksheets !== "object") {
    throw new Error("Google Sheets API response is missing the worksheets object.");
  }
  const rawWorksheets = raw.worksheets;
  const worksheets = {};
  const worksheetSummary = [];
  for (const name of REQUIRED_WORKSHEETS) {
    const sheet = rawWorksheets[name];
    if (!sheet || typeof sheet !== "object") {
      throw new Error(`Required worksheet "${name}" is missing from the API response.`);
    }
    const s = sheet;
    const headers = Array.isArray(s.headers) ? s.headers.map((h) => String(h ?? "")) : [];
    const records = Array.isArray(s.records) ? s.records.filter((r) => Boolean(r) && typeof r === "object") : [];
    const apiRecordCount = typeof s.record_count === "number" ? s.record_count : records.length;
    worksheets[name] = {
      headers,
      records,
      record_count: apiRecordCount
    };
    worksheetSummary.push({
      name,
      api_record_count: apiRecordCount,
      actual_record_count: records.length,
      header_count: headers.length,
      count_matches: apiRecordCount === records.length
    });
  }
  const payload = {
    success: true,
    project: typeof raw.project === "string" && raw.project.trim().length > 0 ? raw.project : "BlueRidge Business Intelligence Platform",
    data_classification: typeof raw.data_classification === "string" && raw.data_classification.trim().length > 0 ? raw.data_classification : "SIMULATED",
    last_updated: typeof raw.last_updated === "string" && raw.last_updated.trim().length > 0 ? raw.last_updated : (/* @__PURE__ */ new Date()).toISOString(),
    fetched_at: (/* @__PURE__ */ new Date()).toISOString(),
    latency_ms: latencyMs,
    config_source: source,
    cached: false,
    worksheets,
    worksheet_summary: worksheetSummary
  };
  cachedData = {
    expiresAt: Date.now() + CACHE_TTL_MS,
    payload
  };
  return payload;
}

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var PORT = Number(process.env.PORT) || 3e3;
var isProduction = process.env.NODE_ENV === "production";
async function startServer() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    next();
  });
  app.get("/api/health", async (_req, res) => {
    const result = await fetchSheetsHealth();
    res.setHeader("Cache-Control", "no-store");
    res.status(result.connected ? 200 : 503).json(result);
  });
  app.get("/api/data", async (req, res) => {
    try {
      const forceRefresh = req.query.refresh === "true" || req.query.refresh === "1";
      const data = await fetchSheetsData({ forceRefresh });
      res.setHeader("Cache-Control", "no-store");
      res.status(200).json(data);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load data from the Google Sheets API.";
      res.setHeader("Cache-Control", "no-store");
      res.status(502).json({
        success: false,
        error: message,
        checked_at: (/* @__PURE__ */ new Date()).toISOString()
      });
    }
  });
  app.all("/api/*", (_req, res) => {
    res.status(404).json({ success: false, error: "API endpoint not found." });
  });
  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath, { index: false }));
      app.get("*", (_req, res) => {
        res.sendFile(path.resolve(distPath, "index.html"));
      });
    } else {
      app.get("*", (_req, res) => {
        res.status(500).send("Production build not found. Run npm run build first.");
      });
    }
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`BlueRidge BI server listening on http://localhost:${PORT}`);
  });
}
startServer().catch((err) => {
  console.error("Failed to start BlueRidge BI server:", err);
  process.exit(1);
});
