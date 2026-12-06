'use client';

import { useState, useRef, useEffect } from 'react';
import {
  MoreVertical, Pencil, Trash2, Eye,
  MessageSquare, CheckCircle2, AlertCircle, Clock, Check,
  Phone, ArrowUpRight, Mail
} from 'lucide-react';
import { useToast } from '@/hooks/useToast';
import { formatCurrency } from '@/lib/formatters';
import { getInitials } from '@/lib/utils';
import type { Rental } from '@/types';
import styles from './RentalCard.module.css';

interface RentalCardProps {
  rental: Rental;
  lang: 'en' | 'ar';
  onEdit: (r: Rental) => void;
  onDelete: (r: Rental) => void;
  onViewDetails: (r: Rental) => void;
  onMarkPaid: (r: Rental) => void;
  onSendReminder?: (r: Rental) => void;
}

export function RentalCard({
  rental,
  lang,
  onEdit,
  onDelete,
  onViewDetails,
  onMarkPaid,
  onSendReminder,
}: RentalCardProps) {
  const isAr = lang === 'ar';
  const { toast } = useToast();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    if (menuOpen) {
      document.addEventListener('mousedown', handler);
    }
    return () => document.removeEventListener('mousedown', handler);
  }, [menuOpen]);

  const isPaid = rental.status === 'paid' || rental.status === 'payment_completed';
  const isPending = rental.status === 'pending' || rental.status === 'active';
  const isOverdue = rental.status === 'overdue';

  // Calculate days remaining in lease
  const daysRemaining = rental.leaseEnd
    ? Math.ceil((new Date(rental.leaseEnd).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))
    : null;

  return (
    <div className={`${styles.card} glass-card`} onClick={() => onViewDetails(rental)}>
      {/* Header: Code badge, Property info, Kebab menu */}
      <div className={styles.header}>
        <div className={styles.propertyInfo}>
          <div className={styles.badgeRow}>
            <span className={styles.codeBadge}>{rental.code}</span>
            {rental.unitNumber && (
              <span className={styles.unitTag}>
                {isAr ? `وحدة ${rental.unitNumber}` : `Unit ${rental.unitNumber}`}
              </span>
            )}
          </div>
          <h3 className={styles.propertyName} title={rental.propertyName || ''}>
            {rental.propertyName || (isAr ? 'الوحدة العقارية' : 'Property Unit')}
          </h3>
        </div>

        <div className={styles.menuWrap} ref={menuRef} onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            className={styles.menuBtn}
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Rental actions"
            title={isAr ? 'خيارات إضافية' : 'More options'}
          >
            <MoreVertical size={16} />
          </button>

          {menuOpen && (
            <div className={`${styles.menuDropdown} glass-card-elevated animate-scale`}>
              <button
                type="button"
                className={styles.menuItem}
                onClick={() => {
                  setMenuOpen(false);
                  onViewDetails(rental);
                }}
              >
                <Eye size={14} />
                <span>{isAr ? 'عرض ملف الإيجار' : 'View Agreement'}</span>
              </button>

              {onSendReminder && !isPaid && (
                <button
                  type="button"
                  className={styles.menuItem}
                  onClick={() => {
                    setMenuOpen(false);
                    onSendReminder(rental);
                  }}
                >
                  <Mail size={14} style={{ color: 'var(--color-gold, #cea26e)' }} />
                  <span>{isAr ? 'إرسال تذكير سداد' : 'Send Reminder'}</span>
                </button>
              )}

              {!isPaid && (
                <button
                  type="button"
                  className={styles.menuItem}
                  onClick={() => {
                    setMenuOpen(false);
                    onMarkPaid(rental);
                  }}
                >
                  <Check size={14} style={{ color: 'var(--color-success, #22c55e)' }} />
                  <span>{isAr ? 'تعيين كمدفوع' : 'Mark as Paid'}</span>
                </button>
              )}

              <button
                type="button"
                className={styles.menuItem}
                onClick={() => {
                  setMenuOpen(false);
                  onEdit(rental);
                }}
              >
                <Pencil size={14} />
                <span>{isAr ? 'تعديل العقد' : 'Edit Agreement'}</span>
              </button>

              <div className={styles.menuDivider} />

              <button
                type="button"
                className={`${styles.menuItem} ${styles.menuItemDanger}`}
                onClick={() => {
                  setMenuOpen(false);
                  onDelete(rental);
                }}
              >
                <Trash2 size={14} />
                <span>{isAr ? 'إنهاء العقد' : 'Terminate'}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Tenant Box */}
      <div className={styles.tenantBox}>
        <div className={styles.tenantInfo}>
          <div className={styles.avatar}>
            {getInitials(rental.customerName || (isAr ? 'مستأجر' : 'Tenant'))}
          </div>
          <div className={styles.tenantMeta}>
            <div className={styles.tenantName}>
              {rental.customerName || (isAr ? 'المستأجر' : 'Tenant')}
            </div>
            {rental.customerPhone && (
              <div className={styles.tenantPhone}>
                <Phone size={11} className={styles.phoneIcon} />
                <span>{rental.customerPhone}</span>
              </div>
            )}
          </div>
        </div>

        {!isPaid && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              className={styles.waBtn}
              onClick={(e) => {
                e.stopPropagation();
                toast({ type: 'warning', message: 'WHATSAPP API NOT CONFIGURED' });
              }}
              title={isAr ? 'تذكير واتساب (غير مهيأ)' : 'WhatsApp Reminder (Not Configured)'}
            >
              <MessageSquare size={13} />
              <span className={styles.waBtnText}>{isAr ? 'واتساب' : 'WhatsApp'}</span>
            </button>

            {onSendReminder && (
              <button
                type="button"
                className={styles.reminderBtn}
                onClick={(e) => {
                  e.stopPropagation();
                  onSendReminder(rental);
                }}
                title={isAr ? 'إرسال تذكير سداد بالبريد الإلكتروني' : 'Send Email Payment Reminder'}
              >
                <Mail size={13} />
                <span className={styles.reminderBtnText}>{isAr ? 'تذكير' : 'Remind'}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Monthly Rent & Status */}
      <div className={styles.rentRow}>
        <div className={styles.rentCol}>
          <span className={styles.rentLabel}>{isAr ? 'الإيجار الشهري' : 'Monthly Rent'}</span>
          <span className={styles.rentVal}>{formatCurrency(rental.monthlyRent)}</span>
        </div>

        {/* Status Badge */}
        {isPaid && (
          <span className={`${styles.badge} ${styles.badgePaid}`}>
            <CheckCircle2 size={12} />
            <span>{isAr ? 'مكتمل السداد' : 'Paid'}</span>
          </span>
        )}
        {isPending && (
          <span className={`${styles.badge} ${styles.badgePending}`}>
            <Clock size={12} />
            <span>{isAr ? 'معلق' : 'Pending'}</span>
          </span>
        )}
        {isOverdue && (
          <span className={`${styles.badge} ${styles.badgeOverdue}`}>
            <AlertCircle size={12} />
            <span>{isAr ? 'متأخر' : 'Overdue'}</span>
          </span>
        )}
      </div>

      {/* Lease Period & Expiration Countdown */}
      <div className={styles.datesRow}>
        <div className={styles.dateItem}>
          <span className={styles.dateLabel}>{isAr ? 'مدة العقد' : 'Lease Period'}</span>
          <span className={styles.dateVal}>
            {rental.leaseStart || '—'} → {rental.leaseEnd || '—'}
          </span>
        </div>

        {daysRemaining != null && (
          <div className={styles.dateItemRight}>
            <span className={styles.dateLabel}>{isAr ? 'صلاحية العقد' : 'Expires in'}</span>
            <span
              className={`${styles.expiryBadge} ${
                daysRemaining < 0
                  ? styles.expiryExpired
                  : daysRemaining <= 30
                  ? styles.expiryUrgent
                  : styles.expirySafe
              }`}
            >
              {daysRemaining < 0
                ? (isAr ? 'منتهي' : 'Expired')
                : (isAr ? `${daysRemaining} يوم متبقي` : `${daysRemaining} days`)}
            </span>
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className={styles.footer}>
        <div className={styles.actionBtns}>
          {!isPaid && (
            <button
              type="button"
              className={styles.markPaidBtn}
              onClick={(e) => {
                e.stopPropagation();
                onMarkPaid(rental);
              }}
              title={isAr ? 'تسجيل استلام الإيجار' : 'Mark as Paid'}
            >
              <Check size={13} />
              <span>{isAr ? 'سداد الإيجار' : 'Mark Paid'}</span>
            </button>
          )}
        </div>

        <button
          type="button"
          className={styles.viewDetailsBtn}
          onClick={(e) => {
            e.stopPropagation();
            onViewDetails(rental);
          }}
          title={isAr ? 'فتح التفاصيل' : 'View Details'}
        >
          <span>{isAr ? 'التفاصيل' : 'View'}</span>
          <ArrowUpRight size={13} />
        </button>
      </div>
    </div>
  );
}
