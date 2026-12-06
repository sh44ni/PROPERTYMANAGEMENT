'use client';

import { Files, HardDrive, TrendingUp, Layers, FileCheck, FileText, Landmark } from 'lucide-react';
import { formatFileSize, formatPercent } from '@/lib/formatters';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Document } from '@/types';
import styles from './DocumentKPIs.module.css';

interface DocumentKPIsProps {
  documents: Document[];
  selectedDocType: string;
  onSelectDocType: (docType: string) => void;
  projectCount: number;
}

export function DocumentKPIs({
  documents,
  selectedDocType,
  onSelectDocType,
  projectCount,
}: DocumentKPIsProps) {
  const { lang } = useLanguage();
  const isAr = lang === 'ar';

  const total = documents.length;

  const totalBytes = documents.reduce((sum, d) => sum + (d.fileSize || 0), 0);

  const ownershipCount = documents.filter(
    (d) => (d.docType || '').toLowerCase().includes('ownership') || (d.docType || '').toLowerCase().includes('deed') || (d.docType || '').includes('ملكية')
  ).length;

  const permitsCount = documents.filter(
    (d) => (d.docType || '').toLowerCase().includes('permit') || (d.docType || '').toLowerCase().includes('croquis') || (d.docType || '').includes('إباحة') || (d.docType || '').includes('كروكي')
  ).length;

  const plansCount = documents.filter(
    (d) => (d.docType || '').toLowerCase().includes('plan') || (d.docType || '').toLowerCase().includes('drawing') || (d.docType || '').includes('مخطط')
  ).length;

  // Coverage score based on documents uploaded
  const coverageRate = Math.min(100, Math.round((total / Math.max(1, projectCount * 5)) * 100));

  return (
    <div className={styles.grid}>
      {/* 1. Total Vault Assets */}
      <div className={`${styles.card} glass-card`}>
        <div className={styles.header}>
          <span className={styles.label}>{isAr ? 'إجمالي الملفات' : 'Vault Assets'}</span>
          <div
            className={styles.iconWrap}
            style={{ background: 'rgba(206, 162, 110, 0.15)', color: 'var(--color-primary)' }}
          >
            <Files size={16} />
          </div>
        </div>
        <div className={styles.value}>
          {total} <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--color-text-muted)' }}>{isAr ? 'ملف' : 'Files'}</span>
        </div>
        <div className={styles.subtext}>
          {isAr ? `عبر ${projectCount} مجلدات مشاريع` : `Across ${projectCount} project repositories`}
        </div>
      </div>

      {/* 2. Total Storage Volume */}
      <div className={`${styles.card} glass-card`}>
        <div className={styles.header}>
          <span className={styles.label}>{isAr ? 'سعة التخزين' : 'Storage Volume'}</span>
          <div
            className={styles.iconWrap}
            style={{ background: 'rgba(59, 130, 246, 0.15)', color: 'var(--color-info)' }}
          >
            <HardDrive size={16} />
          </div>
        </div>
        <div className={styles.value}>
          {formatFileSize(totalBytes)}
        </div>
        <div className={styles.subtext}>
          {isAr ? 'مساحة الأرشيف العقاري المشفر' : 'Encrypted real estate file storage'}
        </div>
      </div>

      {/* 3. Archival Coverage / Health */}
      <div className={`${styles.card} glass-card`}>
        <div className={styles.header}>
          <span className={styles.label}>{isAr ? 'اكتمال الأرشيف' : 'Vault Health'}</span>
          <div
            className={styles.iconWrap}
            style={{ background: 'rgba(16, 185, 129, 0.15)', color: 'var(--color-success)' }}
          >
            <TrendingUp size={16} />
          </div>
        </div>
        <div className={styles.value}>
          {formatPercent(coverageRate)}
        </div>
        <div className={styles.progressTrack}>
          <div
            className={styles.progressFill}
            style={{ width: `${coverageRate}%` }}
          />
        </div>
      </div>

      {/* 4. Document Types Breakdown */}
      <div className={`${styles.card} glass-card`}>
        <div className={styles.header}>
          <span className={styles.label}>{isAr ? 'تصنيفات الملفات' : 'File Types'}</span>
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
            className={`${styles.statusPill} ${
              selectedDocType.includes('Ownership') || selectedDocType.includes('ملكية') ? styles.statusPillActive : ''
            }`}
            onClick={() =>
              onSelectDocType(selectedDocType.includes('Ownership') || selectedDocType.includes('ملكية') ? '' : (isAr ? 'سند ملكية العقار' : 'Property Ownership'))
            }
            title={isAr ? 'تصفية بسندات الملكية' : 'Filter by Ownership'}
          >
            <Landmark size={12} style={{ color: 'var(--color-primary)' }} />
            <span>{isAr ? `الصكوك: ${ownershipCount}` : `Deeds: ${ownershipCount}`}</span>
          </button>

          <button
            type="button"
            className={`${styles.statusPill} ${
              selectedDocType.includes('Permit') || selectedDocType.includes('إباحة') ? styles.statusPillActive : ''
            }`}
            onClick={() =>
              onSelectDocType(selectedDocType.includes('Permit') || selectedDocType.includes('إباحة') ? '' : (isAr ? 'إباحة / ترخيص البناء' : 'Building Permit'))
            }
            title={isAr ? 'تصفية بتراخيص البناء' : 'Filter by Permits'}
          >
            <FileCheck size={12} style={{ color: 'var(--color-success)' }} />
            <span>{isAr ? `التراخيص: ${permitsCount}` : `Permits: ${permitsCount}`}</span>
          </button>

          <button
            type="button"
            className={`${styles.statusPill} ${
              selectedDocType.includes('Plan') || selectedDocType.includes('مخطط') ? styles.statusPillActive : ''
            }`}
            onClick={() =>
              onSelectDocType(selectedDocType.includes('Plan') || selectedDocType.includes('مخطط') ? '' : (isAr ? 'المخططات والرسومات الهندسية' : 'Plans / Drawings'))
            }
            title={isAr ? 'تصفية بالمخططات' : 'Filter by Plans'}
          >
            <FileText size={12} style={{ color: '#60a5fa' }} />
            <span>{isAr ? `المخططات: ${plansCount}` : `Plans: ${plansCount}`}</span>
          </button>
        </div>
        <div className={styles.subtext}>
          {isAr ? 'انقر لتصفية نوع المستند' : 'Click a type to toggle filter'}
        </div>
      </div>
    </div>
  );
}
