'use client';

import { generateContractAttachment } from '@/lib/pdf/pdfClient';
import { useState } from 'react';
import { Mail, X, Send, CheckCircle, AlertCircle, Loader } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useLanguage } from '@/contexts/LanguageContext';
import type { RentalContract, SaleContract } from '@/types';
import styles from './SendContractEmailDialog.module.css';

interface SendContractEmailDialogProps {
  open: boolean;
  onClose: () => void;
  contract: RentalContract | SaleContract | null;
}

export function SendContractEmailDialog({ open, onClose, contract }: SendContractEmailDialogProps) {
  if (!open || !contract) return null;

  return (
    <SendContractEmailDialogContent
      key={contract.id ?? contract.contractNumber}
      onClose={onClose}
      contract={contract}
    />
  );
}

function SendContractEmailDialogContent({
  onClose,
  contract,
}: {
  onClose: () => void;
  contract: RentalContract | SaleContract;
}) {
  const { lang } = useLanguage();
  const isAr = lang === 'ar';

  const isRental = 'monthlyRent' in contract || contract.contractNumber.startsWith('RNT');

  const defaultEmail = isRental
    ? (contract as RentalContract).tenantEmail || ''
    : (contract as SaleContract).buyerEmail || '';

  const [email, setEmail] = useState(defaultEmail);
  const [status, setStatus] = useState<'idle' | 'sending' | 'success' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  const recipientName = isRental
    ? (contract as RentalContract).tenantName
    : (contract as SaleContract).buyerName;

  const subtype = !isRental ? (contract as SaleContract).saleContractSubtype || '' : '';
  const totalPrice = !isRental ? (contract as SaleContract).totalPrice : undefined;
  const monthlyRent = isRental ? (contract as RentalContract).monthlyRent : undefined;

  const handleSend = async () => {
    const to = email.trim();
    if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
      setErrorMsg(isAr ? 'يرجى إدخال بريد إلكتروني صالح.' : 'Please enter a valid email address.');
      return;
    }

    setStatus('sending');
    setErrorMsg('');

    try {
      const attachment = await generateContractAttachment(isRental ? 'rental' : 'sale', contract);
      const emailRes = await fetch('/api/send-contract-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          buyerEmail: to,
          buyerName: recipientName,
          contractNumber: contract.contractNumber,
          contractType: isRental ? 'rental' : 'sale',
          saleContractSubtype: subtype,
          totalPrice: totalPrice || monthlyRent || 0,
          ...attachment,
        }),
      });

      if (!emailRes.ok) {
        const emailData = await emailRes.json().catch(() => ({}));
        throw new Error(emailData.error || (isAr ? 'فشل إرسال البريد الإلكتروني' : 'Failed to send email'));
      }

      setStatus('success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : (isAr ? 'فشل إرسال البريد الإلكتروني' : 'Failed to send email');
      setErrorMsg(msg);
      setStatus('error');
    }
  };

  const handleClose = () => {
    setStatus('idle');
    setEmail('');
    setErrorMsg('');
    onClose();
  };

  return (
    <div className={styles.overlay} onClick={handleClose}>
      <div className={styles.dialog} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <div className={styles.headerTitle}>
            <Mail size={18} />
            <span>{isAr ? 'إرسال العقد عبر البريد الإلكتروني' : 'Send Contract by Email'}</span>
          </div>
          <button type="button" className={styles.closeBtn} onClick={handleClose}>
            <X size={18} />
          </button>
        </div>

        <div className={styles.body}>
          {status === 'success' ? (
            <div className={styles.successState}>
              <CheckCircle size={48} className={styles.successIcon} />
              <h3>{isAr ? 'تم إرسال البريد الإلكتروني بنجاح!' : 'Email Sent Successfully!'}</h3>
              <p>
                {isAr ? (
                  <>تم إرسال العقد <strong>{contract.contractNumber}</strong> إلى:</>
                ) : (
                  <>Contract <strong>{contract.contractNumber}</strong> has been sent to:</>
                )}
              </p>
              <div className={styles.sentEmail}>{email}</div>
              <Button onClick={handleClose} style={{ marginTop: 16 }}>
                {isAr ? 'إغلاق' : 'Close'}
              </Button>
            </div>
          ) : (
            <>
              <div className={styles.contractInfo}>
                <div className={styles.contractNo}>{contract.contractNumber}</div>
                <div className={styles.contractParty}>
                  {isRental ? (isAr ? 'المستأجر' : 'Tenant') : (isAr ? 'المشتري' : 'Buyer')}: <strong>{recipientName}</strong>
                </div>
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="send-email-input">
                  {isAr ? 'عنوان البريد الإلكتروني للمستلم' : 'Recipient Email Address'}
                </label>
                <div className={styles.inputRow}>
                  <Input
                    id="send-email-input"
                    type="email"
                    value={email}
                    onChange={setEmail}
                    placeholder="tenant@example.com"
                    disabled={status === 'sending'}
                  />
                </div>
                {!defaultEmail && (
                  <p className={styles.hint}>
                    ℹ️ {isAr ? 'لم يتم حفظ بريد إلكتروني في العقد. أدخل بريداً للإرسال.' : 'No email was saved in the contract. Enter one to send.'}
                  </p>
                )}
              </div>

              {status === 'error' && (
                <div className={styles.errorBanner}>
                  <AlertCircle size={16} />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className={styles.footer}>
                <Button variant="outline" onClick={handleClose} disabled={status === 'sending'}>
                  {isAr ? 'إلغاء' : 'Cancel'}
                </Button>
                <Button onClick={handleSend} disabled={status === 'sending' || !email.trim()}>
                  {status === 'sending' ? (
                    <>
                      <Loader size={14} className={styles.spin} />
                      {isAr ? 'جاري الإرسال…' : 'Sending…'}
                    </>
                  ) : (
                    <>
                      <Send size={14} />
                      {isAr ? 'إرسال البريد' : 'Send Email'}
                    </>
                  )}
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
