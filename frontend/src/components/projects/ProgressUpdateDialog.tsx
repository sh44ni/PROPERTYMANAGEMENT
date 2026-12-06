'use client';

import { useState } from 'react';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { ImageUpload } from '@/components/ui/ImageUpload';
import { useLanguage } from '@/contexts/LanguageContext';
import { api } from '@/lib/apiFetch';
import { useToast } from '@/hooks/useToast';
import type { Project } from '@/types';
import styles from './ProgressUpdateDialog.module.css';

interface ProgressUpdateDialogProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  project: Project | null;
}

export function ProgressUpdateDialog(props: ProgressUpdateDialogProps) {
  if (!props.open) return null;
  return <ProgressUpdateDialogContent key={props.project?.id ?? 'none'} {...props} />;
}

function ProgressUpdateDialogContent({
  open,
  onClose,
  onSaved,
  project,
}: ProgressUpdateDialogProps) {
  const { toast } = useToast();
  const { lang } = useLanguage();
  const isAr = lang === 'ar';

  const [percent, setPercent] = useState(project ? String(project.progressPercent) : '0');
  const [comment, setComment] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    const p = Number(percent);
    if (isNaN(p) || p < 0 || p > 100) {
      setError(isAr ? 'يجب أن تكون نسبة الإنجاز بين 0 و 100' : 'Progress must be between 0 and 100');
      return;
    }
    if (!project) return;
    setLoading(true);
    try {
      await api.post(`/projects/${project.id}/progress-update`, {
        percent: p,
        comment: comment.trim() || null,
        images: images.length ? images : null,
      });
      toast({ type: 'success', message: isAr ? 'تم تحديث نسبة الإنجاز' : 'Progress updated' });
      onSaved();
      onClose();
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : (isAr ? 'فشل الحفظ' : 'Failed to save') });
    } finally {
      setLoading(false);
    }
  };

  const progressNum = Math.min(100, Math.max(0, Number(percent) || 0));

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isAr ? 'إضافة تحديث إنجاز' : 'Add Progress Update'}
      size="sm"
      id="progress-dialog"
      footer={
        <div className={styles.footer}>
          <Button variant="ghost" onClick={onClose} disabled={loading}>{isAr ? 'إلغاء' : 'Cancel'}</Button>
          <Button onClick={handleSubmit} loading={loading}>{isAr ? 'حفظ التحديث' : 'Save Update'}</Button>
        </div>
      }
    >
      <div className={styles.body}>
        {project && (
          <p className={styles.projectName}>{project.name}</p>
        )}

        <div className={styles.field}>
          <label className={styles.label}>{isAr ? 'نسبة الإنجاز (%)' : 'Progress (%)'}</label>
          <input
            type="number"
            min={0}
            max={100}
            value={percent}
            onChange={(e) => { setPercent(e.target.value); setError(''); }}
            className={styles.numberInput}
          />
          {error && <p className={styles.error}>{error}</p>}
        </div>

        {/* Visual slider */}
        <div className={styles.sliderWrap}>
          <input
            type="range"
            min={0}
            max={100}
            value={progressNum}
            onChange={(e) => setPercent(e.target.value)}
            className={styles.slider}
          />
          <div className={styles.sliderTrack}>
            <div className={styles.sliderFill} style={{ width: `${progressNum}%` }} />
          </div>
          <div className={styles.sliderLabels}>
            <span>0%</span>
            <span className={styles.sliderVal}>{progressNum}%</span>
            <span>100%</span>
          </div>
        </div>

        <div className={styles.field}>
          <label className={styles.label}>{isAr ? 'التعليق / الوصف' : 'Comment'}</label>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={isAr ? 'وصف تفاصيل الإنجاز...' : 'Describe the progress…'}
            rows={3}
            className={styles.textarea}
          />
        </div>

        <ImageUpload
          value={images}
          onChange={setImages}
          max={5}
          label={isAr ? 'صور الإنجاز' : 'Progress Photos'}
        />
      </div>
    </Dialog>
  );
}
