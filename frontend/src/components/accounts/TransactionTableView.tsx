'use client';

import {
  Printer, FileText, Ban, Eye,
  ArrowUpRight, ArrowDownRight, UserCheck
} from 'lucide-react';
import { formatCurrency, formatDate } from '@/lib/formatters';
import type { Transaction } from '@/types';
import styles from './TransactionTableView.module.css';

interface TransactionTableViewProps {
  transactions: Transaction[];
  lang: 'en' | 'ar';
  onPrintVoucher: (t: Transaction) => void;
  onGenerateTaxInvoice: (t: Transaction) => void;
  onCancelTransaction: (t: Transaction) => void;
  onViewImage: (url: string) => void;
}

export function TransactionTableView({
  transactions,
  lang,
  onPrintVoucher,
  onGenerateTaxInvoice,
  onCancelTransaction,
  onViewImage,
}: TransactionTableViewProps) {
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th className={styles.th}>{lang === 'ar' ? 'رقم المعاملة' : 'Transaction #'}</th>
            <th className={styles.th}>{lang === 'ar' ? 'التاريخ' : 'Date'}</th>
            <th className={styles.th}>{lang === 'ar' ? 'التصنيف والنوع' : 'Category & Type'}</th>
            <th className={styles.th}>{lang === 'ar' ? 'الدافع / المستلم' : 'Payer / Payee'}</th>
            <th className={styles.th}>{lang === 'ar' ? 'العقار / المشروع' : 'Property / Project'}</th>
            <th className={styles.th}>{lang === 'ar' ? 'طريقة الدفع' : 'Payment Method'}</th>
            <th className={styles.th}>{lang === 'ar' ? 'المبلغ' : 'Amount'}</th>
            <th className={styles.th} style={{ textAlign: 'right' }}>
              {lang === 'ar' ? 'الإجراءات' : 'Actions'}
            </th>
          </tr>
        </thead>
        <tbody>
          {transactions.map((t) => {
            const isCancelled = t.status === 'cancelled';
            const isIncome = t.category === 'income';
            const isPayout = t.category === 'owner_payout';

            return (
              <tr
                key={t.id}
                className={`${styles.tr} ${isCancelled ? styles.trCancelled : ''}`}
              >
                {/* Transaction No */}
                <td className={styles.td}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span className={styles.txnBadge}>{t.transactionNo}</span>
                    {t.taxInvoiceNo && (
                      <span style={{ fontSize: 10, color: 'var(--color-primary)', fontWeight: 600 }}>
                        {t.taxInvoiceNo}
                      </span>
                    )}
                  </div>
                </td>

                {/* Date */}
                <td className={styles.td}>
                  <span style={{ fontSize: 12 }}>{formatDate(t.date)}</span>
                </td>

                {/* Category & Type */}
                <td className={styles.td}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {isCancelled ? (
                      <span className={`${styles.badge} ${styles.badgeCancelled}`}>
                        {lang === 'ar' ? 'ملغي' : 'Cancelled'}
                      </span>
                    ) : isIncome ? (
                      <span className={`${styles.badge} ${styles.badgeIncome}`}>
                        <ArrowUpRight size={12} />
                        <span>{lang === 'ar' ? 'إيراد' : 'Income'}</span>
                      </span>
                    ) : isPayout ? (
                      <span className={`${styles.badge} ${styles.badgePayout}`}>
                        <UserCheck size={12} />
                        <span>{lang === 'ar' ? 'دفعة مالك' : 'Owner Payout'}</span>
                      </span>
                    ) : (
                      <span className={`${styles.badge} ${styles.badgeExpense}`}>
                        <ArrowDownRight size={12} />
                        <span>{lang === 'ar' ? 'مصروف' : 'Expense'}</span>
                      </span>
                    )}

                    <span style={{ fontSize: 11, color: 'var(--color-text-muted)', textTransform: 'capitalize' }}>
                      {t.type.replace('_', ' ')}
                    </span>
                  </div>
                </td>

                {/* Payer / Payee */}
                <td className={styles.td}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span style={{ fontWeight: 600 }}>
                      {t.customerName || t.ownerName || t.paidBy || '—'}
                    </span>
                    {t.paidBy && t.customerName && t.paidBy !== t.customerName && (
                      <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                        {lang === 'ar' ? 'سدد بواسطة:' : 'Paid by:'} {t.paidBy}
                      </span>
                    )}
                  </div>
                </td>

                {/* Property / Project */}
                <td className={styles.td}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    {t.propertyName && <span>{t.propertyName}{t.unitNumber ? ` (${t.unitNumber})` : ''}</span>}
                    {t.projectName && (
                      <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                        {t.projectName}
                      </span>
                    )}
                    {!t.propertyName && !t.projectName && (
                      <span style={{ color: 'var(--color-text-muted)' }}>—</span>
                    )}
                  </div>
                </td>

                {/* Payment Method */}
                <td className={styles.td}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span style={{ textTransform: 'capitalize', fontSize: 12 }}>
                      {t.paymentMethod?.replace('_', ' ')}
                    </span>
                    {t.reference && (
                      <span style={{ fontSize: 10, color: 'var(--color-text-muted)' }}>
                        {lang === 'ar' ? 'مرجع:' : 'Ref:'} {t.reference}
                      </span>
                    )}
                  </div>
                </td>

                {/* Amount */}
                <td className={styles.td}>
                  <span
                    style={{
                      fontWeight: 700,
                      fontSize: 14,
                      color: isCancelled
                        ? 'var(--color-text-muted)'
                        : isIncome
                        ? 'var(--color-success)'
                        : 'var(--color-danger)',
                      textDecoration: isCancelled ? 'line-through' : 'none',
                    }}
                  >
                    {formatCurrency(t.amount)}
                  </span>
                </td>

                {/* Actions */}
                <td className={styles.td}>
                  <div className={styles.actionsCell}>
                    {/* View Receipt Image */}
                    {t.receiptImage && (
                      <button
                        type="button"
                        className={styles.actionBtn}
                        onClick={() => onViewImage(t.receiptImage!)}
                        title={lang === 'ar' ? 'عرض مرفق الإيصال' : 'View Receipt Attachment'}
                      >
                        <Eye size={14} />
                      </button>
                    )}

                    {/* Print Voucher */}
                    <button
                      type="button"
                      className={styles.actionBtn}
                      onClick={() => onPrintVoucher(t)}
                      title={lang === 'ar' ? 'طباعة السند' : 'Print Voucher'}
                    >
                      <Printer size={14} />
                    </button>

                    {/* Tax Invoice (If Income) */}
                    {isIncome && !isCancelled && (
                      <button
                        type="button"
                        className={styles.actionBtn}
                        onClick={() => onGenerateTaxInvoice(t)}
                        title={t.hasTaxInvoice || t.taxInvoiceNo ? (lang === 'ar' ? 'عرض / طباعة الفاتورة الضريبية' : 'View / Print Tax Invoice') : (lang === 'ar' ? 'إصدار فاتورة ضريبية' : 'Generate Tax Invoice')}
                        style={{ color: t.hasTaxInvoice || t.taxInvoiceNo ? 'var(--color-info)' : 'var(--color-primary)' }}
                      >
                        <FileText size={14} />
                      </button>
                    )}

                    {/* Cancel / Void */}
                    {!isCancelled && (
                      <button
                        type="button"
                        className={`${styles.actionBtn} ${styles.actionBtnDanger}`}
                        onClick={() => onCancelTransaction(t)}
                        title={lang === 'ar' ? 'إلغاء المعاملة' : 'Void / Cancel Transaction'}
                      >
                        <Ban size={14} />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
