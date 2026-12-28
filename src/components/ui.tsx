import React, { useState } from 'react';
import { Info, X } from 'lucide-react';

export function BlueRidgeLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <svg
        width="32"
        height="32"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <rect width="36" height="36" rx="7" fill="#132E54" stroke="#D4AF5A" strokeWidth="1.2" />
        <path
          d="M7 24L14.5 13L19.5 19.5L23.5 14.5L29 24H7Z"
          stroke="#D4AF5A"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path d="M11 24L14.5 19L18 24" stroke="#FFFFFF" strokeWidth="1.2" strokeLinejoin="round" />
      </svg>
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div className="text-[15px] font-semibold tracking-tight text-white truncate">
            BlueRidge
          </div>
          <div className="text-[11px] text-slate-300/90 truncate">
            Executive Intelligence
          </div>
        </div>
      )}
    </div>
  );
}

export function InfoTip({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <span
      className="relative inline-flex items-center align-middle ml-1"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        onBlur={() => setOpen(false)}
        aria-label={text}
        className="text-slate-400 hover:text-navy-700 transition-colors focus-visible:outline-navy-700"
      >
        <Info className="w-3.5 h-3.5" />
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-40 w-60 rounded-lg bg-navy-950 px-3 py-2 text-[11.5px] font-normal leading-snug text-slate-100 shadow-lg pointer-events-none"
        >
          {text}
        </span>
      )}
    </span>
  );
}

export interface KpiCardProps {
  label: string;
  value: string;
  subtext?: string;
  tooltip?: string;
  tone?: 'default' | 'positive' | 'warning' | 'danger' | 'gold';
}

export function KpiCard({ label, value, subtext, tooltip, tone = 'default' }: KpiCardProps) {
  const valueClass =
    tone === 'positive'
      ? 'text-emerald-700'
      : tone === 'warning'
        ? 'text-amber-700'
        : tone === 'danger'
          ? 'text-rose-700'
          : tone === 'gold'
            ? 'text-gold-600'
            : 'text-navy-900';

  return (
    <div className="bg-white border border-slate-200 rounded-lg px-5 py-4 flex flex-col justify-between min-w-0">
      <div className="flex items-center justify-between gap-2 text-[12px] font-medium text-slate-500">
        <span className="truncate">
          {label}
          {tooltip && <InfoTip text={tooltip} />}
        </span>
      </div>
      <div className={`mt-2 text-[22px] sm:text-[24px] font-semibold tracking-tight tabular-nums leading-tight ${valueClass}`}>
        {value}
      </div>
      {subtext && (
        <div className="mt-1.5 text-[11.5px] text-slate-500 truncate">{subtext}</div>
      )}
    </div>
  );
}

export function SectionCard({
  title,
  subtitle,
  action,
  children,
  className = '',
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`bg-white border border-slate-200 rounded-lg p-5 min-w-0 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <h3 className="text-[14.5px] font-semibold text-navy-900 leading-snug">{title}</h3>
          {subtitle && (
            <p className="text-[12px] text-slate-500 mt-0.5 leading-snug">{subtitle}</p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {children}
    </section>
  );
}

export function StatusText({ status }: { status: string }) {
  const s = status.trim().toLowerCase();
  let color = 'text-slate-600';
  if (['completed', 'paid', 'active', 'yes', 'implemented', 'connected', 'pass'].includes(s)) {
    color = 'text-emerald-700 font-medium';
  } else if (['scheduled', 'pending', 'on leave', 'simulated', 'preferred', 'review', 'medium'].includes(s)) {
    color = 'text-amber-700 font-medium';
  } else if (['cancelled', 'no-show', 'refunded', 'error', 'inactive', 'no', 'high', 'disconnected'].includes(s)) {
    color = 'text-rose-700 font-medium';
  } else if (['executive', 'planned'].includes(s)) {
    color = 'text-navy-700 font-medium';
  }
  return <span className={`text-[12.5px] whitespace-nowrap ${color}`}>{status || '—'}</span>;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="py-12 px-6 text-center">
      <p className="text-[14px] font-semibold text-navy-900">{title}</p>
      <p className="mt-1 text-[12.5px] text-slate-500 max-w-md mx-auto">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 px-4 py-2 text-[12.5px] font-medium text-white bg-navy-900 rounded-md hover:bg-navy-800 transition-colors cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function SlideOverDrawer({
  open,
  title,
  subtitle,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-navy-950/45 no-print"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="flex-1" onClick={onClose} />
      <div className="relative w-full max-w-xl bg-white h-full border-l border-slate-200 shadow-2xl flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2 className="text-[17px] font-semibold text-navy-900 truncate">{title}</h2>
            {subtitle && <p className="text-[12px] text-slate-500 mt-0.5 truncate">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close detail panel"
            className="p-2 rounded-md text-slate-500 hover:bg-slate-100 hover:text-navy-900 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-5 animate-pulse" aria-busy="true" aria-label="Loading BlueRidge data">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="bg-white border border-slate-200 rounded-lg p-5 h-24">
            <div className="h-3 w-28 bg-slate-200 rounded" />
            <div className="h-6 w-24 bg-slate-200 rounded mt-3" />
            <div className="h-2.5 w-36 bg-slate-100 rounded mt-2.5" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg h-80 p-5">
          <div className="h-4 w-40 bg-slate-200 rounded mb-4" />
          <div className="h-56 w-full bg-slate-100 rounded" />
        </div>
        <div className="bg-white border border-slate-200 rounded-lg h-80 p-5">
          <div className="h-4 w-40 bg-slate-200 rounded mb-4" />
          <div className="h-56 w-full bg-slate-100 rounded" />
        </div>
      </div>
    </div>
  );
}
