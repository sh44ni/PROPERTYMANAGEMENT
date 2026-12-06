'use client';

import type { ReactNode } from 'react';
import styles from './Badge.module.css';

type BadgeVariant = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'gold';
type BadgeSize = 'sm' | 'md';

interface BadgeProps {
  variant?: BadgeVariant;
  size?: BadgeSize;
  dot?: boolean;
  children: ReactNode;
  className?: string;
}

export function Badge({
  variant = 'neutral',
  size = 'md',
  dot = false,
  children,
  className = '',
}: BadgeProps) {
  return (
    <span
      className={[
        styles.badge,
        styles[`badge-${variant}`],
        styles[`badge-${size}`],
        className,
      ].join(' ')}
    >
      {dot && <span className={`${styles.dot} ${styles[`dot-${variant}`]}`} />}
      {children}
    </span>
  );
}
