import { downloadPdf } from '@/lib/pdf/pdfClient';
import { startExport } from '@/lib/exportJobs';
import type { WorkbookSheet } from './excel.worker';
import { escapeHtml } from '@/lib/pdf/htmlEscape';

export type ExcelCellValue = string | number | boolean | Date | null | undefined;

export interface ExcelColumn<T = object> {
  header: string;
  key?: keyof T | (string & {});
  width?: number;
  render?(row: T): ExcelCellValue;
}

export interface ExportExcelOptions<T = object> {
  fileName: string;
  sheetName?: string;
  columns: ExcelColumn<T>[];
  data: T[];
  periodLabel?: string;
}

export interface MultiSheetExcelTab<T = object> {
  sheetName: string;
  columns: ExcelColumn<T>[];
  data: T[];
  periodLabel?: string;
}

export interface ExportMultiSheetOptions {
  fileName: string;
  sheets: MultiSheetExcelTab[];
  periodLabel?: string;
}

export interface PdfSummaryKpi {
  label: string;
  value: string | number;
  color?: string;
}

export interface ExportPdfOptions {
  title: string;
  subtitle?: string;
  periodLabel?: string;
  kpis?: PdfSummaryKpi[];
  columns: string[];
  rows: (string | number | null | undefined)[][];
  fileName?: string;
  isArabic?: boolean;
}

const SAFE_CSS_COLOR_RE =
  /^(#[0-9a-fA-F]{3,8}|[a-zA-Z]{1,30}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)|rgba\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*[0-9.]+\s*\)|var\(--[a-zA-Z0-9_-]+\))$/;

function sanitizeCssColor(color: string | undefined): string {
  if (!color) return '';
  const trimmed = color.trim();
  return SAFE_CSS_COLOR_RE.test(trimmed) ? trimmed : '';
}

function getColumnCellValue<T>(row: T, col: ExcelColumn<T>): ExcelCellValue {
  if (col.render) {
    return col.render(row) ?? '';
  }
  if (col.key && typeof row === 'object' && row !== null) {
    const raw = (row as Record<string, unknown>)[String(col.key)];
    if (raw === null || raw === undefined) return '';
    if (
      typeof raw === 'string' ||
      typeof raw === 'number' ||
      typeof raw === 'boolean' ||
      raw instanceof Date
    ) {
      return raw;
    }
    return String(raw);
  }
  return '';
}

async function prepareSheet<T>(
  name: string,
  columns: ExcelColumn<T>[],
  data: T[],
  periodLabel?: string,
): Promise<WorkbookSheet> {
  const headers = columns.map((col) => col.header);
  const rows: ExcelCellValue[][] = periodLabel
    ? [['الفترة الزمنية / Period:', periodLabel], [], headers]
    : [headers];
  const lengths = headers.map((header) => header.length);
  for (let index = 0; index < data.length; index++) {
    const cells = columns.map((column, columnIndex) => {
      const value = getColumnCellValue(data[index], column);
      lengths[columnIndex] = Math.max(lengths[columnIndex], String(value ?? '').length);
      return value;
    });
    rows.push(cells);
    if (index % 500 === 499) await new Promise((resolve) => setTimeout(resolve, 0));
  }
  const widths = columns.map((col, index) => col.width ?? Math.min(Math.max(lengths[index] + 4, 12), 50));
  return { name, rows, widths };
}

function writeWorkbook(sheets: WorkbookSheet[]) {
  return new Promise<string>((resolve, reject) => {
    const worker = new Worker(new URL('./excel.worker.ts', import.meta.url));
    const timer = setTimeout(() => finish(() => reject(new Error('The spreadsheet took too long'))), 120_000);
    const finish = (settle: () => void) => {
      clearTimeout(timer);
      worker.terminate();
      settle();
    };
    worker.onmessage = ({ data }: MessageEvent<{ bytes?: ArrayBuffer }>) => finish(() => {
      if (!data.bytes) { reject(new Error('Could not build the spreadsheet')); return; }
      resolve(URL.createObjectURL(new Blob([data.bytes], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      })));
    });
    worker.onerror = () => finish(() => reject(new Error('Could not load spreadsheet generator')));
    worker.onmessageerror = () => finish(() => reject(new Error('Could not read the spreadsheet')));
    try {
      worker.postMessage(sheets);
    } catch (error) {
      finish(() => reject(error));
    }
  });
}

/**
 * Filter items by date range
 */
export function filterByDateRange<T>(
  items: T[],
  getDate: (item: T) => string | Date | null | undefined,
  startDate?: string,
  endDate?: string
): T[] {
  if (!startDate && !endDate) return items;

  const start = startDate ? new Date(`${startDate}T00:00:00`).getTime() : -Infinity;
  const end = endDate ? new Date(`${endDate}T23:59:59.999`).getTime() : Infinity;

  return items.filter((item) => {
    const raw = getDate(item);
    if (!raw) return true;
    const itemTime = new Date(raw).getTime();
    if (isNaN(itemTime)) return true;
    return itemTime >= start && itemTime <= end;
  });
}

/**
 * Helper to get ISO date string (YYYY-MM-DD)
 */
function toIsoDate(d: Date): string {
  return d.toISOString().split('T')[0];
}

/**
 * Calculate preset start and end dates
 */
export function getPresetDateRange(preset: string): {
  startDate: string;
  endDate: string;
  labelEn: string;
  labelAr: string;
} {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth(); // 0-indexed

  switch (preset) {
    case 'this_month': {
      const start = new Date(year, month, 1);
      const end = new Date(year, month + 1, 0);
      return {
        startDate: toIsoDate(start),
        endDate: toIsoDate(end),
        labelEn: 'This Month',
        labelAr: 'هذا الشهر',
      };
    }
    case 'last_month': {
      const start = new Date(year, month - 1, 1);
      const end = new Date(year, month, 0);
      return {
        startDate: toIsoDate(start),
        endDate: toIsoDate(end),
        labelEn: 'Last Month',
        labelAr: 'الشهر الماضي',
      };
    }
    case 'this_quarter': {
      const q = Math.floor(month / 3);
      const start = new Date(year, q * 3, 1);
      const end = new Date(year, (q + 1) * 3, 0);
      return {
        startDate: toIsoDate(start),
        endDate: toIsoDate(end),
        labelEn: `Q${q + 1} ${year}`,
        labelAr: `الربع ${q + 1} - ${year}`,
      };
    }
    case 'this_year': {
      const start = new Date(year, 0, 1);
      const end = new Date(year, 11, 31);
      return {
        startDate: toIsoDate(start),
        endDate: toIsoDate(end),
        labelEn: `Year ${year}`,
        labelAr: `سنة ${year}`,
      };
    }
    case 'all':
    default: {
      return {
        startDate: '',
        endDate: '',
        labelEn: 'All Time',
        labelAr: 'جميع الفترات',
      };
    }
  }
}

/**
 * Export single-sheet Excel workbook (.xlsx)
 */
export function exportToExcel<T = object>({
  fileName, sheetName = 'Data', columns, data, periodLabel,
}: ExportExcelOptions<T>) {
  return startExport(excelFilename(fileName), 'Excel', async (progress) => {
    const sheet = await prepareSheet(sheetName, columns, data, periodLabel);
    progress('writing');
    return writeWorkbook([sheet]);
  });
}

function excelFilename(name: string) {
  return name.toLowerCase().endsWith('.xlsx') ? name : name + '.xlsx';
}

export function exportMultiSheetExcel({ fileName, sheets, periodLabel }: ExportMultiSheetOptions) {
  return startExport(excelFilename(fileName), 'Excel', async (progress) => {
    const workbook = await Promise.all(sheets.map((sheet) =>
      prepareSheet(sheet.sheetName, sheet.columns, sheet.data, sheet.periodLabel || periodLabel)));
    progress('writing');
    return writeWorkbook(workbook);
  });
}

/**
 * Export luxury branded PDF table / report via browser vector print
 */
export function buildPdfTableHtml({
  title,
  subtitle,
  periodLabel,
  kpis = [],
  columns,
  rows,
  isArabic = false,
  fileName = 'report',
}: ExportPdfOptions): string {
  const todayStr = new Date().toLocaleDateString(isArabic ? 'ar-OM' : 'en-GB', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const kpisHtml =
    kpis.length > 0
      ? `
    <div class="kpi-grid">
      ${kpis
        .map((kpi) => {
          const safeColor = sanitizeCssColor(kpi.color);
          return `
        <div class="kpi-card" style="${safeColor ? `border-top: 3px solid ${safeColor};` : ''}">
          <div class="kpi-label">${escapeHtml(kpi.label)}</div>
          <div class="kpi-value" style="${safeColor ? `color: ${safeColor};` : ''}">${escapeHtml(kpi.value)}</div>
        </div>
      `;
        })
        .join('')}
    </div>
  `
      : '';

  const tableHeaderHtml = `
    <thead>
      <tr>
        ${columns.map((col) => `<th>${escapeHtml(col)}</th>`).join('')}
      </tr>
    </thead>
  `;

  const tableBodyHtml = `
    <tbody>
      ${
        rows.length > 0
          ? rows
              .map(
                (row, rIdx) => `
            <tr class="${rIdx % 2 === 1 ? 'even-row' : ''}">
              ${row.map((cell) => `<td>${cell !== null && cell !== undefined ? escapeHtml(cell) : '—'}</td>`).join('')}
            </tr>
          `
              )
              .join('')
          : `<tr><td colspan="${columns.length}" style="text-align:center; padding: 20px; color: #888;">${
              isArabic ? 'لا توجد بيانات متاحة' : 'No data available'
            }</td></tr>`
      }
    </tbody>
  `;

  const safeTitle = escapeHtml(title);
  const safeFileName = escapeHtml(fileName);
  const safeSubtitle = subtitle ? escapeHtml(subtitle) : '';
  const safePeriodLabel = periodLabel ? escapeHtml(periodLabel) : '';

  return `<!DOCTYPE html>
<html lang="${isArabic ? 'ar' : 'en'}" dir="${isArabic ? 'rtl' : 'ltr'}">
<head>
  <meta charset="UTF-8">
  <title>${safeTitle} - ${safeFileName}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700&family=Tajawal:wght@400;500;700;900&family=Source+Sans+3:wght@400;600&display=swap');
    
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: ${isArabic ? "'Tajawal', sans-serif" : "'Source Sans 3', sans-serif"};
      background-color: #f8f7f4;
      color: #1a1a2e;
      padding: 15mm 15mm 20mm 15mm;
      font-size: 10pt;
    }
    
    .report-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #cea26e;
      padding-bottom: 12px;
      margin-bottom: 16px;
    }
    .brand-title {
      font-family: 'Playfair Display', ${isArabic ? "'Tajawal'" : 'serif'};
      font-size: 18pt;
      font-weight: 700;
      color: #1a1a2e;
      letter-spacing: 0.05em;
    }
    .brand-subtitle {
      font-size: 8.5pt;
      color: #cea26e;
      font-weight: 600;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      margin-top: 2px;
    }
    .meta-block {
      text-align: ${isArabic ? 'left' : 'right'};
      font-size: 8pt;
      color: #666;
      line-height: 1.6;
    }
    .report-title-box {
      background: #1a1a2e;
      color: #f8f7f4;
      padding: 10px 16px;
      border-left: ${isArabic ? 'none' : '4px solid #cea26e'};
      border-right: ${isArabic ? '4px solid #cea26e' : 'none'};
      border-radius: 4px;
      margin-bottom: 16px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }
    .report-title-col {
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    .report-title {
      font-size: 13pt;
      font-weight: 700;
      letter-spacing: 0.03em;
    }
    .report-subtitle {
      font-size: 8.5pt;
      color: #cea26e;
    }
    .period-badge {
      background: rgba(206, 162, 110, 0.18);
      border: 1px solid rgba(206, 162, 110, 0.4);
      color: #cea26e;
      padding: 4px 10px;
      border-radius: 4px;
      font-size: 8pt;
      font-weight: 700;
      white-space: nowrap;
    }
    
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
      gap: 12px;
      margin-bottom: 16px;
    }
    .kpi-card {
      background: white;
      border: 1px solid #e0d8c8;
      border-radius: 4px;
      padding: 10px 12px;
      text-align: center;
      box-shadow: 0 1px 3px rgba(0,0,0,0.04);
    }
    .kpi-label {
      font-size: 7.5pt;
      color: #777;
      text-transform: uppercase;
      font-weight: 600;
      margin-bottom: 4px;
    }
    .kpi-value {
      font-size: 13pt;
      font-weight: 700;
      color: #1a1a2e;
    }
    
    table.data-table {
      width: 100%;
      border-collapse: collapse;
      background: white;
      border: 1px solid #d4c9b4;
      border-radius: 4px;
      overflow: hidden;
      font-size: 8.5pt;
      margin-bottom: 20px;
    }
    table.data-table th {
      background: #eee9df;
      color: #1a1a2e;
      font-weight: 700;
      padding: 8px 10px;
      border-bottom: 2px solid #cea26e;
      text-align: ${isArabic ? 'right' : 'left'};
      white-space: nowrap;
    }
    table.data-table td {
      padding: 7px 10px;
      border-bottom: 1px solid #e8e2d5;
      text-align: ${isArabic ? 'right' : 'left'};
      vertical-align: middle;
    }
    table.data-table tr.even-row td {
      background-color: #faf8f5;
    }
    
    .report-footer {
      border-top: 1px solid #d4c9b4;
      padding-top: 10px;
      margin-top: 16px;
      display: flex;
      justify-content: space-between;
      font-size: 7.5pt;
      color: #777;
    }
    
    @media print {
      body {
        padding: 0;
        background: white;
      }
      @page {
        size: A4 landscape;
        margin: 12mm 12mm 15mm 12mm;
      }
      table.data-table {
        page-break-inside: auto;
      }
      tr {
        page-break-inside: avoid;
        page-break-after: auto;
      }
      thead {
        display: table-header-group;
      }
    }
  </style>
</head>
<body>
  <div class="report-header">
    <div>
      <div class="brand-title">TELAL AL-BIDAYA</div>
      <div class="brand-subtitle">شركة تلال البداية للتطوير العقاري والإدارة</div>
    </div>
    <div class="meta-block">
      <div><strong>CR:</strong> 1603540 | <strong>P.O. Box:</strong> 500</div>
      <div><strong>Tel:</strong> +968 9937 1889 / 9193 9730</div>
      <div><strong>Date:</strong> ${escapeHtml(todayStr)}</div>
    </div>
  </div>

  <div class="report-title-box">
    <div class="report-title-col">
      <div class="report-title">${safeTitle}</div>
      ${safeSubtitle ? `<div class="report-subtitle">${safeSubtitle}</div>` : ''}
    </div>
    ${safePeriodLabel ? `<div class="period-badge">${isArabic ? 'الفترة:' : 'Period:'} ${safePeriodLabel}</div>` : ''}
  </div>

  ${kpisHtml}

  <table class="data-table">
    ${tableHeaderHtml}
    ${tableBodyHtml}
  </table>

  <div class="report-footer">
    <div>Generated from Telal Property Management Executive Portal</div>
    <div>Page 1 • Confidential & Proprietary</div>
  </div>

</body>
</html>`;
}

export function exportToPdfTable(options: ExportPdfOptions) {
  return downloadPdf('table', buildPdfTableHtml(options), options.fileName ?? 'report', true);
}
