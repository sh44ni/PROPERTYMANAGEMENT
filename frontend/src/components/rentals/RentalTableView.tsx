'use client';

import {
  Eye, Pencil, Trash2, Check, Mail, MessageSquare,
  CheckCircle2, AlertCircle, Clock
} from 'lucide-react';
import { useToast } from '@/hooks/useToast';
import { formatCurrency } from '@/lib/formatters';
import type { Rental } from '@/types';
import styles from './RentalTableView.module.css';

interface RentalTableViewProps {
  rentals: Rental[];
  lang: 'en' | 'ar';
  onEdit: (r: Rental) => void;
  onDelete: (r: Rental) => void;
  onViewDetails: (r: Rental) => void;
  onMarkPaid: (r: Rental) => void;
  onSendReminder?: (r: Rental) => void;
}

export function RentalTableView({
  rentals,
  lang,
  onEdit,
  onDelete,
  onViewDetails,
  onMarkPaid,
  onSendReminder,
}: RentalTableViewProps) {
  const { toast } = useToast();
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th className={styles.th}>{lang === 'ar' ? 'رمز العقد' : 'Lease Code'}</th>
            <th className={styles.th}>{lang === 'ar' ? 'العقار والوحدة' : 'Property & Unit'}</th>
            <th className={styles.th}>{lang === 'ar' ? 'المستأجر' : 'Tenant'}</th>
            <th className={styles.th}>{lang === 'ar' ? 'الإيجار الشهري' : 'Monthly Rent'}</th>
            <th className={styles.th}>{lang === 'ar' ? 'الحالة' : 'Status'}</th>
            <th className={styles.th}>{lang === 'ar' ? 'مدة العقد' : 'Lease Period'}</th>
            <th className={styles.th}>{lang === 'ar' ? 'مدفوع حتى' : 'Paid Until'}</th>
            <th className={styles.th} style={{ textAlign: 'right' }}>
              {lang === 'ar' ? 'الإجراءات' : 'Actions'}
            </th>
          </tr>
        </thead>
        <tbody>
          {rentals.map((r) => {
            const isPaid = r.status === 'paid' || r.status === 'payment_completed';
            const isPending = r.status === 'pending' || r.status === 'active';
            const isOverdue = r.status === 'overdue';

            return (
              <tr key={r.id} className={styles.tr}>
                {/* Lease Code */}
                <td className={styles.td}>
                  <span className={styles.codeBadge}>{r.code}</span>
                </td>

                {/* Property & Unit */}
                <td className={styles.td}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span style={{ fontWeight: 600 }}>{r.propertyName || '—'}</span>
                    {r.unitNumber && (
                      <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                        {lang === 'ar' ? `وحدة ${r.unitNumber}` : `Unit ${r.unitNumber}`} • {r.propertyType || (lang === 'ar' ? 'شقة' : 'Apartment')}
                      </span>
                    )}
                  </div>
                </td>

                {/* Tenant */}
                <td className={styles.td}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span style={{ fontWeight: 600 }}>{r.customerName || '—'}</span>
                    {r.customerPhone && (
                      <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                        {r.customerPhone}
                      </span>
                    )}
                  </div>
                </td>

                {/* Monthly Rent */}
                <td className={styles.td}>
                  <span style={{ fontWeight: 700, color: 'var(--color-primary)' }}>
                    {formatCurrency(r.monthlyRent)}
                  </span>
                  {(r.deposit || r.depositAmount) ? (
                    <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                      {lang === 'ar' ? 'تأمين:' : 'Dep:'} {formatCurrency(r.deposit || r.depositAmount || 0)}
                    </div>
                  ) : null}
                </td>

                {/* Status Badge */}
                <td className={styles.td}>
                  {isPaid && (
                    <span className={`${styles.badge} ${styles.badgePaid}`}>
                      <CheckCircle2 size={12} />
                      <span>{lang === 'ar' ? 'مكتمل السداد' : 'Payment Completed'}</span>
                    </span>
                  )}
                  {isPending && (
                    <span className={`${styles.badge} ${styles.badgePending}`}>
                      <Clock size={12} />
                      <span>{lang === 'ar' ? 'معلق' : 'Pending'}</span>
                    </span>
                  )}
                  {isOverdue && (
                    <span className={`${styles.badge} ${styles.badgeOverdue}`}>
                      <AlertCircle size={12} />
                      <span>{lang === 'ar' ? 'متأخر' : 'Overdue'}</span>
                    </span>
                  )}
                </td>

                {/* Lease Period */}
                <td className={styles.td}>
                  <span style={{ fontSize: 12 }}>
                    {r.leaseStart || '—'} → {r.leaseEnd || '—'}
                  </span>
                </td>

                {/* Paid Until */}
                <td className={styles.td}>
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 600,
                      color: isPaid ? 'var(--color-success)' : 'var(--color-text-muted)',
                    }}
                  >
                    {r.paidUntil || (lang === 'ar' ? 'معلق' : 'Pending')}
                  </span>
                </td>

                {/* Actions */}
                <td className={styles.td}>
                  <div className={styles.actionsCell}>
                    {!isPaid && (
                      <button
                        type="button"
                        className={styles.actionBtn}
                        onClick={() => toast({ type: 'warning', message: 'WHATSAPP API NOT CONFIGURED' })}
                        title={lang === 'ar' ? 'تذكير عبر واتساب (غير مهيأ)' : 'WhatsApp Reminder (Not Configured)'}
                        style={{ color: '#25d366' }}
                      >
                        <MessageSquare size={14} />
                      </button>
                    )}

                    {!isPaid && onSendReminder && (
                      <button
                        type="button"
                        className={styles.actionBtn}
                        onClick={() => onSendReminder(r)}
                        title={lang === 'ar' ? 'إرسال تذكير سداد بالبريد الإلكتروني' : 'Send Email Payment Reminder'}
                        style={{ color: 'var(--color-gold, #cea26e)' }}
                      >
                        <Mail size={14} />
                      </button>
                    )}

                    {!isPaid && (
                      <button
                        type="button"
                        className={styles.actionBtn}
                        onClick={() => onMarkPaid(r)}
                        title={lang === 'ar' ? 'تعيين كمدفوع' : 'Mark as Paid'}
                        style={{ color: 'var(--color-success)' }}
                      >
                        <Check size={14} />
                      </button>
                    )}

                    <button
                      type="button"
                      className={styles.actionBtn}
                      onClick={() => onViewDetails(r)}
                      title={lang === 'ar' ? 'عرض التفاصيل' : 'View Details'}
                    >
                      <Eye size={14} />
                    </button>

                    <button
                      type="button"
                      className={styles.actionBtn}
                      onClick={() => onEdit(r)}
                      title={lang === 'ar' ? 'تعديل العقد' : 'Edit Agreement'}
                    >
                      <Pencil size={14} />
                    </button>

                    <button
                      type="button"
                      className={`${styles.actionBtn} ${styles.actionBtnDanger}`}
                      onClick={() => onDelete(r)}
                      title={lang === 'ar' ? 'إنهاء العقد' : 'Terminate Agreement'}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
