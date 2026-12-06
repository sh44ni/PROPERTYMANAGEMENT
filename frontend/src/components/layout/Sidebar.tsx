'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard, Building2, Key, Wallet, FileText,
  ScrollText, BarChart3, Users, UserCog, FolderKanban,
  Files, Settings, LogOut, Globe,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { getInitials } from '@/lib/utils';
import styles from './Sidebar.module.css';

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

export function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { lang, toggleLanguage, t } = useLanguage();

  const isActive = (href: string) =>
    href === '/dashboard' ? pathname === '/dashboard' : pathname.startsWith(href);

  return (
    <aside className={`${styles.sidebar} sidebar`}>
      {/* Logo & Language Switch */}
      <div className={styles.logoArea}>
        <div className={styles.logo}>
          <Image src="/logo-dark.svg" alt="Telal" width={110} height={34} priority />
        </div>
        <button
          className={styles.langBtn}
          onClick={toggleLanguage}
          title={lang === 'en' ? 'التحويل إلى العربية' : 'Switch to English'}
          aria-label="Toggle language"
        >
          <Globe size={14} />
          <span>{lang === 'en' ? 'العربية' : 'EN'}</span>
        </button>
      </div>

      {/* Nav */}
      <nav className={styles.nav}>
        {NAV_ITEMS.map(({ href, icon: Icon, key }) => (
          <Link
            key={href}
            href={href}
            className={`${styles.navItem} ${isActive(href) ? styles.active : ''}`}
          >
            <span className={`${styles.indicator} sidebar-active-indicator`} />
            <Icon size={18} className={styles.navIcon} />
            <span className={styles.navLabel}>{t(key)}</span>
          </Link>
        ))}
      </nav>

      {/* User footer */}
      {user && (
        <div className={styles.footer}>
          <div className={styles.avatar}>{getInitials(user.name)}</div>
          <div className={styles.userInfo}>
            <span className={styles.userName}>{user.name}</span>
            <span className={styles.userEmail}>{user.email}</span>
          </div>
          <button
            className={styles.logoutBtn}
            onClick={logout}
            title={t('nav.signOut')}
            aria-label={t('nav.signOut')}
          >
            <LogOut size={16} />
          </button>
        </div>
      )}
    </aside>
  );
}
