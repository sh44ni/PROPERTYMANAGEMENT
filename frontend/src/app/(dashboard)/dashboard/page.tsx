'use client';

import dynamic from 'next/dynamic';
import { useLanguage } from '@/contexts/LanguageContext';
import { useApi } from '@/hooks/useApi';
import { RentCollectionCard } from '@/components/dashboard/RentCollectionCard';
import { StatsRow } from '@/components/dashboard/StatsRow';
import { QuickActionsCard } from '@/components/dashboard/QuickActionsCard';
import { PendingPaymentsCard } from '@/components/dashboard/PendingPaymentsCard';
import { AvailablePropertiesCard } from '@/components/dashboard/AvailablePropertiesCard';
import type {
  DashboardStats,
  RentCollectionSummary,
  RevenueDataPoint,
  Rental,
  Property,
} from '@/types';
import styles from './page.module.css';

const RevenueChartCard = dynamic(() => import('@/components/dashboard/RevenueChartCard').then((module) => module.RevenueChartCard), {
  ssr: false,
});

export default function DashboardPage() {
  const { lang } = useLanguage();
  const isAr = lang === 'ar';

  const serverless = process.env.NEXT_PUBLIC_TELAL_SERVERLESS === 'true';
  const overview = useApi<{
    stats: DashboardStats | null;
    rentSummary: RentCollectionSummary | null;
    revenueData: RevenueDataPoint[] | null;
    rentals: Rental[] | null;
    properties: Property[] | null;
  }>(serverless ? '/dashboard/overview' : null);
  const legacyStats = useApi<DashboardStats>(serverless ? null : '/dashboard/stats');
  const legacyRent = useApi<RentCollectionSummary>(serverless ? null : '/dashboard/rent-collection');
  const legacyRevenue = useApi<RevenueDataPoint[]>(serverless ? null : '/dashboard/revenue');
  const legacyRentals = useApi<Rental[]>(serverless ? null : '/rentals?status=pending,overdue');
  const legacyProperties = useApi<Property[]>(serverless ? null : '/properties?status=Available&per_page=6');
  const stats = overview.data?.stats ?? legacyStats.data;
  const rentSummary = overview.data?.rentSummary ?? legacyRent.data;
  const revenueData = overview.data?.revenueData ?? legacyRevenue.data;
  const rentals = overview.data?.rentals ?? legacyRentals.data;
  const properties = overview.data?.properties ?? legacyProperties.data;
  const incomplete = overview.error || (overview.data && Object.values(overview.data).some((part) => part === null));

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

      {incomplete && (
        <p role="status">
          {isAr ? 'تعذّر تحميل بعض بيانات لوحة التحكم. ' : 'Some dashboard data could not be loaded. '}
          <button type="button" className="text-secondary" onClick={overview.refetch}>
            {isAr ? 'إعادة المحاولة' : 'Retry'}
          </button>
        </p>
      )}

      {/* Row 1: Rent collection + Quick actions */}
      <div className={styles.row1}>
        <RentCollectionCard data={rentSummary} isLoading={overview.isLoading || legacyRent.isLoading} />
        <QuickActionsCard />
      </div>

      {/* Row 2: Stats */}
      <StatsRow data={stats} isLoading={overview.isLoading || legacyStats.isLoading} />

      {/* Row 3: Revenue chart + Pending payments */}
      <div className={styles.row3}>
        <RevenueChartCard data={revenueData ?? []} isLoading={overview.isLoading || legacyRevenue.isLoading} />
        <PendingPaymentsCard rentals={rentals ?? []} isLoading={overview.isLoading || legacyRentals.isLoading} />
      </div>

      {/* Row 4: Available properties */}
      <AvailablePropertiesCard properties={properties ?? []} isLoading={overview.isLoading || legacyProperties.isLoading} />
    </div>
  );
}
