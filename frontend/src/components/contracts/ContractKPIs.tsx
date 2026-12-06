'use client';

import { FileText, KeyRound, Building, Layers, FileEdit } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { formatCurrency } from '@/lib/formatters';
import type { RentalContract, SaleContract } from '@/types';
import styles from './ContractKPIs.module.css';

interface ContractKPIsProps {
  rentalContracts: RentalContract[];
  saleContracts: SaleContract[];
  selectedType: string;
  onSelectType: (type: string) => void;
}

export function ContractKPIs({
  rentalContracts,
  saleContracts,
  selectedType,
  onSelectType,
}: ContractKPIsProps) {
  const { lang } = useLanguage();
  const isAr = lang === 'ar';

  const totalRental = rentalContracts.length;
  const totalSale = saleContracts.length;
  const totalContracts = totalRental + totalSale;

  const monthlyRentalVolume = rentalContracts
    .filter((r) => r.status !== 'draft')
    .reduce((sum, r) => sum + (r.monthlyRent || 0), 0);

  const salesPortfolioVolume = saleContracts
    .filter((s) => s.status !== 'draft')
    .reduce((sum, s) => sum + (s.totalPrice || 0), 0);

  const signedCount =
    rentalContracts.filter((r) => r.status === 'signed').length +
    saleContracts.filter((s) => s.status === 'signed' || s.status === 'completed').length;

  const draftCount =
    rentalContracts.filter((r) => r.status === 'draft').length +
    saleContracts.filter((s) => s.status === 'draft').length;

  const signedRate = totalContracts > 0 ? Math.round((signedCount / totalContracts) * 100) : 0;

  return (
    <div className={styles.grid}>
      {/* 1. Total Agreements */}
      <div className={`${styles.card} glass-card`}>
        <div className={styles.header}>
          <span className={styles.label}>{isAr ? 'إجمالي العقود' : 'Total Agreements'}</span>
          <div
            className={styles.iconWrap}
            style={{ background: 'rgba(206, 162, 110, 0.15)', color: 'var(--color-primary)' }}
          >
            <FileText size={16} />
          </div>
        </div>
        <div className={styles.value}>
          {totalContracts} <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--color-text-muted)' }}>{isAr ? 'عقد' : 'Agreements'}</span>
        </div>
        <div className={styles.subtext}>
          {isAr ? `${totalRental} إيجار • ${totalSale} بيع وبناء` : `${totalRental} Rental • ${totalSale} Sale & Build`}
        </div>
      </div>

      {/* 2. Monthly Rental Volume */}
      <div className={`${styles.card} glass-card`}>
        <div className={styles.header}>
          <span className={styles.label}>{isAr ? 'حجم الإيجارات الشهري' : 'Rental Volume'}</span>
          <div
            className={styles.iconWrap}
            style={{ background: 'rgba(16, 185, 129, 0.15)', color: 'var(--color-success)' }}
          >
            <KeyRound size={16} />
          </div>
        </div>
        <div className={styles.value} style={{ color: 'var(--color-success)' }}>
          {formatCurrency(monthlyRentalVolume)} <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-text-muted)' }}>{isAr ? '/ شهر' : '/ mo'}</span>
        </div>
        <div className={styles.subtext}>
          {isAr ? 'الإيرادات الشهرية التعاقدية النشطة' : 'Active contracted monthly revenue'}
        </div>
      </div>

      {/* 3. Sales Portfolio Value */}
      <div className={`${styles.card} glass-card`}>
        <div className={styles.header}>
          <span className={styles.label}>{isAr ? 'محفظة المبيعات' : 'Sales Portfolio'}</span>
          <div
            className={styles.iconWrap}
            style={{ background: 'rgba(59, 130, 246, 0.15)', color: 'var(--color-info)' }}
          >
            <Building size={16} />
          </div>
        </div>
        <div className={styles.value} style={{ color: 'var(--color-info)' }}>
          {formatCurrency(salesPortfolioVolume)}
        </div>
        <div className={styles.progressTrack}>
          <div
            className={styles.progressFill}
            style={{ width: `${signedRate}%` }}
          />
        </div>
      </div>

      {/* 4. Contract Status Pills */}
      <div className={`${styles.card} glass-card`}>
        <div className={styles.header}>
          <span className={styles.label}>{isAr ? 'أنواع العقود' : 'Contract Types'}</span>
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
            className={`${styles.statusPill} ${selectedType === 'rental' ? styles.statusPillActive : ''}`}
            onClick={() => onSelectType(selectedType === 'rental' ? '' : 'rental')}
            title={isAr ? 'تصفية عقود الإيجار' : 'Filter Rental Contracts'}
          >
            <KeyRound size={12} style={{ color: 'var(--color-success)' }} />
            <span>{isAr ? `إيجار: ${totalRental}` : `Rental: ${totalRental}`}</span>
          </button>

          <button
            type="button"
            className={`${styles.statusPill} ${selectedType === 'sale' ? styles.statusPillActive : ''}`}
            onClick={() => onSelectType(selectedType === 'sale' ? '' : 'sale')}
            title={isAr ? 'تصفية عقود البيع' : 'Filter Sale Contracts'}
          >
            <Building size={12} style={{ color: 'var(--color-info)' }} />
            <span>{isAr ? `بيع: ${totalSale}` : `Sale: ${totalSale}`}</span>
          </button>

          <button
            type="button"
            className={`${styles.statusPill} ${selectedType === 'draft' ? styles.statusPillActive : ''}`}
            onClick={() => onSelectType(selectedType === 'draft' ? '' : 'draft')}
            title={isAr ? 'تصفية المسودات' : 'Filter Drafts'}
          >
            <FileEdit size={12} style={{ color: 'var(--color-text-muted)' }} />
            <span>{isAr ? `مسودة: ${draftCount}` : `Drafts: ${draftCount}`}</span>
          </button>
        </div>
        <div className={styles.subtext}>
          {isAr ? 'انقر على نوع لتصفية القائمة' : 'Click a type to toggle filter'}
        </div>
      </div>
    </div>
  );
}
