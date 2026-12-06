'use client';

import {
  Building2, Pencil, Trash2, Eye
} from 'lucide-react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatCurrency } from '@/lib/formatters';
import { buildImageUrl } from '@/lib/utils';
import type { Property } from '@/types';
import styles from './PropertyTableView.module.css';

interface PropertyTableViewProps {
  properties: Property[];
  lang: 'en' | 'ar';
  onEdit: (p: Property) => void;
  onDelete: (p: Property) => void;
  onViewDetails: (p: Property) => void;
  onOpenImages: (images: string[], initialIndex: number, title?: string) => void;
}

export function PropertyTableView({
  properties,
  lang,
  onEdit,
  onDelete,
  onViewDetails,
  onOpenImages,
}: PropertyTableViewProps) {
  return (
    <div className={styles.tableWrapper}>
      <div className={styles.tableScroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th className={styles.th}>{lang === 'ar' ? 'العقار' : 'Property'}</th>
              <th className={styles.th}>{lang === 'ar' ? 'النوع والمعاملة' : 'Type & Listing'}</th>
              <th className={styles.th}>{lang === 'ar' ? 'الحالة' : 'Status'}</th>
              <th className={styles.th}>{lang === 'ar' ? 'الوحدة / المشروع' : 'Unit / Project'}</th>
              <th className={styles.th}>{lang === 'ar' ? 'المواصفات' : 'Specifications'}</th>
              <th className={styles.th}>{lang === 'ar' ? 'السعر' : 'Price'}</th>
              <th className={styles.th}>{lang === 'ar' ? 'المالك' : 'Owner'}</th>
              <th className={styles.th} style={{ textAlign: 'end' }}>
                {lang === 'ar' ? 'الإجراءات' : 'Actions'}
              </th>
            </tr>
          </thead>
          <tbody>
            {properties.map((property) => {
              const images = property.images || [];
              const coverUrl = images.length > 0 ? buildImageUrl(images[0]) : null;

              return (
                <tr
                  key={property.id}
                  className={styles.tr}
                  onClick={() => onViewDetails(property)}
                >
                  {/* Property Info */}
                  <td className={styles.td}>
                    <div className={styles.propertyCol}>
                      {coverUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={coverUrl}
                          alt={property.name}
                          className={styles.thumb}
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenImages(images, 0, property.name);
                          }}
                        />
                      ) : (
                        <div className={styles.thumbPlaceholder}>
                          <Building2 size={18} />
                        </div>
                      )}
                      <div className={styles.propertyInfo}>
                        <span className={styles.propertyName} title={property.name}>
                          {property.name}
                        </span>
                        <span className={styles.propertyCode}>
                          {property.code}
                        </span>
                      </div>
                    </div>
                  </td>

                  {/* Type & Listing */}
                  <td className={styles.td}>
                    <span style={{ fontWeight: 600 }}>{property.type}</span>
                    <span style={{ color: 'var(--color-text-muted)', fontSize: 12 }}>
                      {' '}({property.listingType === 'Rent' ? (lang === 'ar' ? 'إيجار' : 'Rent') : (lang === 'ar' ? 'بيع' : 'Sale')})
                    </span>
                  </td>

                  {/* Status */}
                  <td className={styles.td}>
                    <StatusBadge status={property.status} size="sm" />
                  </td>

                  {/* Unit & Project */}
                  <td className={styles.td}>
                    <div>
                      {property.unitNumber ? (lang === 'ar' ? `وحدة ${property.unitNumber}` : `Unit ${property.unitNumber}`) : '—'}
                    </div>
                    {property.projectName && (
                      <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                        📁 {property.projectName}
                      </div>
                    )}
                  </td>

                  {/* Specifications */}
                  <td className={styles.td}>
                    <div className={styles.specsText}>
                      {[
                        property.bedrooms != null ? `${property.bedrooms} ${lang === 'ar' ? 'غرف' : 'Bed'}` : null,
                        property.bathrooms != null ? `${property.bathrooms} ${lang === 'ar' ? 'حمام' : 'Bath'}` : null,
                        property.areaSqm > 0 ? `${property.areaSqm} ${lang === 'ar' ? 'م²' : 'm²'}` : null,
                      ]
                        .filter(Boolean)
                        .join(' • ') || '—'}
                    </div>
                  </td>

                  {/* Price */}
                  <td className={styles.td}>
                    <span className={styles.priceText}>
                      {formatCurrency(property.price)}
                    </span>
                    {property.listingType === 'Rent' && (
                      <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                        {' '}{lang === 'ar' ? '/ شهر' : '/ mo'}
                      </span>
                    )}
                  </td>

                  {/* Owner */}
                  <td className={styles.td}>
                    <span style={{ color: 'var(--color-text-2)' }}>
                      {property.ownerName || '—'}
                    </span>
                  </td>

                  {/* Actions */}
                  <td
                    className={styles.td}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className={styles.actionsCol}>
                      <button
                        type="button"
                        className={styles.actionBtn}
                        onClick={() => onViewDetails(property)}
                        title={lang === 'ar' ? 'عرض التفاصيل' : 'View details'}
                      >
                        <Eye size={15} />
                      </button>
                      <button
                        type="button"
                        className={styles.actionBtn}
                        onClick={() => onEdit(property)}
                        title={lang === 'ar' ? 'تعديل العقار' : 'Edit property'}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        className={`${styles.actionBtn} ${styles.actionBtnDanger}`}
                        onClick={() => onDelete(property)}
                        title={lang === 'ar' ? 'حذف العقار' : 'Delete property'}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
