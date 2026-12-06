'use client';

import { useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { formatCurrency } from '@/lib/formatters';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/useToast';
import { api } from '@/lib/apiFetch';
import type { Transaction } from '@/types';
import styles from './CancelTransactionDialog.module.css';

interface CancelTransactionDialogProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  transaction: Transaction | null;
}

export function CancelTransactionDialog({
  open,
  onClose,
  onSaved,
  transaction,
}: CancelTransactionDialogProps) {
  const { toast } = useToast();
  const { lang } = useLanguage();
  const isAr = lang === 'ar';

  const [cancelReason, setCancelReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!transaction) return null;

  const handleCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelReason.trim()) {
      setError(isAr ? 'يرجى كتابة سبب إلغاء هذه المعاملة' : 'Please provide a reason for cancelling this transaction');
      return;
    }

    setLoading(true);
    try {
      await api.patch(`/transactions/${transaction.id}/cancel`, {
        cancelReason: cancelReason.trim(),
      });
      toast({ type: 'success', message: isAr ? 'تم إلغاء المعاملة بنجاح' : 'Transaction cancelled / voided' });
      setCancelReason('');
      setError('');
      onSaved();
      onClose();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : (isAr ? 'فشل إلغاء المعاملة' : 'Failed to cancel transaction');
      toast({ type: 'error', message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isAr ? 'إلغاء وإبطال المعاملة' : 'Cancel & Void Transaction'}
      size="sm"
    >
      <form onSubmit={handleCancel}>
        <div style={{ background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.25)', borderRadius: 'var(--radius-md)', padding: 12, display: 'flex', gap: 10, alignItems: 'flex-start' }}>
          <AlertCircle size={18} style={{ color: 'var(--color-danger)', flexShrink: 0, marginTop: 2 }} />
          <div style={{ fontSize: 12, color: 'var(--color-text-1)' }}>
            {isAr ? (
              <>هل أنت متأكد من إلغاء وإبطال المعاملة <strong>{transaction.transactionNo}</strong> ({formatCurrency(transaction.amount)})؟ سيتم تمييزها كملغاة في السجل واستبعادها من الإجماليات المالية.</>
            ) : (
              <>Are you sure you want to void <strong>{transaction.transactionNo}</strong> ({formatCurrency(transaction.amount)})? This will be marked as cancelled in the ledger and excluded from financial totals.</>
            )}
          </div>
        </div>

        <div className={styles.field}>
          <label className={styles.label}>{isAr ? 'سبب الإلغاء *' : 'Reason for Cancellation *'}</label>
          <Input
            value={cancelReason}
            onChange={(val) => {
              setCancelReason(val);
              setError('');
            }}
            placeholder={isAr ? 'مثال: إدخال مبلغ خاطئ، شيك مرتجع، قيد مكرر' : 'e.g., Wrong amount entered, Cheque bounced, Duplicate entry'}
            error={error}
          />
        </div>

        <div className={styles.footer}>
          <Button variant="ghost" type="button" onClick={onClose} disabled={loading}>
            {isAr ? 'رجوع' : 'Back'}
          </Button>
          <Button
            type="submit"
            loading={loading}
            style={{ background: 'var(--color-danger)', borderColor: 'var(--color-danger)', color: '#fff' }}
          >
            {isAr ? 'تأكيد الإلغاء والإبطال' : 'Confirm & Void'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
