'use client';

import { useState, useRef, useEffect, useCallback, useId, type KeyboardEvent } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import styles from './Select.module.css';

export interface SelectOption {
  value: string | number;
  label: string;
}

export interface SelectProps {
  label?: string;
  error?: string;
  hint?: string;
  options: SelectOption[];
  value: string | number;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  id?: string;
  required?: boolean;
  disabled?: boolean;
}

export function Select({
  label,
  error,
  hint,
  options,
  value,
  onChange,
  placeholder = 'Select…',
  className = '',
  id,
  required,
  disabled,
}: SelectProps) {
  const [open, setOpen] = useState(false);
  const [openUpwards, setOpenUpwards] = useState(false);
  const [highlighted, setHighlighted] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const reactId = useId();
  const selectId = id ?? (label ? label.toLowerCase().replace(/\s+/g, '-') : reactId);
  const listboxId = `${selectId}-listbox`;

  const selected = options.find((opt) => String(opt.value) === String(value));

  // Close on click outside
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const syncHighlightedToValue = () => {
    const idx = options.findIndex((opt) => String(opt.value) === String(value));
    setHighlighted(idx >= 0 ? idx : 0);
  };

  const handleOpen = () => {
    if (disabled) return;
    if (!open) {
      syncHighlightedToValue();
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const spaceBelow = window.innerHeight - rect.bottom;
        const spaceAbove = rect.top;
        if (spaceBelow < 250 && spaceAbove > 250) {
          setOpenUpwards(true);
        } else {
          setOpenUpwards(false);
        }
      }
    }
    setOpen((prev) => !prev);
  };

  const handleSelect = useCallback(
    (val: string | number) => {
      onChange(String(val));
      setOpen(false);
    },
    [onChange]
  );

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;

    if (!open) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        syncHighlightedToValue();
        setOpen(true);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlighted((h) => Math.min(h + 1, options.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlighted((h) => Math.max(h - 1, 0));
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (options[highlighted]) {
        handleSelect(options[highlighted].value);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
    }
  };

  return (
    <div className={`${styles.wrapper} ${className}`} ref={containerRef}>
      {label && (
        <label htmlFor={selectId} className={styles.label}>
          {label}
          {required && <span className={styles.required}>*</span>}
        </label>
      )}

      <div
        id={selectId}
        className={`${styles.trigger} ${open ? styles.triggerOpen : ''} ${
          error ? styles.hasError : ''
        } ${disabled ? styles.disabled : ''}`}
        onClick={handleOpen}
        onKeyDown={handleKeyDown}
        tabIndex={disabled ? -1 : 0}
        role="combobox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-haspopup="listbox"
      >
        {selected && selected.value !== '' ? (
          <span className={styles.valueText}>{selected.label}</span>
        ) : (
          <span className={styles.placeholder}>
            {selected?.label || placeholder}
          </span>
        )}
        <ChevronDown
          size={16}
          className={`${styles.arrow} ${open ? styles.arrowOpen : ''}`}
        />
      </div>

      {open && (
        <div
          id={listboxId}
          className={`${styles.dropdown} ${openUpwards ? styles.dropdownTop : ''} animate-slide-up`}
          ref={listRef}
          role="listbox"
        >
          {options.map((opt, i) => {
            const isSelected = String(opt.value) === String(value);
            const isHighlighted = i === highlighted;

            return (
              <div
                key={opt.value}
                className={`${styles.option} ${
                  isSelected ? styles.optionSelected : ''
                } ${isHighlighted && !isSelected ? styles.optionHighlighted : ''}`}
                onClick={() => handleSelect(opt.value)}
                onMouseEnter={() => setHighlighted(i)}
                role="option"
                aria-selected={isSelected}
              >
                <span>{opt.label}</span>
                {isSelected && <Check size={14} className={styles.checkIcon} />}
              </div>
            );
          })}
        </div>
      )}

      {error && <p className={styles.error}>{error}</p>}
      {!error && hint && <p className={styles.hint}>{hint}</p>}
    </div>
  );
}
