'use client';

import { useState, useRef, useEffect } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import styles from './DatePicker.module.css';

interface DatePickerProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  error?: string;
  hint?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  id?: string;
  className?: string;
  minDate?: string;
  maxDate?: string;
}

const EN_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const AR_MONTHS = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
];

const EN_WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const AR_WEEKDAYS = ['أحد', 'إثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'];

function parseDateString(str: string): Date | null {
  if (!str) return null;
  const parts = str.split('T')[0].split('-');
  if (parts.length === 3) {
    const y = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10) - 1;
    const d = parseInt(parts[2], 10);
    if (!isNaN(y) && !isNaN(m) && !isNaN(d)) {
      return new Date(y, m, d);
    }
  }
  const dt = new Date(str);
  return isNaN(dt.getTime()) ? null : dt;
}

function formatDateToIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function DatePicker({
  value,
  onChange,
  label,
  error,
  hint,
  placeholder = 'Select date...',
  required,
  disabled,
  id,
  className = '',
}: DatePickerProps) {
  const { lang } = useLanguage();
  const [open, setOpen] = useState(false);
  const [openUpwards, setOpenUpwards] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedDate = parseDateString(value);

  // View state (current viewing month & year)
  const initialView = selectedDate || new Date();
  const [viewYear, setViewYear] = useState(initialView.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialView.getMonth());

  // Selector mode: 'days' | 'months' | 'years'
  const [viewMode, setViewMode] = useState<'days' | 'months' | 'years'>('days');

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
        setViewMode('days');
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleOpen = () => {
    if (disabled) return;
    if (!open) {
      if (selectedDate) {
        setViewYear(selectedDate.getFullYear());
        setViewMonth(selectedDate.getMonth());
      }
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const spaceBelow = window.innerHeight - rect.bottom;
        const spaceAbove = rect.top;
        if (spaceBelow < 330 && spaceAbove > 280) {
          setOpenUpwards(true);
        } else {
          setOpenUpwards(false);
        }
      }
    }
    setOpen((prev) => !prev);
    setViewMode('days');
    if (selectedDate) {
      setViewYear(selectedDate.getFullYear());
      setViewMonth(selectedDate.getMonth());
    }
  };

  const handlePrevMonth = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleSelectDay = (day: number, isCurrentMonth: boolean) => {
    let targetMonth = viewMonth;
    let targetYear = viewYear;

    if (!isCurrentMonth) {
      if (day > 15) {
        // previous month
        if (targetMonth === 0) {
          targetMonth = 11;
          targetYear -= 1;
        } else {
          targetMonth -= 1;
        }
      } else {
        // next month
        if (targetMonth === 11) {
          targetMonth = 0;
          targetYear += 1;
        } else {
          targetMonth += 1;
        }
      }
    }

    const newDate = new Date(targetYear, targetMonth, day);
    onChange(formatDateToIso(newDate));
    setOpen(false);
  };

  const handleSelectToday = () => {
    const today = new Date();
    onChange(formatDateToIso(today));
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    setOpen(false);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange('');
  };

  // Generate calendar days grid
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayIndex = new Date(viewYear, viewMonth, 1).getDay(); // 0 = Sunday
  const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();

  const calendarDays: Array<{ day: number; isCurrentMonth: boolean }> = [];

  // Previous month padding days
  for (let i = firstDayIndex - 1; i >= 0; i--) {
    calendarDays.push({ day: prevMonthDays - i, isCurrentMonth: false });
  }

  // Current month days
  for (let i = 1; i <= daysInMonth; i++) {
    calendarDays.push({ day: i, isCurrentMonth: true });
  }

  // Next month padding days to complete 42 grid cells (6 rows) or 35 cells
  const remainingCells = (calendarDays.length <= 35 ? 35 : 42) - calendarDays.length;
  for (let i = 1; i <= remainingCells; i++) {
    calendarDays.push({ day: i, isCurrentMonth: false });
  }

  const today = new Date();
  const isToday = (d: number, isCurrent: boolean) =>
    isCurrent &&
    today.getFullYear() === viewYear &&
    today.getMonth() === viewMonth &&
    today.getDate() === d;

  const isSelected = (d: number, isCurrent: boolean) =>
    isCurrent &&
    selectedDate &&
    selectedDate.getFullYear() === viewYear &&
    selectedDate.getMonth() === viewMonth &&
    selectedDate.getDate() === d;

  const monthNames = lang === 'ar' ? AR_MONTHS : EN_MONTHS;
  const weekdays = lang === 'ar' ? AR_WEEKDAYS : EN_WEEKDAYS;

  // Formatted display string
  const displayString = selectedDate
    ? `${selectedDate.getDate()} ${monthNames[selectedDate.getMonth()]} ${selectedDate.getFullYear()}`
    : '';

  // Years list for year selector (current - 20 to current + 15)
  const currentYear = new Date().getFullYear();
  const yearsList = Array.from({ length: 40 }, (_, i) => currentYear - 25 + i);

  const inputId = id ?? label?.toLowerCase().replace(/\s+/g, '-');

  return (
    <div className={`${styles.wrapper} ${className}`} ref={containerRef}>
      {label && (
        <label htmlFor={inputId} className={styles.label}>
          {label}
          {required && <span className={styles.required}>*</span>}
        </label>
      )}

      <div
        id={inputId}
        className={`${styles.trigger} ${open ? styles.triggerOpen : ''} ${error ? styles.hasError : ''} ${disabled ? styles.disabled : ''}`}
        onClick={handleOpen}
        tabIndex={disabled ? -1 : 0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleOpen();
          }
        }}
        role="button"
        aria-expanded={open}
      >
        <div className={styles.triggerLeft}>
          <CalendarIcon size={16} className={styles.calendarIcon} />
          {displayString ? (
            <span className={styles.dateValue}>{displayString}</span>
          ) : (
            <span className={styles.placeholder}>{placeholder}</span>
          )}
        </div>

        <div className={styles.triggerRight}>
          {value && !disabled && (
            <button
              type="button"
              className={styles.clearBtn}
              onClick={handleClear}
              title="Clear date"
              aria-label="Clear date"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {open && (
        <div className={`${styles.popover} ${openUpwards ? styles.popoverTop : ''} animate-slide-up`}>
          {/* Header */}
          <div className={styles.popoverHeader}>
            <button
              type="button"
              className={styles.monthYearBtn}
              onClick={() =>
                setViewMode((m) =>
                  m === 'days' ? 'months' : m === 'months' ? 'years' : 'days'
                )
              }
            >
              {monthNames[viewMonth]} {viewYear}
            </button>

            <div className={styles.navBtns}>
              <button
                type="button"
                className={styles.navBtn}
                onClick={handlePrevMonth}
                title="Previous month"
                aria-label="Previous month"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                className={styles.navBtn}
                onClick={handleNextMonth}
                title="Next month"
                aria-label="Next month"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          {/* Mode 1: Month Selector */}
          {viewMode === 'months' && (
            <div className={styles.selectorGrid}>
              {monthNames.map((name, idx) => (
                <button
                  key={name}
                  type="button"
                  className={`${styles.selectorItem} ${
                    idx === viewMonth ? styles.selectorItemActive : ''
                  }`}
                  onClick={() => {
                    setViewMonth(idx);
                    setViewMode('days');
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
          )}

          {/* Mode 2: Year Selector */}
          {viewMode === 'years' && (
            <div className={styles.selectorGrid}>
              {yearsList.map((yr) => (
                <button
                  key={yr}
                  type="button"
                  className={`${styles.selectorItem} ${
                    yr === viewYear ? styles.selectorItemActive : ''
                  }`}
                  onClick={() => {
                    setViewYear(yr);
                    setViewMode('months');
                  }}
                >
                  {yr}
                </button>
              ))}
            </div>
          )}

          {/* Mode 3: Days Calendar Grid */}
          {viewMode === 'days' && (
            <>
              <div className={styles.weekdays}>
                {weekdays.map((w) => (
                  <span key={w} className={styles.weekday}>
                    {w}
                  </span>
                ))}
              </div>

              <div className={styles.daysGrid}>
                {calendarDays.map(({ day, isCurrentMonth }, idx) => {
                  const selected = isSelected(day, isCurrentMonth);
                  const currentToday = isToday(day, isCurrentMonth);

                  return (
                    <button
                      key={idx}
                      type="button"
                      className={`${styles.dayCell} ${
                        !isCurrentMonth ? styles.dayOtherMonth : ''
                      } ${currentToday ? styles.dayToday : ''} ${
                        selected ? styles.daySelected : ''
                      }`}
                      onClick={() => handleSelectDay(day, isCurrentMonth)}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* Footer */}
          <div className={styles.popoverFooter}>
            <button
              type="button"
              className={styles.footerBtn}
              onClick={handleSelectToday}
            >
              {lang === 'ar' ? 'اليوم' : 'Today'}
            </button>
            {value && (
              <button
                type="button"
                className={`${styles.footerBtn} ${styles.footerBtnMuted}`}
                onClick={handleClear}
              >
                {lang === 'ar' ? 'مسح' : 'Clear'}
              </button>
            )}
          </div>
        </div>
      )}

      {error && <p className={styles.error}>{error}</p>}
      {!error && hint && <p className={styles.hint}>{hint}</p>}
    </div>
  );
}
