'use client';

import { Building2, Users, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { formatPercent, formatCurrency } from '@/lib/formatters';
import { StatsRowSkeleton } from '@/components/ui/Skeleton';
import { useLanguage } from '@/contexts/LanguageContext';
import type { DashboardStats } from '@/types';
import styles from './StatsRow.module.css';

interface StatsRowProps {
  data?: DashboardStats | null;
  isLoading?: boolean;
}

function TrendIcon({ value }: { value?: number }) {
  if (!value) return <Minus size={12} style={{ color: 'var(--color-text-muted)' }} />;
  if (value > 0) return <TrendingUp size={12} style={{ color: 'var(--color-success)' }} />;
  return <TrendingDown size={12} style={{ color: 'var(--color-danger)' }} />;
}

export function StatsRow({ data, isLoading }: StatsRowProps) {
  const { lang } = useLanguage();
  const isAr = lang === 'ar';

  if (isLoading) return <StatsRowSkeleton />;

  const stats = [
    {
      label: isAr ? 'إجمالي العقارات' : 'Total Properties',
      value: (data?.totalProperties ?? 0).toString(),
      trend: data?.propertiesTrend,
      icon: Building2,
      color: 'var(--color-info)',
    },
    {
      label: isAr ? 'نسبة الإشغال' : 'Occupancy Rate',
      value: formatPercent(data?.occupancyRate ?? 0),
      trend: data?.occupancyTrend,
      icon: Users,
      color: 'var(--color-success)',
    },
    {
      label: isAr ? 'المصروفات (الشهر)' : 'Expenses (Month)',
      value: formatCurrency(data?.totalExpensesThisMonth ?? 0),
      trend: data?.expensesTrend,
      icon: TrendingDown,
      color: 'var(--color-danger)',
    },
    {
      label: isAr ? 'التدفق النقدي (الشهر)' : 'Cash Flow (Month)',
      value: formatCurrency(data?.cashFlowThisMonth ?? 0),
      trend: data?.cashFlowTrend,
      icon: TrendingUp,
      color: 'var(--color-primary)',
    },
  ];

  return (
    <div className={styles.grid}>
      {stats.map(({ label, value, trend, icon: Icon, color }) => (
        <div key={label} className={`${styles.card} glass-card`}>
          <div className={styles.header}>
            <span className={styles.label}>{label}</span>
            <div className={styles.iconWrap} style={{ background: `${color}1a` }}>
              <Icon size={14} style={{ color }} />
            </div>
          </div>
          <div className={styles.value}>{value}</div>
          {trend !== undefined && (
            <div className={styles.trend}>
              <TrendIcon value={trend} />
              <span style={{ fontSize: '11px', color: trend > 0 ? 'var(--color-success)' : trend < 0 ? 'var(--color-danger)' : 'var(--color-text-muted)' }}>
                {trend > 0 ? `+${trend}` : trend}% {isAr ? 'مقارنة بالشهر السابق' : 'vs last month'}
              </span>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
