'use client';

import { Building2, Wallet, TrendingUp, Layers, CheckCircle2, KeyRound, Home } from 'lucide-react';
import { formatCurrency, formatPercent } from '@/lib/formatters';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Property } from '@/types';
import styles from './PropertyKPIs.module.css';

import type { PropertyCounts } from '@/types/api';

interface PropertyKPIsProps {
  overview?: PropertyCounts;
  properties: Property[];
  statusFilter: string;
  onStatusFilterChange: (status: string) => void;
}

export function PropertyKPIs({
  properties,
  overview,
  statusFilter,
  onStatusFilterChange,
}: PropertyKPIsProps) {
  const { lang } = useLanguage();
  const isAr = lang === 'ar';

  const total = overview?.all ?? properties.length;
  const available = overview?.available ?? properties.filter((p) => p.status === 'Available').length;
  const rented = overview?.rented ?? properties.filter((p) => p.status === 'Rented').length;
  const sold = overview?.sold ?? properties.filter((p) => p.status === 'Sold').length;

  // Monthly potential rent
  const totalRentPotential = overview?.rentPotential ?? properties
    .filter((p) => p.listingType === 'Rent')
    .reduce((sum, p) => sum + (p.price || 0), 0);

  // Occupancy rate calculation
  const rentalUnits = overview?.rentalUnits ?? properties.filter((p) => p.listingType === 'Rent').length;
  const occupancyRate = rentalUnits > 0 ? Math.round((rented / rentalUnits) * 100) : 0;

  // Breakdown of types
  const apartmentsCount = overview?.apartments ?? properties.filter((p) => p.type === 'Apartment').length;
  const villasCount = overview?.villas ?? properties.filter((p) => p.type === 'Villa').length;
  const shopsCount = overview?.shops ?? properties.filter((p) => p.type === 'Shop').length;

  return (
    <div className={styles.grid}>
      {/* 1. Monthly Rent Potential */}
      <div className={`${styles.card} glass-card`}>
        <div className={styles.header}>
          <span className={styles.label}>{isAr ? 'الإيراد الإيجاري المتوقع' : 'Monthly Rent Potential'}</span>
          <div
            className={styles.iconWrap}
            style={{ background: 'rgba(206, 162, 110, 0.15)', color: 'var(--color-primary)' }}
          >
            <Wallet size={16} />
          </div>
        </div>
        <div className={styles.value}>
          {formatCurrency(totalRentPotential)}
        </div>
        <div className={styles.subtext}>
          {isAr ? `عبر ${rentalUnits} عقار معروض للإيجار` : `Across ${rentalUnits} rental properties`}
        </div>
      </div>

      {/* 2. Managed Properties Units */}
      <div className={`${styles.card} glass-card`}>
        <div className={styles.header}>
          <span className={styles.label}>{isAr ? 'الوحدات المدارة' : 'Managed Units'}</span>
          <div
            className={styles.iconWrap}
            style={{ background: 'rgba(59, 130, 246, 0.15)', color: 'var(--color-info)' }}
          >
            <Building2 size={16} />
          </div>
        </div>
        <div className={styles.value}>
          {total} <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--color-text-muted)' }}>{isAr ? 'وحدة' : 'Units'}</span>
        </div>
        <div className={styles.subtext}>
          {isAr
            ? `${apartmentsCount} شقق • ${villasCount} فلل • ${shopsCount} محلات`
            : `${apartmentsCount} apts • ${villasCount} villas • ${shopsCount} shops`}
        </div>
      </div>

      {/* 3. Occupancy Rate with Progress Bar */}
      <div className={`${styles.card} glass-card`}>
        <div className={styles.header}>
          <span className={styles.label}>{isAr ? 'نسبة الإشغال' : 'Occupancy Rate'}</span>
          <div
            className={styles.iconWrap}
            style={{ background: 'rgba(168, 85, 247, 0.15)', color: 'var(--color-success)' }}
          >
            <TrendingUp size={16} />
          </div>
        </div>
        <div className={styles.value}>
          {formatPercent(occupancyRate)}
        </div>
        <div className={styles.progressTrack}>
          <div
            className={styles.progressFill}
            style={{ width: `${occupancyRate}%` }}
          />
        </div>
      </div>

      {/* 4. Occupancy Status Breakdown */}
      <div className={`${styles.card} glass-card`}>
        <div className={styles.header}>
          <span className={styles.label}>{isAr ? 'حالات الوحدات' : 'Occupancy Status'}</span>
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
            className={`${styles.statusPill} ${statusFilter === 'Available' ? styles.statusPillActive : ''}`}
            onClick={() => onStatusFilterChange(statusFilter === 'Available' ? '' : 'Available')}
            title={isAr ? 'تصفية المتاح' : 'Filter by Available'}
          >
            <CheckCircle2 size={12} style={{ color: 'var(--color-success)' }} />
            <span>{isAr ? `متاح: ${available}` : `Available: ${available}`}</span>
          </button>

          <button
            type="button"
            className={`${styles.statusPill} ${statusFilter === 'Rented' ? styles.statusPillActive : ''}`}
            onClick={() => onStatusFilterChange(statusFilter === 'Rented' ? '' : 'Rented')}
            title={isAr ? 'تصفية المؤجر' : 'Filter by Rented'}
          >
            <KeyRound size={12} style={{ color: 'var(--color-info)' }} />
            <span>{isAr ? `مؤجر: ${rented}` : `Rented: ${rented}`}</span>
          </button>

          <button
            type="button"
            className={`${styles.statusPill} ${statusFilter === 'Sold' ? styles.statusPillActive : ''}`}
            onClick={() => onStatusFilterChange(statusFilter === 'Sold' ? '' : 'Sold')}
            title={isAr ? 'تصفية المباع' : 'Filter by Sold'}
          >
            <Home size={12} style={{ color: '#c084fc' }} />
            <span>{isAr ? `مباع: ${sold}` : `Sold: ${sold}`}</span>
          </button>
        </div>
        <div className={styles.subtext}>
          {isAr ? 'انقر لتصفية العقارات' : 'Click a status to toggle filter'}
        </div>
      </div>
    </div>
  );
}
