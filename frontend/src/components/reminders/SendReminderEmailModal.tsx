'use client';

import { useState, useEffect } from 'react';
import {
  X, Mail, Send, Loader2, Sparkles
} from 'lucide-react';
import { useToast } from '@/hooks/useToast';
import { useLanguage } from '@/contexts/LanguageContext';
import { formatCurrency } from '@/lib/formatters';
import styles from './SendReminderEmailModal.module.css';

export interface ReminderPayload {
  recipientEmail?: string;
  recipientName: string;
  propertyName?: string;
  unitNumber?: string;
  rentalCode?: string;
  monthlyRent?: number;
  dueDate?: string;
}

interface SendReminderEmailModalProps {
  open: boolean;
  onClose: () => void;
  payload: ReminderPayload | null;
  onSent?: () => void;
}

export function SendReminderEmailModal({
  open,
  onClose,
  payload,
  onSent,
}: SendReminderEmailModalProps) {
  if (!open || !payload) return null;
  return (
    <SendReminderEmailModalContent
      key={`${payload.rentalCode ?? ''}-${payload.recipientEmail ?? ''}`}
      onClose={onClose}
      payload={payload}
      onSent={onSent}
    />
  );
}

function SendReminderEmailModalContent({
  onClose,
  payload,
  onSent,
}: {
  onClose: () => void;
  payload: ReminderPayload;
  onSent?: () => void;
}) {
  const { lang } = useLanguage();
  const isAr = lang === 'ar';
  const { toast } = useToast();

  const [email, setEmail] = useState(payload.recipientEmail || '');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !email.trim()) {
      toast({
        type: 'error',
        message: isAr ? 'يرجى إدخال عنوان البريد الإلكتروني للمستلم' : 'Please enter the recipient email address',
      });
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      toast({
        type: 'error',
        message: isAr ? 'عنوان البريد الإلكتروني غير صالح' : 'Invalid email address format',
      });
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/send-reminder-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipientEmail: email.trim(),
          recipientName: payload.recipientName,
          propertyName: payload.propertyName,
          unitNumber: payload.unitNumber,
          rentalCode: payload.rentalCode,
          amountDue: payload.monthlyRent,
          dueDate: payload.dueDate,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to send email');
      }

      toast({
        type: 'success',
        message: isAr
          ? `تم إرسال تذكير السداد الفاخر بنجاح إلى ${email.trim()}`
          : `Luxury payment reminder sent successfully to ${email.trim()}`,
      });

      onSent?.();
      onClose();
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : (isAr ? 'فشل إرسال البريد الإلكتروني' : 'Failed to send reminder email');
      toast({ type: 'error', message: errorMsg });
    } finally {
      setLoading(false);
    }
  };

  const propLabel = payload.propertyName
    ? `${payload.propertyName}${payload.unitNumber ? ` (${isAr ? `وحدة ${payload.unitNumber}` : `Unit ${payload.unitNumber}`})` : ''}`
    : (isAr ? 'الوحدة المؤجرة' : 'Leased Unit');

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.headerTitleGroup}>
            <div className={styles.headerIconPill}>
              <Mail size={19} />
            </div>
            <div>
              <h3 className={styles.title}>
                {isAr ? 'إرسال تذكير سداد الإيجار' : 'Send Rent Payment Reminder'}
              </h3>
              <p className={styles.subtitle}>
                {isAr ? 'إشعار بريدي فاخر ثنائي اللغة (EN / AR)' : 'Luxury Bilingual Executive Notice (EN / AR)'}
              </p>
            </div>
          </div>

          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSend}>
          <div className={styles.body}>
            {/* Recipient Email Address Input */}
            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel}>
                <span>{isAr ? 'البريد الإلكتروني للمستلم' : 'Recipient Email Address'}</span>
                <span className={styles.requiredTag}>*</span>
              </label>
              <div className={styles.inputWrap}>
                <Mail size={15} className={styles.inputIcon} />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={isAr ? 'مثال: tenant@example.com' : 'e.g. tenant@example.com'}
                  className={styles.input}
                  autoFocus
                  required
                />
              </div>
            </div>

            {/* Dynamic Person & Lease Details Summary */}
            <div className={styles.detailsCard}>
              <div className={styles.detailsHeader}>
                <span className={styles.detailsTitle}>
                  {isAr ? 'البيانات الديناميكية المضمنة في الإشعار' : 'Dynamic Details Included in Notice'}
                </span>
                <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                  {payload.rentalCode || 'TELAL-RC'}
                </span>
              </div>

              <div className={styles.detailsGrid}>
                <div className={styles.detailRow}>
                  <span className={styles.detailLabel}>{isAr ? 'المستأجر' : 'Tenant Name'}</span>
                  <span className={styles.detailValue}>{payload.recipientName || '—'}</span>
                </div>

                <div className={styles.detailRow}>
                  <span className={styles.detailLabel}>{isAr ? 'العقار / الوحدة' : 'Property / Unit'}</span>
                  <span className={styles.detailValue}>{propLabel}</span>
                </div>

                {payload.dueDate && (
                  <div className={styles.detailRow}>
                    <span className={styles.detailLabel}>{isAr ? 'تاريخ الاستحقاق' : 'Due Date'}</span>
                    <span className={styles.detailValue} style={{ color: '#38bdf8' }}>{payload.dueDate}</span>
                  </div>
                )}

                <div className={styles.rentHighlightRow}>
                  <span className={styles.rentLabel}>
                    {isAr ? 'قيمة الإيجار المستحق:' : 'Total Monthly Rent Due:'}
                  </span>
                  <span className={styles.rentAmount}>
                    {payload.monthlyRent ? formatCurrency(payload.monthlyRent) : '—'}
                  </span>
                </div>
              </div>
            </div>

            {/* Template Assurance Banner */}
            <div className={styles.templateBanner}>
              <Sparkles size={16} className={styles.bannerIcon} />
              <div className={styles.bannerText}>
                {isAr ? (
                  <>
                    يتم إرسال إشعار السداد تلقائياً بـ <strong>القالب الفاخر المعتمد لشركة تلال البداية</strong> (باللغتين العربية والإنجليزية) عبر <strong>no-reply@telalalbidaya.cloud</strong> مع تفاصيل السداد والحساب البنكي.
                  </>
                ) : (
                  <>
                    The reminder will be automatically sent using the <strong>Telal Al-Bidaya Luxury Bilingual Template (EN/AR)</strong> from <strong>no-reply@telalalbidaya.cloud</strong> including payment details and company bank credentials.
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className={styles.footer}>
            <button
              type="button"
              className={styles.cancelBtn}
              onClick={onClose}
              disabled={loading}
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>

            <button
              type="submit"
              className={styles.sendBtn}
              disabled={loading || !email.trim()}
            >
              {loading ? (
                <>
                  <Loader2 size={15} className="spin" />
                  <span>{isAr ? 'جارٍ الإرسال...' : 'Sending...'}</span>
                </>
              ) : (
                <>
                  <Send size={15} />
                  <span>{isAr ? 'إرسال تذكير السداد' : 'Send Payment Reminder'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
