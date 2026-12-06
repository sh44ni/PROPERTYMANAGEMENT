'use client';

import { useState, useEffect } from 'react';
import {
  X, Phone, Pencil, Trash2,
  MessageSquare
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ImageViewer } from '@/components/ui/ImageViewer';
import { ExportActions } from '@/components/ui/ExportActions';
import { exportToExcel, exportToPdfTable } from '@/lib/exportUtils';
import { useToast } from '@/hooks/useToast';
import { getInitials, buildImageUrl } from '@/lib/utils';
import type { Owner } from '@/types';
import styles from './OwnerDetailSheet.module.css';

interface OwnerDetailSheetProps {
  owner: Owner | null;
  onClose: () => void;
  onEdit: (o: Owner) => void;
  onDelete: (o: Owner) => void;
  lang: 'en' | 'ar';
}

export function OwnerDetailSheet({
  owner,
  onClose,
  onEdit,
  onDelete,
  lang,
}: OwnerDetailSheetProps) {
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);
  const { toast } = useToast();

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

  if (!owner) return null;

  const isAr = lang === 'ar';

  const idImages: string[] = [];
  if (owner.idFront1) idImages.push(owner.idFront1);
  if (owner.idBack1) idImages.push(owner.idBack1);

  const handleOpenViewer = (index = 0) => {
    setViewerIndex(index);
    setViewerOpen(true);
  };

  // Export Landlord Dossier to Excel
  const handleExportExcel = () => {
    exportToExcel({
      fileName: `Owner_Dossier_${owner.code}_${owner.fullName.replace(/\s+/g, '_')}`,
      sheetName: isAr ? 'ملف المالك' : 'Landlord Profile',
      columns: [
        { header: isAr ? 'البيان' : 'Field', key: 'label' },
        { header: isAr ? 'القيمة' : 'Value', key: 'value' },
      ],
      data: [
        { label: isAr ? 'رمز المالك' : 'Owner Code', value: owner.code },
        { label: isAr ? 'الاسم الكامل' : 'Full Name', value: owner.fullName },
        { label: isAr ? 'رقم الهاتف' : 'Phone', value: owner.phone || '—' },
        { label: isAr ? 'البريد الإلكتروني' : 'Email', value: owner.email || '—' },
        { label: isAr ? 'الرقم المدني / الجواز' : 'Civil ID / Passport', value: owner.idNumber1 || '—' },
        { label: isAr ? 'الجنسية' : 'Nationality', value: owner.nationality || '—' },
        { label: isAr ? 'العنوان' : 'Address', value: owner.address || '—' },
        { label: isAr ? 'عدد العقارات المملوكة' : 'Owned Properties Count', value: String(owner.propertyCount || 0) },
      ],
    });
    toast({ type: 'success', message: isAr ? 'تم تصدير ملف المالك إلى Excel' : 'Landlord profile exported to Excel' });
  };

  // Export Landlord Dossier to PDF
  const handleExportPdf = () => {
    exportToPdfTable({
      title: `${isAr ? 'الملف التعريفي للمالك:' : 'Landlord Portfolio Dossier:'} ${owner.fullName}`,
      subtitle: `${isAr ? 'رمز المالك:' : 'Code:'} ${owner.code}`,
      isArabic: isAr,
      kpis: [
        { label: isAr ? 'رقم الهاتف' : 'Phone', value: owner.phone || '—' },
        { label: isAr ? 'الجنسية' : 'Nationality', value: owner.nationality || '—' },
        { label: isAr ? 'العقارات المملوكة' : 'Owned Units', value: owner.propertyCount || 0, color: '#cea26e' },
        { label: isAr ? 'الرمز' : 'Code', value: owner.code },
      ],
      columns: [
        isAr ? 'البند' : 'Field',
        isAr ? 'البيان' : 'Details',
      ],
      rows: [
        [isAr ? 'اسم المالك' : 'Landlord Name', owner.fullName],
        [isAr ? 'الرمز التعريفي' : 'Owner Code', owner.code],
        [isAr ? 'الرقم المدني / الجواز' : 'National ID / Passport', owner.idNumber1 || '—'],
        [isAr ? 'الهاتف' : 'Contact Phone', owner.phone || '—'],
        [isAr ? 'البريد الإلكتروني' : 'Email Address', owner.email || '—'],
        [isAr ? 'العنوان' : 'Address / Residence', owner.address || '—'],
        [isAr ? 'عدد العقارات' : 'Total Properties', String(owner.propertyCount || 0)],
      ],
      fileName: `Landlord_${owner.code}`,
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
            <div className={styles.headerLeft}>
              <div className={styles.avatar}>{getInitials(owner.fullName)}</div>
              <div className={styles.headerInfo}>
                <h2 className={styles.name}>{owner.fullName}</h2>
                <span className={styles.code}>{owner.code}</span>
              </div>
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
            {/* Contact Details */}
            <div className={styles.sectionCard}>
              <span className={styles.sectionHeader}>{isAr ? 'بيانات المالك والتواصل' : 'Landlord Contact Information'}</span>
              <div className={styles.grid2}>
                <div className={styles.metaItem}>
                  <span className={styles.metaLabel}>{isAr ? 'رقم الهاتف' : 'Phone Number'}</span>
                  <span className={styles.metaValue}>{owner.phone || '—'}</span>
                </div>
                <div className={styles.metaItem}>
                  <span className={styles.metaLabel}>{isAr ? 'البريد الإلكتروني' : 'Email Address'}</span>
                  <span className={styles.metaValue}>{owner.email || '—'}</span>
                </div>
                <div className={styles.metaItem}>
                  <span className={styles.metaLabel}>{isAr ? 'الجنسية' : 'Nationality'}</span>
                  <span className={styles.metaValue}>{owner.nationality || '—'}</span>
                </div>
                <div className={styles.metaItem}>
                  <span className={styles.metaLabel}>{isAr ? 'العنوان' : 'Address'}</span>
                  <span className={styles.metaValue}>{owner.address || '—'}</span>
                </div>
              </div>

              {owner.phone && (
                <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                  <button
                    type="button"
                    onClick={() => toast({ type: 'warning', message: 'WHATSAPP API NOT CONFIGURED' })}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      background: 'rgba(37, 211, 102, 0.15)',
                      border: '1px solid rgba(37, 211, 102, 0.3)',
                      borderRadius: 'var(--radius-md)',
                      padding: '6px 12px',
                      fontSize: 12,
                      fontWeight: 600,
                      color: '#25d366',
                      cursor: 'pointer',
                    }}
                    title={isAr ? 'واتساب المالك (غير مهيأ)' : 'WhatsApp Landlord (Not Configured)'}
                  >
                    <MessageSquare size={14} />
                    <span>{isAr ? 'مراسلة عبر واتساب' : 'WhatsApp Landlord'}</span>
                  </button>

                  <a
                    href={`tel:${owner.phone}`}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      background: 'var(--color-surface-3)',
                      border: '1px solid var(--color-border)',
                      borderRadius: 'var(--radius-md)',
                      padding: '6px 12px',
                      fontSize: 12,
                      fontWeight: 600,
                      color: 'var(--color-text-1)',
                      textDecoration: 'none',
                    }}
                  >
                    <Phone size={14} />
                    <span>{isAr ? 'اتصال بالمالك' : 'Call Landlord'}</span>
                  </a>
                </div>
              )}
            </div>

            {/* Identification & Documents */}
            <div className={styles.sectionCard}>
              <span className={styles.sectionHeader}>{isAr ? 'وثائق الهوية وإثبات الشخصية' : 'Identification & KYC'}</span>
              <div className={styles.grid2}>
                <div className={styles.metaItem}>
                  <span className={styles.metaLabel}>{isAr ? 'نوع وثيقة الهوية' : 'ID Type'}</span>
                  <span className={styles.metaValue}>{owner.idType1 || (isAr ? 'بطاقة مدنية' : 'Civil ID')}</span>
                </div>
                <div className={styles.metaItem}>
                  <span className={styles.metaLabel}>{isAr ? 'رقم الهوية / الجواز' : 'ID / Passport Number'}</span>
                  <span className={styles.metaValue}>{owner.idNumber1 || '—'}</span>
                </div>
              </div>

              {idImages.length > 0 && (
                <div className={styles.idDocsGrid} style={{ marginTop: 8 }}>
                  {owner.idFront1 && (
                    <div
                      className={styles.idDocItem}
                      onClick={() => handleOpenViewer(0)}
                      title={isAr ? 'انقر لعرض وجه البطاقة' : 'Click to view ID Front in zoom viewer'}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={buildImageUrl(owner.idFront1)}
                        alt="ID Front"
                        className={styles.idDocImg}
                      />
                      <span className={styles.idDocLabel}>{isAr ? 'بطاقة الهوية (الوجه الأمامي)' : 'ID Card (Front)'}</span>
                    </div>
                  )}

                  {owner.idBack1 && (
                    <div
                      className={styles.idDocItem}
                      onClick={() => handleOpenViewer(owner.idFront1 ? 1 : 0)}
                      title={isAr ? 'انقر لعرض ظهر البطاقة' : 'Click to view ID Back in zoom viewer'}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={buildImageUrl(owner.idBack1)}
                        alt="ID Back"
                        className={styles.idDocImg}
                      />
                      <span className={styles.idDocLabel}>{isAr ? 'بطاقة الهوية (الوجه الخلفي)' : 'ID Card (Back)'}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Footer Actions */}
          <div className={styles.footer}>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                onClose();
                onDelete(owner);
              }}
              style={{ color: 'var(--color-danger)', borderColor: 'rgba(239, 68, 68, 0.3)' }}
            >
              <Trash2 size={14} />
              {isAr ? 'حذف المالك' : 'Delete Owner'}
            </Button>

            <Button
              size="sm"
              onClick={() => {
                onClose();
                onEdit(owner);
              }}
            >
              <Pencil size={14} />
              {isAr ? 'تعديل الملف' : 'Edit Profile'}
            </Button>
          </div>
        </div>
      </div>

      <ImageViewer
        open={viewerOpen}
        onClose={() => setViewerOpen(false)}
        images={idImages}
        initialIndex={viewerIndex}
        title={`${owner.fullName} - Identification Documents`}
      />
    </>
  );
}
