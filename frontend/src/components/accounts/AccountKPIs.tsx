'use client';

import { TrendingUp, TrendingDown, Wallet, Layers, ArrowUpRight, ArrowDownRight, UserCheck } from 'lucide-react';
import { formatCurrency } from '@/lib/formatters';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Transaction } from '@/types';
import styles from './AccountKPIs.module.css';

import type { LedgerOverview } from '@/types/api';

interface AccountKPIsProps {
  overview?: LedgerOverview;
  transactions: Transaction[];
  categoryFilter: string;
  onCategoryFilterChange: (cat: string) => void;
}

export function AccountKPIs({
  transactions,
  overview,
  categoryFilter,
  onCategoryFilterChange,
}: AccountKPIsProps) {
  const { lang } = useLanguage();
  const isAr = lang === 'ar';

  const activeTxns = transactions.filter((t) => t.status !== 'cancelled');

  const totalIncome = overview?.totalIncome ?? activeTxns
    .filter((t) => t.category === 'income')
    .reduce((sum, t) => sum + (t.amount || 0), 0);

  const totalExpenses = overview?.totalExpenses ?? activeTxns
    .filter((t) => t.category === 'expense')
    .reduce((sum, t) => sum + (t.amount || 0), 0);

  const netCashFlow = totalIncome - totalExpenses;

  const incomeCount = overview?.counts.income ?? activeTxns.filter((t) => t.category === 'income').length;
  const expenseCount = overview?.counts.expense ?? activeTxns.filter((t) => t.category === 'expense').length;
  const payoutCount = overview?.counts.payout ?? activeTxns.filter((t) => t.category === 'owner_payout').length;

  const profitMargin = totalIncome > 0 ? Math.max(0, Math.min(100, Math.round((netCashFlow / totalIncome) * 100))) : 0;

  return (
    <div className={styles.grid}>
      {/* 1. Total Income */}
      <div className={`${styles.card} glass-card`}>
        <div className={styles.header}>
          <span className={styles.label}>{isAr ? 'إجمالي الإيرادات' : 'Total Income'}</span>
          <div
            className={styles.iconWrap}
            style={{ background: 'rgba(16, 185, 129, 0.15)', color: 'var(--color-success)' }}
          >
            <TrendingUp size={16} />
          </div>
        </div>
        <div className={styles.value} style={{ color: 'var(--color-success)' }}>
          {formatCurrency(totalIncome)}
        </div>
        <div className={styles.subtext}>
          {isAr ? `عبر ${incomeCount} سندات ومقبوضات` : `Across ${incomeCount} received payments`}
        </div>
      </div>

      {/* 2. Total Expenses */}
      <div className={`${styles.card} glass-card`}>
        <div className={styles.header}>
          <span className={styles.label}>{isAr ? 'إجمالي المصروفات' : 'Total Expenses'}</span>
          <div
            className={styles.iconWrap}
            style={{ background: 'rgba(239, 68, 68, 0.15)', color: 'var(--color-danger)' }}
          >
            <TrendingDown size={16} />
          </div>
        </div>
        <div className={styles.value} style={{ color: 'var(--color-danger)' }}>
          {formatCurrency(totalExpenses)}
        </div>
        <div className={styles.subtext}>
          {isAr ? `عبر ${expenseCount} سندات صرف تشغيلية` : `Across ${expenseCount} operational payouts`}
        </div>
      </div>

      {/* 3. Net Cash Flow with Margin Progress Bar */}
      <div className={`${styles.card} glass-card`}>
        <div className={styles.header}>
          <span className={styles.label}>{isAr ? 'صافي الرصيد والتدفق' : 'Net Balance'}</span>
          <div
            className={styles.iconWrap}
            style={{ background: 'rgba(206, 162, 110, 0.15)', color: 'var(--color-primary)' }}
          >
            <Wallet size={16} />
          </div>
        </div>
        <div className={styles.value} style={{ color: netCashFlow >= 0 ? 'var(--color-primary)' : 'var(--color-danger)' }}>
          {formatCurrency(netCashFlow)}
        </div>
        <div className={styles.progressTrack}>
          <div
            className={styles.progressFill}
            style={{ width: `${profitMargin}%` }}
          />
        </div>
      </div>

      {/* 4. Transactions Category Breakdown */}
      <div className={`${styles.card} glass-card`}>
        <div className={styles.header}>
          <span className={styles.label}>{isAr ? 'توزيع العمليات' : 'Category Breakdown'}</span>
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
            className={`${styles.statusPill} ${categoryFilter === 'income' ? styles.statusPillActive : ''}`}
            onClick={() => onCategoryFilterChange(categoryFilter === 'income' ? '' : 'income')}
            title={isAr ? 'تصفية الإيرادات' : 'Filter by Income'}
          >
            <ArrowUpRight size={12} style={{ color: 'var(--color-success)' }} />
            <span>{isAr ? `إيراد: ${incomeCount}` : `Income: ${incomeCount}`}</span>
          </button>

          <button
            type="button"
            className={`${styles.statusPill} ${categoryFilter === 'expense' ? styles.statusPillActive : ''}`}
            onClick={() => onCategoryFilterChange(categoryFilter === 'expense' ? '' : 'expense')}
            title={isAr ? 'تصفية المصروفات' : 'Filter by Expenses'}
          >
            <ArrowDownRight size={12} style={{ color: 'var(--color-danger)' }} />
            <span>{isAr ? `مصروف: ${expenseCount}` : `Expenses: ${expenseCount}`}</span>
          </button>

          <button
            type="button"
            className={`${styles.statusPill} ${categoryFilter === 'owner_payout' ? styles.statusPillActive : ''}`}
            onClick={() => onCategoryFilterChange(categoryFilter === 'owner_payout' ? '' : 'owner_payout')}
            title={isAr ? 'تصفية دفعات الملاك' : 'Filter by Owner Payouts'}
          >
            <UserCheck size={12} style={{ color: '#c084fc' }} />
            <span>{isAr ? `ملاك: ${payoutCount}` : `Payouts: ${payoutCount}`}</span>
          </button>
        </div>
        <div className={styles.subtext}>
          {isAr ? 'انقر لتصفية السجل' : 'Click a category to toggle filter'}
        </div>
      </div>
    </div>
  );
}
