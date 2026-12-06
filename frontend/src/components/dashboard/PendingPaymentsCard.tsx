'use client';

import Link from 'next/link';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { formatCurrency, formatDate } from '@/lib/formatters';
import { DashboardListSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Rental } from '@/types';
import styles from './PendingPaymentsCard.module.css';

interface PendingPaymentsCardProps {
  rentals?: Rental[];
  isLoading?: boolean;
}

export function PendingPaymentsCard({ rentals, isLoading }: PendingPaymentsCardProps) {
  const { lang } = useLanguage();
  const isAr = lang === 'ar';

  const overdue = rentals?.filter((r) => r.status === 'overdue' || r.status === 'pending') ?? [];

  return (
    <div className={`${styles.card} glass-card`}>
      <div className={styles.header}>
        <h3 className={styles.title}>{isAr ? 'المدفوعات المعلقة' : 'Pending Payments'}</h3>
        <Link href="/rentals" className={styles.viewAll}>{isAr ? 'عرض الكل' : 'View all'}</Link>
      </div>

      {isLoading ? (
        <DashboardListSkeleton />
      ) : overdue.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title={isAr ? 'جميع المدفوعات محدثة!' : 'All payments up to date!'}
          description={isAr ? 'لا توجد مدفوعات متأخرة أو معلقة حالياً.' : 'No overdue or pending payments.'}
        />
      ) : (
        <div className={styles.list}>
          {overdue.slice(0, 5).map((rental) => (
            <div key={rental.id} className={styles.row}>
              <div className={styles.iconWrap}>
                <AlertCircle size={16} style={{ color: rental.status === 'overdue' ? 'var(--color-danger)' : 'var(--color-warning)' }} />
              </div>
              <div className={styles.info}>
                <span className={styles.name}>{rental.customerName ?? (isAr ? 'المستأجر' : 'Tenant')}</span>
                <span className={styles.property}>{rental.propertyName}</span>
              </div>
              <div className={styles.right}>
                <span className={styles.amount}>{formatCurrency(rental.monthlyRent)}</span>
                {rental.paidUntil && (
                  <span className={styles.date}>{isAr ? `تاريخ الاستحقاق ${formatDate(rental.paidUntil)}` : `Due ${formatDate(rental.paidUntil)}`}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
