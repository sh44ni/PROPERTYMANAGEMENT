'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { en, Translations } from '@/locales/en';
import { ar } from '@/locales/ar';

type Language = 'en' | 'ar';

interface LanguageContextType {
    language: Language;
    setLanguage: (lang: Language) => void;
    t: Translations;
    isRTL: boolean;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const translations: Record<Language, Translations> = { en, ar };

/**
 * Read the saved language from localStorage without triggering SSR errors.
 * Returns 'en' on the server (no localStorage) so the first paint is always LTR.
 */
function getSavedLanguage(): Language {
    if (typeof window === 'undefined') return 'en';
    const saved = localStorage.getItem('telal-language') as Language | null;
    return saved === 'en' || saved === 'ar' ? saved : 'en';
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
    // Default to 'en' so the first render is always valid — avoids the
    // "return null until mounted" pattern that was blanking the entire page on load.
    const [language, setLanguageState] = useState<Language>('en');

    // After hydration, correct the language from localStorage if needed.
    useEffect(() => {
        const saved = getSavedLanguage();
        if (saved !== language) {
            setLanguageState(saved);
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []); // run once on mount

    // Sync HTML attributes whenever language changes.
    useEffect(() => {
        document.documentElement.lang = language;
        document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';

        if (language === 'ar') {
            document.documentElement.classList.add('rtl');
        } else {
            document.documentElement.classList.remove('rtl');
        }
    }, [language]);

    const setLanguage = useCallback((lang: Language) => {
        setLanguageState(lang);
        localStorage.setItem('telal-language', lang);
    }, []);

    const value: LanguageContextType = {
        language,
        setLanguage,
        t: translations[language],
        isRTL: language === 'ar',
    };

    return (
        <LanguageContext.Provider value={value}>
            {children}
        </LanguageContext.Provider>
    );
}

export function useLanguage() {
    const context = useContext(LanguageContext);
    if (context === undefined) {
        throw new Error('useLanguage must be used within a LanguageProvider');
    }
    return context;
}

// Alias for shorter usage
export const useTranslation = useLanguage;
