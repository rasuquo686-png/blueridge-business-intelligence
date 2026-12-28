/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import type {
  BlueRidgeApiResponse,
  BlueRidgeDataset,
  HealthCheckResponse,
  NavSection,
} from './types/blueridge';
import { extractPeriodOptions, matchesPeriod, normalizeDataset } from './lib/analytics';
import { PLATFORM_LOCATION, PLATFORM_NAME, formatDateTime } from './lib/format';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { PageSkeleton } from './components/ui';
import { ExecutiveOverview } from './components/sections/ExecutiveOverview';
import { RideManagement } from './components/sections/RideManagement';
import { FinancialAnalysis } from './components/sections/FinancialAnalysis';
import { CustomerIntelligence } from './components/sections/CustomerIntelligence';
import { DriverPerformance } from './components/sections/DriverPerformance';
import { CustomerExperience } from './components/sections/CustomerExperience';
import { BusinessInsights } from './components/sections/BusinessInsights';
import { ExecutiveReports } from './components/sections/ExecutiveReports';
import { DataManagement } from './components/sections/DataManagement';
import { AutomationOverview } from './components/sections/AutomationOverview';

const PERIOD_SCOPED_SECTIONS: NavSection[] = ['overview', 'financials', 'experience'];

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [dataset, setDataset] = useState<BlueRidgeDataset | null>(null);
  const [healthResult, setHealthResult] = useState<HealthCheckResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [period, setPeriod] = useState('ALL');

  const runHealthCheck = useCallback(async () => {
    setCheckingHealth(true);
    try {
      const response = await fetch('/api/health', { cache: 'no-store' });
      const json = (await response.json()) as HealthCheckResponse;
      setHealthResult(json);
      if (json.connected) {
        setConnected(true);
      } else if (!dataset) {
        setConnected(false);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach /api/health endpoint.';
      setHealthResult({
        success: false,
        connected: false,
        message: 'Health check request failed.',
        worksheets: [],
        missing_worksheets: [],
        checked_at: new Date().toISOString(),
        latency_ms: 0,
        config_source: 'default',
        error: msg,
      });
      setConnected(false);
    } finally {
      setCheckingHealth(false);
    }
  }, [dataset]);

  const loadData = useCallback(async (forceRefresh = false) => {
    if (forceRefresh) {
      setIsRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const response = await fetch(forceRefresh ? '/api/data?refresh=true' : '/api/data', {
        cache: 'no-store',
      });
      const json = (await response.json()) as BlueRidgeApiResponse & { error?: string };

      if (!response.ok || !json.success) {
        throw new Error(json.error || `Server responded with status ${response.status}.`);
      }

      const normalized = normalizeDataset(json);
      setDataset(normalized);
      setConnected(true);
      setError(null);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to retrieve records from the BlueRidge Google Sheets API.';
      setConnected(false);
      setError(message);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadData(false);
    void runHealthCheck();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleManualRefresh = () => {
    void loadData(true);
    void runHealthCheck();
  };

  const periodOptions = useMemo(
    () => (dataset ? extractPeriodOptions(dataset) : [{ value: 'ALL', label: 'Full Dataset' }]),
    [dataset]
  );

  const periodLabel = useMemo(
    () => periodOptions.find((o) => o.value === period)?.label ?? 'Full Dataset',
    [periodOptions, period]
  );

  const scopedRides = useMemo(
    () => (dataset ? dataset.rides.filter((r) => matchesPeriod(r.Service_Date, period)) : []),
    [dataset, period]
  );

  const scopedExpenses = useMemo(
    () => (dataset ? dataset.expenses.filter((e) => matchesPeriod(e.Expense_Date, period)) : []),
    [dataset, period]
  );

  const scopedFeedback = useMemo(
    () => (dataset ? dataset.feedback.filter((f) => matchesPeriod(f.Feedback_Date, period)) : []),
    [dataset, period]
  );

  const showPeriodFilter = Boolean(dataset) && PERIOD_SCOPED_SECTIONS.includes(activeSection);

  const renderContent = () => {
    if (activeSection === 'data') {
      return (
        <DataManagement
          dataset={dataset}
          connected={connected}
          error={error}
          healthResult={healthResult}
          checkingHealth={checkingHealth}
          isRefreshing={isRefreshing}
          onRunHealthCheck={() => void runHealthCheck()}
          onRefresh={handleManualRefresh}
        />
      );
    }

    if (loading && !dataset) {
      return <PageSkeleton />;
    }

    if (!dataset) {
      return (
        <div className="bg-white border border-rose-200 rounded-lg p-8 text-center max-w-2xl mx-auto mt-8">
          <div className="w-11 h-11 rounded-full bg-rose-50 text-rose-700 flex items-center justify-center mx-auto mb-3">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <h2 className="text-[17px] font-semibold text-navy-900">
            Unable to Connect to Google Sheets API
          </h2>
          <p className="text-[13px] text-slate-600 mt-2 leading-relaxed">
            {error || 'The BlueRidge read-only API endpoint could not be reached. No simulated or fallback metrics are being displayed.'}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center gap-2 px-4 py-2 text-[13px] font-medium text-white bg-navy-900 rounded-md hover:bg-navy-800 disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
              Retry Connection
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('data')}
              className="px-4 py-2 text-[13px] font-medium text-navy-900 border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
            >
              Open Data Management
            </button>
          </div>
        </div>
      );
    }

    switch (activeSection) {
      case 'overview':
        return (
          <ExecutiveOverview
            dataset={dataset}
            rides={scopedRides}
            expenses={scopedExpenses}
            feedback={scopedFeedback}
            periodLabel={periodLabel}
            onNavigate={setActiveSection}
          />
        );
      case 'rides':
        return <RideManagement dataset={dataset} />;
      case 'financials':
        return (
          <FinancialAnalysis
            rides={scopedRides}
            expenses={scopedExpenses}
            feedback={scopedFeedback}
            periodLabel={periodLabel}
          />
        );
      case 'customers':
        return <CustomerIntelligence dataset={dataset} />;
      case 'drivers':
        return <DriverPerformance dataset={dataset} />;
      case 'experience':
        return <CustomerExperience dataset={dataset} feedback={scopedFeedback} />;
      case 'insights':
        return <BusinessInsights dataset={dataset} />;
      case 'reports':
        return <ExecutiveReports dataset={dataset} />;
      case 'automation':
        return <AutomationOverview dataset={dataset} />;
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen flex bg-[#F6F8FB] text-slate-900 print-layout-shell">
      <Sidebar
        activeSection={activeSection}
        onSelect={setActiveSection}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        connected={connected}
        connecting={loading || isRefreshing}
      />

      <div className="flex-1 min-w-0 flex flex-col print-layout-shell">
        <Header
          activeSection={activeSection}
          lastRefreshedAt={dataset?.fetchedAt ?? null}
          connected={connected}
          isRefreshing={isRefreshing || loading}
          onRefresh={handleManualRefresh}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          period={period}
          periodOptions={periodOptions}
          onChangePeriod={setPeriod}
          showPeriodFilter={showPeriodFilter}
        />

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto print-layout-main">
          {error && dataset && (
            <div
              role="alert"
              className="mb-5 bg-rose-50 border border-rose-200 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-[12.5px] text-rose-800 no-print"
            >
              <div className="flex items-center gap-2 min-w-0">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  <strong>Refresh failed:</strong> {error} Showing last successful snapshot from{' '}
                  {formatDateTime(dataset.fetchedAt)}.
                </span>
              </div>
              <button
                type="button"
                onClick={handleManualRefresh}
                className="px-3 py-1 text-[12px] font-medium bg-white border border-rose-300 rounded-md hover:bg-rose-100 cursor-pointer shrink-0"
              >
                Retry
              </button>
            </div>
          )}

          {renderContent()}
        </main>

        <footer className="px-4 sm:px-6 lg:px-8 py-4 border-t border-slate-200 bg-white text-[11.5px] text-slate-500 flex flex-wrap items-center justify-between gap-2 no-print">
          <span className="font-medium text-navy-900">{PLATFORM_NAME}</span>
          <span className="font-medium text-gold-600">{PLATFORM_LOCATION}</span>
        </footer>
      </div>
    </div>
  );
}
