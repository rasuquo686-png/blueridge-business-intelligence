import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, FileText, Printer } from 'lucide-react';
import type { BlueRidgeDataset } from '../../types/blueridge';
import { extractPeriodOptions } from '../../lib/analytics';
import { downloadCsv, exportExecutivePdf } from '../../lib/export';
import {
  REPORT_TYPES,
  type ReportType,
  buildExecutiveReport,
} from '../../lib/reports';
import {
  PLATFORM_LOCATION,
  PLATFORM_NAME,
  formatDateTime,
} from '../../lib/format';
import { SectionCard } from '../ui';

export function ExecutiveReports({ dataset }: { dataset: BlueRidgeDataset }) {
  const periodOptions = useMemo(() => extractPeriodOptions(dataset), [dataset]);
  const [reportType, setReportType] = useState<ReportType>('monthly-exec');
  const [period, setPeriod] = useState('ALL');
  const [generatedAt, setGeneratedAt] = useState<string>(() => new Date().toISOString());
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [printNotice, setPrintNotice] = useState<string | null>(null);

  // Refs track the latest user selection synchronously so rapid clicks never read stale closures
  const reportTypeRef = useRef<ReportType>(reportType);
  const periodRef = useRef<string>(period);
  const printReportRef = useRef<HTMLDivElement | null>(null);
  const printCheckTimerRef = useRef<number | null>(null);
  const exportFrameRef = useRef<number | null>(null);

  reportTypeRef.current = reportType;
  periodRef.current = period;

  useEffect(() => {
    return () => {
      if (printCheckTimerRef.current !== null) {
        window.clearTimeout(printCheckTimerRef.current);
      }
      if (exportFrameRef.current !== null) {
        window.cancelAnimationFrame(exportFrameRef.current);
      }
    };
  }, []);

  const periodLabel = periodOptions.find((o) => o.value === period)?.label ?? 'Full Dataset';

  const reportData = useMemo(
    () => buildExecutiveReport(dataset, reportType, period),
    [dataset, reportType, period]
  );

  const handleSelectTemplate = (nextType: ReportType) => {
    reportTypeRef.current = nextType;
    setReportType(nextType);
    setGeneratedAt(new Date().toISOString());
    setPrintNotice(null);
  };

  const handleChangePeriod = (nextPeriod: string) => {
    periodRef.current = nextPeriod;
    setPeriod(nextPeriod);
    setGeneratedAt(new Date().toISOString());
    setPrintNotice(null);
  };

  const handleExportPdf = () => {
    const activeType = reportTypeRef.current;
    const activePeriod = periodRef.current;
    const activePeriodLabel =
      periodOptions.find((o) => o.value === activePeriod)?.label ?? 'Full Dataset';
    const exportTimestamp = new Date().toISOString();

    if (exportFrameRef.current !== null) {
      window.cancelAnimationFrame(exportFrameRef.current);
      exportFrameRef.current = null;
    }

    setIsExportingPdf(true);
    setGeneratedAt(exportTimestamp);

    // Wait one animation frame so the rendered preview and timestamp commit before generating the PDF
    exportFrameRef.current = window.requestAnimationFrame(() => {
      exportFrameRef.current = null;
      try {
        const freshReport = buildExecutiveReport(dataset, activeType, activePeriod);
        exportExecutivePdf({
          title: freshReport.title,
          subtitle: freshReport.subtitle,
          periodLabel: activePeriodLabel,
          generatedAtIso: exportTimestamp,
          kpis: freshReport.kpis,
          tables: freshReport.tables,
          footnotes: freshReport.footnotes,
          filename: `blueridge-${freshReport.id}-${activePeriod.replace(':', '-')}.pdf`,
        });
      } finally {
        setIsExportingPdf(false);
      }
    });
  };

  const handleExportCsv = () => {
    const activeType = reportTypeRef.current;
    const activePeriod = periodRef.current;
    const freshReport = buildExecutiveReport(dataset, activeType, activePeriod);
    downloadCsv(
      `blueridge-${freshReport.id}-${activePeriod.replace(':', '-')}.csv`,
      freshReport.csvExport.columns,
      freshReport.csvExport.rows
    );
  };

  const handlePrintReport = () => {
    setPrintNotice(null);
    const reportElement = printReportRef.current;
    if (!reportElement) {
      setPrintNotice(
        'The report preview is not ready to print yet. Please try again or use Export PDF.'
      );
      return;
    }

    if (printCheckTimerRef.current !== null) {
      window.clearTimeout(printCheckTimerRef.current);
      printCheckTimerRef.current = null;
    }

    const originalTitle = document.title;
    const isEmbedded = (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();

    let printDialogOpened = false;
    const onBeforePrint = () => {
      printDialogOpened = true;
      setPrintNotice(null);
    };
    const cleanup = () => {
      document.title = originalTitle;
      window.removeEventListener('beforeprint', onBeforePrint);
      window.removeEventListener('afterprint', cleanup);
    };

    window.addEventListener('beforeprint', onBeforePrint);
    window.addEventListener('afterprint', cleanup);
    document.title = `BlueRidge - ${reportData.title} (${periodLabel})`;

    try {
      if (typeof window.print !== 'function') {
        cleanup();
        setPrintNotice(
          'Printing is not supported in this browser context. Use Export PDF or open the app in a standalone tab.'
        );
        return;
      }

      window.print();

      // Detect sandboxed preview iframes that silently suppress window.print()
      printCheckTimerRef.current = window.setTimeout(() => {
        printCheckTimerRef.current = null;
        if (!printDialogOpened) {
          cleanup();
          if (isEmbedded) {
            setPrintNotice(
              'This preview frame blocks the native print dialog. Press Ctrl+P / ⌘+P, open the app directly in its own browser tab to print, or use Export PDF.'
            );
          }
        }
      }, 600);
    } catch {
      cleanup();
      setPrintNotice(
        'Unable to open the browser print dialog in this view. Please use Export PDF or open the app directly in a new tab.'
      );
    }
  };

  return (
    <div className="space-y-6">
      <SectionCard
        title="Report Builder"
        subtitle="Select a report template and reporting period to preview, print, or export"
        className="no-print"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5">
          {REPORT_TYPES.map((rt) => {
            const active = reportType === rt.id;
            return (
              <button
                key={rt.id}
                type="button"
                aria-pressed={active}
                data-report-template={rt.id}
                onClick={() => handleSelectTemplate(rt.id)}
                className={`text-left p-4 rounded-lg border transition-colors cursor-pointer ${
                  active
                    ? 'border-navy-900 bg-navy-900 text-white'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-2 text-[13.5px] font-semibold">
                  <FileText className={`w-4 h-4 ${active ? 'text-gold-400' : 'text-navy-700'}`} />
                  {rt.title}
                </div>
                <p className={`text-[12px] mt-1 leading-snug ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                  {rt.description}
                </p>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200">
          <div className="flex items-center gap-2.5">
            <label htmlFor="report-period" className="text-[12.5px] font-medium text-slate-600">
              Reporting Period
            </label>
            <select
              id="report-period"
              value={period}
              onChange={(e) => handleChangePeriod(e.target.value)}
              className="text-[12.5px] bg-white border border-slate-200 rounded-md px-3 py-2"
            >
              {periodOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[12.5px] font-medium text-navy-900 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Download CSV
            </button>
            <button
              type="button"
              onClick={handlePrintReport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[12.5px] font-medium text-navy-900 border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> Print Report
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={isExportingPdf}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-[12.5px] font-medium text-white bg-navy-900 hover:bg-navy-800 disabled:opacity-60 rounded-md cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {isExportingPdf ? 'Exporting…' : 'Export PDF'}
            </button>
          </div>
        </div>
        {printNotice && (
          <div
            role="status"
            className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12px] text-amber-900 flex flex-wrap items-center justify-between gap-2"
          >
            <span>{printNotice}</span>
            <button
              type="button"
              onClick={() => setPrintNotice(null)}
              className="text-[11.5px] font-medium underline hover:no-underline cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}
      </SectionCard>

      {/* Printable Executive Report Preview */}
      <div
        ref={printReportRef}
        data-active-report={reportData.id}
        className="bg-white border border-slate-200 rounded-lg overflow-hidden print-container"
      >
        <div className="bg-navy-900 text-white px-6 py-6 border-b-[3px] border-gold-500">
          <div className="text-[11px] font-semibold tracking-wider text-gold-400">
            BLUERIDGE · LOS ANGELES, CALIFORNIA
          </div>
          <h2 className="text-[22px] font-semibold mt-1">{reportData.title}</h2>
          <p className="text-[13px] text-slate-300 mt-0.5">{reportData.subtitle}</p>
          <div className="mt-3 text-[11.5px] text-gold-100 flex flex-wrap gap-x-3 gap-y-1">
            <span className="font-semibold">{PLATFORM_NAME}</span>
            <span aria-hidden="true">·</span>
            <span>{PLATFORM_LOCATION}</span>
            <span aria-hidden="true">·</span>
            <span>Period: {periodLabel}</span>
            <span aria-hidden="true">·</span>
            <span>Generated: {formatDateTime(generatedAt)}</span>
          </div>
        </div>

        <div className="p-6 space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 print-break-inside-avoid print-kpi-grid">
            {reportData.kpis.map((kpi) => (
              <div key={kpi.label} className="bg-slate-50 border border-slate-200 rounded-md p-4">
                <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wide">
                  {kpi.label}
                </div>
                <div className="text-[20px] font-semibold text-navy-900 tabular-nums mt-1">
                  {kpi.value}
                </div>
                {kpi.note && <div className="text-[11px] text-slate-500 mt-0.5">{kpi.note}</div>}
              </div>
            ))}
          </div>

          {reportData.tables.map((t) => (
            <div key={t.heading} className="space-y-2.5">
              <h3 className="text-[14px] font-semibold text-navy-900 print-table-heading">{t.heading}</h3>
              <div className="overflow-x-auto border border-slate-200 rounded-md print-table-wrapper">
                <table className="w-full text-[12px]">
                  <thead className="bg-navy-800 text-white text-left">
                    <tr>
                      {t.columns.map((col) => (
                        <th key={col} className="py-2 px-3 font-medium whitespace-nowrap">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {t.rows.map((row, rIdx) => (
                      <tr key={rIdx} className={rIdx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'}>
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="py-2 px-3 text-slate-800 align-top">
                            {String(cell)}
                          </td>
                        ))}
                      </tr>
                    ))}
                    {t.rows.length === 0 && (
                      <tr>
                        <td colSpan={t.columns.length} className="py-6 text-center text-slate-500">
                          No records available for the selected reporting period.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ))}

          <div className="pt-4 border-t border-slate-200 text-[11.5px] text-slate-500 space-y-1 print-break-inside-avoid">
            <div className="font-semibold text-navy-900">Methodology & Disclosure</div>
            {reportData.footnotes.map((note, idx) => (
              <p key={idx}>{note}</p>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 print-break-inside-avoid">
            <span className="font-medium text-navy-900">
              {PLATFORM_NAME} · {PLATFORM_LOCATION}
            </span>
            <span>
              Period: {periodLabel} · Generated: {formatDateTime(generatedAt)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
