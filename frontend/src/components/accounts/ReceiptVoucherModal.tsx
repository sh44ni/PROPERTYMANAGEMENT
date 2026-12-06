'use client';

import { openStoredPdf } from '@/lib/pdf/pdfClient';
import { useEffect, useMemo } from 'react';
import { Printer, X, Receipt as ReceiptIcon } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { numberToArabicWords } from '@/lib/arabicWords';
import { escapeHtml } from '@/lib/pdf/htmlEscape';
import type { Transaction } from '@/types';
import styles from './ReceiptVoucherModal.module.css';

interface ReceiptVoucherModalProps {
  open: boolean;
  onClose: () => void;
  transaction: Transaction | null;
}

// Helper to format date
const formatDate = (dateString: string | undefined): string => {
  if (!dateString) return '';
  try {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
  } catch {
    return dateString;
  }
};

// Helper to format currency
const formatCurrency = (amount: number | undefined): string => {
  if (amount == null || isNaN(amount)) return 'OMR 0.000';
  return `OMR ${amount.toFixed(3)}`;
};

// Payment method labels
const getPaymentMethodLabel = (method: string | undefined): { en: string; ar: string } => {
  const labels: Record<string, { en: string; ar: string }> = {
    cash: { en: 'Cash', ar: 'نقداً' },
    card: { en: 'Card', ar: 'بطاقة' },
    bank_transfer: { en: 'Bank Transfer', ar: 'تحويل بنكي' },
    cheque: { en: 'Cheque', ar: 'شيك' },
  };
  if (!method) return { en: 'Cash', ar: 'نقداً' };
  return labels[method] || { en: method.replace('_', ' '), ar: method.replace('_', ' ') };
};

// Receipt type labels
const getReceiptTypeLabel = (type: string | undefined): { en: string; ar: string } => {
  const labels: Record<string, { en: string; ar: string }> = {
    rent_payment: { en: 'Rent Payment', ar: 'دفع الإيجار' },
    sale_payment: { en: 'Sale Payment', ar: 'دفعة بيع' },
    deposit: { en: 'Deposit', ar: 'تأمين' },
    maintenance: { en: 'Maintenance', ar: 'صيانة' },
    land_purchase: { en: 'Land Purchase', ar: 'شراء أرض' },
    legal_fees: { en: 'Legal Fees', ar: 'رسوم قانونية' },
    commission: { en: 'Commission', ar: 'عمولة' },
    utilities: { en: 'Utilities', ar: 'مرافق' },
    other_income: { en: 'Other Income', ar: 'دخل آخر' },
    other_expense: { en: 'Other Expense', ar: 'مصروف آخر' },
    owner_payment: { en: 'Owner Payment', ar: 'سداد الملاك' },
    taxes: { en: 'Taxes & Municipal Fees', ar: 'رسوم وضرائب بلدية' },
    insurance: { en: 'Insurance', ar: 'تأمين' },
    management_fees: { en: 'Management Fees', ar: 'أتعاب إدارة' },
    repairs: { en: 'Repairs', ar: 'إصلاحات' },
    miscellaneous: { en: 'Miscellaneous', ar: 'مصروفات نثرية' },
  };
  if (!type) return { en: 'Payment', ar: 'سند مالي' };
  return labels[type] || { en: type.replace('_', ' '), ar: type.replace('_', ' ') };
};

/**
 * Generates the EXACT HTML replica of the old app's `generate-receipt-pdf/route.ts`
 */
function buildReceiptHTML(receipt: Transaction): string {
  const paymentMethod = getPaymentMethodLabel(receipt.paymentMethod);
  const receiptType = getReceiptTypeLabel(receipt.type);
  const isExpense = receipt.category === 'expense';
  const partyLabel = isExpense ? { en: 'Paid To', ar: 'دفعنا إلى' } : { en: 'Received From', ar: 'استلمنا من' };
  const amountLabel = isExpense ? { en: 'Amount Paid', ar: 'المبلغ المدفوع' } : { en: 'Amount Received', ar: 'المبلغ المستلم' };
  const partyName = receipt.customerName || receipt.paidBy || 'Customer / Client';
  const arabicWords = numberToArabicWords(receipt.amount || 0);

  return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Receipt - ${escapeHtml(receipt.transactionNo)}</title>
    <style>
        @page {
            size: A4;
            margin: 0;
        }
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
        }
        body {
            background-color: white;
            color: #333;
            line-height: 1.4;
            display: flex;
            justify-content: center;
        }
        .receipt-page {
            width: 210mm;
            min-height: 148mm;
            background: white;
            position: relative;
            padding: 15mm;
            box-sizing: border-box;
        }
        .letterhead {
            padding: 3mm 0 4mm;
            border-bottom: 2px solid #cea26e;
            margin-bottom: 8mm;
        }
        .letterhead-row {
            display: flex;
            justify-content: space-between;
            align-items: center;
        }
        .letterhead-left {
            width: 30%;
            font-size: 8.5pt;
            color: #555;
            line-height: 1.5;
        }
        .letterhead-center { 
            width: 40%; 
            text-align: center;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
        }
        .brand-title-en {
            font-size: 16pt;
            font-weight: 800;
            color: #cea26e;
            letter-spacing: 0.05em;
            text-transform: uppercase;
        }
        .brand-title-ar {
            font-size: 11pt;
            font-weight: 700;
            color: #605c53;
            direction: rtl;
            margin-top: 1px;
        }
        .letterhead-right { 
            width: 30%; 
            text-align: right;
            font-size: 9pt;
            color: #333;
            line-height: 1.5;
        }
        .receipt-title {
            text-align: center;
            margin-bottom: 8mm;
        }
        .receipt-title h1 {
            font-size: 22pt;
            color: #605c53;
            margin-bottom: 2mm;
            font-weight: 800;
            letter-spacing: 0.02em;
        }
        .receipt-title .receipt-no {
            font-size: 14pt;
            color: #cea26e;
            font-weight: bold;
        }
        .amount-section {
            background: #f8f9fa;
            padding: 6mm;
            margin: 6mm 0;
            text-align: center;
            border: 2px solid #cea26e;
            border-radius: 4px;
        }
        .amount-label {
            font-size: 11pt;
            color: #605c53;
            margin-bottom: 2mm;
            font-weight: 600;
        }
        .amount-value {
            font-size: 24pt;
            font-weight: bold;
            color: #cea26e;
        }
        .amount-words {
            font-size: 11pt;
            color: #605c53;
            margin-top: 3mm;
            direction: rtl;
            font-style: italic;
            font-weight: 600;
        }
        .receipt-content {
            border: 1px solid #ddd;
            padding: 6mm;
            border-radius: 4px;
        }
        .info-row {
            display: flex;
            border-bottom: 1px solid #eee;
            padding: 3.5mm 0;
            align-items: center;
        }
        .info-row:last-child {
            border-bottom: none;
        }
        .info-label {
            width: 30%;
            font-weight: 600;
            color: #605c53;
            font-size: 9.5pt;
        }
        .info-value {
            width: 40%;
            text-align: center;
            font-size: 10pt;
            font-weight: 500;
            color: #111;
        }
        .info-label-ar {
            width: 30%;
            text-align: right;
            font-weight: 600;
            color: #605c53;
            direction: rtl;
            font-size: 10pt;
        }
        .footer-section {
            margin-top: 8mm;
            padding-top: 4mm;
            border-top: 1px solid #ddd;
        }
        .signature-row {
            display: flex;
            justify-content: space-between;
            margin-top: 8mm;
        }
        .signature-block {
            width: 45%;
        }
        .signature-line {
            border-bottom: 1px solid #333;
            height: 10mm;
            margin-bottom: 3mm;
        }
        .signature-label {
            font-size: 9pt;
            color: #666;
            text-align: center;
            font-weight: 600;
        }
        .company-footer {
            text-align: center;
            margin-top: 8mm;
            padding-top: 4mm;
            border-top: 1px solid #eee;
            font-size: 8pt;
            color: #666;
            line-height: 1.6;
        }
        @media print {
            body { background: white; margin: 0; padding: 0; }
            .receipt-page { box-shadow: none; width: 100%; margin: 0; padding: 12mm 15mm; }
        }
    </style>
</head>
<body>
    <div class="receipt-page">
        <!-- Letterhead -->
        <div class="letterhead">
            <div class="letterhead-row">
                <div class="letterhead-left">
                    <strong>Telal Al-Bidaya Real Estate</strong><br>
                    Trading & Contracting<br>
                    CR: 1603540
                </div>
                <div class="letterhead-center">
                    <div class="brand-title-en">TELAL AL-BIDAYA</div>
                    <div class="brand-title-ar">تلال البداية لإدارة العقارات</div>
                </div>
                <div class="letterhead-right">
                    <div><strong>Date:</strong> ${escapeHtml(formatDate(receipt.date))}</div>
                    <div><strong>التاريخ:</strong> ${escapeHtml(formatDate(receipt.date))}</div>
                </div>
            </div>
        </div>

        <!-- Title -->
        <div class="receipt-title">
            <h1>${isExpense ? 'PAYMENT VOUCHER / سند صرف' : 'RECEIPT / إيصال'}</h1>
            <div class="receipt-no">${escapeHtml(receipt.transactionNo)}</div>
        </div>

        <!-- Amount Box -->
        <div class="amount-section">
            <div class="amount-label">${amountLabel.en} / ${amountLabel.ar}</div>
            <div class="amount-value">${formatCurrency(receipt.amount)}</div>
            <div class="amount-words">فقط ${escapeHtml(arabicWords || '—')} لا غير</div>
        </div>

        <!-- Content Table -->
        <div class="receipt-content">
            <div class="info-row">
                <div class="info-label">${partyLabel.en}</div>
                <div class="info-value" style="font-weight: 700;">${escapeHtml(partyName)}</div>
                <div class="info-label-ar">${partyLabel.ar}</div>
            </div>

            <div class="info-row">
                <div class="info-label">Receipt Type</div>
                <div class="info-value">${escapeHtml(receiptType.en)} / ${escapeHtml(receiptType.ar)}</div>
                <div class="info-label-ar">نوع الإيصال</div>
            </div>

            <div class="info-row">
                <div class="info-label">Payment Method</div>
                <div class="info-value">${escapeHtml(paymentMethod.en)} / ${escapeHtml(paymentMethod.ar)}</div>
                <div class="info-label-ar">طريقة الدفع</div>
            </div>

            ${receipt.projectName ? `
            <div class="info-row">
                <div class="info-label">Project</div>
                <div class="info-value">${escapeHtml(receipt.projectName)}</div>
                <div class="info-label-ar">المشروع</div>
            </div>
            ` : ''}

            ${receipt.propertyName ? `
            <div class="info-row">
                <div class="info-label">Property</div>
                <div class="info-value">${escapeHtml(receipt.propertyName)}${receipt.unitNumber ? ` (Unit ${escapeHtml(receipt.unitNumber)})` : ''}</div>
                <div class="info-label-ar">العقار</div>
            </div>
            ` : ''}

            ${receipt.reference ? `
            <div class="info-row">
                <div class="info-label">Reference</div>
                <div class="info-value">${escapeHtml(receipt.reference)}</div>
                <div class="info-label-ar">المرجع</div>
            </div>
            ` : ''}

            ${receipt.description ? `
            <div class="info-row">
                <div class="info-label">Description</div>
                <div class="info-value">${escapeHtml(receipt.description)}</div>
                <div class="info-label-ar">الوصف</div>
            </div>
            ` : ''}

            ${(receipt.commissionRate !== undefined && receipt.commissionAmount !== undefined && receipt.netAmount !== undefined) ? `
            <div class="info-row">
                <div class="info-label">Gross Amount / Rent</div>
                <div class="info-value">${formatCurrency((receipt.amount + (receipt.commissionAmount || 0)))}</div>
                <div class="info-label-ar">المبلغ الإجمالي / الإيجار</div>
            </div>
            <div class="info-row">
                <div class="info-label">Commission Deducted (${escapeHtml(receipt.commissionRate)}%)</div>
                <div class="info-value" style="color: red;">- ${formatCurrency(receipt.commissionAmount)}</div>
                <div class="info-label-ar">العمولة المخصومة</div>
            </div>
            <div class="info-row">
                <div class="info-label">Net Payout</div>
                <div class="info-value" style="font-weight: bold; color: #cea26e;">${formatCurrency(receipt.netAmount)}</div>
                <div class="info-label-ar">صافي الدفع</div>
            </div>
            ` : ''}
        </div>

        <!-- Footer Signatures -->
        <div class="footer-section">
            <div class="signature-row">
                <div class="signature-block">
                    <div class="signature-line"></div>
                    <div class="signature-label">Received By / المستلم</div>
                </div>
                <div class="signature-block">
                    <div class="signature-line"></div>
                    <div class="signature-label">Authorized Signature / التوقيع المعتمد</div>
                </div>
            </div>
        </div>

        <!-- Company Contact Footer -->
        <div class="company-footer">
            <div><strong>Telal Al-Bidaya Real Estate</strong> · Trading & Contracting</div>
            <div>CR: 1603540 | P.O. Box: 500 | Postal Code: 316 | Sultanate of Oman</div>
            <div>Tel: 99371889 / 91939730</div>
        </div>
    </div>
</body>
</html>`;
}

export function ReceiptVoucherModal({
  open,
  onClose,
  transaction,
}: ReceiptVoucherModalProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (open) {
      document.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  const html = useMemo(() => {
    if (!transaction) return '';
    return buildReceiptHTML(transaction);
  }, [transaction]);

  if (!open || !transaction) return null;

  const isIncome = transaction.category === 'income';
  const voucherTitle = isIncome ? 'Receipt Voucher / سند قبض' : 'Payment Voucher / سند صرف';

  const handlePrint = () => {
    const win = window.open('', '_blank');
    if (!win) {
      alert('Please allow popups to print this voucher.');
      return;
    }
    if (openStoredPdf(win, 'receipt', html, 'receipt-voucher.pdf')) return;
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 500);
  };

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        {/* Toolbar */}
        <div className={styles.toolbar}>
          <div className={styles.toolbarTitle}>
            <ReceiptIcon size={16} />
            <span>{voucherTitle} — {transaction.transactionNo}</span>
          </div>

          <div className={styles.actions}>
            <Button
              variant="outline"
              onClick={handlePrint}
              style={{ color: '#fff', borderColor: '#444' }}
              className="gap-2"
            >
              <Printer size={15} />
              Print / Save PDF (طباعة السند)
            </Button>
            <Button variant="ghost" onClick={onClose} style={{ color: '#fff' }}>
              <X size={18} />
            </Button>
          </div>
        </div>

        {/* Paper Preview */}
        <div className={styles.paperWrapper}>
          <div dangerouslySetInnerHTML={{ __html: html }} />
        </div>
      </div>
    </div>
  );
}
