'use client';

import { useState, useEffect } from 'react';
import {
  X,
  Pencil, CheckCircle2, KeyRound, Home
} from 'lucide-react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Button } from '@/components/ui/Button';
import { ImageViewer } from '@/components/ui/ImageViewer';
import { ExportActions } from '@/components/ui/ExportActions';
import { exportToExcel, exportToPdfTable } from '@/lib/exportUtils';
import { useToast } from '@/hooks/useToast';
import { formatCurrency } from '@/lib/formatters';
import { buildImageUrl } from '@/lib/utils';
import type { Property, PropertyStatus } from '@/types';
import styles from './PropertyDetailSheet.module.css';

interface PropertyDetailSheetProps {
  property: Property | null;
  onClose: () => void;
  onEdit: (p: Property) => void;
  onStatusChange: (p: Property, status: PropertyStatus) => void;
  lang: 'en' | 'ar';
}

export function PropertyDetailSheet({
  property,
  onClose,
  onEdit,
  onStatusChange,
  lang,
}: PropertyDetailSheetProps) {
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);
  const { toast } = useToast();

  // Close on Escape & lock body scroll
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  if (!property) return null;

  const images = property.images || [];
  const isRent = property.listingType === 'Rent';
  const isAr = lang === 'ar';

  const handleOpenViewer = (index = 0) => {
    setViewerIndex(index);
    setViewerOpen(true);
  };

  // Export property datasheet to Excel
  const handleExportExcel = () => {
    exportToExcel({
      fileName: `Unit_Datasheet_${property.code}_${property.name.replace(/\s+/g, '_')}`,
      sheetName: isAr ? 'بطاقة العقار' : 'Property Datasheet',
      columns: [
        { header: isAr ? 'الخاصية' : 'Specification', key: 'label' },
        { header: isAr ? 'القيمة' : 'Value', key: 'value' },
      ],
      data: [
        { label: isAr ? 'رمز العقار' : 'Property Code', value: property.code },
        { label: isAr ? 'اسم العقار' : 'Property Name', value: property.name },
        { label: isAr ? 'رقم الوحدة' : 'Unit Number', value: property.unitNumber || '—' },
        { label: isAr ? 'النوع' : 'Type', value: property.type },
        { label: isAr ? 'نوع المعاملة' : 'Listing Type', value: property.listingType },
        { label: isAr ? 'الحالة' : 'Status', value: property.status },
        { label: isAr ? 'السعر (ر.ع)' : 'Price (OMR)', value: Number(property.price || 0).toFixed(3) },
        { label: isAr ? 'المساحة (م²)' : 'Area (sqm)', value: property.areaSqm || '—' },
        { label: isAr ? 'غرف النوم' : 'Bedrooms', value: property.bedrooms || '—' },
        { label: isAr ? 'دورات المياه' : 'Bathrooms', value: property.bathrooms || '—' },
        { label: isAr ? 'الطابق' : 'Floor', value: property.floor || '—' },
        { label: isAr ? 'المشروع' : 'Project', value: property.projectName || '—' },
        { label: isAr ? 'المالك' : 'Owner', value: property.ownerName || '—' },
        { label: isAr ? 'المنطقة' : 'District', value: property.areaName || '—' },
      ],
    });
    toast({ type: 'success', message: isAr ? 'تم تصدير بطاقة العقار إلى Excel' : 'Property datasheet exported to Excel' });
  };

  // Export property datasheet to PDF
  const handleExportPdf = () => {
    exportToPdfTable({
      title: `${isAr ? 'بطاقة المواصفات العقارية:' : 'Property Specification Datasheet:'} ${property.name}`,
      subtitle: `${isAr ? 'رمز العقار:' : 'Code:'} ${property.code} | ${property.type} | ${property.listingType === 'Rent' ? (isAr ? 'للإيجار' : 'For Rent') : (isAr ? 'للبيع' : 'For Sale')}`,
      isArabic: isAr,
      kpis: [
        { label: isAr ? 'السعر / القيمة' : 'Price / Rent', value: `OMR ${Number(property.price || 0).toFixed(3)}`, color: '#cea26e' },
        { label: isAr ? 'الحالة' : 'Status', value: property.status, color: property.status === 'Available' ? '#22c55e' : '#38bdf8' },
        { label: isAr ? 'المساحة' : 'Area', value: `${property.areaSqm || 0} m²` },
        { label: isAr ? 'الغرف / الحمامات' : 'Beds / Baths', value: `${property.bedrooms || 0}B / ${property.bathrooms || 0}Ba` },
      ],
      columns: [
        isAr ? 'المواصفة' : 'Specification',
        isAr ? 'التفاصيل' : 'Detail',
      ],
      rows: [
        [isAr ? 'اسم العقار' : 'Property Name', property.name],
        [isAr ? 'الرمز' : 'Code', property.code],
        [isAr ? 'رقم الوحدة' : 'Unit #', property.unitNumber || '—'],
        [isAr ? 'النوع' : 'Type', property.type],
        [isAr ? 'المعاملة' : 'Listing', property.listingType],
        [isAr ? 'المشروع / المبنى' : 'Project / Building', property.projectName || '—'],
        [isAr ? 'المالك' : 'Owner', property.ownerName || '—'],
        [isAr ? 'المنطقة' : 'District', property.areaName || '—'],
        [isAr ? 'الطابق' : 'Floor', String(property.floor ?? '—')],
        [isAr ? 'عداد الكهرباء' : 'Electricity Meter', property.electricityMeter || '—'],
      ],
      fileName: `Datasheet_${property.code}`,
    });
  };

  return (
    <>
      <div className={styles.backdrop} onClick={onClose}>
        <div
          className={`${styles.modal} glass-card-elevated`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className={styles.header}>
            <div className={styles.headerInfo}>
              <span className={styles.code}>{property.code}</span>
              {property.unitNumber && (
                <span className={styles.unitBadge}>{isAr ? `وحدة ${property.unitNumber}` : `Unit ${property.unitNumber}`}</span>
              )}
              <StatusBadge status={property.status} size="sm" />
            </div>
            <div className={styles.headerRightActions}>
              <ExportActions
                onExportExcel={handleExportExcel}
                onExportPdf={handleExportPdf}
              />
              <button
                type="button"
                className={styles.closeBtn}
                onClick={onClose}
                aria-label={isAr ? 'إغلاق' : 'Close modal'}
              >
                <X size={20} />
              </button>
            </div>
          </div>

          {/* Scrollable Content */}
          <div className={styles.content}>
            {/* Title & Price */}
            <div className={styles.titleRow}>
              <div>
                <h2 className={styles.title}>{property.name}</h2>
                <span style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
                  {property.type} • {property.listingType === 'Rent' ? (isAr ? 'للإيجار' : 'For Rent') : (isAr ? 'للبيع' : 'For Sale')}
                </span>
              </div>
              <div className={styles.priceArea}>
                <span className={styles.price}>
                  {formatCurrency(property.price)}
                </span>
                {isRent && <span className={styles.pricePeriod}>{isAr ? '/ شهرياً' : '/ month'}</span>}
              </div>
            </div>

            {/* Photo Gallery with Gesture Viewer Trigger */}
            {images.length > 0 && (
              <div className={styles.galleryWrap}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={buildImageUrl(images[0])}
                  alt={property.name}
                  className={styles.coverImg}
                  onClick={() => handleOpenViewer(0)}
                  title={isAr ? 'انقر لفتح عارض الصور' : 'Click to open gesture image viewer'}
                />

                {images.length > 1 && (
                  <div className={styles.thumbStrip}>
                    {images.map((img, idx) => (
                      <div
                        key={idx}
                        className={styles.thumbItem}
                        onClick={() => handleOpenViewer(idx)}
                        title={isAr ? `عرض الصورة ${idx + 1}` : `View photo ${idx + 1}`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={buildImageUrl(img)}
                          alt={`Thumbnail ${idx + 1}`}
                          className={styles.thumbImg}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Key Specifications Grid */}
            <div className={styles.specsGrid}>
              <div className={styles.specCard}>
                <span className={styles.specLabel}>{isAr ? 'المساحة الإجمالية' : 'Total Area'}</span>
                <span className={styles.specVal}>
                  {property.areaSqm > 0 ? (isAr ? `${property.areaSqm} م²` : `${property.areaSqm} m²`) : '—'}
                </span>
              </div>
              <div className={styles.specCard}>
                <span className={styles.specLabel}>{isAr ? 'غرف النوم' : 'Bedrooms'}</span>
                <span className={styles.specVal}>
                  {property.bedrooms != null ? (isAr ? `${property.bedrooms} غرف` : `${property.bedrooms} Beds`) : '—'}
                </span>
              </div>
              <div className={styles.specCard}>
                <span className={styles.specLabel}>{isAr ? 'دورات المياه' : 'Bathrooms'}</span>
                <span className={styles.specVal}>
                  {property.bathrooms != null ? (isAr ? `${property.bathrooms} حمامات` : `${property.bathrooms} Baths`) : '—'}
                </span>
              </div>
              <div className={styles.specCard}>
                <span className={styles.specLabel}>{isAr ? 'الطابق' : 'Floor'}</span>
                <span className={styles.specVal}>
                  {property.floor != null ? (isAr ? `الطابق ${property.floor}` : `Floor ${property.floor}`) : '—'}
                </span>
              </div>
            </div>

            {/* Location & Project / Building Information */}
            {(property.location || property.projectName) && (
              <div className={styles.metaSection}>
                <span className={styles.sectionHeader}>{isAr ? 'الموقع والمشروع' : 'Location & Project'}</span>
                <div className={styles.metaGrid}>
                  {property.location && (
                    <div className={styles.metaRow}>
                      <span className={styles.metaLabel}>{isAr ? 'عنوان الموقع' : 'Location Address'}</span>
                      <span className={styles.metaValue}>{property.location}</span>
                    </div>
                  )}
                  {property.projectName && (
                    <div className={styles.metaRow}>
                      <span className={styles.metaLabel}>{isAr ? 'اسم المشروع' : 'Project Name'}</span>
                      <span className={styles.metaValue}>{property.projectName}</span>
                    </div>
                  )}
                  {property.unitNumber && (
                    <div className={styles.metaRow}>
                      <span className={styles.metaLabel}>{isAr ? 'رقم الوحدة' : 'Unit Designation'}</span>
                      <span className={styles.metaValue}>{isAr ? `وحدة ${property.unitNumber}` : `Unit ${property.unitNumber}`}</span>
                    </div>
                  )}
                  {property.balconies != null && (
                    <div className={styles.metaRow}>
                      <span className={styles.metaLabel}>{isAr ? 'عدد الشرفات' : 'Balconies'}</span>
                      <span className={styles.metaValue}>{property.balconies}</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Ownership Information */}
            {property.ownerName && (
              <div className={styles.metaSection}>
                <span className={styles.sectionHeader}>{isAr ? 'بيانات الملكية' : 'Ownership Details'}</span>
                <div className={styles.metaGrid}>
                  <div className={styles.metaRow}>
                    <span className={styles.metaLabel}>{isAr ? 'مالك العقار' : 'Property Owner'}</span>
                    <span className={styles.metaValue}>{property.ownerName}</span>
                  </div>
                  <div className={styles.metaRow}>
                    <span className={styles.metaLabel}>{isAr ? 'جهة الإدارة' : 'Management'}</span>
                    <span className={styles.metaValue}>{isAr ? 'تلال البداية لإدارة العقارات' : 'Telal Al-Bidaya'}</span>
                  </div>
                </div>
              </div>
            )}

            {/* Utility & Maintenance Details */}
            {(property.electricityMeter || property.maintenance) && (
              <div className={styles.metaSection}>
                <span className={styles.sectionHeader}>{isAr ? 'الخدمات والصيانة' : 'Utilities & Maintenance'}</span>
                <div className={styles.metaGrid}>
                  {property.electricityMeter && (
                    <div className={styles.metaRow}>
                      <span className={styles.metaLabel}>{isAr ? 'رقم عداد الكهرباء' : 'Electricity Meter No.'}</span>
                      <span className={styles.metaValue}>{property.electricityMeter}</span>
                    </div>
                  )}
                  {property.maintenance && (
                    <div className={styles.metaRow}>
                      <span className={styles.metaLabel}>{isAr ? 'ملاحظات الصيانة' : 'Maintenance Notes'}</span>
                      <span className={styles.metaValue}>{property.maintenance}</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className={styles.footer}>
            {/* Quick Status Change */}
            {property.status !== 'Available' && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onStatusChange(property, 'Available')}
              >
                <CheckCircle2 size={14} style={{ color: 'var(--color-success)' }} />
                {isAr ? 'تعيين كمتاح' : 'Set Available'}
              </Button>
            )}
            {property.status !== 'Rented' && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onStatusChange(property, 'Rented')}
              >
                <KeyRound size={14} style={{ color: 'var(--color-info)' }} />
                {isAr ? 'تعيين كمؤجر' : 'Set Rented'}
              </Button>
            )}
            {property.status !== 'Sold' && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onStatusChange(property, 'Sold')}
              >
                <Home size={14} style={{ color: '#c084fc' }} />
                {isAr ? 'تعيين كمباع' : 'Set Sold'}
              </Button>
            )}

            <Button
              size="sm"
              onClick={() => {
                onClose();
                onEdit(property);
              }}
            >
              <Pencil size={14} />
              {isAr ? 'تعديل العقار' : 'Edit Property'}
            </Button>
          </div>
        </div>
      </div>

      {/* Gesture Image Viewer Lightbox */}
      <ImageViewer
        open={viewerOpen}
        onClose={() => setViewerOpen(false)}
        images={images}
        initialIndex={viewerIndex}
        title={`${property.name} (${property.code})`}
      />
    </>
  );
}
