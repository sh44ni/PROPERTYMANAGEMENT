'use client';

import { openStoredPdf } from '@/lib/pdf/pdfClient';
import { useEffect, useMemo } from 'react';
import { Printer, X, FileText } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { escapeHtml } from '@/lib/pdf/htmlEscape';
import styles from './ReceiptVoucherModal.module.css';

export interface TaxInvoiceData {
  taxInvoiceNo: string;
  date: string;
  transactionNo: string;
  transactionDate?: string;
  ownerName: string;
  tenantName: string;
  contractNumber?: string;
  installmentNumber?: string;
  ownerTaxNumber?: string;
  tenantTaxNumber?: string;
  paymentMethod: string;
  baseAmount: number;
  discount: number;
  netBeforeTax: number;
  taxRate: number;
  vatAmount: number;
  netAfterTax: number;
  notes?: string;
}

interface PrintableTaxInvoiceModalProps {
  open: boolean;
  onClose: () => void;
  data: TaxInvoiceData | null;
}

const formatDate = (dateString: string | undefined): string => {
  if (!dateString) return '';
  try {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
  } catch {
    return dateString;
  }
};

const formatCurrency = (amount: number | undefined): string => {
  if (amount == null || isNaN(amount)) return 'OMR 0.000';
  return `OMR ${amount.toFixed(3)}`;
};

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

/**
 * Generates the EXACT HTML replica of the old app's `generate-tax-invoice-pdf/route.ts`
 */
function buildTaxInvoiceHTML(data: TaxInvoiceData): string {
  const paymentMethod = getPaymentMethodLabel(data.paymentMethod);

  return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Tax Invoice - ${escapeHtml(data.taxInvoiceNo)}</title>
    <style>
        @page { size: A4; margin: 0; }
        * { margin: 0; padding: 0; box-sizing: border-box; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; }
        body { background-color: white; color: #333; line-height: 1.4; display: flex; justify-content: center; }
        .receipt-page { width: 210mm; min-height: 148mm; background: white; position: relative; padding: 15mm; box-sizing: border-box; }
        .letterhead { padding: 3mm 0 4mm; border-bottom: 2px solid #cea26e; margin-bottom: 8mm; }
        .letterhead-row { display: flex; justify-content: space-between; align-items: center; }
        .letterhead-left { width: 30%; font-size: 8.5pt; color: #555; line-height: 1.5; }
        .letterhead-center { width: 40%; text-align: center; display: flex; flex-direction: column; align-items: center; justify-content: center; }
        .brand-title-en { font-size: 16pt; font-weight: 800; color: #cea26e; letter-spacing: 0.05em; text-transform: uppercase; }
        .brand-title-ar { font-size: 11pt; font-weight: 700; color: #605c53; direction: rtl; margin-top: 1px; }
        .letterhead-right { width: 30%; text-align: right; font-size: 8.5pt; color: #555; direction: rtl; line-height: 1.5; }
        .receipt-title { text-align: center; margin-bottom: 8mm; }
        .receipt-title h1 { font-size: 20pt; color: #605c53; margin-bottom: 2mm; font-weight: 800; }
        .receipt-title .receipt-no { font-size: 14pt; color: #cea26e; font-weight: bold; }
        .receipt-content { border: 1px solid #ddd; padding: 6mm; margin-bottom: 4mm; border-radius: 4px; }
        .info-row { display: flex; border-bottom: 1px solid #eee; padding: 3mm 0; align-items: center; }
        .info-row:last-child { border-bottom: none; }
        .info-label { width: 30%; font-weight: 600; color: #605c53; font-size: 9.5pt; }
        .info-value { width: 40%; text-align: center; font-size: 10pt; color: #111; }
        .info-label-ar { width: 30%; text-align: right; font-weight: 600; color: #605c53; direction: rtl; font-size: 10pt; }
        .amounts-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 10px;
            margin-bottom: 4mm;
        }
        .amount-box {
            background: #f8f9fa;
            border: 1px solid #ddd;
            padding: 4mm;
            text-align: center;
            border-radius: 4px;
        }
        .amount-box.highlight {
            border: 2px solid #cea26e;
            background: #fff;
        }
        .amount-label { font-size: 9.5pt; color: #605c53; margin-bottom: 1mm; font-weight: 600; }
        .amount-value { font-size: 13pt; font-weight: bold; color: #333; }
        .amount-box.highlight .amount-value { font-size: 18pt; color: #cea26e; font-weight: 800; }
        .footer { margin-top: 15mm; display: flex; justify-content: space-between; border-top: 1px solid #eee; padding-top: 5mm; }
        .signature-box { width: 40%; text-align: center; font-size: 9.5pt; color: #555; }
        .signature-line { border-bottom: 1px solid #333; margin-top: 15mm; margin-bottom: 3mm; }
        .notes-section { font-size: 9.5pt; color: #666; font-style: italic; margin-top: 2mm; padding: 3mm; background: #fafafa; border: 1px dashed #e2e8f0; border-radius: 4px; }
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
                    <strong>Telal Al Bidaya Real Estate</strong><br>
                    Real Estate & Investment<br>
                    CR: 1603540
                </div>
                <div class="letterhead-center">
                    <div class="brand-title-en">TELAL AL-BIDAYA</div>
                    <div class="brand-title-ar">تلال البداية لإدارة العقارات</div>
                </div>
                <div class="letterhead-right">
                    <strong>تلال البداية للعقارات</strong><br>
                    للعقارات والاستثمار<br>
                    سجل تجاري: ١٦٠٣٥٤٠
                </div>
            </div>
        </div>

        <!-- Title -->
        <div class="receipt-title">
            <h1>TAX INVOICE | فاتورة ضريبية</h1>
            <div class="receipt-no">${escapeHtml(data.taxInvoiceNo)}</div>
            <div style="color: #666; font-size: 9.5pt; margin-top: 2mm;">Date / التاريخ: <strong>${escapeHtml(formatDate(data.date))}</strong></div>
        </div>

        <!-- Meta Table -->
        <div class="receipt-content">
            <div class="info-row">
                <div class="info-label">Original Inv. No</div>
                <div class="info-value" style="font-weight: 700; color: #dc2626;">${escapeHtml(data.transactionNo)}</div>
                <div class="info-label-ar">رقم الفاتورة الأصلية</div>
            </div>
            <div class="info-row">
                <div class="info-label">Property Owner</div>
                <div class="info-value"><strong>${escapeHtml(data.ownerName)}</strong> ${data.ownerTaxNumber ? `<br><small style="color:#64748b;">Tax No: ${escapeHtml(data.ownerTaxNumber)}</small>` : ''}</div>
                <div class="info-label-ar">مالك العقار</div>
            </div>
            <div class="info-row">
                <div class="info-label">Customer / Tenant</div>
                <div class="info-value"><strong>${escapeHtml(data.tenantName)}</strong> ${data.tenantTaxNumber ? `<br><small style="color:#64748b;">Tax No: ${escapeHtml(data.tenantTaxNumber)}</small>` : ''}</div>
                <div class="info-label-ar">العميل / المستأجر</div>
            </div>
            ${data.contractNumber ? `
            <div class="info-row">
                <div class="info-label">Contract Number</div>
                <div class="info-value">${escapeHtml(data.contractNumber)}</div>
                <div class="info-label-ar">رقم العقد</div>
            </div>` : ''}
            <div class="info-row">
                <div class="info-label">Payment Method</div>
                <div class="info-value">${escapeHtml(paymentMethod.en)} / ${escapeHtml(paymentMethod.ar)}</div>
                <div class="info-label-ar">طريقة الدفع</div>
            </div>
        </div>

        <!-- Amounts Grid -->
        <div class="amounts-grid">
            <div class="amount-box">
                <div class="amount-label">Base Amount / المبلغ الأساسي</div>
                <div class="amount-value">${formatCurrency(data.baseAmount)}</div>
            </div>
            <div class="amount-box">
                <div class="amount-label">Discount / خصم</div>
                <div class="amount-value" style="color: #dc2626;">${formatCurrency(data.discount)}</div>
            </div>
            <div class="amount-box">
                <div class="amount-label">Net Before Tax / الصافي قبل الضريبة</div>
                <div class="amount-value">${formatCurrency(data.netBeforeTax)}</div>
            </div>
            <div class="amount-box">
                <div class="amount-label">VAT / ضريبة القيمة المضافة (${escapeHtml(data.taxRate)}%)</div>
                <div class="amount-value" style="color: #2563eb;">+ ${formatCurrency(data.vatAmount)}</div>
            </div>
        </div>

        <!-- Net Total Highlight -->
        <div class="amount-box highlight" style="margin-bottom: 4mm;">
            <div class="amount-label">Net After Tax / الإجمالي الشامل للضريبة</div>
            <div class="amount-value">${formatCurrency(data.netAfterTax)}</div>
        </div>

        ${data.notes ? `
        <div class="notes-section">
            <strong>Notes / ملاحظات:</strong> ${escapeHtml(data.notes)}
        </div>` : ''}

        <!-- Dual Signatures -->
        <div class="footer">
            <div class="signature-box">
                <div class="signature-line"></div>
                <div>Authorized Signature<br>توقيع المعتمد</div>
            </div>
            <div class="signature-box">
                <div class="signature-line"></div>
                <div>Customer Signature<br>توقيع العميل</div>
            </div>
        </div>
    </div>
</body>
</html>`;
}

export function PrintableTaxInvoiceModal({
  open,
  onClose,
  data,
}: PrintableTaxInvoiceModalProps) {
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
    if (!data) return '';
    return buildTaxInvoiceHTML(data);
  }, [data]);

  if (!open || !data) return null;

  const handlePrint = () => {
    const win = window.open('', '_blank');
    if (!win) {
      alert('Please allow popups to print this invoice.');
      return;
    }
    if (openStoredPdf(win, 'tax-invoice', html, 'tax-invoice.pdf')) return;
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
            <FileText size={16} />
            <span>Tax Invoice / فاتورة ضريبية — {data.taxInvoiceNo}</span>
          </div>

          <div className={styles.actions}>
            <Button
              variant="outline"
              onClick={handlePrint}
              style={{ color: '#fff', borderColor: '#444' }}
              className="gap-2"
            >
              <Printer size={15} />
              Print / Save PDF (طباعة الفاتورة)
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
