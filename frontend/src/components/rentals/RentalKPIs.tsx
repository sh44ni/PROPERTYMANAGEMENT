'use client';

import { KeyRound, Wallet, TrendingUp, Layers, CheckCircle2, AlertCircle, Clock } from 'lucide-react';
import { formatCurrency, formatPercent } from '@/lib/formatters';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Rental } from '@/types';
import styles from './RentalKPIs.module.css';

interface RentalKPIsProps {
  rentals: Rental[];
  statusFilter: string;
  onStatusFilterChange: (status: string) => void;
}

export function RentalKPIs({
  rentals,
  statusFilter,
  onStatusFilterChange,
}: RentalKPIsProps) {
  const { lang } = useLanguage();
  const isAr = lang === 'ar';

  const total = rentals.length;
  const paid = rentals.filter((r) => r.status === 'paid' || r.status === 'payment_completed').length;
  const pending = rentals.filter((r) => r.status === 'pending' || r.status === 'active').length;
  const overdue = rentals.filter((r) => r.status === 'overdue').length;

  const totalMonthlyRevenue = rentals
    .filter((r) => r.status !== 'terminated')
    .reduce((sum, r) => sum + (r.monthlyRent || 0), 0);

  const collectionRate = total > 0 ? Math.round((paid / total) * 100) : 100;

  return (
    <div className={styles.grid}>
      {/* 1. Active Leases */}
      <div className={`${styles.card} glass-card`}>
        <div className={styles.header}>
          <span className={styles.label}>{isAr ? 'عقود الإيجار النشطة' : 'Active Leases'}</span>
          <div
            className={styles.iconWrap}
            style={{ background: 'rgba(206, 162, 110, 0.15)', color: 'var(--color-primary)' }}
          >
            <KeyRound size={16} />
          </div>
        </div>
        <div className={styles.value}>
          {total} <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--color-text-muted)' }}>{isAr ? 'عقد' : 'Leases'}</span>
        </div>
        <div className={styles.subtext}>
          {isAr ? 'عقود سكنية وتجارية جارية' : 'Active residential & commercial contracts'}
        </div>
      </div>

      {/* 2. Monthly Revenue */}
      <div className={`${styles.card} glass-card`}>
        <div className={styles.header}>
          <span className={styles.label}>{isAr ? 'الإيراد الشهري المحصل/المتوقع' : 'Monthly Revenue'}</span>
          <div
            className={styles.iconWrap}
            style={{ background: 'rgba(59, 130, 246, 0.15)', color: 'var(--color-info)' }}
          >
            <Wallet size={16} />
          </div>
        </div>
        <div className={styles.value}>
          {formatCurrency(totalMonthlyRevenue)}
        </div>
        <div className={styles.subtext}>
          {isAr ? 'إجمالي قيمة الإيجارات الشهرية' : 'Contracted monthly rental volume'}
        </div>
      </div>

      {/* 3. Collection Rate with Progress Bar */}
      <div className={`${styles.card} glass-card`}>
        <div className={styles.header}>
          <span className={styles.label}>{isAr ? 'نسبة التحصيل' : 'Collection Rate'}</span>
          <div
            className={styles.iconWrap}
            style={{ background: 'rgba(16, 185, 129, 0.15)', color: 'var(--color-success)' }}
          >
            <TrendingUp size={16} />
          </div>
        </div>
        <div className={styles.value}>
          {formatPercent(collectionRate)}
        </div>
        <div className={styles.progressTrack}>
          <div
            className={styles.progressFill}
            style={{ width: `${collectionRate}%` }}
          />
        </div>
      </div>

      {/* 4. Rental Status Breakdown */}
      <div className={`${styles.card} glass-card`}>
        <div className={styles.header}>
          <span className={styles.label}>{isAr ? 'حالات التحصيل' : 'Rental Status'}</span>
          <div
            className={styles.iconWrap}
            style={{ background: 'rgba(168, 85, 247, 0.15)', color: '#c084fc' }}
          >
            <Layers size={16} />
          </div>
        </div>
        <div className={styles.statusPills}>
          <button
            type="button"
            className={`${styles.statusPill} ${statusFilter === 'paid' ? styles.statusPillActive : ''}`}
            onClick={() => onStatusFilterChange(statusFilter === 'paid' ? '' : 'paid')}
            title={isAr ? 'تصفية مكتمل السداد' : 'Filter by Payment Completed'}
          >
            <CheckCircle2 size={12} style={{ color: 'var(--color-success)' }} />
            <span>{isAr ? `مكتمل السداد: ${paid}` : `Paid: ${paid}`}</span>
          </button>

          <button
            type="button"
            className={`${styles.statusPill} ${statusFilter === 'pending' ? styles.statusPillActive : ''}`}
            onClick={() => onStatusFilterChange(statusFilter === 'pending' ? '' : 'pending')}
            title={isAr ? 'تصفية المعلق' : 'Filter by Pending'}
          >
            <Clock size={12} style={{ color: 'var(--color-warning)' }} />
            <span>{isAr ? `معلق: ${pending}` : `Pending: ${pending}`}</span>
          </button>

          <button
            type="button"
            className={`${styles.statusPill} ${statusFilter === 'overdue' ? styles.statusPillActive : ''}`}
            onClick={() => onStatusFilterChange(statusFilter === 'overdue' ? '' : 'overdue')}
            title={isAr ? 'تصفية المتأخر' : 'Filter by Overdue'}
          >
            <AlertCircle size={12} style={{ color: 'var(--color-danger)' }} />
            <span>{isAr ? `متأخر: ${overdue}` : `Overdue: ${overdue}`}</span>
          </button>
        </div>
        <div className={styles.subtext}>
          {isAr ? 'انقر لتصفية العقود' : 'Click a status to toggle filter'}
        </div>
      </div>
    </div>
  );
}
