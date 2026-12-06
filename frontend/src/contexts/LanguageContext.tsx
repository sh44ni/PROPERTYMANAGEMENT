'use client';

import {
  createContext,
  useContext,
  useEffect,
  useCallback,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { en } from '@/locales/en';
import { ar } from '@/locales/ar';

type Lang = 'en' | 'ar';

const LANG_STORAGE_KEY = 'telal-language';
const LANG_CHANGE_EVENT = 'telal-language-change';

function subscribeLang(callback: () => void): () => void {
  const handleStorage = (e: StorageEvent) => {
    if (!e.key || e.key === LANG_STORAGE_KEY) callback();
  };
  window.addEventListener('storage', handleStorage);
  window.addEventListener(LANG_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener(LANG_CHANGE_EVENT, callback);
  };
}

function getClientLang(): Lang {
  const saved = localStorage.getItem(LANG_STORAGE_KEY);
  return saved === 'ar' || saved === 'en' ? saved : 'en';
}

function getServerLang(): Lang {
  return 'en';
}

interface LanguageContextType {
  lang: Lang;
  t: (key: string) => string;
  toggleLanguage: () => void;
  isRTL: boolean;
}

const LanguageContext = createContext<LanguageContextType | null>(null);

const LOCALES: Record<Lang, typeof en> = { en, ar };

function getNestedValue(obj: Record<string, unknown>, path: string): string {
  const keys = path.split('.');
  let current: unknown = obj;
  for (const key of keys) {
    if (typeof current !== 'object' || current === null) return path;
    current = (current as Record<string, unknown>)[key];
  }
  return typeof current === 'string' ? current : path;
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const lang = useSyncExternalStore(subscribeLang, getClientLang, getServerLang);

  useEffect(() => {
    const isRTL = lang === 'ar';
    document.documentElement.lang = lang;
    document.documentElement.dir = isRTL ? 'rtl' : 'ltr';
    // Apply font class
    document.documentElement.classList.toggle('font-ar', isRTL);
  }, [lang]);

  const toggleLanguage = useCallback(() => {
    const next: Lang = getClientLang() === 'en' ? 'ar' : 'en';
    localStorage.setItem(LANG_STORAGE_KEY, next);
    window.dispatchEvent(new Event(LANG_CHANGE_EVENT));
  }, []);

  const t = useCallback(
    (key: string): string => {
      const locale = LOCALES[lang] as unknown as Record<string, unknown>;
      return getNestedValue(locale, key);
    },
    [lang]
  );

  return (
    <LanguageContext.Provider
      value={{ lang, t, toggleLanguage, isRTL: lang === 'ar' }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextType {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used inside LanguageProvider');
  return ctx;
}
