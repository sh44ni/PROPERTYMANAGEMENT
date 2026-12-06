'use client';

import { type ReactNode, type InputHTMLAttributes } from 'react';
import { DatePicker } from './DatePicker';
import styles from './Input.module.css';

interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  label?: string;
  error?: string;
  hint?: string;
  icon?: ReactNode;
  iconRight?: ReactNode;
  value: string;
  onChange: (value: string) => void;
}

export function Input({
  label,
  error,
  hint,
  icon,
  iconRight,
  value,
  onChange,
  className = '',
  id,
  ...rest
}: InputProps) {
  const inputId = id ?? label?.toLowerCase().replace(/\s+/g, '-');

  // If type is date, render custom DatePicker component
  if (rest.type === 'date') {
    return (
      <DatePicker
        id={inputId}
        value={value}
        onChange={onChange}
        label={label}
        error={error}
        hint={hint}
        required={rest.required}
        disabled={rest.disabled}
        placeholder={rest.placeholder}
        className={className}
      />
    );
  }

  return (
    <div className={`${styles.wrapper} ${className}`}>
      {label && (
        <label htmlFor={inputId} className={styles.label}>
          {label}
          {rest.required && <span className={styles.required}>*</span>}
        </label>
      )}
      <div className={`${styles.inputWrapper} ${error ? styles.hasError : ''}`}>
        {icon && <span className={styles.iconLeft}>{icon}</span>}
        <input
          id={inputId}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`${styles.input} ${icon ? styles.withIconLeft : ''} ${
            iconRight ? styles.withIconRight : ''
          }`}
          {...rest}
        />
        {iconRight && <span className={styles.iconRight}>{iconRight}</span>}
      </div>
      {error && <p className={styles.error}>{error}</p>}
      {!error && hint && <p className={styles.hint}>{hint}</p>}
    </div>
  );
}
