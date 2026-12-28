import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { PLATFORM_LOCATION, PLATFORM_NAME, formatDateTime } from './format';

export interface CsvNumericCell {
  readonly __csvType: 'numeric';
  readonly value: string;
}

export type CsvCellValue = string | number | boolean | null | undefined | CsvNumericCell;

/**
 * Mark a field explicitly as numeric for CSV export so it keeps its exact
 * decimal precision and negative sign without currency symbols, thousands
 * separators, or formula-injection apostrophe prefixing.
 */
export function csvNumber(value: number | null | undefined, decimals?: number): CsvNumericCell | '' {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '';
  }
  const formatted = decimals !== undefined ? value.toFixed(decimals) : String(value);
  // Avoid emitting "-0.00" or "-0"
  const normalized = /^-0(\.0+)?$/.test(formatted) ? formatted.slice(1) : formatted;
  return { __csvType: 'numeric', value: normalized };
}

function isCsvNumericCell(value: unknown): value is CsvNumericCell {
  return (
    typeof value === 'object' &&
    value !== null &&
    '__csvType' in value &&
    (value as { __csvType?: unknown }).__csvType === 'numeric' &&
    typeof (value as { value?: unknown }).value === 'string'
  );
}

function escapeCsvField(raw: string): string {
  if (/[",\n\r]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

export function sanitizeCsvCell(value: CsvCellValue): string {
  if (value === null || value === undefined) {
    return '';
  }

  // Explicitly typed numeric values export cleanly for Excel with no prefixing
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return '';
    return Object.is(value, -0) ? '0' : String(value);
  }

  if (isCsvNumericCell(value)) {
    return value.value;
  }

  if (typeof value === 'boolean') {
    return value ? 'true' : 'false';
  }

  // Untrusted text fields always retain CSV formula-injection protection
  const raw = String(value);
  const formulaSafe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return escapeCsvField(formulaSafe);
}

export function buildCsvContent(
  headers: string[],
  rows: Array<Array<CsvCellValue>>
): string {
  const csvLines = [
    headers.map((h) => sanitizeCsvCell(h)).join(','),
    ...rows.map((row) => row.map(sanitizeCsvCell).join(',')),
  ];
  return `\uFEFF${csvLines.join('\r\n')}`;
}

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<CsvCellValue>>
): void {
  const content = buildCsvContent(headers, rows);
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export interface PdfReportSpec {
  title: string;
  subtitle: string;
  periodLabel: string;
  generatedAtIso: string;
  kpis: Array<{ label: string; value: string; note?: string }>;
  tables: Array<{
    heading: string;
    columns: string[];
    rows: Array<Array<string | number>>;
  }>;
  footnotes?: string[];
  filename: string;
}

export function createExecutivePdfDoc(spec: PdfReportSpec): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Deep Navy Header Banner
  doc.setFillColor(11, 31, 58);
  doc.rect(0, 0, pageWidth, 92, 'F');
  doc.setFillColor(184, 146, 58);
  doc.rect(0, 92, pageWidth, 3, 'F');

  doc.setTextColor(212, 175, 90);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.text('BLUERIDGE  |  EXECUTIVE INTELLIGENCE REPORT', 40, 28);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text(spec.title, 40, 52);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(214, 224, 238);
  doc.text(spec.subtitle, 40, 70);

  doc.setFontSize(8);
  doc.setTextColor(247, 241, 225);
  doc.text(`${PLATFORM_NAME}  ·  ${PLATFORM_LOCATION}  ·  Period: ${spec.periodLabel}`, 40, 84);

  let y = 118;

  // KPI Grid (3 columns)
  const colW = (pageWidth - 80 - 20) / 3;
  const rowH = 54;
  spec.kpis.forEach((kpi, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const x = 40 + col * (colW + 10);
    const ky = y + row * (rowH + 10);

    doc.setDrawColor(226, 232, 240);
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(x, ky, colW, rowH, 4, 4, 'FD');

    doc.setTextColor(71, 85, 105);
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'bold');
    doc.text(kpi.label.toUpperCase(), x + 10, ky + 16);

    doc.setTextColor(11, 31, 58);
    doc.setFontSize(13.5);
    doc.text(kpi.value, x + 10, ky + 35);

    if (kpi.note) {
      doc.setTextColor(100, 116, 139);
      doc.setFontSize(6.8);
      doc.setFont('helvetica', 'normal');
      doc.text(kpi.note.slice(0, 42), x + 10, ky + 46);
    }
  });

  const kpiRows = Math.ceil(spec.kpis.length / 3);
  y += kpiRows * (rowH + 10) + 18;

  // Tables
  for (const table of spec.tables) {
    if (y > pageHeight - 140) {
      doc.addPage();
      y = 48;
    }

    doc.setTextColor(11, 31, 58);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text(table.heading, 40, y);
    y += 8;

    autoTable(doc, {
      startY: y,
      head: [table.columns],
      body: table.rows.map((r) => r.map((v) => String(v))),
      margin: { left: 40, right: 40 },
      styles: {
        fontSize: 7.5,
        cellPadding: 5,
        textColor: [15, 23, 42],
        lineColor: [226, 232, 240],
        lineWidth: 0.5,
      },
      headStyles: {
        fillColor: [19, 46, 84],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
    });

    const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? y + 60;
    y = finalY + 22;
  }

  if (spec.footnotes && spec.footnotes.length > 0) {
    if (y > pageHeight - 90) {
      doc.addPage();
      y = 48;
    }
    doc.setDrawColor(226, 232, 240);
    doc.line(40, y - 6, pageWidth - 40, y - 6);
    doc.setTextColor(71, 85, 105);
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'bold');
    doc.text('Methodology & Disclosure', 40, y + 8);
    doc.setFont('helvetica', 'normal');
    let fy = y + 20;
    for (const note of spec.footnotes) {
      const lines = doc.splitTextToSize(note, pageWidth - 80) as string[];
      doc.text(lines, 40, fy);
      fy += lines.length * 10 + 2;
    }
  }

  // Footer on every page
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.line(40, pageHeight - 32, pageWidth - 40, pageHeight - 32);
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `${PLATFORM_NAME}  ·  ${PLATFORM_LOCATION}  ·  Generated ${formatDateTime(spec.generatedAtIso)}`,
      40,
      pageHeight - 19
    );
    doc.text(`Page ${p} of ${pageCount}`, pageWidth - 40, pageHeight - 19, { align: 'right' });
  }

  return doc;
}

export function exportExecutivePdf(spec: PdfReportSpec): void {
  const doc = createExecutivePdfDoc(spec);
  doc.save(spec.filename.endsWith('.pdf') ? spec.filename : `${spec.filename}.pdf`);
}
