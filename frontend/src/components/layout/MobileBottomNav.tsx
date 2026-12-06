'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, Building2, Wallet, Key, MoreHorizontal } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import styles from './MobileBottomNav.module.css';

const PRIMARY_TABS = [
  { href: '/dashboard', icon: LayoutDashboard, key: 'nav.dashboard' },
  { href: '/properties', icon: Building2,        key: 'nav.properties' },
  { href: '/accounts',   icon: Wallet,           key: 'nav.accounts' },
  { href: '/rentals',    icon: Key,              key: 'nav.rentals' },
];

interface MobileBottomNavProps {
  onMoreOpen: () => void;
}

export function MobileBottomNav({ onMoreOpen }: MobileBottomNavProps) {
  const pathname = usePathname();
  const { t } = useLanguage();

  const isActive = (href: string) =>
    href === '/dashboard' ? pathname === '/dashboard' : pathname.startsWith(href);

  return (
    <nav className={styles.nav}>
      {PRIMARY_TABS.map(({ href, icon: Icon, key }) => (
        <Link
          key={href}
          href={href}
          className={`${styles.tab} ${isActive(href) ? styles.active : ''}`}
        >
          <Icon size={20} />
          <span className={styles.label}>{t(key)}</span>
        </Link>
      ))}
      <button className={styles.tab} onClick={onMoreOpen} aria-label={t('nav.more')}>
        <MoreHorizontal size={20} />
        <span className={styles.label}>{t('nav.more')}</span>
      </button>
    </nav>
  );
}
