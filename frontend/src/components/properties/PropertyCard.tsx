'use client';

import { useState, useRef, useEffect } from 'react';
import {
  MoreVertical, Bed, Bath, Square, Building2,
  Image as ImageIcon, Pencil, Trash2, Eye,
  CheckCircle2, KeyRound, Home, ArrowUpRight
} from 'lucide-react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatCurrency } from '@/lib/formatters';
import { buildImageUrl } from '@/lib/utils';
import type { Property, PropertyStatus } from '@/types';
import styles from './PropertyCard.module.css';

interface PropertyCardProps {
  property: Property;
  lang: 'en' | 'ar';
  onEdit: (p: Property) => void;
  onDelete: (p: Property) => void;
  onViewDetails: (p: Property) => void;
  onStatusChange: (p: Property, status: PropertyStatus) => void;
  onOpenImages: (images: string[], initialIndex: number, title?: string) => void;
}

export function PropertyCard({
  property,
  lang,
  onEdit,
  onDelete,
  onViewDetails,
  onStatusChange,
  onOpenImages,
}: PropertyCardProps) {
  const isAr = lang === 'ar';
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    if (menuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen]);

  const images = property.images || [];
  const coverUrl = images.length > 0 ? buildImageUrl(images[0]) : null;
  const isRent = property.listingType === 'Rent';

  return (
    <div className={`${styles.card} glass-card`} onClick={() => onViewDetails(property)}>
      {/* ── Cover Image Banner ── */}
      <div className={styles.coverWrap}>
        {coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={coverUrl}
            alt={property.name}
            className={styles.cover}
            onClick={(e) => {
              e.stopPropagation();
              onOpenImages(images, 0, property.name);
            }}
          />
        ) : (
          <div className={styles.placeholder}>
            <Building2 size={38} className={styles.placeholderIcon} />
            <span className={styles.placeholderText}>
              {isAr ? 'لا توجد صور مرفقة' : 'No photos uploaded'}
            </span>
          </div>
        )}

        <div className={styles.coverOverlay} />

        {/* Top Badges */}
        <div className={styles.badgesTop}>
          <span
            className={`${styles.listingBadge} ${
              isRent ? styles.listingRent : styles.listingSale
            }`}
          >
            {isRent ? (isAr ? 'للإيجار' : 'For Rent') : (isAr ? 'للبيع' : 'For Sale')}
          </span>
          <StatusBadge status={property.status} size="sm" />
        </div>

        {/* Photo count pill */}
        {images.length > 0 && (
          <div
            className={styles.photoCount}
            onClick={(e) => {
              e.stopPropagation();
              onOpenImages(images, 0, property.name);
            }}
            title={isAr ? 'عرض معرض الصور' : 'View photo gallery'}
          >
            <ImageIcon size={12} />
            <span>{images.length}</span>
          </div>
        )}
      </div>

      {/* ── Body ── */}
      <div className={styles.body}>
        {/* Code, Unit, Type */}
        <div className={styles.headerRow}>
          <div className={styles.codeArea}>
            <span className={styles.code}>{property.code}</span>
            {property.unitNumber && (
              <span className={styles.unitBadge}>
                {isAr ? `وحدة ${property.unitNumber}` : `Unit ${property.unitNumber}`}
              </span>
            )}
            <span className={styles.typeBadge}>{property.type}</span>
          </div>
        </div>

        {/* Name */}
        <h3 className={styles.name} title={property.name}>
          {property.name}
        </h3>

        {/* Project / Location info */}
        {(property.projectName || property.areaName) && (
          <div className={styles.projectInfo}>
            {property.projectName && (
              <span className={styles.projectTag} title={`${isAr ? 'المشروع:' : 'Project:'} ${property.projectName}`}>
                📁 {property.projectName}
              </span>
            )}
            {property.projectName && property.areaName && <span className={styles.dot}>•</span>}
            {property.areaName && (
              <span className={styles.areaTag} title={`${isAr ? 'المنطقة:' : 'District:'} ${property.areaName}`}>
                📍 {property.areaName}
              </span>
            )}
          </div>
        )}

        {/* Luxury Specs Ribbon */}
        <div className={styles.specsRow}>
          {property.bedrooms != null && (
            <div className={styles.specItem} title={isAr ? 'غرف النوم' : 'Bedrooms'}>
              <Bed size={13} className={styles.specIconGold} />
              <span>{property.bedrooms} {isAr ? 'غرف' : 'Bed'}</span>
            </div>
          )}
          {property.bathrooms != null && (
            <div className={styles.specItem} title={isAr ? 'دورات المياه' : 'Bathrooms'}>
              <Bath size={13} className={styles.specIconCyan} />
              <span>{property.bathrooms} {isAr ? 'حمام' : 'Bath'}</span>
            </div>
          )}
          {property.areaSqm > 0 && (
            <div className={styles.specItem} title={isAr ? 'المساحة بالمتر المربع' : 'Area in m²'}>
              <Square size={12} className={styles.specIconGreen} />
              <span>{property.areaSqm} {isAr ? 'م²' : 'm²'}</span>
            </div>
          )}
          {property.floor != null && (
            <div className={styles.specItem} title={isAr ? 'الطابق' : 'Floor'}>
              <span className={styles.floorText}>{isAr ? `طابق ${property.floor}` : `Fl ${property.floor}`}</span>
            </div>
          )}
        </div>

        {/* Footer: Gold Price & Actions */}
        <div className={styles.footer}>
          <div className={styles.priceWrap}>
            <span className={styles.priceLabel}>
              {isRent ? (isAr ? 'الإيجار الشهري' : 'Monthly Rent') : (isAr ? 'سعر البيع' : 'Sale Price')}
            </span>
            <div className={styles.priceVal}>
              {formatCurrency(property.price)}
              {isRent && <span className={styles.pricePeriod}> {isAr ? '/ شهر' : '/ mo'}</span>}
            </div>
          </div>

          <div className={styles.actionsWrap}>
            <button
              type="button"
              className={styles.quickDetailBtn}
              onClick={(e) => {
                e.stopPropagation();
                onViewDetails(property);
              }}
              title={isAr ? 'عرض التفاصيل' : 'View Details'}
            >
              <ArrowUpRight size={14} />
            </button>

            <div className={styles.menuWrap} ref={menuRef} onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className={styles.kebabBtn}
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-label="Property options"
                title={isAr ? 'خيارات إضافية' : 'Options'}
              >
                <MoreVertical size={16} />
              </button>

              {menuOpen && (
                <div className={`${styles.dropdown} glass-card-elevated animate-scale`}>
                  <button
                    type="button"
                    className={styles.menuItem}
                    onClick={() => {
                      setMenuOpen(false);
                      onViewDetails(property);
                    }}
                  >
                    <Eye size={14} />
                    <span>{isAr ? 'عرض التفاصيل' : 'View Details'}</span>
                  </button>

                  <button
                    type="button"
                    className={styles.menuItem}
                    onClick={() => {
                      setMenuOpen(false);
                      onEdit(property);
                    }}
                  >
                    <Pencil size={14} />
                    <span>{isAr ? 'تعديل العقار' : 'Edit Property'}</span>
                  </button>

                  <div className={styles.menuDivider} />

                  {/* Quick Status Toggles */}
                  {property.status !== 'Available' && (
                    <button
                      type="button"
                      className={styles.menuItem}
                      onClick={() => {
                        setMenuOpen(false);
                        onStatusChange(property, 'Available');
                      }}
                    >
                      <CheckCircle2 size={14} style={{ color: 'var(--color-success, #22c55e)' }} />
                      <span>{isAr ? 'تعيين كمتاح' : 'Set Available'}</span>
                    </button>
                  )}

                  {property.status !== 'Rented' && (
                    <button
                      type="button"
                      className={styles.menuItem}
                      onClick={() => {
                        setMenuOpen(false);
                        onStatusChange(property, 'Rented');
                      }}
                    >
                      <KeyRound size={14} style={{ color: '#38bdf8' }} />
                      <span>{isAr ? 'تعيين كمؤجر' : 'Set Rented'}</span>
                    </button>
                  )}

                  {property.status !== 'Sold' && (
                    <button
                      type="button"
                      className={styles.menuItem}
                      onClick={() => {
                        setMenuOpen(false);
                        onStatusChange(property, 'Sold');
                      }}
                    >
                      <Home size={14} style={{ color: '#a855f7' }} />
                      <span>{isAr ? 'تعيين كمباع' : 'Set Sold'}</span>
                    </button>
                  )}

                  <div className={styles.menuDivider} />

                  <button
                    type="button"
                    className={`${styles.menuItem} ${styles.menuItemDanger}`}
                    onClick={() => {
                      setMenuOpen(false);
                      onDelete(property);
                    }}
                  >
                    <Trash2 size={14} />
                    <span>{isAr ? 'حذف العقار' : 'Delete Property'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
