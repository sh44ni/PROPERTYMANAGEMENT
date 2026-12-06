'use client';

import { openStoredPdf } from '@/lib/pdf/pdfClient';

import { useState, useMemo } from 'react';
import {
  TrendingUp, TrendingDown, DollarSign,
  FileText, Calendar, Loader
} from 'lucide-react';
import { useApi } from '@/hooks/useApi';
import { useToast } from '@/hooks/useToast';
import { useLanguage } from '@/contexts/LanguageContext';
import { Input } from '@/components/ui/Input';
import { ExportActions } from '@/components/ui/ExportActions';
import { exportToExcel } from '@/lib/exportUtils';
import { formatDate } from '@/lib/formatters';
import { escapeHtml } from '@/lib/pdf/htmlEscape';
import styles from './page.module.css';

interface Transaction {
  id: number;
  transactionNo: string;
  category: 'income' | 'expense';
  type: string;
  amount: number;
  paidBy: string;
  paymentMethod: string;
  date: string;
  description?: string;
  status?: string;
}

const TYPE_LABELS_EN: Record<string, string> = {
  rent_payment: 'Rent Payment',
  deposit: 'Security Deposit',
  other_income: 'Other Income',
  maintenance: 'Maintenance',
  utilities: 'Utilities',
  insurance: 'Insurance',
  taxes: 'Taxes',
  management_fees: 'Management Fees',
  repairs: 'Repairs',
  owner_payment: 'Owner Payment',
  tax_invoice: 'Tax Invoice',
  other_expense: 'Other Expense',
};

const TYPE_LABELS_AR: Record<string, string> = {
  rent_payment: 'دفعة إيجار',
  deposit: 'مبلغ تأمين',
  other_income: 'إيرادات أخرى',
  maintenance: 'صيانة',
  utilities: 'خدمات وفواتير',
  insurance: 'تأمين',
  taxes: 'ضرائب ورسوم',
  management_fees: 'أتعاب إدارة',
  repairs: 'إصلاحات',
  owner_payment: 'دفعة مالك',
  tax_invoice: 'فاتورة ضريبية',
  other_expense: 'مصروفات أخرى',
};

const today = new Date().toISOString().split('T')[0];

export default function StatementsPage() {
  const { lang } = useLanguage();
  const isAr = lang === 'ar';
  const { toast } = useToast();

  const presets = [
    {
      label: isAr ? 'هذا الشهر' : 'This Month', getValue: () => {
        const n = new Date();
        return {
          start: new Date(n.getFullYear(), n.getMonth(), 1).toISOString().split('T')[0],
          end: new Date(n.getFullYear(), n.getMonth() + 1, 0).toISOString().split('T')[0],
        };
      },
    },
    {
      label: isAr ? 'الشهر الماضي' : 'Last Month', getValue: () => {
        const n = new Date();
        return {
          start: new Date(n.getFullYear(), n.getMonth() - 1, 1).toISOString().split('T')[0],
          end: new Date(n.getFullYear(), n.getMonth(), 0).toISOString().split('T')[0],
        };
      },
    },
    {
      label: isAr ? 'هذا الربع' : 'This Quarter', getValue: () => {
        const n = new Date();
        const q = Math.floor(n.getMonth() / 3);
        return {
          start: new Date(n.getFullYear(), q * 3, 1).toISOString().split('T')[0],
          end: new Date(n.getFullYear(), q * 3 + 3, 0).toISOString().split('T')[0],
        };
      },
    },
    {
      label: isAr ? 'هذه السنة' : 'This Year', getValue: () => {
        const n = new Date();
        return {
          start: new Date(n.getFullYear(), 0, 1).toISOString().split('T')[0],
          end: new Date(n.getFullYear(), 11, 31).toISOString().split('T')[0],
        };
      },
    },
    {
      label: isAr ? 'جميع الفترات' : 'All Time', getValue: () => ({ start: '2020-01-01', end: today }),
    },
  ];

  const [startDate, setStartDate] = useState('2020-01-01');
  const [endDate, setEndDate] = useState(today);

  const { data: transactions, isLoading } = useApi<Transaction[]>('/transactions');

  // Client-side date filter + exclude cancelled
  const filtered = useMemo(() => {
    if (!transactions) return [];
    const start = new Date(startDate);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    return transactions.filter((t) => {
      const d = new Date(t.date);
      return d >= start && d <= end;
    });
  }, [transactions, startDate, endDate]);

  const income = useMemo(() =>
    filtered.filter((t) => t.category === 'income' && t.status !== 'cancelled'),
    [filtered]);

  const expenses = useMemo(() =>
    filtered.filter((t) => t.category === 'expense' && t.status !== 'cancelled'),
    [filtered]);

  const totals = useMemo(() => {
    const totalIncome = income.reduce((s, t) => s + t.amount, 0);
    const totalExpenses = expenses.reduce((s, t) => s + t.amount, 0);
    return { totalIncome, totalExpenses, net: totalIncome - totalExpenses };
  }, [income, expenses]);

  const handlePreset = (p: typeof presets[0]) => {
    const { start, end } = p.getValue();
    setStartDate(start);
    setEndDate(end);
  };

  const typeLabel = (t: string) => {
    if (isAr) {
      return TYPE_LABELS_AR[t] || t.replace('_', ' ');
    }
    return TYPE_LABELS_EN[t] || t.replace('_', ' ');
  };

  const handlePrint = () => {
    try {
      const printWindow = window.open('', '_blank');
      if (!printWindow) {
        toast({ type: 'error', message: isAr ? 'يرجى السماح بالنوافذ المنبثقة للطباعة' : 'Please allow popups to print' });
        return;
      }

      const incomeList = filtered.filter((t) => t.category === 'income' && t.status !== 'cancelled');
      const expenseList = filtered.filter((t) => t.category === 'expense' && t.status !== 'cancelled');

      const incomeRows = incomeList.length > 0 ? incomeList.map((t) => `
        <tr>
          <td><strong>${escapeHtml(t.transactionNo)}</strong></td>
          <td>${escapeHtml(formatDate(t.date))}</td>
          <td>${escapeHtml(typeLabel(t.type))}</td>
          <td>${escapeHtml(t.paidBy || '—')}</td>
          <td>${escapeHtml(t.paymentMethod || '—')}</td>
          <td style="text-align:right; font-weight:700; color:#059669;">+OMR ${t.amount.toFixed(3)}</td>
        </tr>
      `).join('') : `<tr><td colspan="6" style="text-align:center; color:#9ca3af; padding:16px;">${isAr ? 'لا توجد إيرادات مسجلة في هذه الفترة' : 'No income transactions in this period'}</td></tr>`;

      const expenseRows = expenseList.length > 0 ? expenseList.map((t) => `
        <tr>
          <td><strong>${escapeHtml(t.transactionNo)}</strong></td>
          <td>${escapeHtml(formatDate(t.date))}</td>
          <td>${escapeHtml(typeLabel(t.type))}</td>
          <td>${escapeHtml(t.paidBy || '—')}</td>
          <td>${escapeHtml(t.paymentMethod || '—')}</td>
          <td style="text-align:right; font-weight:700; color:#dc2626;">-OMR ${t.amount.toFixed(3)}</td>
        </tr>
      `).join('') : `<tr><td colspan="6" style="text-align:center; color:#9ca3af; padding:16px;">${isAr ? 'لا توجد مصروفات مسجلة في هذه الفترة' : 'No expense transactions in this period'}</td></tr>`;

      const html = `<!DOCTYPE html>
<html lang="en" dir="${isAr ? 'rtl' : 'ltr'}">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${isAr ? 'كشف الحساب المالي' : 'Financial Statement'} - Telal Al-Bidaya</title>
    <style>
        @page { size: A4; margin: 12mm; }
        * { margin: 0; padding: 0; box-sizing: border-box; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; }
        body { background-color: white; color: #1e293b; font-size: 9.5pt; line-height: 1.4; }
        .page { max-width: 210mm; margin: 0 auto; padding: 0; }
        .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2.5px solid #cea26e; padding-bottom: 12px; margin-bottom: 16px; }
        .company-info h1 { font-size: 16pt; color: #cea26e; font-weight: 800; margin-bottom: 2px; text-transform: uppercase; letter-spacing: 0.04em; }
        .company-info p { font-size: 8.5pt; color: #64748b; }
        .statement-info { text-align: ${isAr ? 'left' : 'right'}; }
        .statement-info h2 { font-size: 15pt; color: #1e293b; font-weight: 700; margin-bottom: 4px; }
        .statement-info p { font-size: 8.5pt; color: #64748b; margin-bottom: 2px; }
        .statement-info .period { background: #cea26e; color: white; padding: 4px 10px; border-radius: 4px; display: inline-block; font-weight: 700; font-size: 8.5pt; margin-top: 4px; }
        
        .summary-section { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 20px; }
        .summary-card { padding: 12px 16px; border-radius: 8px; text-align: center; color: white; }
        .summary-card.income { background: linear-gradient(135deg, #10b981 0%, #059669 100%); }
        .summary-card.expense { background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%); }
        .summary-card.net { background: linear-gradient(135deg, #cea26e 0%, #a07840 100%); }
        .summary-card .label { font-size: 8.5pt; opacity: 0.95; margin-bottom: 4px; font-weight: 600; }
        .summary-card .amount { font-size: 15pt; font-weight: 800; }
        
        .section-title { font-size: 11pt; font-weight: 700; color: #1e293b; margin-bottom: 8px; margin-top: 14px; padding-bottom: 4px; border-bottom: 1.5px solid #e2e8f0; display: flex; align-items: center; justify-content: space-between; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 8.8pt; }
        th { background: #f8fafc; padding: 8px 10px; text-align: ${isAr ? 'right' : 'left'}; font-weight: 700; color: #475569; border-bottom: 1.5px solid #e2e8f0; }
        th:last-child, td:last-child { text-align: ${isAr ? 'left' : 'right'}; }
        td { padding: 8px 10px; border-bottom: 1px solid #f1f5f9; color: #334155; }
        tr:nth-child(even) { background: #fcfdfe; }
        
        .footer { margin-top: 24px; padding-top: 12px; border-top: 1px solid #e2e8f0; font-size: 8pt; color: #94a3b8; text-align: center; }
        @media print { body { padding: 0; } }
    </style>
</head>
<body>
    <div class="page">
        <div class="header">
            <div class="company-info">
                <h1>Telal Al-Bidaya</h1>
                <p>Real Estate & Property Management · Sultanate of Oman</p>
                <p>CR: 1603540 · P.O. Box: 500 · PCode: 316 · Tel: 99371889 / 91939730</p>
            </div>
            <div class="statement-info">
                <h2>${isAr ? 'كشف الحساب المالي' : 'Financial Statement'}</h2>
                <p>${isAr ? 'تاريخ التصدير:' : 'Generated on:'} ${escapeHtml(formatDate(today))}</p>
                <div class="period">${escapeHtml(formatDate(startDate))} — ${escapeHtml(formatDate(endDate))}</div>
            </div>
        </div>

        <div class="summary-section">
            <div class="summary-card income">
                <div class="label">${isAr ? 'إجمالي الإيرادات' : 'Total Income'}</div>
                <div class="amount">OMR ${totals.totalIncome.toFixed(3)}</div>
            </div>
            <div class="summary-card expense">
                <div class="label">${isAr ? 'إجمالي المصروفات' : 'Total Expenses'}</div>
                <div class="amount">OMR ${totals.totalExpenses.toFixed(3)}</div>
            </div>
            <div class="summary-card net">
                <div class="label">${isAr ? 'صافي الدخل' : 'Net Balance'}</div>
                <div class="amount">OMR ${totals.net.toFixed(3)}</div>
            </div>
        </div>

        <div class="section-title">
            <span>${isAr ? 'سندات الإيرادات والمقبوضات' : 'Income Transactions'} (${incomeList.length})</span>
            <span style="color:#059669; font-weight:700;">+OMR ${totals.totalIncome.toFixed(3)}</span>
        </div>
        <table>
            <thead>
                <tr>
                    <th>${isAr ? 'رقم السند' : 'Txn #'}</th>
                    <th>${isAr ? 'التاريخ' : 'Date'}</th>
                    <th>${isAr ? 'النوع' : 'Type'}</th>
                    <th>${isAr ? 'المستلم منه' : 'Payer'}</th>
                    <th>${isAr ? 'طريقة الدفع' : 'Method'}</th>
                    <th style="text-align:${isAr ? 'left' : 'right'}">${isAr ? 'المبلغ' : 'Amount'}</th>
                </tr>
            </thead>
            <tbody>${incomeRows}</tbody>
        </table>

        <div class="section-title">
            <span>${isAr ? 'سندات المصروفات والمدفوعات' : 'Expense Transactions'} (${expenseList.length})</span>
            <span style="color:#dc2626; font-weight:700;">-OMR ${totals.totalExpenses.toFixed(3)}</span>
        </div>
        <table>
            <thead>
                <tr>
                    <th>${isAr ? 'رقم السند' : 'Txn #'}</th>
                    <th>${isAr ? 'التاريخ' : 'Date'}</th>
                    <th>${isAr ? 'النوع' : 'Type'}</th>
                    <th>${isAr ? 'المدفوع له' : 'Paid To'}</th>
                    <th>${isAr ? 'طريقة الدفع' : 'Method'}</th>
                    <th style="text-align:${isAr ? 'left' : 'right'}">${isAr ? 'المبلغ' : 'Amount'}</th>
                </tr>
            </thead>
            <tbody>${expenseRows}</tbody>
        </table>

        <div class="footer">
            <div>Telal Al-Bidaya Real Estate & Property Management · Automated Financial Ledger</div>
            <div>${isAr ? `إجمالي ${filtered.length} معاملة مسجلة للفترة المحددة` : `Total of ${filtered.length} recorded transaction(s) for the selected period`}</div>
        </div>
    </div>
</body>
</html>`;

      if (openStoredPdf(printWindow, 'statement', html, 'statement.pdf')) return;
      printWindow.document.write(html);
      printWindow.document.close();
      setTimeout(() => {
        printWindow.print();
      }, 500);
    } catch {
      toast({ type: 'error', message: isAr ? 'فشل فتح نافذة الطباعة' : 'Failed to open print dialog' });
    }
  };

  const handleExportExcel = () => {
    if (!filtered.length) {
      toast({ type: 'error', message: isAr ? 'لا توجد معاملات لتصديرها' : 'No transactions to export' });
      return;
    }

    exportToExcel({
      fileName: `Telal_Statement_${startDate}_to_${endDate}`,
      sheetName: isAr ? 'كشف الحساب' : 'Statement',
      columns: [
        { header: isAr ? 'رقم السند' : 'Txn No', key: 'transactionNo' },
        { header: isAr ? 'التاريخ' : 'Date', render: (t) => formatDate(t.date) },
        { header: isAr ? 'التصنيف' : 'Category', render: (t) => (t.category === 'income' ? (isAr ? 'إيراد' : 'Income') : (isAr ? 'مصروف' : 'Expense')) },
        { header: isAr ? 'النوع' : 'Type', render: (t) => typeLabel(t.type) },
        { header: isAr ? 'الطرف / المستلم' : 'Party / Payee', key: 'paidBy' },
        { header: isAr ? 'طريقة الدفع' : 'Payment Method', key: 'paymentMethod' },
        { header: isAr ? 'المبلغ (ر.ع)' : 'Amount (OMR)', render: (t) => Number(t.amount || 0).toFixed(3) },
      ],
      data: filtered,
    });

    toast({ type: 'success', message: isAr ? 'تم تصدير كشف الحساب إلى Excel' : 'Statement exported to Excel' });
  };

  return (
    <div className={styles.page}>
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <h1 className="text-display">{isAr ? 'كشف الحسابات والبيانات المالية' : 'Financial Statements'}</h1>
          <span className={styles.subtitle}>
            {isAr ? 'استعراض الحسابات التفصيلية، الإيرادات والمصروفات، وطباعة الكشوفات' : 'Detailed ledger of income and expenses with date range filtering and print export'}
          </span>
        </div>
        <ExportActions
          onExportExcel={handleExportExcel}
          onExportPdf={handlePrint}
          pdfLabel={isAr ? 'طباعة / PDF' : 'Print / PDF'}
        />
      </div>

      {/* Period Selector */}
      <div className={`glass-card ${styles.periodCard}`}>
        <div className={styles.periodHeader}>
          <Calendar size={16} style={{ color: 'var(--color-gold, #cea26e)' }} />
          <span>{isAr ? 'تحديد الفترة الزمنية' : 'Select Period'}</span>
        </div>
        <div className={styles.presets}>
          {presets.map((p) => (
            <button
              key={p.label}
              type="button"
              className={styles.presetBtn}
              onClick={() => handlePreset(p)}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className={styles.dateRow}>
          <div className={styles.dateField}>
            <label className={styles.dateLabel}>{isAr ? 'من تاريخ' : 'From Date'}</label>
            <Input type="date" value={startDate} onChange={setStartDate} />
          </div>
          <div className={styles.dateField}>
            <label className={styles.dateLabel}>{isAr ? 'إلى تاريخ' : 'To Date'}</label>
            <Input type="date" value={endDate} onChange={setEndDate} />
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className={styles.kpiGrid}>
        <div className={`glass-card ${styles.kpiCard}`}>
          <div className={styles.kpiIcon} style={{ background: 'rgba(34,197,94,0.12)' }}>
            <TrendingUp size={20} style={{ color: 'var(--color-success, #22c55e)' }} />
          </div>
          <div className={styles.kpiBody}>
            <span className={styles.kpiLabel}>{isAr ? 'إجمالي الإيرادات' : 'Total Income'}</span>
            <span className={styles.kpiValue} style={{ color: 'var(--color-success, #22c55e)' }}>
              OMR {totals.totalIncome.toFixed(3)}
            </span>
          </div>
        </div>

        <div className={`glass-card ${styles.kpiCard}`}>
          <div className={styles.kpiIcon} style={{ background: 'rgba(239,68,68,0.12)' }}>
            <TrendingDown size={20} style={{ color: 'var(--color-danger, #ef4444)' }} />
          </div>
          <div className={styles.kpiBody}>
            <span className={styles.kpiLabel}>{isAr ? 'إجمالي المصروفات' : 'Total Expenses'}</span>
            <span className={styles.kpiValue} style={{ color: 'var(--color-danger, #ef4444)' }}>
              OMR {totals.totalExpenses.toFixed(3)}
            </span>
          </div>
        </div>

        <div className={`glass-card ${styles.kpiCard}`}>
          <div className={styles.kpiIcon} style={{ background: 'rgba(206,162,110,0.12)' }}>
            <DollarSign size={20} style={{ color: 'var(--color-gold, #cea26e)' }} />
          </div>
          <div className={styles.kpiBody}>
            <span className={styles.kpiLabel}>{isAr ? 'صافي الدخل' : 'Net Income'}</span>
            <span
              className={styles.kpiValue}
              style={{ color: totals.net >= 0 ? 'var(--color-gold, #cea26e)' : 'var(--color-danger, #ef4444)' }}
            >
              OMR {totals.net.toFixed(3)}
            </span>
          </div>
        </div>
      </div>

      {/* Transaction Lists */}
      {isLoading ? (
        <div className={styles.loading}>
          <Loader size={28} className={styles.spin} />
          <span>{isAr ? 'جارٍ تحميل المعاملات…' : 'Loading transactions…'}</span>
        </div>
      ) : (
        <div className={styles.listsGrid}>
          {/* Income */}
          <div className={`glass-card ${styles.listCard}`}>
            <div className={styles.listHeader}>
              <div className={styles.listHeaderLeft}>
                <div className={styles.listDot} style={{ background: 'var(--color-success, #22c55e)' }} />
                <span>{isAr ? 'الإيرادات' : 'Income'}</span>
                <span className={styles.listCount}>{income.length}</span>
              </div>
              <TrendingUp size={16} style={{ color: 'var(--color-success, #22c55e)' }} />
            </div>
            <div className={styles.listBody}>
              {income.length === 0 ? (
                <div className={styles.emptyList}>
                  <FileText size={28} style={{ opacity: 0.3 }} />
                  <span>{isAr ? 'لا توجد إيرادات في هذه الفترة' : 'No income in this period'}</span>
                </div>
              ) : (
                income.map((t) => (
                  <div key={t.id} className={styles.txRow}>
                    <div className={styles.txLeft}>
                      <span className={styles.txParty}>{t.paidBy || '—'}</span>
                      <span className={styles.txMeta}>
                        {typeLabel(t.type)} · {formatDate(t.date)}
                      </span>
                    </div>
                    <span className={styles.txAmount} style={{ color: 'var(--color-success, #22c55e)' }}>
                      +OMR {t.amount.toFixed(3)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Expenses */}
          <div className={`glass-card ${styles.listCard}`}>
            <div className={styles.listHeader}>
              <div className={styles.listHeaderLeft}>
                <div className={styles.listDot} style={{ background: 'var(--color-danger, #ef4444)' }} />
                <span>{isAr ? 'المصروفات' : 'Expenses'}</span>
                <span className={styles.listCount}>{expenses.length}</span>
              </div>
              <TrendingDown size={16} style={{ color: 'var(--color-danger, #ef4444)' }} />
            </div>
            <div className={styles.listBody}>
              {expenses.length === 0 ? (
                <div className={styles.emptyList}>
                  <FileText size={28} style={{ opacity: 0.3 }} />
                  <span>{isAr ? 'لا توجد مصروفات في هذه الفترة' : 'No expenses in this period'}</span>
                </div>
              ) : (
                expenses.map((t) => (
                  <div key={t.id} className={styles.txRow}>
                    <div className={styles.txLeft}>
                      <span className={styles.txParty}>{t.paidBy || '—'}</span>
                      <span className={styles.txMeta}>
                        {typeLabel(t.type)} · {formatDate(t.date)}
                      </span>
                    </div>
                    <span className={styles.txAmount} style={{ color: 'var(--color-danger, #ef4444)' }}>
                      -OMR {t.amount.toFixed(3)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      {!isLoading && (
        <div className={styles.footerLine}>
          {isAr
            ? `عرض ${filtered.length} معاملة من ${formatDate(startDate)} إلى ${formatDate(endDate)}`
            : `Showing ${filtered.length} transaction(s) from ${formatDate(startDate)} to ${formatDate(endDate)}`}
        </div>
      )}
    </div>
  );
}
