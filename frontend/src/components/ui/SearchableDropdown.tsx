'use client';

import {
  useState,
  useRef,
  useEffect,
  useCallback,
  useId,
  type KeyboardEvent,
} from 'react';
import { ChevronDown, X, Check, Loader2, Search, Plus } from 'lucide-react';
import styles from './SearchableDropdown.module.css';

export interface DropdownOption {
  value: string | number;
  label: string;
}

interface SearchableDropdownProps {
  options: DropdownOption[];
  value?: string | number | null;
  onChange: (value: string | number | null) => void;
  placeholder?: string;
  label?: string;
  error?: string;
  disabled?: boolean;
  onSearch?: (query: string) => void;
  isLoading?: boolean;
  id?: string;
  onCreate?: (name: string) => void | Promise<void>;
  createLabel?: string;
}

export function SearchableDropdown({
  options,
  value,
  onChange,
  placeholder = 'Select...',
  label,
  error,
  disabled,
  onSearch,
  isLoading,
  id,
  onCreate,
  createLabel,
}: SearchableDropdownProps) {
  const [open, setOpen] = useState(false);
  const [openUpwards, setOpenUpwards] = useState(false);
  const [query, setQuery] = useState('');
  const [highlighted, setHighlighted] = useState(0);
  const [isCreating, setIsCreating] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const reactId = useId();
  const inputId = id ?? (label ? label.toLowerCase().replace(/\s+/g, '-') : reactId);
  const listboxId = `${inputId}-listbox`;

  const selected = options.find((o) => String(o.value) === String(value));

  const filtered = onSearch
    ? options
    : options.filter((o) =>
        o.label.toLowerCase().includes(query.toLowerCase())
      );

  const hasExactMatch = options.some(
    (o) => o.label.toLowerCase().trim() === query.toLowerCase().trim()
  );

  const canCreate = !!onCreate && query.trim().length > 0 && !hasExactMatch;

  const handleOpen = () => {
    if (disabled) return;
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
    setOpen(true);
    setQuery('');
    setHighlighted(0);
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const handleSelect = useCallback(
    (opt: DropdownOption) => {
      onChange(opt.value);
      setOpen(false);
      setQuery('');
    },
    [onChange]
  );

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange(null);
  };

  const handleCreate = async (name: string) => {
    if (!onCreate || isCreating) return;
    setIsCreating(true);
    try {
      await onCreate(name);
      setOpen(false);
      setQuery('');
    } finally {
      setIsCreating(false);
    }
  };

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Search
  useEffect(() => {
    onSearch?.(query);
  }, [query, onSearch]);

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const maxIndex = canCreate ? filtered.length : filtered.length - 1;
      setHighlighted((h) => Math.min(h + 1, Math.max(0, maxIndex)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlighted((h) => Math.max(h - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (canCreate && highlighted === filtered.length) {
        handleCreate(query.trim());
      } else if (filtered[highlighted]) {
        handleSelect(filtered[highlighted]);
      } else if (canCreate) {
        handleCreate(query.trim());
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div className={styles.wrapper} ref={containerRef}>
      {label && (
        <label htmlFor={inputId} className={styles.label}>
          {label}
        </label>
      )}

      <div
        className={`${styles.trigger} ${open ? styles.triggerOpen : ''} ${
          error ? styles.hasError : ''
        } ${disabled ? styles.disabled : ''}`}
        onClick={handleOpen}
        id={inputId}
        tabIndex={disabled ? -1 : 0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') handleOpen();
        }}
        role="combobox"
        aria-expanded={open}
        aria-controls={listboxId}
      >
        {selected ? (
          <span className={styles.chipWrapper}>
            <span className={styles.chip}>
              <span>{selected.label}</span>
              <span
                onClick={handleClear}
                className={styles.chipX}
                role="button"
                aria-label="Clear"
              >
                <X size={13} />
              </span>
            </span>
          </span>
        ) : (
          <span className={styles.placeholder}>{placeholder}</span>
        )}
        <ChevronDown
          size={14}
          className={`${styles.arrow} ${open ? styles.arrowOpen : ''}`}
        />
      </div>

      {open && (
        <div className={`${styles.dropdown} ${openUpwards ? styles.dropdownTop : ''} animate-slide-up`}>
          <div className={styles.searchRow}>
            <Search size={14} className={styles.searchIcon} />
            <input
              ref={inputRef}
              className={styles.searchInput}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setHighlighted(0);
              }}
              onKeyDown={handleKeyDown}
              placeholder="Search or type to create..."
            />
            {(isLoading || isCreating) && (
              <Loader2
                size={14}
                className="animate-spin"
                style={{ color: 'var(--color-primary)' }}
              />
            )}
          </div>

          <div id={listboxId} role="listbox" className={styles.list}>
            {filtered.length === 0 && !canCreate ? (
              <div className={styles.empty}>No matching results found</div>
            ) : (
              filtered.map((opt, i) => (
                <div
                  key={opt.value}
                  className={`${styles.option} ${
                    String(opt.value) === String(value) ? styles.selected : ''
                  } ${i === highlighted ? styles.hovered : ''}`}
                  onClick={() => handleSelect(opt)}
                  onMouseEnter={() => setHighlighted(i)}
                >
                  <span>{opt.label}</span>
                  {String(opt.value) === String(value) && <Check size={14} />}
                </div>
              ))
            )}

            {/* + Create New Option if query does not match */}
            {canCreate && (
              <div
                className={`${styles.createOption} ${
                  highlighted === filtered.length ? styles.hovered : ''
                }`}
                onClick={() => handleCreate(query.trim())}
                onMouseEnter={() => setHighlighted(filtered.length)}
              >
                <Plus size={14} />
                <span>
                  {createLabel || 'Create'} &quot;{query.trim()}&quot;
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {error && <p className={styles.error}>{error}</p>}
    </div>
  );
}
