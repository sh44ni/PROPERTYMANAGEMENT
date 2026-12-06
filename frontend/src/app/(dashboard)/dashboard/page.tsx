'use client';

import { useLanguage } from '@/contexts/LanguageContext';
import { useApi } from '@/hooks/useApi';
import { RentCollectionCard } from '@/components/dashboard/RentCollectionCard';
import { StatsRow } from '@/components/dashboard/StatsRow';
import { QuickActionsCard } from '@/components/dashboard/QuickActionsCard';
import { PendingPaymentsCard } from '@/components/dashboard/PendingPaymentsCard';
import { RevenueChartCard } from '@/components/dashboard/RevenueChartCard';
import { AvailablePropertiesCard } from '@/components/dashboard/AvailablePropertiesCard';
import type {
  DashboardStats,
  RentCollectionSummary,
  RevenueDataPoint,
  Rental,
  Property,
} from '@/types';
import styles from './page.module.css';

export default function DashboardPage() {
  const { lang } = useLanguage();
  const isAr = lang === 'ar';

  const { data: stats, isLoading: loadingStats } = useApi<DashboardStats>('/dashboard/stats');
  const { data: rentSummary, isLoading: loadingRent } = useApi<RentCollectionSummary>('/dashboard/rent-collection');
  const { data: revenueData, isLoading: loadingRevenue } = useApi<RevenueDataPoint[]>('/dashboard/revenue');
  const { data: rentals, isLoading: loadingRentals } = useApi<Rental[]>('/rentals?status=pending,overdue');
  const { data: properties, isLoading: loadingProperties } = useApi<Property[]>('/properties?status=Available&per_page=6');

  return (
    <div className={styles.page}>
      {/* Page title */}
      <div className={styles.pageHeader}>
        <h1 className="text-display">{isAr ? 'لوحة التحكم' : 'Dashboard'}</h1>
        <p className="text-body text-secondary">
          {isAr
            ? 'مرحباً بك مجدداً. إليك نظرة عامة على المحفظة العقارية والعمليات.'
            : "Welcome back. Here's your property overview."}
        </p>
      </div>

      {/* Row 1: Rent collection + Quick actions */}
      <div className={styles.row1}>
        <RentCollectionCard data={rentSummary} isLoading={loadingRent} />
        <QuickActionsCard />
      </div>

      {/* Row 2: Stats */}
      <StatsRow data={stats} isLoading={loadingStats} />

      {/* Row 3: Revenue chart + Pending payments */}
      <div className={styles.row3}>
        <RevenueChartCard data={revenueData ?? []} isLoading={loadingRevenue} />
        <PendingPaymentsCard rentals={rentals ?? []} isLoading={loadingRentals} />
      </div>

      {/* Row 4: Available properties */}
      <AvailablePropertiesCard properties={properties ?? []} isLoading={loadingProperties} />
    </div>
  );
}
