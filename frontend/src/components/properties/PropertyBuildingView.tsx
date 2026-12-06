'use client';

import { useMemo } from 'react';
import { Building2 } from 'lucide-react';
import { formatCurrency } from '@/lib/formatters';
import type { Property } from '@/types';
import styles from './PropertyBuildingView.module.css';

interface PropertyBuildingViewProps {
  properties: Property[];
  lang: 'en' | 'ar';
  onViewDetails: (p: Property) => void;
}

export function PropertyBuildingView({
  properties,
  lang,
  onViewDetails,
}: PropertyBuildingViewProps) {
  // Group properties by project
  const groups = useMemo(() => {
    const map = new Map<string, { name: string; items: Property[] }>();

    for (const p of properties) {
      const key = p.projectName || (lang === 'ar' ? 'وحدات مستقلة / عامة' : 'Standalone / Independent Units');
      if (!map.has(key)) {
        map.set(key, { name: key, items: [] });
      }
      map.get(key)!.items.push(p);
    }

    return Array.from(map.values());
  }, [properties, lang]);

  return (
    <div className={styles.container}>
      {groups.map((group) => {
        const available = group.items.filter((p) => p.status === 'Available').length;
        const rented = group.items.filter((p) => p.status === 'Rented').length;
        const sold = group.items.filter((p) => p.status === 'Sold').length;

        return (
          <div key={group.name} className={`${styles.buildingCard} glass-card`}>
            {/* Header */}
            <div className={styles.buildingHeader}>
              <div className={styles.buildingTitleArea}>
                <div className={styles.buildingIconWrap}>
                  <Building2 size={18} />
                </div>
                <div>
                  <h3 className={styles.buildingName}>{group.name}</h3>
                  <span className={styles.buildingSub}>
                    {group.items.length} {lang === 'ar' ? 'وحدة مسجلة' : 'units registered'}
                  </span>
                </div>
              </div>

              <div className={styles.statsPills}>
                <span className={`${styles.statPill} ${styles.statAvailable}`}>
                  {available} {lang === 'ar' ? 'متاح' : 'Available'}
                </span>
                <span className={`${styles.statPill} ${styles.statRented}`}>
                  {rented} {lang === 'ar' ? 'مؤجر' : 'Rented'}
                </span>
                {sold > 0 && (
                  <span className={`${styles.statPill} ${styles.statSold}`}>
                    {sold} {lang === 'ar' ? 'مباع' : 'Sold'}
                  </span>
                )}
              </div>
            </div>

            {/* Units Matrix Grid */}
            <div className={styles.unitsGrid}>
              {group.items.map((prop) => {
                const statusCls =
                  prop.status === 'Available'
                    ? styles.unitTileAvailable
                    : prop.status === 'Rented'
                    ? styles.unitTileRented
                    : styles.unitTileSold;

                return (
                  <div
                    key={prop.id}
                    className={`${styles.unitTile} ${statusCls}`}
                    onClick={() => onViewDetails(prop)}
                    title={lang === 'ar' ? `انقر لعرض ${prop.name}` : `Click to view ${prop.name}`}
                  >
                    <div className={styles.unitTop}>
                      <span className={styles.unitNumber}>
                        {prop.unitNumber ? (lang === 'ar' ? `وحدة ${prop.unitNumber}` : `Unit ${prop.unitNumber}`) : prop.code}
                      </span>
                      <span className={styles.unitType}>{prop.type}</span>
                    </div>

                    <div className={styles.unitPrice}>
                      {formatCurrency(prop.price)}
                    </div>

                    <div className={styles.unitSpecs}>
                      {[
                        prop.bedrooms != null ? `${prop.bedrooms}${lang === 'ar' ? 'غ' : 'B'}` : null,
                        prop.bathrooms != null ? `${prop.bathrooms}${lang === 'ar' ? 'ح' : 'Ba'}` : null,
                        prop.areaSqm > 0 ? `${prop.areaSqm}${lang === 'ar' ? 'م²' : 'm²'}` : null,
                      ]
                        .filter(Boolean)
                        .join(' • ')}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
