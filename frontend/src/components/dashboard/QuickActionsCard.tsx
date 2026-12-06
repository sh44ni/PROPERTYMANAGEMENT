'use client';

import { useRouter } from 'next/navigation';
import { Building2, Key, Wallet, ScrollText } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import styles from './QuickActionsCard.module.css';

export function QuickActionsCard() {
  const router = useRouter();
  const { lang } = useLanguage();
  const isAr = lang === 'ar';

  const actions = [
    { label: isAr ? 'إضافة عقار' : 'Add Property',    icon: Building2, color: 'var(--color-info)',    href: '/properties?add=1' },
    { label: isAr ? 'إيجار جديد' : 'New Rental',      icon: Key,       color: 'var(--color-primary)', href: '/rentals?add=1' },
    { label: isAr ? 'تسجيل دفعة' : 'Record Payment',  icon: Wallet,    color: 'var(--color-success)', href: '/accounts?add=1' },
    { label: isAr ? 'عقد جديد' : 'New Contract',    icon: ScrollText,color: 'var(--color-warning)', href: '/contracts?add=1' },
  ];

  return (
    <div className={`${styles.card} glass-card`}>
      <h3 className={styles.title}>{isAr ? 'إجراءات سريعة' : 'Quick Actions'}</h3>
      <div className={styles.grid}>
        {actions.map(({ label, icon: Icon, color, href }) => (
          <button
            key={label}
            className={styles.action}
            onClick={() => router.push(href)}
          >
            <div className={styles.iconWrap} style={{ background: `${color}1a`, border: `1px solid ${color}30` }}>
              <Icon size={20} style={{ color }} />
            </div>
            <span className={styles.label}>{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
