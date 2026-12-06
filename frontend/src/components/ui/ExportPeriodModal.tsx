'use client';

import { useState, useEffect } from 'react';
import {
  X, Calendar, FileSpreadsheet, FileText, Download
} from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { getPresetDateRange } from '@/lib/exportUtils';
import styles from './ExportPeriodModal.module.css';

export interface ExportPeriodRange {
  startDate: string;
  endDate: string;
  preset: string;
  periodLabel: string;
}

interface ExportPeriodModalProps {
  open: boolean;
  onClose: () => void;
  format: 'excel' | 'pdf';
  totalItemsCount: number;
  matchedItemsCount: number | null;
  title?: string;
  onDateRangeChange: (range: ExportPeriodRange) => void;
  onConfirmExport: () => void;
}

export function ExportPeriodModal({
  open,
  onClose,
  format,
  totalItemsCount,
  matchedItemsCount,
  title,
  onDateRangeChange,
  onConfirmExport,
}: ExportPeriodModalProps) {
  if (!open) return null;

  return (
    <ExportPeriodModalContent
      key={format}
      onClose={onClose}
      format={format}
      totalItemsCount={totalItemsCount}
      matchedItemsCount={matchedItemsCount}
      title={title}
      onDateRangeChange={onDateRangeChange}
      onConfirmExport={onConfirmExport}
    />
  );
}

function ExportPeriodModalContent({
  onClose,
  format,
  totalItemsCount,
  matchedItemsCount,
  title,
  onDateRangeChange,
  onConfirmExport,
}: Omit<ExportPeriodModalProps, 'open'>) {
  const { lang } = useLanguage();
  const isAr = lang === 'ar';

  const [preset, setPreset] = useState<string>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  // Handle preset change
  const handleSelectPreset = (newPreset: string) => {
    setPreset(newPreset);
    if (newPreset === 'custom') return;

    const range = getPresetDateRange(newPreset);
    setStartDate(range.startDate);
    setEndDate(range.endDate);

    const label = isAr ? range.labelAr : range.labelEn;
    onDateRangeChange({
      startDate: range.startDate,
      endDate: range.endDate,
      preset: newPreset,
      periodLabel: label,
    });
  };

  // Handle custom date input
  const handleStartDateChange = (val: string) => {
    setStartDate(val);
    setPreset('custom');
    const label = val && endDate
      ? `${val} → ${endDate}`
      : val
      ? `${isAr ? 'من' : 'From'} ${val}`
      : (isAr ? 'جميع الفترات' : 'All Time');

    onDateRangeChange({
      startDate: val,
      endDate,
      preset: 'custom',
      periodLabel: label,
    });
  };

  const handleEndDateChange = (val: string) => {
    setEndDate(val);
    setPreset('custom');
    const label = startDate && val
      ? `${startDate} → ${val}`
      : val
      ? `${isAr ? 'حتى' : 'Until'} ${val}`
      : (isAr ? 'جميع الفترات' : 'All Time');

    onDateRangeChange({
      startDate,
      endDate: val,
      preset: 'custom',
      periodLabel: label,
    });
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  const presets = [
    { id: 'all', label: isAr ? 'جميع الفترات' : 'All Time' },
    { id: 'this_month', label: isAr ? 'هذا الشهر' : 'This Month' },
    { id: 'last_month', label: isAr ? 'الشهر الماضي' : 'Last Month' },
    { id: 'this_quarter', label: isAr ? 'الربع الحالي' : 'This Quarter' },
    { id: 'this_year', label: isAr ? 'هذه السنة' : 'This Year' },
    { id: 'custom', label: isAr ? 'فترة مخصصة' : 'Custom Range' },
  ];

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.headerTitleGroup}>
            <div className={format === 'excel' ? styles.headerIconPillExcel : styles.headerIconPillPdf}>
              {format === 'excel' ? <FileSpreadsheet size={19} /> : <FileText size={19} />}
            </div>
            <div>
              <h3 className={styles.title}>
                {isAr
                  ? `تحديد فترة التصدير (${format === 'excel' ? 'إكسل' : 'PDF'})`
                  : `Export Time Period (${format === 'excel' ? 'Excel' : 'PDF'})`}
              </h3>
              <p className={styles.subtitle}>
                {title || (isAr ? 'اختر النطاق الزمني لتضمين البيانات المحددة في التقرير' : 'Choose the date range for the exported dossier')}
              </p>
            </div>
          </div>

          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className={styles.body}>
          {/* Preset Buttons Grid */}
          <div className={styles.presetsSection}>
            <span className={styles.sectionLabel}>
              {isAr ? 'الفترات الزمنية السريعة' : 'Preset Time Ranges'}
            </span>
            <div className={styles.presetsGrid}>
              {presets.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`${styles.presetBtn} ${preset === p.id ? styles.presetBtnActive : ''}`}
                  onClick={() => handleSelectPreset(p.id)}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Date Pickers */}
          <div className={styles.dateInputsRow}>
            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel}>
                {isAr ? 'من تاريخ (البداية)' : 'From Date (Start)'}
              </label>
              <div className={styles.inputWrap}>
                <Calendar size={14} className={styles.inputIcon} />
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => handleStartDateChange(e.target.value)}
                  className={styles.dateInput}
                />
              </div>
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel}>
                {isAr ? 'إلى تاريخ (النهاية)' : 'To Date (End)'}
              </label>
              <div className={styles.inputWrap}>
                <Calendar size={14} className={styles.inputIcon} />
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => handleEndDateChange(e.target.value)}
                  className={styles.dateInput}
                />
              </div>
            </div>
          </div>

          {/* Records Match Summary */}
          {matchedItemsCount !== null && <div className={styles.matchCard}>
            <div className={styles.matchLabel}>
              {isAr ? 'عدد السجلات المطابقة للفترة المحددة:' : 'Records included in selected range:'}
            </div>
            <div className={styles.matchCountBadge}>
              {matchedItemsCount} / {totalItemsCount} {isAr ? 'سجل' : 'records'}
            </div>
          </div>}
        </div>

        {/* Footer */}
        <div className={styles.footer}>
          <button
            type="button"
            className={styles.cancelBtn}
            onClick={onClose}
          >
            {isAr ? 'إلغاء' : 'Cancel'}
          </button>

          <button
            type="button"
            className={format === 'excel' ? styles.confirmBtnExcel : styles.confirmBtnPdf}
            onClick={() => {
              onConfirmExport();
              onClose();
            }}
            disabled={matchedItemsCount === 0}
          >
            <Download size={15} />
            <span>
              {isAr
                ? `تأكيد وتصدير ${format === 'excel' ? 'إكسل' : 'PDF'}`
                : `Confirm & Export ${format === 'excel' ? 'Excel' : 'PDF'}`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
