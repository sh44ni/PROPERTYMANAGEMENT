'use client';

import { useState, useEffect } from 'react';
import {
  X, Mail, Pencil, Trash2,
  MessageSquare, CheckCircle2, AlertCircle, Sparkles,
  ShoppingBag, Store
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ImageViewer } from '@/components/ui/ImageViewer';
import { ExportActions } from '@/components/ui/ExportActions';
import { exportToExcel, exportToPdfTable } from '@/lib/exportUtils';
import { useToast } from '@/hooks/useToast';
import { formatCurrency } from '@/lib/formatters';
import { getInitials, buildImageUrl } from '@/lib/utils';
import type { Customer } from '@/types';
import styles from './CustomerDetailSheet.module.css';

interface CustomerDetailSheetProps {
  customer: Customer | null;
  onClose: () => void;
  onEdit: (c: Customer) => void;
  onDelete: (c: Customer) => void;
  onSendReminder?: (c: Customer) => void;
  lang: 'en' | 'ar';
}

export function CustomerDetailSheet({
  customer,
  onClose,
  onEdit,
  onDelete,
  onSendReminder,
  lang,
}: CustomerDetailSheetProps) {
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);
  const { toast } = useToast();

  // Close on Escape & prevent scroll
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

  if (!customer) return null;

  const cat = customer.stakeholderCategory || 'lead';
  const isPaid = cat === 'paid_tenant';
  const isUnpaid = cat === 'unpaid_tenant';
  const isOverdue = cat === 'overdue_tenant';
  const isLead = cat === 'lead';
  const hasPurchased = (customer.purchasedPropertiesCount || 0) > 0 || cat === 'buyer' || customer.customerRoles?.includes('buyer');
  const hasSold = (customer.soldPropertiesCount || 0) > 0 || cat === 'seller' || customer.customerRoles?.includes('seller');

  const isAr = lang === 'ar';

  // Gather ID document images for ImageViewer
  const idImages: string[] = [];
  if (customer.idFront1) idImages.push(customer.idFront1);
  if (customer.idBack1) idImages.push(customer.idBack1);
  if (customer.idFront2) idImages.push(customer.idFront2);
  if (customer.idBack2) idImages.push(customer.idBack2);

  const handleOpenViewer = (index = 0) => {
    setViewerIndex(index);
    setViewerOpen(true);
  };

  // Export Customer Dossier to Excel
  const handleExportExcel = () => {
    exportToExcel({
      fileName: `Customer_Dossier_${customer.code}_${customer.fullName.replace(/\s+/g, '_')}`,
      sheetName: isAr ? 'ملف العميل' : 'Customer Profile',
      columns: [
        { header: isAr ? 'البيان' : 'Field', key: 'label' },
        { header: isAr ? 'القيمة' : 'Value', key: 'value' },
      ],
      data: [
        { label: isAr ? 'رمز العميل' : 'Customer Code', value: customer.code },
        { label: isAr ? 'الاسم الكامل' : 'Full Name', value: customer.fullName },
        { label: isAr ? 'رقم الهاتف' : 'Phone', value: customer.phone || '—' },
        { label: isAr ? 'البريد الإلكتروني' : 'Email', value: customer.email || '—' },
        { label: isAr ? 'الرقم المدني / الجواز' : 'Civil ID / Passport', value: customer.idNumber1 || '—' },
        { label: isAr ? 'الجنسية' : 'Nationality', value: customer.nationality || '—' },
        { label: isAr ? 'الفئة' : 'Category', value: customer.stakeholderCategory || 'Lead' },
        { label: isAr ? 'العقار المؤجر حالياً' : 'Active Leased Property', value: customer.activePropertyName || '—' },
        { label: isAr ? 'قيمة الإيجار الشهري (ر.ع)' : 'Monthly Rent (OMR)', value: customer.monthlyRent ? Number(customer.monthlyRent).toFixed(3) : '—' },
        { label: isAr ? 'إجمالي المشتريات (ر.ع)' : 'Purchased Value (OMR)', value: customer.totalPurchasedValue ? Number(customer.totalPurchasedValue).toFixed(3) : '0.000' },
      ],
    });
    toast({ type: 'success', message: isAr ? 'تم تصدير ملف العميل إلى Excel' : 'Customer profile exported to Excel' });
  };

  // Export Customer Dossier to PDF
  const handleExportPdf = () => {
    exportToPdfTable({
      title: `${isAr ? 'الملف الشامل للعميل:' : 'Client Profile Dossier:'} ${customer.fullName}`,
      subtitle: `${isAr ? 'رمز العميل:' : 'Code:'} ${customer.code} | ${customer.stakeholderCategory || 'Client'}`,
      isArabic: isAr,
      kpis: [
        { label: isAr ? 'رقم الهاتف' : 'Phone', value: customer.phone || '—' },
        { label: isAr ? 'الجنسية' : 'Nationality', value: customer.nationality || '—' },
        { label: isAr ? 'العقارات المشتراة' : 'Purchased Units', value: customer.purchasedPropertiesCount || 0, color: '#38bdf8' },
        { label: isAr ? 'إجمالي المشتريات' : 'Total Purchases', value: `OMR ${Number(customer.totalPurchasedValue || 0).toFixed(3)}`, color: '#cea26e' },
      ],
      columns: [
        isAr ? 'البند' : 'Field',
        isAr ? 'البيان' : 'Details',
      ],
      rows: [
        [isAr ? 'اسم العميل' : 'Client Name', customer.fullName],
        [isAr ? 'الرمز التعريفي' : 'Client Code', customer.code],
        [isAr ? 'الرقم المدني / الجواز' : 'National ID / Passport', customer.idNumber1 || '—'],
        [isAr ? 'الهاتف' : 'Contact Phone', customer.phone || '—'],
        [isAr ? 'البريد الإلكتروني' : 'Email Address', customer.email || '—'],
        [isAr ? 'العقار المرتبط' : 'Associated Property', customer.activePropertyName ? `${customer.activePropertyName} (Unit ${customer.activeUnitNumber || ''})` : '—'],
        [isAr ? 'الإيجار الشهري' : 'Monthly Rent', customer.monthlyRent ? `OMR ${Number(customer.monthlyRent).toFixed(3)}` : '—'],
        [isAr ? 'العنوان' : 'Address / Residence', customer.address || '—'],
      ],
      fileName: `Client_${customer.code}`,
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
              <div className={styles.avatar}>{getInitials(customer.fullName)}</div>
              <div className={styles.headerInfo}>
                <h2 className={styles.name}>{customer.fullName}</h2>
                <span className={styles.code}>{customer.code}</span>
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
            {/* Stakeholder Status & Role Banners */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              {hasPurchased && (
                <span className={`${styles.badge} ${styles.badgeBuyer}`}>
                  <ShoppingBag size={14} />
                  <span>{isAr ? `مشتري عقار (${customer.purchasedPropertiesCount || 1} عقار مشتري)` : `Property Buyer (${customer.purchasedPropertiesCount || 1} purchased)`}</span>
                </span>
              )}
              {hasSold && (
                <span className={`${styles.badge} ${styles.badgeSeller}`}>
                  <Store size={14} />
                  <span>{isAr ? `بائع عقار (${customer.soldPropertiesCount || 1} عقار مباع)` : `Property Seller (${customer.soldPropertiesCount || 1} sold)`}</span>
                </span>
              )}
              {isPaid && (
                <span className={`${styles.badge} ${styles.badgePaid}`}>
                  <CheckCircle2 size={14} />
                  <span>{isAr ? 'مستأجر مسدد (الإيجار ساري)' : 'Paid Tenant (Rent Current)'}</span>
                </span>
              )}
              {isUnpaid && (
                <span className={`${styles.badge} ${styles.badgeUnpaid}`}>
                  <AlertCircle size={14} />
                  <span>{isAr ? 'مستأجر مستحق (الإيجار مستحق للشهر الحالي)' : 'Unpaid Tenant (Rent Due This Month)'}</span>
                </span>
              )}
              {isOverdue && (
                <span className={`${styles.badge} ${styles.badgeOverdue}`}>
                  <AlertCircle size={14} />
                  <span>{isAr ? `متأخر السداد (تأخير ${customer.daysOverdue} يوم)` : `Payment Overdue (${customer.daysOverdue} days late)`}</span>
                </span>
              )}
              {isLead && !hasPurchased && !hasSold && (
                <span className={`${styles.badge} ${styles.badgeLead}`}>
                  <Sparkles size={14} />
                  <span>{isAr ? 'عميل مهتم / مرشح (لا يوجد عقد حالي)' : 'Lead / Prospective Client (No Active Lease)'}</span>
                </span>
              )}
            </div>

            {/* Purchased Properties & Sale Contracts (Where Customer is Buyer) */}
            {customer.purchasedContracts && customer.purchasedContracts.length > 0 && (
              <div className={styles.sectionCard} style={{ borderColor: 'rgba(206, 162, 110, 0.4)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span className={styles.sectionHeader} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <ShoppingBag size={14} />
                    {isAr ? 'العقارات المشتراة (عقود الشراء)' : 'Purchased Properties (Sale Contracts)'}
                  </span>
                  <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--color-primary)' }}>
                    {isAr ? `إجمالي: ${formatCurrency(customer.totalPurchasedValue || 0)}` : `Total: ${formatCurrency(customer.totalPurchasedValue || 0)}`}
                  </span>
                </div>

                <div className={styles.contractsList}>
                  {customer.purchasedContracts.map((sc) => (
                    <div key={sc.id} className={styles.contractCard}>
                      <div className={styles.contractHeader}>
                        <span className={styles.contractNo}>{sc.contractNumber}</span>
                        <span className={styles.contractPrice}>{formatCurrency(sc.totalPrice || 0)}</span>
                      </div>
                      <div className={styles.grid2}>
                        <div className={styles.metaItem}>
                          <span className={styles.metaLabel}>{isAr ? 'الموقع' : 'Location'}</span>
                          <span className={styles.metaValue}>{sc.propertyWilaya || sc.propertyLocation || '—'}</span>
                        </div>
                        <div className={styles.metaItem}>
                          <span className={styles.metaLabel}>{isAr ? 'رقم القطعة / الأرض' : 'Plot / Land No.'}</span>
                          <span className={styles.metaValue}>{sc.propertyLandNumber || '—'}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Sold Properties & Sale Contracts (Where Customer is Seller) */}
            {customer.soldContracts && customer.soldContracts.length > 0 && (
              <div className={styles.sectionCard} style={{ borderColor: 'rgba(59, 130, 246, 0.4)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span className={styles.sectionHeader} style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--color-info)' }}>
                    <Store size={14} />
                    {isAr ? 'العقارات المبيعة (عقود البيع)' : 'Sold Properties (Sale Contracts)'}
                  </span>
                  <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--color-info)' }}>
                    {isAr ? `إجمالي: ${formatCurrency(customer.totalSoldValue || 0)}` : `Total: ${formatCurrency(customer.totalSoldValue || 0)}`}
                  </span>
                </div>

                <div className={styles.contractsList}>
                  {customer.soldContracts.map((sc) => (
                    <div key={sc.id} className={styles.contractCard}>
                      <div className={styles.contractHeader}>
                        <span className={styles.contractNo}>{sc.contractNumber}</span>
                        <span className={styles.contractPrice} style={{ color: 'var(--color-info)' }}>
                          {formatCurrency(sc.totalPrice || 0)}
                        </span>
                      </div>
                      <div className={styles.grid2}>
                        <div className={styles.metaItem}>
                          <span className={styles.metaLabel}>{isAr ? 'المشتري' : 'Buyer Name'}</span>
                          <span className={styles.metaValue}>{sc.buyerName || '—'}</span>
                        </div>
                        <div className={styles.metaItem}>
                          <span className={styles.metaLabel}>{isAr ? 'الموقع' : 'Location'}</span>
                          <span className={styles.metaValue}>{sc.propertyWilaya || '—'}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Leased Property Details (If Tenant) */}
            {customer.activePropertyName && (
              <div className={styles.sectionCard}>
                <span className={styles.sectionHeader}>{isAr ? 'عقد الإيجار النشط' : 'Active Lease Agreement'}</span>
                <div className={styles.grid2}>
                  <div className={styles.metaItem}>
                    <span className={styles.metaLabel}>{isAr ? 'العقار' : 'Property'}</span>
                    <span className={styles.metaValue}>{customer.activePropertyName}</span>
                  </div>
                  <div className={styles.metaItem}>
                    <span className={styles.metaLabel}>{isAr ? 'رقم الوحدة' : 'Unit Number'}</span>
                    <span className={styles.metaValue}>
                      {customer.activeUnitNumber ? (isAr ? `وحدة ${customer.activeUnitNumber}` : `Unit ${customer.activeUnitNumber}`) : '—'}
                    </span>
                  </div>
                  <div className={styles.metaItem}>
                    <span className={styles.metaLabel}>{isAr ? 'الإيجار الشهري' : 'Monthly Rent'}</span>
                    <span className={styles.metaValue} style={{ color: 'var(--color-primary)' }}>
                      {customer.monthlyRent ? `${formatCurrency(customer.monthlyRent)} ${isAr ? '/ شهر' : '/ mo'}` : '—'}
                    </span>
                  </div>
                  <div className={styles.metaItem}>
                    <span className={styles.metaLabel}>{isAr ? 'مدفوع حتى تاريخ' : 'Rent Paid Until'}</span>
                    <span className={styles.metaValue}>
                      {customer.paidUntil || (isAr ? 'بانتظار السداد' : 'Pending payment')}
                    </span>
                  </div>
                </div>

                {!isPaid && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => toast({ type: 'warning', message: 'WHATSAPP API NOT CONFIGURED' })}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 8,
                        background: 'rgba(37, 211, 102, 0.12)',
                        border: '1px solid rgba(37, 211, 102, 0.35)',
                        borderRadius: 'var(--radius-md, 10px)',
                        padding: '8px 16px',
                        fontSize: 13,
                        fontWeight: 700,
                        color: '#25d366',
                        cursor: 'pointer',
                        transition: 'all 0.18s ease',
                      }}
                      title={isAr ? 'تذكير واتساب (غير مهيأ)' : 'WhatsApp Reminder (Not Configured)'}
                    >
                      <MessageSquare size={15} />
                      <span>{isAr ? 'إرسال تذكير عبر واتساب' : 'Send WhatsApp Reminder'}</span>
                    </button>

                    {onSendReminder && (
                      <button
                        type="button"
                        onClick={() => onSendReminder(customer)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 8,
                          background: 'rgba(206, 162, 110, 0.12)',
                          border: '1px solid rgba(206, 162, 110, 0.35)',
                          borderRadius: 'var(--radius-md, 10px)',
                          padding: '8px 16px',
                          fontSize: 13,
                          fontWeight: 700,
                          color: 'var(--color-gold, #cea26e)',
                          cursor: 'pointer',
                          transition: 'all 0.18s ease',
                        }}
                      >
                        <Mail size={15} />
                        <span>{isAr ? 'إرسال تذكير سداد بالبريد الإلكتروني' : 'Send Email Payment Reminder'}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Contact Information */}
            <div className={styles.sectionCard}>
              <span className={styles.sectionHeader}>{isAr ? 'بيانات التواصل' : 'Contact Information'}</span>
              <div className={styles.grid2}>
                <div className={styles.metaItem}>
                  <span className={styles.metaLabel}>{isAr ? 'رقم الهاتف' : 'Phone Number'}</span>
                  <span className={styles.metaValue}>{customer.phone || '—'}</span>
                </div>
                <div className={styles.metaItem}>
                  <span className={styles.metaLabel}>{isAr ? 'البريد الإلكتروني' : 'Email Address'}</span>
                  <span className={styles.metaValue}>{customer.email || '—'}</span>
                </div>
                <div className={styles.metaItem}>
                  <span className={styles.metaLabel}>{isAr ? 'الجنسية' : 'Nationality'}</span>
                  <span className={styles.metaValue}>{customer.nationality || '—'}</span>
                </div>
                <div className={styles.metaItem}>
                  <span className={styles.metaLabel}>{isAr ? 'العنوان' : 'Residential Address'}</span>
                  <span className={styles.metaValue}>{customer.address || '—'}</span>
                </div>
              </div>
            </div>

            {/* Identification & Documents */}
            <div className={styles.sectionCard}>
              <span className={styles.sectionHeader}>{isAr ? 'وثائق الهوية وإثبات الشخصية' : 'Identification & KYC'}</span>
              <div className={styles.grid2}>
                <div className={styles.metaItem}>
                  <span className={styles.metaLabel}>{isAr ? 'نوع وثيقة الهوية' : 'ID Document Type'}</span>
                  <span className={styles.metaValue}>{customer.idType1 || (isAr ? 'بطاقة مدنية' : 'Civil ID')}</span>
                </div>
                <div className={styles.metaItem}>
                  <span className={styles.metaLabel}>{isAr ? 'رقم الهوية / الجواز' : 'ID / Passport Number'}</span>
                  <span className={styles.metaValue}>{customer.idNumber1 || '—'}</span>
                </div>
              </div>

              {/* ID Cards Photos with Lightbox Trigger */}
              {idImages.length > 0 && (
                <div className={styles.idDocsGrid} style={{ marginTop: 8 }}>
                  {customer.idFront1 && (
                    <div
                      className={styles.idDocItem}
                      onClick={() => handleOpenViewer(0)}
                      title={isAr ? 'انقر لعرض وجه البطاقة' : 'Click to view ID Front in zoom viewer'}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={buildImageUrl(customer.idFront1)}
                        alt="ID Front"
                        className={styles.idDocImg}
                      />
                      <span className={styles.idDocLabel}>{isAr ? 'بطاقة الهوية (الوجه الأمامي)' : 'ID Card (Front)'}</span>
                    </div>
                  )}

                  {customer.idBack1 && (
                    <div
                      className={styles.idDocItem}
                      onClick={() => handleOpenViewer(customer.idFront1 ? 1 : 0)}
                      title={isAr ? 'انقر لعرض ظهر البطاقة' : 'Click to view ID Back in zoom viewer'}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={buildImageUrl(customer.idBack1)}
                        alt="ID Back"
                        className={styles.idDocImg}
                      />
                      <span className={styles.idDocLabel}>{isAr ? 'بطاقة الهوية (الوجه الخلفي)' : 'ID Card (Back)'}</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Notes */}
            {customer.notes && (
              <div className={styles.sectionCard}>
                <span className={styles.sectionHeader}>{isAr ? 'الملاحظات والتعليمات' : 'Notes & Remarks'}</span>
                <p style={{ fontSize: 13, color: 'var(--color-text-2)', lineHeight: 1.5 }}>
                  {customer.notes}
                </p>
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className={styles.footer}>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                onClose();
                onDelete(customer);
              }}
              style={{ color: 'var(--color-danger)', borderColor: 'rgba(239, 68, 68, 0.3)' }}
            >
              <Trash2 size={14} />
              {isAr ? 'حذف العميل' : 'Delete Contact'}
            </Button>

            <Button
              size="sm"
              onClick={() => {
                onClose();
                onEdit(customer);
              }}
            >
              <Pencil size={14} />
              {isAr ? 'تعديل الملف' : 'Edit Profile'}
            </Button>
          </div>
        </div>
      </div>

      {/* Full Gesture Image Viewer for KYC ID Documents */}
      <ImageViewer
        open={viewerOpen}
        onClose={() => setViewerOpen(false)}
        images={idImages}
        initialIndex={viewerIndex}
        title={`${customer.fullName} - Identification Documents`}
      />
    </>
  );
}
