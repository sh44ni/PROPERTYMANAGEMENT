'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Mail } from 'lucide-react';
import { api } from '@/lib/apiFetch';
import { useLanguage } from '@/contexts/LanguageContext';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import styles from '../login/page.module.css';

export default function ForgotPasswordPage() {
  const { t } = useLanguage();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) { setError(t('validation.required')); return; }
    setLoading(true);
    setError('');
    try {
      await api.post('/auth/forgot-password', { email });
    } catch {
      // Always show success (prevent email enumeration)
    } finally {
      setLoading(false);
      setSent(true);
    }
  };

  return (
    <div className={styles.page}>
      <form
        onSubmit={handleSubmit}
        className={`${styles.card} glass-card-elevated`}
        noValidate
      >
        <div className={styles.logoWrap}>
          <Image src="/logo-dark.svg" alt="Telal" width={160} height={48} priority />
        </div>

        {sent ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', textAlign: 'center', padding: '8px 0' }}>
            <div style={{ width: '56px', height: '56px', borderRadius: '50%', background: 'rgba(34,197,94,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-success)' }}>
              <Mail size={26} />
            </div>
            <h2 className="text-heading">{t('auth.checkInbox')}</h2>
            <p className="text-body text-secondary">{t('auth.checkInboxDesc')}</p>
            <Link href="/login" className={styles.forgotLink}>
              {t('common.back') || (t('auth.signIn') ? `${t('auth.signIn')}` : 'Back to Sign In')}
            </Link>
          </div>
        ) : (
          <>
            <div className={styles.heading}>
              <h1 className="text-heading">{t('auth.forgotPassword')}</h1>
              <p className="text-small text-secondary">
                {t('auth.enterEmail') || 'Enter your email to receive a reset link'}
              </p>
            </div>
            <div className={styles.fields}>
              <Input
                id="forgot-email"
                label={t('auth.email')}
                type="email"
                value={email}
                onChange={setEmail}
                placeholder="admin@telal.com"
                required
              />
            </div>
            {error && <p style={{ fontSize: '13px', color: 'var(--color-danger)' }}>{error}</p>}
            <Button type="submit" full loading={loading} size="lg">
              {t('auth.sendResetLink')}
            </Button>
            <Link href="/login" className={styles.forgotLink}>
              {t('auth.signIn')}
            </Link>
          </>
        )}
      </form>
    </div>
  );
}
