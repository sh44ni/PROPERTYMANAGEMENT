'use client';

import { Button } from './Button';
import { useLanguage } from '@/contexts/LanguageContext';

export function Pagination({ page, total, pageSize, loading, onChange }: {
  page: number;
  total: number;
  pageSize: number;
  loading: boolean;
  onChange: (page: number) => void;
}) {
  const { lang } = useLanguage();
  const isAr = lang === 'ar';
  const last = Math.max(1, Math.ceil(total / pageSize));
  if (last === 1 && page === 1) return null;
  return (
    <nav aria-label={isAr ? 'صفحات النتائج' : 'Result pages'} style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 12 }}>
      <Button variant="outline" size="sm" disabled={page === 1 || loading} onClick={() => onChange(Math.min(page - 1, last))}>
        {isAr ? 'السابق' : 'Previous'}
      </Button>
      <span>{isAr ? `صفحة ${page} من ${last}` : `Page ${page} of ${last}`}</span>
      <Button variant="outline" size="sm" disabled={page >= last || loading} onClick={() => onChange(page + 1)}>
        {isAr ? 'التالي' : 'Next'}
      </Button>
    </nav>
  );
}
