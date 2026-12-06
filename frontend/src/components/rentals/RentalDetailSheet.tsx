'use client';

import { useEffect } from 'react';
import {
  X, KeyRound,
  MessageSquare, CheckCircle2, AlertCircle, Clock,
  Check, Pencil, Trash2, Mail
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ExportActions } from '@/components/ui/ExportActions';
import { exportToExcel, exportToPdfTable } from '@/lib/exportUtils';
import { useToast } from '@/hooks/useToast';
import { formatCurrency } from '@/lib/formatters';
import type { Rental } from '@/types';
import styles from './RentalDetailSheet.module.css';

interface RentalDetailSheetProps {
  rental: Rental | null;
  onClose: () => void;
  onEdit: (r: Rental) => void;
  onDelete: (r: Rental) => void;
  onMarkPaid: (r: Rental) => void;
  onSendReminder?: (r: Rental) => void;
  lang: 'en' | 'ar';
}

export function RentalDetailSheet({
  rental,
  onClose,
  onEdit,
  onDelete,
  onMarkPaid,
  onSendReminder,
  lang,
}: RentalDetailSheetProps) {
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

  if (!rental) return null;

  const isPaid = rental.status === 'paid';
  const isPending = rental.status === 'pending' || rental.status === 'active';
  const isOverdue = rental.status === 'overdue';

  const isAr = lang === 'ar';

  // Export Rental Agreement Dossier to Excel
  const handleExportExcel = () => {
    exportToExcel({
      fileName: `Rental_Agreement_${rental.code}_${(rental.customerName || 'Tenant').replace(/\s+/g, '_')}`,
      sheetName: isAr ? 'عقد الإيجار' : 'Rental Agreement',
      columns: [
        { header: isAr ? 'البند' : 'Field', key: 'label' },
        { header: isAr ? 'القيمة' : 'Value', key: 'value' },
      ],
      data: [
        { label: isAr ? 'رمز العقد' : 'Contract Code', value: rental.code },
        { label: isAr ? 'العقار / المبنى' : 'Property Name', value: rental.propertyName || '—' },
        { label: isAr ? 'رقم الوحدة' : 'Unit Number', value: rental.unitNumber || '—' },
        { label: isAr ? 'المستأجر' : 'Tenant Name', value: rental.customerName || '—' },
        { label: isAr ? 'رقم الهاتف' : 'Tenant Phone', value: rental.customerPhone || '—' },
        { label: isAr ? 'الإيجار الشهري (ر.ع)' : 'Monthly Rent (OMR)', value: Number(rental.monthlyRent || 0).toFixed(3) },
        { label: isAr ? 'مبلغ الضمان (ر.ع)' : 'Security Deposit (OMR)', value: Number(rental.deposit || 0).toFixed(3) },
        { label: isAr ? 'تاريخ بداية العقد' : 'Lease Start', value: rental.leaseStart || '—' },
        { label: isAr ? 'تاريخ نهاية العقد' : 'Lease End', value: rental.leaseEnd || '—' },
        { label: isAr ? 'يوم الاستحقاق الشهري' : 'Payment Due Day', value: String(rental.paymentDueDay || 1) },
        { label: isAr ? 'مدفوع حتى' : 'Paid Until', value: rental.paidUntil || '—' },
        { label: isAr ? 'حالة العقد' : 'Contract Status', value: rental.status || '—' },
      ],
    });
    toast({ type: 'success', message: isAr ? 'تم تصدير ملف عقد الإيجار إلى Excel' : 'Rental agreement exported to Excel' });
  };

  // Export Rental Agreement Dossier to PDF
  const handleExportPdf = () => {
    exportToPdfTable({
      title: `${isAr ? 'كشف بيانات عقد الإيجار:' : 'Tenancy Agreement Summary:'} ${rental.propertyName || ''}`,
      subtitle: `${isAr ? 'رمز العقد:' : 'Code:'} ${rental.code} | ${isAr ? 'المستأجر:' : 'Tenant:'} ${rental.customerName || ''}`,
      isArabic: isAr,
      kpis: [
        { label: isAr ? 'الإيجار الشهري' : 'Monthly Rent', value: `OMR ${Number(rental.monthlyRent || 0).toFixed(3)}`, color: '#cea26e' },
        { label: isAr ? 'حالة السداد' : 'Payment Status', value: rental.status, color: isPaid ? '#22c55e' : isPending ? '#eab308' : '#ef4444' },
        { label: isAr ? 'مبلغ الضمان' : 'Deposit', value: rental.deposit ? `OMR ${Number(rental.deposit).toFixed(3)}` : '0.000 OMR' },
        { label: isAr ? 'فترة العقد' : 'Period', value: `${rental.leaseStart || '—'} → ${rental.leaseEnd || '—'}` },
      ],
      columns: [
        isAr ? 'البند' : 'Clause',
        isAr ? 'البيان' : 'Details',
      ],
      rows: [
        [isAr ? 'رمز العقد' : 'Agreement Code', rental.code],
        [isAr ? 'العقار / المبنى' : 'Property', rental.propertyName || '—'],
        [isAr ? 'رقم الوحدة' : 'Unit #', rental.unitNumber ? `Unit ${rental.unitNumber}` : '—'],
        [isAr ? 'اسم المستأجر' : 'Tenant Name', rental.customerName || '—'],
        [isAr ? 'رقم هاتف المستأجر' : 'Tenant Contact', rental.customerPhone || '—'],
        [isAr ? 'تاريخ بداية الإيجار' : 'Lease Commencement', rental.leaseStart || '—'],
        [isAr ? 'تاريخ نهاية الإيجار' : 'Lease Termination', rental.leaseEnd || '—'],
        [isAr ? 'يوم الاستحقاق الشهري' : 'Monthly Due Day', isAr ? `يوم ${rental.paymentDueDay || 1} من كل شهر` : `Day ${rental.paymentDueDay || 1}`],
        [isAr ? 'مدفوع حتى' : 'Current Paid Until', rental.paidUntil || '—'],
        [isAr ? 'ملاحظات' : 'Remarks', rental.notes || '—'],
      ],
      fileName: `Rental_${rental.code}`,
    });
  };

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div
        className={`${styles.modal} glass-card-elevated`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.headerLeft}>
            <div className={styles.iconWrap}>
              <KeyRound size={20} />
            </div>
            <div className={styles.headerInfo}>
              <h2 className={styles.name}>{rental.propertyName || (isAr ? 'عقد إيجار' : 'Rental Lease')}</h2>
              <span className={styles.code}>{rental.code}</span>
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
          {/* Status Badge */}
          <div>
            {isPaid && (
              <span className={`${styles.badge} ${styles.badgePaid}`}>
                <CheckCircle2 size={14} />
                <span>{isAr ? `إيجار مسدد (مدفوع حتى ${rental.paidUntil})` : `Rent Current (Paid until ${rental.paidUntil})`}</span>
              </span>
            )}
            {isPending && (
              <span className={`${styles.badge} ${styles.badgePending}`}>
                <Clock size={14} />
                <span>{isAr ? 'إيجار معلق للشهر الحالي' : 'Rent Pending for Current Month'}</span>
              </span>
            )}
            {isOverdue && (
              <span className={`${styles.badge} ${styles.badgeOverdue}`}>
                <AlertCircle size={14} />
                <span>{isAr ? 'إيجار متأخر السداد' : 'Rent Payment Overdue'}</span>
              </span>
            )}
          </div>

          {/* Lease Terms */}
          <div className={styles.sectionCard}>
            <span className={styles.sectionHeader}>{isAr ? 'البيانات المالية وشروط الإيجار' : 'Lease Financials & Terms'}</span>
            <div className={styles.grid2}>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{isAr ? 'الإيجار الشهري' : 'Monthly Rent'}</span>
                <span className={styles.metaValue} style={{ color: 'var(--color-primary)' }}>
                  {formatCurrency(rental.monthlyRent)} {isAr ? '/ شهر' : '/ mo'}
                </span>
              </div>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{isAr ? 'مبلغ التأمين' : 'Security Deposit'}</span>
                <span className={styles.metaValue}>
                  {rental.deposit ? formatCurrency(rental.deposit) : (isAr ? '0 ر.ع' : '0 OMR')}
                </span>
              </div>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{isAr ? 'تاريخ بداية العقد' : 'Lease Start'}</span>
                <span className={styles.metaValue}>{rental.leaseStart || '—'}</span>
              </div>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{isAr ? 'تاريخ نهاية العقد' : 'Lease End'}</span>
                <span className={styles.metaValue}>{rental.leaseEnd || '—'}</span>
              </div>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{isAr ? 'يوم استحقاق السداد' : 'Payment Due Day'}</span>
                <span className={styles.metaValue}>{isAr ? `يوم ${rental.paymentDueDay || 1} من كل شهر` : `Day ${rental.paymentDueDay || 1} of each month`}</span>
              </div>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{isAr ? 'مدفوع حتى تاريخ' : 'Paid Until'}</span>
                <span className={styles.metaValue}>
                  {rental.paidUntil || (isAr ? 'بانتظار السداد الأول' : 'Pending first payment')}
                </span>
              </div>
            </div>
          </div>

          {/* Property Details */}
          <div className={styles.sectionCard}>
            <span className={styles.sectionHeader}>{isAr ? 'بيانات العقار والوحدة' : 'Property & Unit Information'}</span>
            <div className={styles.grid2}>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{isAr ? 'اسم العقار' : 'Property Name'}</span>
                <span className={styles.metaValue}>{rental.propertyName || '—'}</span>
              </div>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{isAr ? 'رقم الوحدة' : 'Unit Number'}</span>
                <span className={styles.metaValue}>{rental.unitNumber ? (isAr ? `وحدة ${rental.unitNumber}` : rental.unitNumber) : '—'}</span>
              </div>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{isAr ? 'رمز العقار' : 'Property Code'}</span>
                <span className={styles.metaValue}>{rental.propertyCode || '—'}</span>
              </div>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{isAr ? 'نوع العقار' : 'Property Type'}</span>
                <span className={styles.metaValue}>{rental.propertyType || (isAr ? 'شقة' : 'Apartment')}</span>
              </div>
            </div>
          </div>

          {/* Tenant Contact */}
          <div className={styles.sectionCard}>
            <span className={styles.sectionHeader}>{isAr ? 'بيانات المستأجر والتواصل' : 'Tenant Contact'}</span>
            <div className={styles.grid2}>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{isAr ? 'اسم المستأجر' : 'Tenant Name'}</span>
                <span className={styles.metaValue}>{rental.customerName || '—'}</span>
              </div>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>{isAr ? 'رقم الهاتف' : 'Phone Number'}</span>
                <span className={styles.metaValue}>{rental.customerPhone || '—'}</span>
              </div>
              {rental.customerEmail && (
                <div className={styles.metaItem} style={{ gridColumn: 'span 2' }}>
                  <span className={styles.metaLabel}>{isAr ? 'البريد الإلكتروني' : 'Email Address'}</span>
                  <span className={styles.metaValue}>{rental.customerEmail}</span>
                </div>
              )}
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
                    onClick={() => onSendReminder(rental)}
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

          {/* Notes */}
          {rental.notes && (
            <div className={styles.sectionCard}>
              <span className={styles.sectionHeader}>{isAr ? 'الملاحظات والتعليمات' : 'Notes & Remarks'}</span>
              <p style={{ fontSize: 13, color: 'var(--color-text-2)', lineHeight: 1.5 }}>
                {rental.notes}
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
              onDelete(rental);
            }}
            style={{ color: 'var(--color-danger)', borderColor: 'rgba(239, 68, 68, 0.3)' }}
          >
            <Trash2 size={14} />
            {isAr ? 'إنهاء العقد' : 'Terminate Lease'}
          </Button>

          <div style={{ display: 'flex', gap: 8 }}>
            {!isPaid && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  onClose();
                  onMarkPaid(rental);
                }}
                style={{ color: 'var(--color-success)', borderColor: 'rgba(16, 185, 129, 0.3)' }}
              >
                <Check size={14} />
                {isAr ? 'تعيين كمسدد' : 'Mark as Paid'}
              </Button>
            )}

            <Button
              size="sm"
              onClick={() => {
                onClose();
                onEdit(rental);
              }}
            >
              <Pencil size={14} />
              {isAr ? 'تعديل العقد' : 'Edit Agreement'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
