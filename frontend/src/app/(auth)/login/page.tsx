'use client';

import { useState, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, LogIn } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import styles from './page.module.css';

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const { t, lang, toggleLanguage } = useLanguage();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [shake, setShake] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError(t('auth.invalidCredentials'));
      triggerShake();
      return;
    }
    setLoading(true);
    setError('');
    try {
      await login(email, password);
      router.push('/dashboard');
      router.refresh();
    } catch {
      setLoading(false);
      setError(t('auth.invalidCredentials'));
      triggerShake();
    }
  };

  const triggerShake = () => {
    setShake(true);
    setTimeout(() => setShake(false), 600);
  };

  return (
    <div className={styles.page}>
      {/* Language toggle */}
      <button className={styles.langBtn} onClick={toggleLanguage}>
        {lang === 'en' ? 'عربي' : 'English'}
      </button>

      <form
        ref={formRef}
        onSubmit={handleSubmit}
        className={`${styles.card} glass-card-elevated ${shake ? 'shake' : ''}`}
        noValidate
      >
        {/* Logo */}
        <div className={styles.logoWrap}>
          <Image src="/logo-dark.svg" alt="Telal" width={160} height={48} priority />
        </div>

        <div className={styles.heading}>
          <h1 className="text-heading">{t('auth.signIn')}</h1>
          <p className="text-small text-secondary">
            {lang === 'ar' ? 'تلال البداية لإدارة العقارات' : 'Telal Al-Bidaya Property Management'}
          </p>
        </div>

        <div className={styles.fields}>
          <Input
            id="login-email"
            label={t('auth.email')}
            type="email"
            value={email}
            onChange={setEmail}
            placeholder="admin@telal.com"
            autoComplete="email"
            required
          />
          <Input
            id="login-password"
            label={t('auth.password')}
            type={showPass ? 'text' : 'password'}
            value={password}
            onChange={setPassword}
            placeholder="••••••••"
            autoComplete="current-password"
            required
            iconRight={
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)', display: 'flex' }}
                aria-label={showPass ? 'Hide password' : 'Show password'}
              >
                {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            }
          />
        </div>

        {error && <p className={styles.errorMsg}>{error}</p>}

        <Button type="submit" full loading={loading} size="lg" id="login-submit">
          {!loading && <LogIn size={16} />}
          {t('auth.signIn')}
        </Button>

        <Link href="/forgot-password" className={styles.forgotLink}>
          {t('auth.forgotPassword')}
        </Link>
      </form>
    </div>
  );
}
