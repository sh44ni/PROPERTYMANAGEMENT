'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ChevronDown, Download, Loader2, X } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { clearExportSession, dismissExport, exportJobs, restorePdfExports, retryExport } from '@/lib/exportJobs';
import type { ExportStage } from '@/lib/exportJobs';
import styles from './ExportPanel.module.css';

const messages: Record<ExportStage, [string, string]> = {
  preparing: ['Preparing your export…', 'جارٍ تجهيز التصدير…'],
  rendering: ['Generating your PDF…', 'جارٍ إنشاء ملف PDF…'],
  writing: ['Building your spreadsheet…', 'جارٍ إنشاء جدول البيانات…'],
  waiting: ['This is taking longer than usual. Your PDF is still being prepared.', 'يستغرق الإنشاء وقتًا أطول من المعتاد. جارٍ تجهيز ملف PDF.'],
  ready: ['Your file is ready.', 'ملفك جاهز للتنزيل.'],
  too_large: ['This PDF is too large. Select fewer records or choose Excel.', 'ملف PDF كبير جدًا. حدّد سجلات أقل أو اختر Excel.'],
  failed: ['The export could not be completed. Try again.', 'تعذّر إكمال التصدير. حاول مرة أخرى.'],
};

export function ExportPanel() {
  const { user } = useAuth();
  const { lang } = useLanguage();
  const isAr = lang === 'ar';
  const jobs = useSyncExternalStore(exportJobs.subscribe, exportJobs.snapshot, exportJobs.serverSnapshot);
  const [collapsed, setCollapsed] = useState(false);
  const userId = user?.id;
  const previousUser = useRef(userId);

  useEffect(() => {
    if (previousUser.current && previousUser.current !== userId) clearExportSession();
    previousUser.current = userId;
    if (!userId) return;
    const controller = new AbortController();
    void restorePdfExports(controller.signal).catch(() => {});
    return () => controller.abort();
  }, [userId]);

  if (!userId || !jobs.length) return null;
  return (
    <aside className={styles.panel} aria-label={isAr ? 'التصدير' : 'Exports'} dir={isAr ? 'rtl' : 'ltr'}>
      <button className={styles.header} type="button" aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)}>
        <Download size={15} aria-hidden="true" />
        <span>{isAr ? 'التصدير' : 'Exports'} ({jobs.length})</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      <div className={styles.items} aria-live="polite">
        {collapsed ? <p className={styles.event}>{messages[jobs[0].stages.at(-1) ?? 'preparing'][isAr ? 1 : 0]}</p>
          : jobs.map((job) => {
            const state = job.stages.at(-1);
            const done = state === 'ready' || state === 'failed' || state === 'too_large';
            return (
              <section key={job.id} className={styles.job}>
                <div className={styles.title}>
                  {!done && <Loader2 className={styles.spinner} size={16} aria-hidden="true" />}
                  <bdi>{job.filename}</bdi>
                  {done && <button type="button" onClick={() => dismissExport(job.id)}
                    aria-label={isAr ? 'إغلاق' : 'Dismiss export'}><X size={16} /></button>}
                </div>
                <ol className={styles.events}>{job.stages.map((stage, index) => (
                  <li className={styles.event} key={index}>{messages[stage][isAr ? 1 : 0]}</li>
                ))}</ol>
                {job.href && <a className={styles.action} href={job.href} download={job.filename}>
                  {isAr ? `تنزيل ${job.format}` : `Download ${job.format}`}
                </a>}
                {state === 'failed' && job.retryable && <button className={styles.action} type="button" onClick={() => retryExport(job.id)}>
                  {isAr ? 'إعادة المحاولة' : 'Retry'}
                </button>}
              </section>
            );
          })}
      </div>
    </aside>
  );
}
