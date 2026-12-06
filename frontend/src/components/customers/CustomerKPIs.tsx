'use client';

import { Users, AlertCircle, TrendingUp, Layers, CheckCircle2 } from 'lucide-react';
import { formatPercent } from '@/lib/formatters';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Customer } from '@/types';
import styles from './CustomerKPIs.module.css';

import type { CustomerCounts } from '@/types/api';

interface CustomerKPIsProps {
  overview?: CustomerCounts;
  customers: Customer[];
  selectedCategory: string;
  onSelectCategory: (cat: string) => void;
}

export function CustomerKPIs({
  customers,
  overview,
  selectedCategory,
  onSelectCategory,
}: CustomerKPIsProps) {
  const { lang } = useLanguage();
  const isAr = lang === 'ar';

  const total = overview?.all ?? customers.length;
  const paid = overview?.paid ?? customers.filter((c) => c.stakeholderCategory === 'paid_tenant').length;
  const unpaid = overview?.unpaid ?? customers.filter((c) => c.stakeholderCategory === 'unpaid_tenant').length;
  const overdue = overview?.overdue ?? customers.filter((c) => c.stakeholderCategory === 'overdue_tenant').length;

  const buyers = overview?.buyers ?? customers.filter(
    (c) => (c.purchasedPropertiesCount || 0) > 0 || c.stakeholderCategory === 'buyer' || c.customerRoles?.includes('buyer')
  ).length;
  const sellers = overview?.sellers ?? customers.filter(
    (c) => (c.soldPropertiesCount || 0) > 0 || c.stakeholderCategory === 'seller' || c.customerRoles?.includes('seller')
  ).length;

  const activeTenants = paid + unpaid + overdue;
  const collectionRate = activeTenants > 0 ? Math.round((paid / activeTenants) * 100) : 100;

  return (
    <div className={styles.grid}>
      {/* 1. Total Stakeholders / Contacts */}
      <div className={`${styles.card} glass-card`}>
        <div className={styles.header}>
          <span className={styles.label}>{isAr ? 'إجمالي جهات الاتصال' : 'Total Contacts'}</span>
          <div
            className={styles.iconWrap}
            style={{ background: 'rgba(206, 162, 110, 0.15)', color: 'var(--color-primary)' }}
          >
            <Users size={16} />
          </div>
        </div>
        <div className={styles.value}>
          {total} <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--color-text-muted)' }}>{isAr ? 'عميل' : 'People'}</span>
        </div>
        <div className={styles.subtext}>
          {isAr
            ? `${buyers} مشترين • ${sellers} بائعين • ${activeTenants} مستأجرين`
            : `${buyers} buyers • ${sellers} sellers • ${activeTenants} tenants`}
        </div>
      </div>

      {/* 2. Collection Status */}
      <div className={`${styles.card} glass-card`}>
        <div className={styles.header}>
          <span className={styles.label}>{isAr ? 'حالة السداد' : 'Collection Status'}</span>
          <div
            className={styles.iconWrap}
            style={{
              background: overdue > 0 ? 'rgba(239, 68, 68, 0.15)' : 'rgba(16, 185, 129, 0.15)',
              color: overdue > 0 ? 'var(--color-danger)' : 'var(--color-success)',
            }}
          >
            <AlertCircle size={16} />
          </div>
        </div>
        <div className={styles.value}>
          {overdue > 0 ? (isAr ? `${overdue} متأخر` : `${overdue} Overdue`) : (isAr ? 'الجميع مسدد' : 'All Caught Up')}
        </div>
        <div className={styles.subtext}>
          {isAr ? `${paid} تم سداد الإيجار • ${unpaid} مستحق هذا الشهر` : `${paid} rent paid • ${unpaid} due this month`}
        </div>
      </div>

      {/* 3. Rent Collection Rate with Progress Bar */}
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

      {/* 4. Stakeholder Status Breakdown */}
      <div className={`${styles.card} glass-card`}>
        <div className={styles.header}>
          <span className={styles.label}>{isAr ? 'حالات وأدوار العملاء' : 'Customer Roles & Status'}</span>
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
            className={`${styles.statusPill} ${selectedCategory === 'buyer' ? styles.statusPillActive : ''}`}
            onClick={() => onSelectCategory(selectedCategory === 'buyer' ? '' : 'buyer')}
            title={isAr ? 'تصفية المشترين' : 'Filter by Buyers'}
          >
            <span>{isAr ? `مشتري: ${buyers}` : `Buyers: ${buyers}`}</span>
          </button>

          <button
            type="button"
            className={`${styles.statusPill} ${selectedCategory === 'seller' ? styles.statusPillActive : ''}`}
            onClick={() => onSelectCategory(selectedCategory === 'seller' ? '' : 'seller')}
            title={isAr ? 'تصفية البائعين' : 'Filter by Sellers'}
          >
            <span>{isAr ? `بائع: ${sellers}` : `Sellers: ${sellers}`}</span>
          </button>

          <button
            type="button"
            className={`${styles.statusPill} ${selectedCategory === 'paid_tenant' ? styles.statusPillActive : ''}`}
            onClick={() => onSelectCategory(selectedCategory === 'paid_tenant' ? '' : 'paid_tenant')}
            title={isAr ? 'تصفية المسددين' : 'Filter by Paid Tenants'}
          >
            <CheckCircle2 size={12} style={{ color: 'var(--color-success)' }} />
            <span>{isAr ? `مسدد: ${paid}` : `Paid: ${paid}`}</span>
          </button>

          <button
            type="button"
            className={`${styles.statusPill} ${selectedCategory === 'unpaid_tenant' ? styles.statusPillActive : ''}`}
            onClick={() => onSelectCategory(selectedCategory === 'unpaid_tenant' ? '' : 'unpaid_tenant')}
            title={isAr ? 'تصفية المستحقين' : 'Filter by Unpaid Tenants'}
          >
            <AlertCircle size={12} style={{ color: 'var(--color-warning)' }} />
            <span>{isAr ? `مستحق: ${unpaid}` : `Due: ${unpaid}`}</span>
          </button>

          <button
            type="button"
            className={`${styles.statusPill} ${selectedCategory === 'overdue_tenant' ? styles.statusPillActive : ''}`}
            onClick={() => onSelectCategory(selectedCategory === 'overdue_tenant' ? '' : 'overdue_tenant')}
            title={isAr ? 'تصفية المتأخرين' : 'Filter by Overdue Tenants'}
          >
            <AlertCircle size={12} style={{ color: 'var(--color-danger)' }} />
            <span>{isAr ? `متأخر: ${overdue}` : `Late: ${overdue}`}</span>
          </button>
        </div>
        <div className={styles.subtext}>
          {isAr ? 'انقر لتصفية القائمة' : 'Click a role or status to filter'}
        </div>
      </div>
    </div>
  );
}
