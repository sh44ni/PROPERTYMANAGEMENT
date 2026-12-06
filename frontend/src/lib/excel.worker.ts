import * as XLSX from 'xlsx';
import type { ExcelCellValue } from './exportUtils';

export type WorkbookSheet = {
  name: string;
  rows: ExcelCellValue[][];
  widths: number[];
};

const worker = self as unknown as {
  onmessage: (event: MessageEvent<WorkbookSheet[]>) => void;
  postMessage: (data: { bytes: ArrayBuffer } | { error: true }, transfer?: Transferable[]) => void;
};

worker.onmessage = (event) => {
  try {
    const workbook = XLSX.utils.book_new();
    for (const sheet of event.data) {
      const worksheet = XLSX.utils.aoa_to_sheet(sheet.rows);
      worksheet['!cols'] = sheet.widths.map((wch) => ({ wch }));
      XLSX.utils.book_append_sheet(workbook, worksheet, sheet.name);
    }
    const bytes: ArrayBuffer = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' });
    worker.postMessage({ bytes }, [bytes]);
  } catch {
    worker.postMessage({ error: true });
  }
};
