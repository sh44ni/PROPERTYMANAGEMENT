'use client';

import { useState, useCallback, useMemo } from 'react';
import dynamic from 'next/dynamic';
import {
  Wallet, Plus, Search, LayoutGrid, List,
  Printer, FileText, Ban,
  ArrowUpRight, ArrowDownRight, UserCheck
} from 'lucide-react';
import { useApi } from '@/hooks/useApi';
import { readTransactions, transactionPeriod } from '@/lib/transactionReads';
import type { LedgerPage } from '@/types/api';
import { useDebounce } from '@/hooks/useDebounce';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/useToast';
import { Button } from '@/components/ui/Button';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { EmptyState } from '@/components/ui/EmptyState';
import { ImageViewer } from '@/components/ui/ImageViewer';
import { AccountKPIs } from '@/components/accounts/AccountKPIs';
import { TransactionTableView } from '@/components/accounts/TransactionTableView';
import { ExportActions } from '@/components/ui/ExportActions';
import type { ExportPeriodRange } from '@/components/ui/ExportPeriodModal';
import { exportToExcel, exportToPdfTable } from '@/lib/exportUtils';
import { formatCurrency, formatDate } from '@/lib/formatters';
import type { Transaction, Project, Property, Customer, Owner } from '@/types';
import styles from './page.module.css';

const TransactionDialog = dynamic(() => import('@/components/accounts/TransactionDialog').then((module) => module.TransactionDialog), { ssr: false });
const OwnerPaymentDialog = dynamic(() => import('@/components/accounts/OwnerPaymentDialog').then((module) => module.OwnerPaymentDialog), { ssr: false });
const TaxInvoiceDialog = dynamic(() => import('@/components/accounts/TaxInvoiceDialog').then((module) => module.TaxInvoiceDialog), { ssr: false });
const ReceiptVoucherModal = dynamic(() => import('@/components/accounts/ReceiptVoucherModal').then((module) => module.ReceiptVoucherModal), { ssr: false });
const CancelTransactionDialog = dynamic(() => import('@/components/accounts/CancelTransactionDialog').then((module) => module.CancelTransactionDialog), { ssr: false });

type ViewMode = 'grid' | 'table';

export default function AccountsPage() {
  const { t, lang } = useLanguage();
  const isAr = lang === 'ar';
  const { toast } = useToast();

  const sortOptions = [
    { value: 'newest', label: isAr ? 'الأحدث أولاً' : 'Newest First' },
    { value: 'amount_desc', label: isAr ? 'المبلغ: من الأعلى للأقل' : 'Amount: High to Low' },
    { value: 'amount_asc', label: isAr ? 'المبلغ: من الأقل للأعلى' : 'Amount: Low to High' },
  ];

  const [viewMode, setViewMode] = useState<ViewMode>('table');

  // Filters
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const [preparingExport, setPreparingExport] = useState(false);
  const setCategoryFilter = (category: string) => {
    setPage(1);
    setCategory(category);
  };
  const pageSize = 50;
  const [paymentMethodFilter, setPaymentMethodFilter] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const debouncedSearch = useDebounce(search, 300);

  // Modals
  const [transactionDialogOpen, setTransactionDialogOpen] = useState(false);
  const [transactionDialogCat, setTransactionDialogCat] = useState<'income' | 'expense'>('income');
  const [ownerPaymentDialogOpen, setOwnerPaymentDialogOpen] = useState(false);
  const [taxInvoiceDialogOpen, setTaxInvoiceDialogOpen] = useState(false);
  const [selectedTxnForInvoice, setSelectedTxnForInvoice] = useState<Transaction | null>(null);

  const [voucherModalOpen, setVoucherModalOpen] = useState(false);
  const [selectedTxnForVoucher, setSelectedTxnForVoucher] = useState<Transaction | null>(null);

  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [selectedTxnForCancel, setSelectedTxnForCancel] = useState<Transaction | null>(null);

  // Image Viewer
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerImage, setViewerImage] = useState<string[]>([]);

  // API Data
  const serverless = process.env.NEXT_PUBLIC_TELAL_SERVERLESS === 'true';
  const filters = useMemo(() => new URLSearchParams({
    search: debouncedSearch, view: categoryFilter, paymentMethod: paymentMethodFilter, sort: sortBy,
  }), [debouncedSearch, categoryFilter, paymentMethodFilter, sortBy]);
  const ledger = useApi<LedgerPage>(serverless
    ? '/transactions/ledger?' + filters + '&page=' + page + '&page_size=' + pageSize
    : null);
  const legacy = useApi<Transaction[]>(serverless ? null : '/transactions');
  const { isLoading, error, refetch } = serverless ? ledger : legacy;
  const transactions = legacy.data;
  const overview = ledger.data?.overview;
  const requestLookups = transactionDialogOpen || ownerPaymentDialogOpen;
  const compact = serverless ? '?compact=1' : '';
  const { data: projects } = useApi<Project[]>(requestLookups ? '/projects' + compact : null);
  const { data: properties } = useApi<Property[]>(requestLookups ? '/properties' + compact : null);
  const { data: customers } = useApi<Customer[]>(transactionDialogOpen ? '/customers' + compact : null);
  const { data: owners } = useApi<Owner[]>(ownerPaymentDialogOpen ? '/owners' + compact : null);

  // Counts
  const counts = useMemo(() => {
    if (overview) return overview.counts;
    const all = transactions ?? [];
    return {
      all: all.length,
      income: all.filter((t) => t.category === 'income' && t.status !== 'cancelled').length,
      expense: all.filter((t) => t.category === 'expense' && t.status !== 'cancelled').length,
      payout: all.filter((t) => t.category === 'owner_payout' && t.status !== 'cancelled').length,
      invoices: all.filter((t) => t.hasTaxInvoice && t.status !== 'cancelled').length,
      cancelled: all.filter((t) => t.status === 'cancelled').length,
    };
  }, [transactions, overview]);

  // Filtering & Sorting
  const filtered = useMemo(() => {
    if (serverless) return ledger.data?.items ?? [];
    let list = (transactions ?? []).filter((t) => {
      // Category filter
      if (categoryFilter === 'cancelled') {
        if (t.status !== 'cancelled') return false;
      } else if (categoryFilter === 'tax_invoices') {
        if (!t.hasTaxInvoice || t.status === 'cancelled') return false;
      } else if (categoryFilter) {
        if (t.category !== categoryFilter || t.status === 'cancelled') return false;
      }

      // Payment method
      if (paymentMethodFilter && t.paymentMethod !== paymentMethodFilter) {
        return false;
      }

      // Search
      if (debouncedSearch) {
        const q = debouncedSearch.toLowerCase();
        const matchNo = (t.transactionNo || '').toLowerCase().includes(q);
        const matchPaid = (t.paidBy || '').toLowerCase().includes(q);
        const matchCust = (t.customerName || '').toLowerCase().includes(q);
        const matchProp = (t.propertyName || '').toLowerCase().includes(q);
        const matchOwner = (t.ownerName || '').toLowerCase().includes(q);
        const matchProj = (t.projectName || '').toLowerCase().includes(q);
        const matchRef = (t.reference || '').toLowerCase().includes(q);
        const matchDesc = (t.description || '').toLowerCase().includes(q);
        const matchInv = (t.taxInvoiceNo || '').toLowerCase().includes(q);
        if (!matchNo && !matchPaid && !matchCust && !matchProp && !matchOwner && !matchProj && !matchRef && !matchDesc && !matchInv) {
          return false;
        }
      }

      return true;
    });

    list = [...list].sort((a, b) => {
      if (sortBy === 'amount_desc') {
        return b.amount - a.amount;
      }
      if (sortBy === 'amount_asc') {
        return a.amount - b.amount;
      }
      return new Date(b.date).getTime() - new Date(a.date).getTime();
    });

    return list;
  }, [transactions, categoryFilter, paymentMethodFilter, debouncedSearch, sortBy, serverless, ledger.data]);

  // Handlers
  const handlePrintVoucher = useCallback((t: Transaction) => {
    setSelectedTxnForVoucher(t);
    setVoucherModalOpen(true);
  }, []);

  const handleGenerateTaxInvoice = useCallback((t: Transaction) => {
    setSelectedTxnForInvoice(t);
    setTaxInvoiceDialogOpen(true);
  }, []);

  const handleCancelTransaction = useCallback((t: Transaction) => {
    setSelectedTxnForCancel(t);
    setCancelDialogOpen(true);
  }, []);

  const handleViewImage = (url: string) => {
    setViewerImage([url]);
    setViewerOpen(true);
  };

  async function exportLedger(format: 'excel' | 'pdf', items?: Transaction[], period?: ExportPeriodRange) {
    if (preparingExport) return;
    const exportFile = format === 'excel' ? handleExportExcel : handleExportPdf;
    if (!serverless) {
      await exportFile(items, period);
      return;
    }

    setPreparingExport(true);
    try {
      const params = new URLSearchParams(filters);
      transactionPeriod(period?.startDate, period?.endDate).forEach((value, key) => params.set(key, value));
      const records = await readTransactions(params);
      records.sort((a, b) => {
        const byAmount = sortBy === 'amount_asc' ? a.amount - b.amount : sortBy === 'amount_desc' ? b.amount - a.amount : 0;
        return byAmount || Date.parse(b.date) - Date.parse(a.date) || Number(b.id) - Number(a.id);
      });
      await exportFile(records, period);
    } catch {
      toast({ type: 'error', message: isAr ? 'تعذّر تجهيز سجل المعاملات للتصدير' : 'Could not prepare the ledger. Try exporting again.' });
    } finally {
      setPreparingExport(false);
    }
  }

  // Export to Excel & PDF with Period
  const handleExportExcel = (itemsToExport: Transaction[] = filtered, period?: ExportPeriodRange) => {
    if (!itemsToExport.length) {
      toast({ type: 'error', message: isAr ? 'لا توجد معاملات لتصديرها' : 'No transactions to export' });
      return;
    }

    const pLabel = period?.periodLabel || (isAr ? 'جميع الفترات' : 'All Time');

    return exportToExcel({
      fileName: `Telal_Financial_Ledger_${new Date().toISOString().split('T')[0]}`,
      sheetName: isAr ? 'المعاملات المالية' : 'Transactions',
      periodLabel: pLabel,
      columns: [
        { header: isAr ? 'رقم المعاملة' : 'Transaction No', key: 'transactionNo' },
        { header: isAr ? 'التاريخ' : 'Date', key: 'date' },
        { header: isAr ? 'التصنيف' : 'Category', render: (t) => (t.category === 'income' ? (isAr ? 'إيراد' : 'Income') : (isAr ? 'مصروف' : 'Expense')) },
        { header: isAr ? 'النوع' : 'Type', key: 'type' },
        { header: isAr ? 'المبلغ (ر.ع)' : 'Amount (OMR)', render: (t) => Number(t.amount || 0).toFixed(3) },
        { header: isAr ? 'الطرف / المدفوع له' : 'Paid By / To', key: 'paidBy' },
        { header: isAr ? 'طريقة الدفع' : 'Payment Method', key: 'paymentMethod' },
        { header: isAr ? 'المرجع / الشيك' : 'Reference No', key: 'reference' },
        { header: isAr ? 'الحالة' : 'Status', key: 'status' },
        { header: isAr ? 'البيان' : 'Description', key: 'description' },
      ],
      data: itemsToExport,
    });

  };

  const handleExportPdf = (itemsToExport: Transaction[] = filtered, period?: ExportPeriodRange) => {
    if (!itemsToExport.length) {
      toast({ type: 'error', message: isAr ? 'لا توجد معاملات لتصديرها' : 'No transactions to export' });
      return;
    }

    const pLabel = period?.periodLabel || (isAr ? 'جميع الفترات' : 'All Time');
    const totalIncome = itemsToExport.filter((t) => t.category === 'income' && t.status !== 'cancelled').reduce((acc, t) => acc + (t.amount || 0), 0);
    const totalExpense = itemsToExport.filter((t) => t.category === 'expense' && t.status !== 'cancelled').reduce((acc, t) => acc + (t.amount || 0), 0);
    const net = totalIncome - totalExpense;

    return exportToPdfTable({
      title: isAr ? 'سجل الحسابات والمعاملات المالية' : 'Accounts & Financial Ledger Statement',
      subtitle: isAr ? `إجمالي العمليات: ${itemsToExport.length}` : `Total Transactions: ${itemsToExport.length}`,
      periodLabel: pLabel,
      isArabic: isAr,
      kpis: [
        { label: isAr ? 'إجمالي الإيرادات' : 'Total Income', value: `OMR ${totalIncome.toFixed(3)}`, color: '#22c55e' },
        { label: isAr ? 'إجمالي المصروفات' : 'Total Expenses', value: `OMR ${totalExpense.toFixed(3)}`, color: '#ef4444' },
        { label: isAr ? 'صافي التدفق' : 'Net Cash Flow', value: `OMR ${net.toFixed(3)}`, color: '#cea26e' },
      ],
      columns: [
        isAr ? 'رقم السند' : 'Txn #',
        isAr ? 'التاريخ' : 'Date',
        isAr ? 'النوع' : 'Category',
        isAr ? 'البيان / المعاملة' : 'Description',
        isAr ? 'المبلغ (ر.ع)' : 'Amount (OMR)',
        isAr ? 'الطرف' : 'Party',
        isAr ? 'طريقة الدفع' : 'Method',
      ],
      rows: itemsToExport.map((t) => [
        t.transactionNo || '—',
        t.date || '—',
        t.category === 'income' ? (isAr ? 'إيراد' : 'Income') : (isAr ? 'مصروف' : 'Expense'),
        t.type || t.description || '—',
        Number(t.amount || 0).toFixed(3),
        t.paidBy || '—',
        t.paymentMethod || '—',
      ]),
      fileName: `Financial_Ledger_${new Date().toISOString().split('T')[0]}`,
    });
  };

  return (
    <div className={styles.page}>
      {/* ── Page Header ── */}
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <h1 className="text-display">{isAr ? 'الحسابات والعمليات المالية' : 'Accounts & Financial Ledger'}</h1>
          {(overview || transactions) && <span className={styles.count}>{counts.all}</span>}
        </div>

        <div className={styles.headerActions}>
          <ExportActions
            items={filtered}
            dateExtractor={(t) => t.date}
            serverFiltered={serverless}
            disabled={preparingExport || isLoading || Boolean(error)}
            onExportExcel={(items, period) => void exportLedger('excel', items, period)}
            onExportPdf={(items, period) => void exportLedger('pdf', items, period)}
            modalTitle={isAr ? 'تحديد فترة تصدير كشف الحسابات' : 'Select Ledger Export Time Period'}
          />

          {preparingExport && <span role="status">{isAr ? 'جارٍ تجهيز بيانات التصدير…' : 'Preparing export records…'}</span>}
          <Button
            variant="outline"
            onClick={() => setOwnerPaymentDialogOpen(true)}
            title={isAr ? 'تسجيل دفعة مالك / مستحقات' : 'Process Landlord Payout Settlement'}
          >
            <UserCheck size={15} />
            <span>{isAr ? 'دفعة مالك' : 'Landlord Payout'}</span>
          </Button>

          <Button
            onClick={() => {
              setTransactionDialogCat('income');
              setTransactionDialogOpen(true);
            }}
          >
            <Plus size={16} />
            {isAr ? 'معاملة جديدة' : 'New Transaction'}
          </Button>
        </div>
      </div>

      {/* ── Executive Financial KPIs Ribbon ── */}
      <AccountKPIs
        transactions={transactions ?? []}
        overview={overview}
        categoryFilter={categoryFilter}
        onCategoryFilterChange={setCategoryFilter}
      />

      {/* ── Toolbar: Search, Category Filters, View Switcher ── */}
      <div className={styles.toolbar}>
        <div className={styles.toolbarTop}>
          {/* Search */}
          <div className={styles.searchWrap}>
            <Search size={15} className={styles.searchIcon} />
            <input
              type="text"
              placeholder={isAr ? 'ابحث برقم المعاملة، الدافع، العقار، المشروع...' : 'Search by transaction #, payer, property, project...'}
              value={search}
              onChange={(e) => { setPage(1); setSearch(e.target.value); }}
              className={styles.searchInput}
            />
          </div>

          {/* Filters & View Modes */}
          <div className={styles.filterControls}>
            <div className={styles.selectWrap}>
              <Select
                value={sortBy}
                onChange={(value) => { setPage(1); setSortBy(value); }}
                options={sortOptions}
                placeholder={isAr ? 'ترتيب حسب' : 'Sort by'}
              />
            </div>

            {/* View Switcher */}
            <div className={styles.viewSwitcher}>
              <button
                type="button"
                className={`${styles.viewBtn} ${
                  viewMode === 'table' ? styles.viewBtnActive : ''
                }`}
                onClick={() => setViewMode('table')}
                title={isAr ? 'عرض الجدول' : 'Table Sheet View'}
                aria-label="Table View"
              >
                <List size={15} />
                <span>{isAr ? 'جدول' : 'Table'}</span>
              </button>

              <button
                type="button"
                className={`${styles.viewBtn} ${
                  viewMode === 'grid' ? styles.viewBtnActive : ''
                }`}
                onClick={() => setViewMode('grid')}
                title={isAr ? 'عرض البطاقات' : 'Cards Ledger View'}
                aria-label="Cards View"
              >
                <LayoutGrid size={15} />
                <span>{isAr ? 'بطاقات' : 'Cards'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Category Chips */}
        <div className={styles.toolbarBottom}>
          <div className={styles.chips}>
            <button
              type="button"
              className={`${styles.chip} ${!categoryFilter ? styles.chipActive : ''}`}
              onClick={() => setCategoryFilter('')}
            >
              <span>{isAr ? 'جميع العمليات' : 'All Ledger'}</span>
              <span className={styles.chipBadge}>{counts.all}</span>
            </button>

            <button
              type="button"
              className={`${styles.chip} ${
                categoryFilter === 'income' ? styles.chipActive : ''
              }`}
              onClick={() => setCategoryFilter('income')}
            >
              <ArrowUpRight size={13} style={{ color: 'var(--color-success)' }} />
              <span>{isAr ? 'الإيرادات' : 'Income'}</span>
              <span className={styles.chipBadge}>{counts.income}</span>
            </button>

            <button
              type="button"
              className={`${styles.chip} ${
                categoryFilter === 'expense' ? styles.chipActive : ''
              }`}
              onClick={() => setCategoryFilter('expense')}
            >
              <ArrowDownRight size={13} style={{ color: 'var(--color-danger)' }} />
              <span>{isAr ? 'المصروفات' : 'Expenses'}</span>
              <span className={styles.chipBadge}>{counts.expense}</span>
            </button>

            <button
              type="button"
              className={`${styles.chip} ${
                categoryFilter === 'owner_payout' ? styles.chipActive : ''
              }`}
              onClick={() => setCategoryFilter('owner_payout')}
            >
              <UserCheck size={13} style={{ color: '#c084fc' }} />
              <span>{isAr ? 'دفعات الملاك' : 'Owner Payouts'}</span>
              <span className={styles.chipBadge}>{counts.payout}</span>
            </button>

            <button
              type="button"
              className={`${styles.chip} ${
                categoryFilter === 'tax_invoices' ? styles.chipActive : ''
              }`}
              onClick={() => setCategoryFilter('tax_invoices')}
            >
              <FileText size={13} style={{ color: 'var(--color-primary)' }} />
              <span>{isAr ? 'الفواتير الضريبية' : 'Tax Invoices'}</span>
              <span className={styles.chipBadge}>{counts.invoices}</span>
            </button>

            <button
              type="button"
              className={`${styles.chip} ${
                categoryFilter === 'cancelled' ? styles.chipActive : ''
              }`}
              onClick={() => setCategoryFilter('cancelled')}
            >
              <Ban size={13} style={{ color: 'var(--color-text-muted)' }} />
              <span>{isAr ? 'الملغاة / مسودة' : 'Cancelled / Void'}</span>
              <span className={styles.chipBadge}>{counts.cancelled}</span>
            </button>
          </div>

          {(search || categoryFilter || paymentMethodFilter) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearch('');
                setCategoryFilter('');
                setPaymentMethodFilter('');
                setSortBy('newest');
              }}
            >
              {isAr ? 'إعادة تعيين الفلاتر' : 'Reset Filters'}
            </Button>
          )}
        </div>
      </div>

      {/* ── Content (Table | Grid) ── */}
      {isLoading ? (
        <div className={styles.grid}>
          {[...Array(6)].map((_, i) => (
            <div key={i} className="skeleton" style={{ height: 140, borderRadius: 'var(--radius-lg)' }} />
          ))}
        </div>
      ) : error ? (
        <div className={styles.errorState}>
          <p className="text-body text-danger">{isAr ? 'فشل تحميل سجل المعاملات' : 'Failed to load transactions'}</p>
          <Button variant="outline" size="sm" onClick={refetch}>
            {t('common.retry')}
          </Button>
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title={
            search || categoryFilter
              ? (isAr ? 'لا توجد معاملات مطابقة للبحث' : 'No matching transactions found')
              : (isAr ? 'لا توجد سجلات مالية مسجلة حتى الآن' : 'No financial records recorded yet')
          }
          description={
            !search && !categoryFilter
              ? (isAr ? 'سجل تحصيلات الإيجار، مصاريف الصيانة، أو دفعات الملاك.' : 'Record rent collections, maintenance expenses, or landlord payouts.')
              : undefined
          }
          action={
            !search && !categoryFilter
              ? {
                  label: isAr ? 'تسجيل إيراد جديد' : 'Record Income',
                  onClick: () => {
                    setTransactionDialogCat('income');
                    setTransactionDialogOpen(true);
                  },
                }
              : undefined
          }
        />
      ) : viewMode === 'table' ? (
        <TransactionTableView
          transactions={filtered}
          lang={lang}
          onPrintVoucher={handlePrintVoucher}
          onGenerateTaxInvoice={handleGenerateTaxInvoice}
          onCancelTransaction={handleCancelTransaction}
          onViewImage={handleViewImage}
        />
      ) : (
        <div className={styles.grid}>
          {filtered.map((t) => {
            const isCancelled = t.status === 'cancelled';
            const isIncome = t.category === 'income';

            return (
              <div
                key={t.id}
                className={`${styles.card} ${isCancelled ? styles.cardCancelled : ''}`}
              >
                <div className={styles.cardHeader}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-primary)' }}>
                    {t.transactionNo}
                  </span>
                  <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                    {formatDate(t.date)}
                  </span>
                </div>

                <div>
                  <div
                    className={styles.amountVal}
                    style={{
                      color: isCancelled
                        ? 'var(--color-text-muted)'
                        : isIncome
                        ? 'var(--color-success)'
                        : 'var(--color-danger)',
                      textDecoration: isCancelled ? 'line-through' : 'none',
                    }}
                  >
                    {formatCurrency(t.amount)}
                  </div>
                  <span style={{ fontSize: 11, color: 'var(--color-text-muted)', textTransform: 'capitalize' }}>
                    {t.type.replace('_', ' ')} • {t.paymentMethod}
                  </span>
                </div>

                <div style={{ fontSize: 12 }}>
                  <span style={{ fontWeight: 600 }}>{t.customerName || t.ownerName || t.paidBy || 'Customer'}</span>
                  {t.propertyName && (
                    <div style={{ fontSize: 11, color: 'var(--color-text-muted)', marginTop: 2 }}>
                      {t.propertyName}{t.unitNumber ? ` (${t.unitNumber})` : ''}
                      {t.projectName ? ` • ${t.projectName}` : ''}
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid var(--color-border)', paddingTop: 10, marginTop: 'auto' }}>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePrintVoucher(t)}
                  >
                    <Printer size={13} />
                    {isAr ? 'سند قبض' : 'Voucher'}
                  </Button>

                  <div style={{ display: 'flex', gap: 6 }}>
                    {isIncome && !isCancelled && !t.hasTaxInvoice && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleGenerateTaxInvoice(t)}
                        title={isAr ? 'إنشاء فاتورة ضريبية' : 'Tax Invoice'}
                      >
                        <FileText size={13} />
                      </Button>
                    )}

                    {!isCancelled && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleCancelTransaction(t)}
                        title={isAr ? 'إلغاء المعاملة' : 'Void'}
                        style={{ color: 'var(--color-danger)' }}
                      >
                        <Ban size={13} />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {serverless && <Pagination page={page} total={ledger.data?.total ?? 0} pageSize={pageSize} loading={isLoading} onChange={setPage} />}

      {/* Modals & Dialogs */}
      {transactionDialogOpen && (
        <TransactionDialog
          open={transactionDialogOpen}
          onClose={() => setTransactionDialogOpen(false)}
          onSaved={refetch}
          projects={projects ?? []}
          properties={properties ?? []}
          customers={customers ?? []}
          initialCategory={transactionDialogCat}
        />
      )}

      {ownerPaymentDialogOpen && (
        <OwnerPaymentDialog
          open={ownerPaymentDialogOpen}
          onClose={() => setOwnerPaymentDialogOpen(false)}
          onSaved={refetch}
          owners={owners ?? []}
          properties={properties ?? []}
          projects={projects ?? []}
        />
      )}

      {taxInvoiceDialogOpen && (
        <TaxInvoiceDialog
          open={taxInvoiceDialogOpen}
          onClose={() => {
            setTaxInvoiceDialogOpen(false);
            setSelectedTxnForInvoice(null);
          }}
          onSaved={refetch}
          transaction={selectedTxnForInvoice}
        />
      )}

      {voucherModalOpen && (
        <ReceiptVoucherModal
          open={voucherModalOpen}
          onClose={() => {
            setVoucherModalOpen(false);
            setSelectedTxnForVoucher(null);
          }}
          transaction={selectedTxnForVoucher}
        />
      )}

      {cancelDialogOpen && (
        <CancelTransactionDialog
          open={cancelDialogOpen}
          onClose={() => {
            setCancelDialogOpen(false);
            setSelectedTxnForCancel(null);
          }}
          onSaved={refetch}
          transaction={selectedTxnForCancel}
        />
      )}

      <ImageViewer
        open={viewerOpen}
        onClose={() => setViewerOpen(false)}
        images={viewerImage}
        title="Receipt Document Attachment"
      />
    </div>
  );
}
