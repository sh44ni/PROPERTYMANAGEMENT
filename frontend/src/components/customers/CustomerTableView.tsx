'use client';

import {
  Eye, Pencil, Trash2, MessageSquare,
  CheckCircle2, AlertCircle, Sparkles, Building2,
  ShoppingBag, Store
} from 'lucide-react';
import { useToast } from '@/hooks/useToast';
import { formatCurrency } from '@/lib/formatters';
import { getInitials } from '@/lib/utils';
import type { Customer } from '@/types';
import styles from './CustomerTableView.module.css';

interface CustomerTableViewProps {
  customers: Customer[];
  lang: 'en' | 'ar';
  onEdit: (c: Customer) => void;
  onDelete: (c: Customer) => void;
  onViewDetails: (c: Customer) => void;
}

export function CustomerTableView({
  customers,
  lang,
  onEdit,
  onDelete,
  onViewDetails,
}: CustomerTableViewProps) {
  const { toast } = useToast();
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th className={styles.th}>{lang === 'ar' ? 'العميل' : 'Customer'}</th>
            <th className={styles.th}>{lang === 'ar' ? 'الدور والحالة' : 'Role & Status'}</th>
            <th className={styles.th}>{lang === 'ar' ? 'العقارات والمعاملات' : 'Properties & Transactions'}</th>
            <th className={styles.th}>{lang === 'ar' ? 'الإيجار الشهري / القيمة' : 'Monthly Rent / Value'}</th>
            <th className={styles.th}>{lang === 'ar' ? 'بيانات الاتصال' : 'Contact Info'}</th>
            <th className={styles.th}>{lang === 'ar' ? 'الرقم المدني / الجنسية' : 'Civil ID / Nationality'}</th>
            <th className={styles.th} style={{ textAlign: 'right' }}>
              {lang === 'ar' ? 'الإجراءات' : 'Actions'}
            </th>
          </tr>
        </thead>
        <tbody>
          {customers.map((c) => {
            const cat = c.stakeholderCategory || 'lead';
            const isPaid = cat === 'paid_tenant';
            const isUnpaid = cat === 'unpaid_tenant';
            const isOverdue = cat === 'overdue_tenant';
            const isLead = cat === 'lead';
            const hasPurchased = (c.purchasedPropertiesCount || 0) > 0 || cat === 'buyer';
            const hasSold = (c.soldPropertiesCount || 0) > 0 || cat === 'seller';

            return (
              <tr key={c.id} className={styles.tr}>
                {/* Customer */}
                <td className={styles.td}>
                  <div className={styles.customerCell}>
                    <div className={styles.avatar}>{getInitials(c.fullName)}</div>
                    <div className={styles.nameInfo}>
                      <span className={styles.name}>{c.fullName}</span>
                      <span className={styles.code}>{c.code}</span>
                    </div>
                  </div>
                </td>

                {/* Status Badges */}
                <td className={styles.td}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' }}>
                    {hasPurchased && (
                      <span className={`${styles.badge} ${styles.badgeBuyer}`}>
                        <ShoppingBag size={11} />
                        <span>{lang === 'ar' ? `مشتري عقار (${c.purchasedPropertiesCount || 1})` : `Buyer (${c.purchasedPropertiesCount || 1})`}</span>
                      </span>
                    )}
                    {hasSold && (
                      <span className={`${styles.badge} ${styles.badgeSeller}`}>
                        <Store size={11} />
                        <span>{lang === 'ar' ? `بائع عقار (${c.soldPropertiesCount || 1})` : `Seller (${c.soldPropertiesCount || 1})`}</span>
                      </span>
                    )}
                    {isPaid && (
                      <span className={`${styles.badge} ${styles.badgePaid}`}>
                        <CheckCircle2 size={11} />
                        <span>{lang === 'ar' ? 'مستأجر مسدد' : 'Paid Tenant'}</span>
                      </span>
                    )}
                    {isUnpaid && (
                      <span className={`${styles.badge} ${styles.badgeUnpaid}`}>
                        <AlertCircle size={11} />
                        <span>{lang === 'ar' ? 'مستأجر مستحق' : 'Unpaid (Due)'}</span>
                      </span>
                    )}
                    {isOverdue && (
                      <span className={`${styles.badge} ${styles.badgeOverdue}`}>
                        <AlertCircle size={11} />
                        <span>{lang === 'ar' ? `متأخر (${c.daysOverdue || 0}ي)` : `Overdue (${c.daysOverdue || 0}d)`}</span>
                      </span>
                    )}
                    {isLead && !hasPurchased && !hasSold && (
                      <span className={`${styles.badge} ${styles.badgeLead}`}>
                        <Sparkles size={11} />
                        <span>{lang === 'ar' ? 'مهتم / عميل محتمل' : 'Lead / Prospect'}</span>
                      </span>
                    )}
                  </div>
                </td>

                {/* Properties & Transactions */}
                <td className={styles.td}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                    {c.activePropertyName && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <Building2 size={12} style={{ color: 'var(--color-primary)' }} />
                        <span style={{ fontWeight: 600, fontSize: 12 }}>{c.activePropertyName}</span>
                        {c.activeUnitNumber && (
                          <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                            ({lang === 'ar' ? `وحدة ${c.activeUnitNumber}` : `Unit ${c.activeUnitNumber}`})
                          </span>
                        )}
                      </div>
                    )}
                    {hasPurchased && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--color-primary)' }}>
                        <ShoppingBag size={11} />
                        <span>{lang === 'ar' ? `اشترى ${c.purchasedPropertiesCount || 1} عقار` : `Purchased ${c.purchasedPropertiesCount || 1} property`}</span>
                      </div>
                    )}
                    {hasSold && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--color-info)' }}>
                        <Store size={11} />
                        <span>{lang === 'ar' ? `باع ${c.soldPropertiesCount || 1} عقار` : `Sold ${c.soldPropertiesCount || 1} property`}</span>
                      </div>
                    )}
                    {!c.activePropertyName && !hasPurchased && !hasSold && (
                      <span style={{ color: 'var(--color-text-muted)', fontSize: 12 }}>
                        {lang === 'ar' ? 'لا توجد عقارات حالياً' : 'No properties yet'}
                      </span>
                    )}
                  </div>
                </td>

                {/* Monthly Rent */}
                <td className={styles.td}>
                  {c.monthlyRent != null ? (
                    <span style={{ fontWeight: 700, color: 'var(--color-primary)' }}>
                      {formatCurrency(c.monthlyRent)}
                    </span>
                  ) : (
                    <span style={{ color: 'var(--color-text-muted)' }}>—</span>
                  )}
                </td>

                {/* Contact Info */}
                <td className={styles.td}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    {c.phone && <span>{c.phone}</span>}
                    {c.email && (
                      <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                        {c.email}
                      </span>
                    )}
                  </div>
                </td>

                {/* Civil ID / Nationality */}
                <td className={styles.td}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    {c.idNumber1 && <span>{c.idNumber1}</span>}
                    {c.nationality && (
                      <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                        {c.nationality}
                      </span>
                    )}
                  </div>
                </td>

                {/* Actions */}
                <td className={styles.td}>
                  <div className={styles.actionsCell}>
                    {!isPaid && (
                      <button
                        type="button"
                        onClick={() => toast({ type: 'warning', message: 'WHATSAPP API NOT CONFIGURED' })}
                        className={`${styles.actionBtn} ${styles.waBtn}`}
                        title={lang === 'ar' ? 'تذكير عبر واتساب (غير مهيأ)' : 'WhatsApp Reminder (Not Configured)'}
                        style={{ color: '#25d366' }}
                      >
                        <MessageSquare size={14} />
                      </button>
                    )}

                    <button
                      type="button"
                      className={styles.actionBtn}
                      onClick={() => onViewDetails(c)}
                      title={lang === 'ar' ? 'عرض الملف' : 'View Profile'}
                    >
                      <Eye size={14} />
                    </button>

                    <button
                      type="button"
                      className={styles.actionBtn}
                      onClick={() => onEdit(c)}
                      title={lang === 'ar' ? 'تعديل البيانات' : 'Edit Customer'}
                    >
                      <Pencil size={14} />
                    </button>

                    <button
                      type="button"
                      className={`${styles.actionBtn} ${styles.actionBtnDanger}`}
                      onClick={() => onDelete(c)}
                      title={lang === 'ar' ? 'حذف العميل' : 'Delete Customer'}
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
