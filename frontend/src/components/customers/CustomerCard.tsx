'use client';

import { useState, useRef, useEffect } from 'react';
import {
  Phone, Mail, Building2, MoreVertical, Pencil,
  Trash2, Eye, MessageSquare, CheckCircle2, AlertCircle,
  Sparkles, ShoppingBag, Store
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/hooks/useToast';
import { formatCurrency } from '@/lib/formatters';
import { getInitials } from '@/lib/utils';
import type { Customer } from '@/types';
import styles from './CustomerCard.module.css';

interface CustomerCardProps {
  customer: Customer;
  lang: 'en' | 'ar';
  onEdit: (c: Customer) => void;
  onDelete: (c: Customer) => void;
  onViewDetails: (c: Customer) => void;
  onMarkPaid?: (c: Customer) => void;
  onSendReminder?: (c: Customer) => void;
}

export function CustomerCard({
  customer,
  lang,
  onEdit,
  onDelete,
  onViewDetails,
  onSendReminder,
}: CustomerCardProps) {
  const { toast } = useToast();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close menu on click outside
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

  const cat = customer.stakeholderCategory || 'lead';
  const isPaid = cat === 'paid_tenant';
  const isUnpaid = cat === 'unpaid_tenant';
  const isOverdue = cat === 'overdue_tenant';
  const isLead = cat === 'lead';

  return (
    <div className={styles.card}>
      {/* ── Header: Avatar, Name, Code, Kebab Menu ── */}
      <div className={styles.header}>
        <div className={styles.userWrap}>
          <div className={styles.avatar}>{getInitials(customer.fullName)}</div>
          <div className={styles.userInfo}>
            <span className={styles.name}>{customer.fullName}</span>
            <span className={styles.code}>{customer.code}</span>
          </div>
        </div>

        {/* 3-dot Kebab Menu */}
        <div className={styles.menuWrap} ref={menuRef}>
          <button
            type="button"
            className={styles.menuBtn}
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Customer actions"
          >
            <MoreVertical size={16} />
          </button>

          {menuOpen && (
            <div className={styles.menuDropdown}>
              <button
                type="button"
                className={styles.menuItem}
                onClick={() => {
                  setMenuOpen(false);
                  onViewDetails(customer);
                }}
              >
                <Eye size={13} />
                <span>{lang === 'ar' ? 'عرض الملف' : 'View Profile'}</span>
              </button>

              <button
                type="button"
                className={styles.menuItem}
                onClick={() => {
                  setMenuOpen(false);
                  onEdit(customer);
                }}
              >
                <Pencil size={13} />
                <span>{lang === 'ar' ? 'تعديل البيانات' : 'Edit Contact'}</span>
              </button>

              <button
                type="button"
                className={`${styles.menuItem} ${styles.menuItemDanger}`}
                onClick={() => {
                  setMenuOpen(false);
                  onDelete(customer);
                }}
              >
                <Trash2 size={13} />
                <span>{lang === 'ar' ? 'حذف' : 'Delete'}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── Stakeholder Category & Role Badges ── */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
        {((customer.purchasedPropertiesCount || 0) > 0 || customer.stakeholderCategory === 'buyer' || customer.customerRoles?.includes('buyer')) && (
          <span className={`${styles.badge} ${styles.badgeBuyer}`}>
            <ShoppingBag size={12} />
            <span>
              {lang === 'ar'
                ? `مشتري عقار (${customer.purchasedPropertiesCount || 1} شراء)`
                : `Buyer (${customer.purchasedPropertiesCount || 1} bought)`}
            </span>
          </span>
        )}
        {((customer.soldPropertiesCount || 0) > 0 || customer.stakeholderCategory === 'seller' || customer.customerRoles?.includes('seller')) && (
          <span className={`${styles.badge} ${styles.badgeSeller}`}>
            <Store size={12} />
            <span>
              {lang === 'ar'
                ? `بائع عقار (${customer.soldPropertiesCount || 1} بيع)`
                : `Seller (${customer.soldPropertiesCount || 1} sold)`}
            </span>
          </span>
        )}
        {isPaid && (
          <span className={`${styles.badge} ${styles.badgePaid}`}>
            <CheckCircle2 size={12} />
            <span>{lang === 'ar' ? 'مستأجر مسدد' : 'Paid Tenant'}</span>
          </span>
        )}
        {isUnpaid && (
          <span className={`${styles.badge} ${styles.badgeUnpaid}`}>
            <AlertCircle size={12} />
            <span>{lang === 'ar' ? 'مستأجر مستحق' : 'Unpaid Tenant (Due)'}</span>
          </span>
        )}
        {isOverdue && (
          <span className={`${styles.badge} ${styles.badgeOverdue}`}>
            <AlertCircle size={12} />
            <span>{lang === 'ar' ? `متأخر (${customer.daysOverdue || 0} يوم)` : `Overdue (${customer.daysOverdue || 0} days)`}</span>
          </span>
        )}
        {isLead && !customer.purchasedPropertiesCount && !customer.soldPropertiesCount && (
          <span className={`${styles.badge} ${styles.badgeLead}`}>
            <Sparkles size={12} />
            <span>{lang === 'ar' ? 'عميل محتمل / مهتم' : 'Lead / Prospect'}</span>
          </span>
        )}
      </div>

      {/* ── Real Estate Sales / Purchases Highlight ── */}
      {((customer.purchasedPropertiesCount || 0) > 0 || (customer.soldPropertiesCount || 0) > 0) && (
        <div className={styles.salesHighlightBox}>
          {(customer.purchasedPropertiesCount || 0) > 0 && (
            <div className={styles.salesHighlightRow}>
              <span className={styles.salesTag}>
                <ShoppingBag size={12} style={{ color: 'var(--color-primary)' }} />
                <span>{lang === 'ar' ? 'إجمالي المشتريات:' : 'Total Purchased:'}</span>
              </span>
              <span className={styles.salesVal}>
                {formatCurrency(customer.totalPurchasedValue || 0)}
              </span>
            </div>
          )}
          {(customer.soldPropertiesCount || 0) > 0 && (
            <div className={styles.salesHighlightRow}>
              <span className={styles.salesTag}>
                <Store size={12} style={{ color: 'var(--color-info)' }} />
                <span>{lang === 'ar' ? 'إجمالي المبيعات:' : 'Total Sold:'}</span>
              </span>
              <span className={styles.salesVal}>
                {formatCurrency(customer.totalSoldValue || 0)}
              </span>
            </div>
          )}
        </div>
      )}

      {/* ── Active Rental Box (If Tenant) ── */}
      {customer.activePropertyName && (
        <div className={styles.rentalBox}>
          <div className={styles.rentalHeader}>
            <span className={styles.propertyTag}>
              <Building2 size={13} style={{ color: 'var(--color-primary)' }} />
              {customer.activePropertyName}
              {customer.activeUnitNumber && ` • ${lang === 'ar' ? `وحدة ${customer.activeUnitNumber}` : `Unit ${customer.activeUnitNumber}`}`}
            </span>
            {customer.monthlyRent != null && (
              <span className={styles.rentVal}>
                {formatCurrency(customer.monthlyRent)}{lang === 'ar' ? ' / شهر' : '/mo'}
              </span>
            )}
          </div>
          <div className={styles.rentalSub}>
            <span>
              {customer.paidUntil
                ? (lang === 'ar' ? `مدفوع حتى: ${customer.paidUntil}` : `Paid until: ${customer.paidUntil}`)
                : (lang === 'ar' ? 'إيجار مستحق للشهر الحالي' : 'Rent due for current month')}
            </span>
          </div>
        </div>
      )}

      {/* ── Contact Details ── */}
      <div className={styles.contacts}>
        {customer.phone && (
          <div className={styles.contactRow}>
            <Phone size={13} style={{ color: 'var(--color-text-muted)' }} />
            <span>{customer.phone}</span>
          </div>
        )}
        {customer.email && (
          <div className={styles.contactRow}>
            <Mail size={13} style={{ color: 'var(--color-text-muted)' }} />
            <span>{customer.email}</span>
          </div>
        )}
        {customer.nationality && (
          <div className={styles.contactRow}>
            <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
              {lang === 'ar' ? 'الجنسية:' : 'Nationality:'} {customer.nationality}
            </span>
          </div>
        )}
      </div>

      {/* ── Footer: Quick Actions (Email Reminder, Phone Call, Profile) ── */}
      <div className={styles.footer}>
        <div className={styles.actionBtns}>
          {!isPaid && (
            <button
              type="button"
              className={styles.iconActionBtn}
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
              className={styles.iconActionBtn}
              onClick={() => onSendReminder(customer)}
              title={lang === 'ar' ? 'إرسال تذكير سداد بالبريد الإلكتروني' : 'Send Email Payment Reminder'}
              style={{ color: 'var(--color-gold, #cea26e)' }}
            >
              <Mail size={14} />
            </button>
          )}

          {customer.phone && (
            <a
              href={`tel:${customer.phone}`}
              className={styles.iconActionBtn}
              title={lang === 'ar' ? 'اتصال بالعميل' : 'Call Customer'}
            >
              <Phone size={14} />
            </a>
          )}
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => onViewDetails(customer)}
        >
          {lang === 'ar' ? 'عرض الملف' : 'View Profile'}
        </Button>
      </div>
    </div>
  );
}
