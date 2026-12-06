'use client';

import { AlertCircle } from 'lucide-react';
import { formatCurrency, formatPercent } from '@/lib/formatters';
import { RentCollectionSkeleton } from '@/components/ui/Skeleton';
import { useLanguage } from '@/contexts/LanguageContext';
import type { RentCollectionSummary } from '@/types';
import styles from './RentCollectionCard.module.css';

interface RentCollectionCardProps {
  data?: RentCollectionSummary | null;
  isLoading?: boolean;
}

export function RentCollectionCard({ data, isLoading }: RentCollectionCardProps) {
  const { lang } = useLanguage();
  const isAr = lang === 'ar';

  if (isLoading) return <RentCollectionSkeleton />;

  const collected = data?.collectedAmount ?? 0;
  const total = data?.totalAmount ?? 0;
  const pct = total > 0 ? (collected / total) * 100 : 0;

  return (
    <div className={`${styles.card} glass-card-elevated`}>
      <div className={styles.header}>
        <span className={styles.label}>{isAr ? 'تحصيل الإيجارات' : 'Rent Collection'}</span>
        {(data?.overdueCount ?? 0) > 0 && (
          <span className={styles.overdueBadge}>
            <AlertCircle size={12} />
            {isAr ? `${data?.overdueCount} متأخر` : `${data?.overdueCount} overdue`}
          </span>
        )}
      </div>

      {/* Main amounts */}
      <div className={styles.amountRow}>
        <div>
          <div className={styles.amount}>{formatCurrency(collected)}</div>
          <div className={styles.amountLabel}>{isAr ? 'المحصّل' : 'Collected'}</div>
        </div>
        <div className={styles.divider} />
        <div>
          <div className={styles.totalAmount}>{formatCurrency(total)}</div>
          <div className={styles.amountLabel}>{isAr ? 'إجمالي المستحق' : 'Total Due'}</div>
        </div>
      </div>

      {/* Progress bar */}
      <div className={styles.progressTrack}>
        <div
          className={styles.progressFill}
          style={{ width: `${Math.min(pct, 100)}%` }}
        />
      </div>
      <div className={styles.pct}>{formatPercent(pct)} {isAr ? 'تم تحصيله' : 'collected'}</div>

      {/* Stats row */}
      <div className={styles.statsRow}>
        <div className={styles.stat}>
          <span className={styles.statDot} style={{ background: 'var(--color-success)' }} />
          <div>
            <div className={styles.statValue}>{data?.collectedCount ?? 0}</div>
            <div className={styles.statLabel}>{isAr ? 'مدفوع' : 'Paid'}</div>
          </div>
        </div>
        <div className={styles.stat}>
          <span className={styles.statDot} style={{ background: 'var(--color-warning)' }} />
          <div>
            <div className={styles.statValue}>{data?.pendingCount ?? 0}</div>
            <div className={styles.statLabel}>{isAr ? 'معلق' : 'Pending'}</div>
          </div>
        </div>
        <div className={styles.stat}>
          <span className={styles.statDot} style={{ background: 'var(--color-danger)' }} />
          <div>
            <div className={styles.statValue}>{data?.overdueCount ?? 0}</div>
            <div className={styles.statLabel}>{isAr ? 'متأخر' : 'Overdue'}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
