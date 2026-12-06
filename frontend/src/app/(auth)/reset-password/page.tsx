'use client';

import { useState, Suspense } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { api } from '@/lib/apiFetch';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/useToast';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import styles from '../login/page.module.css';

function ResetForm() {
  const { t } = useLanguage();
  const { toast } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) { setError(t('auth.passwordTooShort')); return; }
    if (password !== confirm) { setError(t('auth.passwordMismatch')); return; }
    setLoading(true);
    setError('');
    try {
      await api.post('/auth/reset-password', { token, password, confirmPassword: confirm });
      toast({ type: 'success', message: t('auth.resetSuccess') });
      router.push('/login');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('toast.error'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className={`${styles.card} glass-card-elevated`} noValidate>
      <div className={styles.logoWrap}>
        <Image src="/logo-dark.svg" alt="Telal" width={160} height={48} priority />
      </div>
      <div className={styles.heading}>
        <h1 className="text-heading">{t('auth.resetPassword')}</h1>
        <p className="text-small text-secondary">{t('auth.enterNewPassword') || 'Enter your new password below'}</p>
      </div>
      <div className={styles.fields}>
        <Input id="reset-password" label={t('auth.newPassword')} type="password" value={password} onChange={setPassword} required />
        <Input id="reset-confirm" label={t('auth.confirmPassword')} type="password" value={confirm} onChange={setConfirm} required />
      </div>
      {error && <p style={{ fontSize: '13px', color: 'var(--color-danger)' }}>{error}</p>}
      <Button type="submit" full loading={loading} size="lg">{t('auth.resetPassword')}</Button>
      <Link href="/login" className={styles.forgotLink}>{t('auth.signIn')}</Link>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'radial-gradient(ellipse at 50% 0%, #1a1a1a 0%, #0f0f0f 60%)', padding: '24px 16px' }}>
      <Suspense fallback={<div style={{ color: 'var(--color-text-2)' }}>Loading...</div>}>
        <ResetForm />
      </Suspense>
    </div>
  );
}
