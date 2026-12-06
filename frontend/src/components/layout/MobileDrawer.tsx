'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  LayoutDashboard, Building2, Key, Wallet, FileText,
  ScrollText, BarChart3, Users, UserCog, FolderKanban,
  Files, Settings, LogOut, X,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { getInitials } from '@/lib/utils';
import styles from './MobileDrawer.module.css';

const NAV_ITEMS = [
  { href: '/dashboard',   icon: LayoutDashboard, key: 'nav.dashboard' },
  { href: '/projects',    icon: FolderKanban,    key: 'nav.projects' },
  { href: '/properties',  icon: Building2,       key: 'nav.properties' },
  { href: '/rentals',     icon: Key,             key: 'nav.rentals' },
  { href: '/accounts',    icon: Wallet,          key: 'nav.accounts' },
  { href: '/statements',  icon: FileText,        key: 'nav.statements' },
  { href: '/contracts',   icon: ScrollText,      key: 'nav.contracts' },
  { href: '/reports',     icon: BarChart3,       key: 'nav.reports' },
  { href: '/customers',   icon: Users,           key: 'nav.customers' },
  { href: '/owners',      icon: UserCog,         key: 'nav.owners' },
  { href: '/documents',   icon: Files,           key: 'nav.documents' },
  { href: '/settings',    icon: Settings,        key: 'nav.settings' },
];

interface MobileDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function MobileDrawer({ open, onClose }: MobileDrawerProps) {
  const { user, logout } = useAuth();
  const { t, toggleLanguage, lang } = useLanguage();

  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [open, onClose]);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  if (!open) return null;

  return (
    <>
      <div className={styles.backdrop} onClick={onClose} />
      <div className={`${styles.drawer} animate-slide-up`}>
        {/* Header */}
        <div className={styles.drawerHeader}>
          <Image src="/logo-dark.svg" alt="Telal" width={120} height={36} />
          <button className={styles.closeBtn} onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        {/* Nav */}
        <nav className={styles.nav}>
          {NAV_ITEMS.map(({ href, icon: Icon, key }) => (
            <Link
              key={href}
              href={href}
              className={styles.navItem}
              onClick={onClose}
            >
              <Icon size={18} />
              <span>{t(key)}</span>
            </Link>
          ))}
        </nav>

        {/* Footer */}
        <div className={styles.footer}>
          {user && (
            <div className={styles.userRow}>
              <div className={styles.avatar}>{getInitials(user.name)}</div>
              <div className={styles.userInfo}>
                <span className={styles.userName}>{user.name}</span>
                <span className={styles.userEmail}>{user.email}</span>
              </div>
            </div>
          )}
          <div className={styles.actions}>
            <button className={styles.actionBtn} onClick={toggleLanguage}>
              {lang === 'en' ? 'العربية' : 'English'}
            </button>
            <button
              className={`${styles.actionBtn} ${styles.danger}`}
              onClick={() => { onClose(); logout(); }}
            >
              <LogOut size={15} />
              {t('nav.signOut')}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
