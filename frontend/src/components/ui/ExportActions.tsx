'use client';

import React, { useState, useMemo } from 'react';
import { FileSpreadsheet, FileText } from 'lucide-react';
import styles from './ExportActions.module.css';
import { useLanguage } from '@/contexts/LanguageContext';
import { ExportPeriodModal, ExportPeriodRange } from './ExportPeriodModal';
import { filterByDateRange } from '@/lib/exportUtils';

export interface ExportActionsProps<T = unknown> {
  onExportExcel?: (filteredItems?: T[], period?: ExportPeriodRange) => void;
  onExportPdf?: (filteredItems?: T[], period?: ExportPeriodRange) => void;
  excelLabel?: string;
  pdfLabel?: string;
  className?: string;
  disabled?: boolean;
  items?: T[];
  dateExtractor?: (item: T) => string | Date | null | undefined;
  modalTitle?: string;
  serverFiltered?: boolean;
}

export function ExportActions<T = unknown>({
  onExportExcel,
  onExportPdf,
  excelLabel,
  pdfLabel,
  className = '',
  disabled = false,
  items,
  dateExtractor,
  modalTitle,
  serverFiltered = false,
}: ExportActionsProps<T>) {
  const { lang } = useLanguage();
  const isAr = lang === 'ar';

  const defaultExcelLabel = isAr ? 'تصدير إكسل' : 'Export Excel';
  const defaultPdfLabel = isAr ? 'تصدير PDF' : 'Export PDF';

  const [modalOpen, setModalOpen] = useState(false);
  const [activeFormat, setActiveFormat] = useState<'excel' | 'pdf'>('excel');
  const [selectedRange, setSelectedRange] = useState<ExportPeriodRange>({
    startDate: '',
    endDate: '',
    preset: 'all',
    periodLabel: isAr ? 'جميع الفترات' : 'All Time',
  });

  const hasDateFiltering = serverFiltered || Boolean(items && dateExtractor);

  const matchedItems = useMemo(() => {
    if (!items || !dateExtractor) return items ?? [];
    return filterByDateRange(items, dateExtractor, selectedRange.startDate, selectedRange.endDate);
  }, [items, dateExtractor, selectedRange]);

  const handleExcelClick = () => {
    if (hasDateFiltering) {
      setSelectedRange({
        startDate: '',
        endDate: '',
        preset: 'all',
        periodLabel: isAr ? 'جميع الفترات' : 'All Time',
      });
      setActiveFormat('excel');
      setModalOpen(true);
    } else {
      onExportExcel?.();
    }
  };

  const handlePdfClick = () => {
    if (hasDateFiltering) {
      setSelectedRange({
        startDate: '',
        endDate: '',
        preset: 'all',
        periodLabel: isAr ? 'جميع الفترات' : 'All Time',
      });
      setActiveFormat('pdf');
      setModalOpen(true);
    } else {
      onExportPdf?.();
    }
  };

  const handleConfirmExport = () => {
    if (activeFormat === 'excel') {
      onExportExcel?.(serverFiltered ? undefined : matchedItems, selectedRange);
    } else {
      onExportPdf?.(serverFiltered ? undefined : matchedItems, selectedRange);
    }
  };

  return (
    <>
      <div className={`${styles.exportGroup} ${className}`}>
        {onExportExcel && (
          <button
            type="button"
            className={`${styles.exportBtn} ${styles.excelBtn}`}
            onClick={handleExcelClick}
            disabled={disabled}
            title={excelLabel || defaultExcelLabel}
          >
            <span className={styles.iconPillExcel}>
              <FileSpreadsheet size={15} />
            </span>
            <span className={styles.btnText}>{excelLabel || defaultExcelLabel}</span>
            <span className={styles.formatBadgeExcel}>XLSX</span>
          </button>
        )}

        {onExportPdf && (
          <button
            type="button"
            className={`${styles.exportBtn} ${styles.pdfBtn}`}
            onClick={handlePdfClick}
            disabled={disabled}
            title={pdfLabel || defaultPdfLabel}
          >
            <span className={styles.iconPillPdf}>
              <FileText size={15} />
            </span>
            <span className={styles.btnText}>{pdfLabel || defaultPdfLabel}</span>
            <span className={styles.formatBadgePdf}>PDF</span>
          </button>
        )}
      </div>

      {hasDateFiltering && (
        <ExportPeriodModal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          format={activeFormat}
          totalItemsCount={items?.length ?? 0}
          matchedItemsCount={serverFiltered ? null : matchedItems.length}
          title={modalTitle}
          onDateRangeChange={(range) => setSelectedRange(range)}
          onConfirmExport={handleConfirmExport}
        />
      )}
    </>
  );
}
