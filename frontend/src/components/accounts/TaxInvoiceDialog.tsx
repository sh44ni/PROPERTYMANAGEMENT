'use client';

import { useState, useMemo } from 'react';
import { Receipt, FileText } from 'lucide-react';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { formatCurrency } from '@/lib/formatters';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/useToast';
import { api } from '@/lib/apiFetch';
import type { Transaction } from '@/types';
import { PrintableTaxInvoiceModal, type TaxInvoiceData } from './PrintableTaxInvoiceModal';
import styles from './TaxInvoiceDialog.module.css';

interface TaxInvoiceDialogProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  transaction: Transaction | null;
}

export function TaxInvoiceDialog({
  open,
  onClose,
  onSaved,
  transaction,
}: TaxInvoiceDialogProps) {
  if (!open || !transaction) return null;

  return (
    <TaxInvoiceDialogContent
      key={transaction.id}
      onClose={onClose}
      onSaved={onSaved}
      transaction={transaction}
    />
  );
}

function TaxInvoiceDialogContent({
  onClose,
  onSaved,
  transaction,
}: {
  onClose: () => void;
  onSaved: () => void;
  transaction: Transaction;
}) {
  const { toast } = useToast();
  const { lang } = useLanguage();
  const isAr = lang === 'ar';

  const [paymentMethod, setPaymentMethod] = useState(transaction.paymentMethod || 'cash');
  const [ownerTaxNumber, setOwnerTaxNumber] = useState(transaction.ownerTaxNo || '');
  const [tenantTaxNumber, setTenantTaxNumber] = useState(transaction.tenantTaxNo || '');
  const [discount, setDiscount] = useState('0');
  const [taxRate, setTaxRate] = useState(String(transaction.taxRate ?? 5));
  const [saving, setSaving] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [fallbackInvoiceNo] = useState(() => `INV-TAX-${Date.now().toString().slice(-6)}`);
  const [previewDateIso] = useState(() => new Date().toISOString());

  const calc = useMemo(() => {
    const base = transaction.amount || 0;
    const disc = parseFloat(discount) || 0;
    const rate = parseFloat(taxRate) || 0;
    const netBefore = Math.max(0, base - disc);
    const vat = netBefore * (rate / 100);
    const netAfter = netBefore + vat;
    return { base, disc, netBefore, vat, netAfter, rate };
  }, [transaction, discount, taxRate]);

  const paymentMethods = [
    { value: 'cash', label: isAr ? 'نقداً' : 'Cash' },
    { value: 'bank_transfer', label: isAr ? 'تحويل بنكي' : 'Bank Transfer' },
    { value: 'card', label: isAr ? 'بطاقة' : 'Card' },
    { value: 'cheque', label: isAr ? 'شيك' : 'Cheque' },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        paymentMethod,
        ownerTaxNumber: ownerTaxNumber.trim() || null,
        tenantTaxNumber: tenantTaxNumber.trim() || null,
        discount: parseFloat(discount) || 0,
        taxRate: parseFloat(taxRate) || 0,
      };

      await api.post(`/transactions/${transaction.id}/tax-invoice`, payload);
      toast({ type: 'success', message: 'Tax Invoice generated successfully!' });
      onSaved();
      onClose();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to generate tax invoice';
      toast({ type: 'error', message });
    } finally {
      setSaving(false);
    }
  };

  const previewInvoiceData: TaxInvoiceData = {
    taxInvoiceNo: transaction.taxInvoiceNo || fallbackInvoiceNo,
    date: previewDateIso,
    transactionNo: transaction.transactionNo,
    transactionDate: transaction.date,
    ownerName: transaction.propertyName || 'Telal Real Estate',
    tenantName: transaction.customerName || transaction.paidBy || 'Customer / Client',
    ownerTaxNumber: ownerTaxNumber.trim() || undefined,
    tenantTaxNumber: tenantTaxNumber.trim() || undefined,
    paymentMethod,
    baseAmount: calc.base,
    discount: calc.disc,
    netBeforeTax: calc.netBefore,
    taxRate: calc.rate,
    vatAmount: calc.vat,
    netAfterTax: calc.netAfter,
  };

  const isExisting = Boolean(transaction.hasTaxInvoice || transaction.taxInvoiceNo);

  return (
    <>
      <Dialog
        open
        onClose={onClose}
        title={
          isExisting
            ? (isAr ? `الفاتورة الضريبية — ${transaction.taxInvoiceNo || ''}` : `VAT Tax Invoice — ${transaction.taxInvoiceNo || ''}`)
            : (isAr ? 'إصدار فاتورة ضريبية (VAT)' : 'Generate VAT Tax Invoice')
        }
        size="md"
      >
        <form onSubmit={handleSubmit} className={styles.form}>
          {/* Transaction Summary Card */}
          <div style={{ background: 'var(--color-surface-3)', padding: 14, borderRadius: 'var(--radius-md)', fontSize: 13, border: '1px solid var(--color-border)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <span style={{ color: 'var(--color-text-muted)' }}>{isAr ? 'رقم المعاملة المرجعي:' : 'Transaction Reference:'}</span>
              <span style={{ fontWeight: 700, color: 'var(--color-primary)' }}>{transaction.transactionNo}</span>
            </div>
            {isExisting && (
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ color: 'var(--color-text-muted)' }}>{isAr ? 'رقم الفاتورة الضريبية:' : 'Tax Invoice No:'}</span>
                <span style={{ fontWeight: 800, color: '#2563eb' }}>{transaction.taxInvoiceNo}</span>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--color-text-muted)' }}>{isAr ? 'الدافع / المستأجر:' : 'Payer / Tenant:'}</span>
              <span style={{ fontWeight: 600 }}>{transaction.customerName || transaction.paidBy || (isAr ? 'عميل' : 'Customer')}</span>
            </div>
          </div>

          {/* Discount & Tax Rate */}
          <div className={`${styles.row} ${styles.row2}`}>
            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'الخصم (ر.ع)' : 'Discount (OMR)'}</label>
              <Input
                type="number"
                value={discount}
                onChange={setDiscount}
                placeholder="0.000"
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'نسبة ضريبة القيمة المضافة (%)' : 'VAT Tax Rate (%)'}</label>
              <Input
                type="number"
                value={taxRate}
                onChange={setTaxRate}
                placeholder="5"
              />
            </div>
          </div>

          {/* Live Tax Calculation Summary */}
          <div className={styles.taxCard}>
            <div className={styles.taxRow}>
              <span>{isAr ? 'المبلغ الأساسي:' : 'Base Amount:'}</span>
              <span>{formatCurrency(calc.base)}</span>
            </div>
            {calc.disc > 0 && (
              <div className={styles.taxRow}>
                <span>{isAr ? 'الخصم:' : 'Discount:'}</span>
                <span style={{ color: 'var(--color-danger)' }}>- {formatCurrency(calc.disc)}</span>
              </div>
            )}
            <div className={styles.taxRow}>
              <span>{isAr ? 'الصافي قبل الضريبة:' : 'Net Before Tax:'}</span>
              <span style={{ fontWeight: 600 }}>{formatCurrency(calc.netBefore)}</span>
            </div>
            <div className={styles.taxRow}>
              <span>{isAr ? `ضريبة القيمة المضافة (${calc.rate}%):` : `VAT (${calc.rate}%):`}</span>
              <span style={{ fontWeight: 600, color: 'var(--color-info)' }}>+ {formatCurrency(calc.vat)}</span>
            </div>
            <div className={styles.taxTotalRow}>
              <span>{isAr ? 'الإجمالي الصافي بعد الضريبة:' : 'Total Net After Tax:'}</span>
              <span>{formatCurrency(calc.netAfter)}</span>
            </div>
          </div>

          {/* Tax Identification Numbers */}
          <div className={`${styles.row} ${styles.row2}`}>
            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'الرقم الضريبي للمالك / الشركة' : 'Owner / Company Tax #'}</label>
              <Input
                value={ownerTaxNumber}
                onChange={setOwnerTaxNumber}
                placeholder="OM-12345678"
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'الرقم الضريبي للمستأجر / العميل' : 'Customer / Tenant Tax #'}</label>
              <Input
                value={tenantTaxNumber}
                onChange={setTenantTaxNumber}
                placeholder="OM-87654321"
              />
            </div>
          </div>

          {/* Payment Method */}
          <div className={styles.field}>
            <label className={styles.label}>{isAr ? 'طريقة الدفع' : 'Payment Method'}</label>
            <Select
              value={paymentMethod}
              onChange={setPaymentMethod}
              options={paymentMethods}
            />
          </div>

          {/* Footer */}
          <div className={styles.footer}>
            <Button variant="ghost" type="button" onClick={onClose} disabled={saving}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowPreviewModal(true)}
              className="gap-2"
            >
              <Receipt size={14} />
              {isExisting ? (isAr ? 'معاينة / طباعة الفاتورة' : 'Preview / Print Invoice') : (isAr ? 'معاينة الفاتورة' : 'Preview Invoice')}
            </Button>
            <Button type="submit" loading={saving}>
              <FileText size={14} />
              {isExisting ? (isAr ? 'تحديث الفاتورة الضريبية' : 'Update Tax Invoice') : (isAr ? 'إصدار الفاتورة الضريبية' : 'Generate Tax Invoice')}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Printable Tax Invoice Modal */}
      <PrintableTaxInvoiceModal
        open={showPreviewModal}
        onClose={() => setShowPreviewModal(false)}
        data={previewInvoiceData}
      />
    </>
  );
}
