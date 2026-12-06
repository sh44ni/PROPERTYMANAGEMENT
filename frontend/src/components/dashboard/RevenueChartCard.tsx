'use client';

import {
  BarChart, Bar, XAxis, YAxis, Tooltip,
  ResponsiveContainer, CartesianGrid,
} from 'recharts';
import { RevenueChartSkeleton } from '@/components/ui/Skeleton';
import { useLanguage } from '@/contexts/LanguageContext';
import { formatCurrency } from '@/lib/formatters';
import type { RevenueDataPoint } from '@/types';
import styles from './RevenueChartCard.module.css';

interface RevenueChartCardProps {
  data?: RevenueDataPoint[];
  isLoading?: boolean;
}

const CustomTooltip = ({ active, payload, label }: {
  active?: boolean;
  payload?: Array<{ name: string; value: number; color: string }>;
  label?: string;
}) => {
  if (!active || !payload?.length) return null;
  return (
    <div className={styles.tooltip}>
      <p className={styles.tooltipLabel}>{label}</p>
      {payload.map((p) => (
        <p key={p.name} style={{ color: p.color, fontSize: '12px' }}>
          {p.name}: {formatCurrency(p.value)}
        </p>
      ))}
    </div>
  );
};

export function RevenueChartCard({ data = [], isLoading }: RevenueChartCardProps) {
  const { lang } = useLanguage();
  const isAr = lang === 'ar';

  if (isLoading) return <RevenueChartSkeleton />;

  return (
    <div className={`${styles.card} glass-card`}>
      <div className={styles.header}>
        <h3 className={styles.title}>{isAr ? 'نظرة عامة على الإيرادات' : 'Revenue Overview'}</h3>
        <div className={styles.legend}>
          <span className={styles.legendItem}>
            <span style={{ width: '10px', height: '10px', borderRadius: '2px', background: 'var(--color-primary)', display: 'inline-block' }} />
            {isAr ? 'الإيرادات' : 'Revenue'}
          </span>
          <span className={styles.legendItem}>
            <span style={{ width: '10px', height: '10px', borderRadius: '2px', background: 'var(--color-danger)', display: 'inline-block' }} />
            {isAr ? 'المصروفات' : 'Expenses'}
          </span>
        </div>
      </div>
      <div className={styles.chart}>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
            <XAxis
              dataKey="month"
              tick={{ fontSize: 11, fill: '#606060' }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 10, fill: '#606060' }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v: number) => `${(v / 1000).toFixed(0)}k`}
            />
            <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
            <Bar dataKey="revenue" name={isAr ? 'الإيرادات' : 'Revenue'} fill="#cea26e" radius={[4, 4, 0, 0]} maxBarSize={32} />
            <Bar dataKey="expenses" name={isAr ? 'المصروفات' : 'Expenses'} fill="#ef4444" radius={[4, 4, 0, 0]} maxBarSize={32} fillOpacity={0.7} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className={styles.sub}>{isAr ? 'آخر 6 أشهر · ر.ع' : 'Last 6 months · OMR'}</p>
    </div>
  );
}
