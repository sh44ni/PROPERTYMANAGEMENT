'use client';

import { useState, useRef, useEffect } from 'react';
import {
  Phone, Mail, Building2, MoreVertical, Pencil,
  Trash2, Eye, MessageSquare
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/hooks/useToast';
import { getInitials } from '@/lib/utils';
import type { Owner } from '@/types';
import styles from './OwnerCard.module.css';

interface OwnerCardProps {
  owner: Owner;
  lang: 'en' | 'ar';
  onEdit: (o: Owner) => void;
  onDelete: (o: Owner) => void;
  onViewDetails: (o: Owner) => void;
}

export function OwnerCard({
  owner,
  lang,
  onEdit,
  onDelete,
  onViewDetails,
}: OwnerCardProps) {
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

  return (
    <div className={styles.card}>
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.userWrap}>
          <div className={styles.avatar}>{getInitials(owner.fullName)}</div>
          <div className={styles.userInfo}>
            <span className={styles.name}>{owner.fullName}</span>
            <span className={styles.code}>{owner.code}</span>
          </div>
        </div>

        <div className={styles.menuWrap} ref={menuRef}>
          <button
            type="button"
            className={styles.menuBtn}
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Owner actions"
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
                  onViewDetails(owner);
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
                  onEdit(owner);
                }}
              >
                <Pencil size={13} />
                <span>{lang === 'ar' ? 'تعديل المالك' : 'Edit Owner'}</span>
              </button>

              <button
                type="button"
                className={`${styles.menuItem} ${styles.menuItemDanger}`}
                onClick={() => {
                  setMenuOpen(false);
                  onDelete(owner);
                }}
              >
                <Trash2 size={13} />
                <span>{lang === 'ar' ? 'حذف' : 'Delete'}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Portfolio Box */}
      <div className={styles.portfolioBox}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--color-text-2)' }}>
          <Building2 size={14} style={{ color: 'var(--color-primary)' }} />
          <span>{lang === 'ar' ? 'المحفظة العقارية' : 'Properties Portfolio'}</span>
        </span>
        <span style={{ fontWeight: 700, color: 'var(--color-primary)' }}>
          {owner.propertyCount != null 
            ? (lang === 'ar' ? `${owner.propertyCount} عقارات` : `${owner.propertyCount} Properties`) 
            : (lang === 'ar' ? 'مالك عقار' : 'Landlord')}
        </span>
      </div>

      {/* Contacts */}
      <div className={styles.contacts}>
        {owner.phone && (
          <div className={styles.contactRow}>
            <Phone size={13} style={{ color: 'var(--color-text-muted)' }} />
            <span>{owner.phone}</span>
          </div>
        )}
        {owner.email && (
          <div className={styles.contactRow}>
            <Mail size={13} style={{ color: 'var(--color-text-muted)' }} />
            <span>{owner.email}</span>
          </div>
        )}
        {owner.nationality && (
          <div className={styles.contactRow}>
            <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
              {lang === 'ar' ? 'الجنسية:' : 'Nationality:'} {owner.nationality}
            </span>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className={styles.footer}>
        <div className={styles.actionBtns}>
          {owner.phone && (
            <>
              <button
                type="button"
                onClick={() => toast({ type: 'warning', message: 'WHATSAPP API NOT CONFIGURED' })}
                className={`${styles.iconActionBtn} ${styles.whatsappBtn}`}
                title={lang === 'ar' ? 'واتساب المالك (غير مهيأ)' : 'WhatsApp Landlord (Not Configured)'}
              >
                <MessageSquare size={14} />
              </button>

              <a
                href={`tel:${owner.phone}`}
                className={styles.iconActionBtn}
                title={lang === 'ar' ? 'اتصال بالمالك' : 'Call Landlord'}
              >
                <Phone size={14} />
              </a>
            </>
          )}
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => onViewDetails(owner)}
        >
          {lang === 'ar' ? 'عرض الملف' : 'View Profile'}
        </Button>
      </div>
    </div>
  );
}
