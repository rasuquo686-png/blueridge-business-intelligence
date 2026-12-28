import React from 'react';
import { Menu, RefreshCw } from 'lucide-react';
import type { NavSection } from '../types/blueridge';
import { PLATFORM_LOCATION, PLATFORM_NAME, formatDateTime } from '../lib/format';
import { NAV_ITEMS } from './Sidebar';

interface HeaderProps {
  activeSection: NavSection;
  lastRefreshedAt: string | null;
  connected: boolean;
  isRefreshing: boolean;
  onRefresh: () => void;
  onOpenMobileMenu: () => void;
  period: string;
  periodOptions: Array<{ value: string; label: string }>;
  onChangePeriod: (period: string) => void;
  showPeriodFilter: boolean;
}

export function Header({
  activeSection,
  lastRefreshedAt,
  connected,
  isRefreshing,
  onRefresh,
  onOpenMobileMenu,
  period,
  periodOptions,
  onChangePeriod,
  showPeriodFilter,
}: HeaderProps) {
  const activeItem = NAV_ITEMS.find((item) => item.id === activeSection);

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 sm:px-6 lg:px-8 py-3 no-print">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="lg:hidden p-2 -ml-2 rounded-md text-navy-900 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-[16px] sm:text-[18px] font-semibold text-navy-900 truncate leading-tight">
              {activeItem?.label ?? 'BlueRidge'}
            </h1>
            <div className="hidden sm:flex items-center gap-2 text-[11.5px] text-slate-500 mt-0.5 truncate">
              <span className="font-medium text-gold-600">{PLATFORM_NAME}</span>
              <span aria-hidden="true">·</span>
              <span>{PLATFORM_LOCATION}</span>
              <span aria-hidden="true">·</span>
              <span className={connected ? 'text-emerald-700' : 'text-rose-700'}>
                {connected ? 'Connected' : 'Disconnected'}
              </span>
              {lastRefreshedAt && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">Updated {formatDateTime(lastRefreshedAt)}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {showPeriodFilter && periodOptions.length > 1 && (
            <select
              aria-label="Filter reporting period"
              value={period}
              onChange={(e) => onChangePeriod(e.target.value)}
              className="hidden md:block text-[12.5px] font-medium text-navy-900 bg-slate-50 border border-slate-200 rounded-md px-3 py-2 cursor-pointer hover:border-slate-300"
            >
              {periodOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-[12.5px] font-medium text-white bg-navy-900 rounded-md hover:bg-navy-800 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{isRefreshing ? 'Refreshing…' : 'Refresh Data'}</span>
          </button>
        </div>
      </div>

      {showPeriodFilter && periodOptions.length > 1 && (
        <div className="mt-2.5 md:hidden flex items-center justify-between gap-2">
          <span className="text-[10.5px] font-medium text-gold-600 truncate">
            {PLATFORM_LOCATION}
          </span>
          <select
            aria-label="Filter reporting period"
            value={period}
            onChange={(e) => onChangePeriod(e.target.value)}
            className="text-[12px] font-medium text-navy-900 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5"
          >
            {periodOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      )}
    </header>
  );
}
