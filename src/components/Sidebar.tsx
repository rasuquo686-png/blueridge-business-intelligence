import React from 'react';
import {
  BarChart3,
  Car,
  Database,
  DollarSign,
  FileText,
  Lightbulb,
  MessageSquare,
  Users,
  Workflow,
  UserCheck,
  X,
} from 'lucide-react';
import type { NavSection } from '../types/blueridge';
import { BlueRidgeLogo } from './ui';

export interface NavItem {
  id: NavSection;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Executive Overview', shortLabel: 'Overview', icon: BarChart3 },
  { id: 'rides', label: 'Ride Management', shortLabel: 'Rides', icon: Car },
  { id: 'financials', label: 'Financial Analysis', shortLabel: 'Financials', icon: DollarSign },
  { id: 'customers', label: 'Customer Intelligence', shortLabel: 'Customers', icon: Users },
  { id: 'drivers', label: 'Driver Performance', shortLabel: 'Drivers', icon: UserCheck },
  { id: 'experience', label: 'Customer Experience', shortLabel: 'Experience', icon: MessageSquare },
  { id: 'insights', label: 'Business Insights', shortLabel: 'Insights', icon: Lightbulb },
  { id: 'reports', label: 'Executive Reports', shortLabel: 'Reports', icon: FileText },
  { id: 'data', label: 'Data Management', shortLabel: 'Data', icon: Database },
  { id: 'automation', label: 'Automation Overview', shortLabel: 'Automation', icon: Workflow },
];

interface SidebarProps {
  activeSection: NavSection;
  onSelect: (section: NavSection) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  connected: boolean;
  connecting: boolean;
}

export function Sidebar({
  activeSection,
  onSelect,
  mobileOpen,
  onCloseMobile,
  connected,
  connecting,
}: SidebarProps) {
  const navContent = (
    <div className="flex flex-col h-full bg-navy-900 text-slate-200 select-none">
      <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between gap-2">
        <BlueRidgeLogo />
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-md text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5" aria-label="Primary navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelect(item.id);
                onCloseMobile();
              }}
              aria-current={active ? 'page' : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-white/12 text-gold-400'
                  : 'text-slate-300 hover:bg-white/6 hover:text-white'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-gold-400' : 'text-slate-400'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="px-4 py-4 border-t border-white/10 space-y-2.5 text-[11.5px]">
        <div className="flex items-center gap-2 text-slate-300">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              connecting ? 'bg-amber-400' : connected ? 'bg-emerald-400' : 'bg-rose-400'
            }`}
            aria-hidden="true"
          />
          <span className="truncate">
            {connecting ? 'Syncing Google Sheets…' : connected ? 'Google Sheets API Connected' : 'API Connection Issue'}
          </span>
        </div>
        <div className="rounded-md bg-white/6 px-3 py-2 text-[10.5px] leading-snug text-gold-100/90 border border-gold-400/20">
          <div className="font-semibold text-gold-400 leading-tight">
            BlueRidge Business Intelligence and Automation Platform
          </div>
          <div className="text-slate-300 mt-0.5">Los Angeles, California</div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen no-print">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div className="w-72 max-w-[85vw] h-full shadow-2xl">{navContent}</div>
          <div className="flex-1 bg-navy-950/50" onClick={onCloseMobile} />
        </div>
      )}
    </>
  );
}
