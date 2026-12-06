'use client';

import Link from 'next/link';
import { Building2 } from 'lucide-react';
import { formatCurrency } from '@/lib/formatters';
import { buildImageUrl } from '@/lib/utils';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { EmptyState } from '@/components/ui/EmptyState';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Property } from '@/types';
import styles from './AvailablePropertiesCard.module.css';

interface AvailablePropertiesCardProps {
  properties?: Property[];
  isLoading?: boolean;
}

export function AvailablePropertiesCard({ properties = [], isLoading }: AvailablePropertiesCardProps) {
  const { lang } = useLanguage();
  const isAr = lang === 'ar';

  const available = properties.filter((p) => p.status === 'Available');

  return (
    <div className={`${styles.card} glass-card`}>
      <div className={styles.header}>
        <h3 className={styles.title}>{isAr ? 'العقارات المتاحة' : 'Available Properties'}</h3>
        <Link href="/properties" className={styles.link}>{isAr ? 'عرض الكل' : 'View all'}</Link>
      </div>

      {isLoading ? (
        <div className={styles.scroll}>
          {[...Array(3)].map((_, i) => (
            <div key={i} className={`skeleton ${styles.propSk}`} />
          ))}
        </div>
      ) : available.length === 0 ? (
        <EmptyState icon={Building2} title={isAr ? 'لا توجد عقارات متاحة حالياً' : 'No available properties'} />
      ) : (
        <div className={styles.scroll}>
          {available.map((prop) => (
            <Link key={prop.id} href={`/properties?id=${prop.id}`} className={styles.propCard}>
              <div className={styles.imgWrap}>
                {prop.images?.[0] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={buildImageUrl(prop.images[0])} alt={prop.name} className={styles.img} />
                ) : (
                  <div className={styles.imgPlaceholder}>
                    <Building2 size={24} style={{ color: 'var(--color-text-muted)' }} />
                  </div>
                )}
              </div>
              <div className={styles.info}>
                <span className={styles.propName}>{prop.name}</span>
                {prop.areaName && <span className={styles.propArea}>{prop.areaName}</span>}
                <div className={styles.propMeta}>
                  <StatusBadge status={prop.listingType === 'Sale' ? 'Available' : 'Available'} size="sm" />
                  <span className={styles.price}>{formatCurrency(prop.price)}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
