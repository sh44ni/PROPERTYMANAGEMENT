'use client';

import Image from 'next/image';
import { Menu } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { getInitials } from '@/lib/utils';
import styles from './MobileHeader.module.css';

interface MobileHeaderProps {
  onMenuOpen: () => void;
}

export function MobileHeader({ onMenuOpen }: MobileHeaderProps) {
  const { lang, toggleLanguage } = useLanguage();
  const { user } = useAuth();

  return (
    <header className={styles.header}>
      <button
        className={styles.menuBtn}
        onClick={onMenuOpen}
        aria-label="Open menu"
      >
        <Menu size={22} />
      </button>

      <div className={styles.logo}>
        <Image src="/logo-dark.svg" alt="Telal" width={100} height={30} priority />
      </div>

      <div className={styles.right}>
        <button
          className={styles.langBtn}
          onClick={toggleLanguage}
          aria-label="Toggle language"
        >
          {lang === 'en' ? 'عر' : 'EN'}
        </button>
        {user && (
          <div className={styles.avatar}>{getInitials(user.name)}</div>
        )}
      </div>
    </header>
  );
}
