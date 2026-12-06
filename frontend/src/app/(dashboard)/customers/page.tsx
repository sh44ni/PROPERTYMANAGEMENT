'use client';

import { useState, useCallback, useMemo } from 'react';
import {
  Users, Plus, Search, LayoutGrid, List
} from 'lucide-react';
import { useApi } from '@/hooks/useApi';
import { readDirectory } from '@/lib/directory';
import { filterByDateRange } from '@/lib/exportUtils';
import { Pagination } from '@/components/ui/Pagination';
import type { DirectoryPage, CustomerCounts } from '@/types/api';
import { useDebounce } from '@/hooks/useDebounce';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/useToast';
import { api } from '@/lib/apiFetch';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { EmptyState } from '@/components/ui/EmptyState';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { CustomerKPIs } from '@/components/customers/CustomerKPIs';
import { CustomerCard } from '@/components/customers/CustomerCard';
import { CustomerTableView } from '@/components/customers/CustomerTableView';
import { CustomerDialog } from '@/components/customers/CustomerDialog';
import { CustomerDetailSheet } from '@/components/customers/CustomerDetailSheet';
import { SendReminderEmailModal, ReminderPayload } from '@/components/reminders/SendReminderEmailModal';
import { PropertyCardSkeleton } from '@/components/ui/Skeleton';
import { ExportActions } from '@/components/ui/ExportActions';
import type { ExportPeriodRange } from '@/components/ui/ExportPeriodModal';
import { exportToExcel, exportToPdfTable } from '@/lib/exportUtils';
import type { Customer } from '@/types';
import styles from './page.module.css';

type ViewMode = 'grid' | 'table';

export default function CustomersPage() {
  const { t, lang } = useLanguage();
  const isAr = lang === 'ar';
  const { toast } = useToast();

  const categoryOptions = [
    { value: '', label: isAr ? 'جميع الفئات' : 'All Stakeholders' },
    { value: 'buyer', label: isAr ? '🏷️ مشتري عقار' : '🏷️ Property Buyers' },
    { value: 'seller', label: isAr ? '🏢 بائع عقار' : '🏢 Property Sellers' },
    { value: 'paid_tenant', label: isAr ? '🟢 مستأجر مسدد' : '🟢 Paid / Completed Tenants' },
    { value: 'unpaid_tenant', label: isAr ? '🟡 مستأجر مستحق' : '🟡 Unpaid Tenants (Due)' },
    { value: 'overdue_tenant', label: isAr ? '🔴 مستأجر متأخر' : '🔴 Overdue Tenants' },
    { value: 'lead', label: isAr ? '🌟 عميل محتمل / مهتم' : '🌟 Leads / Prospects' },
  ];

  const sortOptions = [
    { value: 'newest', label: isAr ? 'الأحدث أولاً' : 'Newest First' },
    { value: 'name_asc', label: isAr ? 'الاسم: أ إلى ي' : 'Name: A to Z' },
    { value: 'purchased_desc', label: isAr ? 'المشتريات: الأكثر' : 'Purchased Properties: Most' },
    { value: 'rent_desc', label: isAr ? 'قيمة الإيجار: من الأعلى للأقل' : 'Rent: High to Low' },
    { value: 'overdue_desc', label: isAr ? 'أيام التأخير: الأكثر' : 'Most Overdue Days' },
  ];

  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  const [page, setPage] = useState(1);
  const [preparingExport, setPreparingExport] = useState(false);
  const pageSize = 50;
  // Filters
  const [search, updateSearch] = useState('');
  const setSearch = (value: string) => { setPage(1); updateSearch(value); };
  const [categoryFilter, updateCategoryFilter] = useState('');
  const setCategoryFilter = (value: string) => { setPage(1); updateCategoryFilter(value); };
  const [nationalityFilter, updateNationalityFilter] = useState('');
  const setNationalityFilter = (value: string) => { setPage(1); updateNationalityFilter(value); };
  const [sortBy, updateSortBy] = useState('newest');
  const setSortBy = (value: string) => { setPage(1); updateSortBy(value); };
  const debouncedSearch = useDebounce(search, 300);

  // Modals
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editCustomer, setEditCustomer] = useState<Customer | null>(null);
  const [deleteCustomer, setDeleteCustomer] = useState<Customer | null>(null);
  const [detailCustomer, setDetailCustomer] = useState<Customer | null>(null);
  const [reminderModalOpen, setReminderModalOpen] = useState(false);
  const [reminderPayload, setReminderPayload] = useState<ReminderPayload | null>(null);

  // Trigger Email Reminder
  const handleOpenReminder = useCallback((c: Customer) => {
    setReminderPayload({
      recipientEmail: c.email || '',
      recipientName: c.fullName,
      propertyName: c.activePropertyName || '',
      unitNumber: c.activeUnitNumber || '',
      monthlyRent: c.monthlyRent,
      dueDate: c.paidUntil || '',
    });
    setReminderModalOpen(true);
  }, []);

  // API Data
  const serverless = process.env.NEXT_PUBLIC_TELAL_SERVERLESS === 'true';
  const paged = serverless;
  const filterQuery = new URLSearchParams({ search: debouncedSearch, view: categoryFilter, nationality: nationalityFilter, sort: sortBy });
  const directory = useApi<DirectoryPage<Customer, CustomerCounts>>(paged
    ? '/customers/directory?' + filterQuery + '&page=' + page + '&page_size=' + pageSize
    : null);
  const legacy = useApi<Customer[]>(paged ? null : '/customers');
  const { isLoading, error, refetch } = paged ? directory : legacy;
  const customers = paged ? directory.data?.items ?? null : legacy.data;
  const overview = paged ? directory.data?.overview : undefined;

  // Category counts
  const counts = useMemo(() => {
    if (overview) return overview;
    const all = customers ?? [];
    return {
      all: all.length,
      buyers: all.filter((c) => (c.purchasedPropertiesCount || 0) > 0 || c.stakeholderCategory === 'buyer' || c.customerRoles?.includes('buyer')).length,
      sellers: all.filter((c) => (c.soldPropertiesCount || 0) > 0 || c.stakeholderCategory === 'seller' || c.customerRoles?.includes('seller')).length,
      paid: all.filter((c) => c.stakeholderCategory === 'paid_tenant').length,
      unpaid: all.filter((c) => c.stakeholderCategory === 'unpaid_tenant').length,
      overdue: all.filter((c) => c.stakeholderCategory === 'overdue_tenant').length,
      lead: all.filter((c) => c.stakeholderCategory === 'lead').length,
    };
  }, [customers, overview]);

  // Filtering & Sorting
  const filtered = useMemo(() => {
    if (paged) return customers ?? [];
    let list = (customers ?? []).filter((c) => {
      // Search
      if (debouncedSearch) {
        const q = debouncedSearch.toLowerCase();
        const matchName = (c.fullName || '').toLowerCase().includes(q);
        const matchCode = (c.code || '').toLowerCase().includes(q);
        const matchPhone = (c.phone || '').toLowerCase().includes(q);
        const matchEmail = (c.email || '').toLowerCase().includes(q);
        const matchId = (c.idNumber1 || '').toLowerCase().includes(q);
        const matchProp = (c.activePropertyName || '').toLowerCase().includes(q);
        if (!matchName && !matchCode && !matchPhone && !matchEmail && !matchId && !matchProp) {
          return false;
        }
      }

      // Category
      if (categoryFilter) {
        if (categoryFilter === 'buyer') {
          if (!((c.purchasedPropertiesCount || 0) > 0 || c.stakeholderCategory === 'buyer' || c.customerRoles?.includes('buyer'))) {
            return false;
          }
        } else if (categoryFilter === 'seller') {
          if (!((c.soldPropertiesCount || 0) > 0 || c.stakeholderCategory === 'seller' || c.customerRoles?.includes('seller'))) {
            return false;
          }
        } else if (c.stakeholderCategory !== categoryFilter) {
          return false;
        }
      }

      // Nationality
      if (nationalityFilter && c.nationality !== nationalityFilter) {
        return false;
      }

      return true;
    });

    // Sorting
    list = [...list].sort((a, b) => {
      if (sortBy === 'name_asc') {
        return (a.fullName || '').localeCompare(b.fullName || '');
      }
      if (sortBy === 'purchased_desc') {
        return (b.purchasedPropertiesCount || 0) - (a.purchasedPropertiesCount || 0);
      }
      if (sortBy === 'rent_desc') {
        return (b.monthlyRent || 0) - (a.monthlyRent || 0);
      }
      if (sortBy === 'overdue_desc') {
        return (b.daysOverdue || 0) - (a.daysOverdue || 0);
      }
      // Default: newest
      return (b.id || 0) - (a.id || 0);
    });

    return list;
  }, [paged, customers, debouncedSearch, categoryFilter, nationalityFilter, sortBy]);


  // Handlers
  const handleEdit = useCallback((customer: Customer) => {
    setEditCustomer(customer);
    setDialogOpen(true);
  }, []);

  const handleDelete = useCallback(async () => {
    if (!deleteCustomer) return;
    try {
      await api.delete(`/customers/${deleteCustomer.id}`);
      toast({ type: 'success', message: isAr ? 'تم حذف العميل بنجاح' : 'Customer deleted successfully' });
      setDeleteCustomer(null);
      refetch();
    } catch {
      toast({ type: 'error', message: isAr ? 'فشل حذف العميل' : 'Failed to delete customer' });
    }
  }, [deleteCustomer, toast, isAr, refetch]);

  // Export Excel & PDF
  async function exportRecords(format: 'excel' | 'pdf', items?: Customer[], period?: ExportPeriodRange) {
    const action = format === 'excel' ? handleExportExcel : handleExportPdf;
    if (!paged) { action(items, period); return; }
    if (preparingExport) return;
    setPreparingExport(true);
    try {
      const rows = await readDirectory<Customer>('/customers/directory', filterQuery);
      await action(filterByDateRange(rows, (item) => item.createdAt || item.paidUntil, period?.startDate, period?.endDate), period);
    } catch {
      toast({ type: 'error', message: isAr ? 'تعذّر تجهيز السجلات للتصدير' : 'Could not prepare the records. Try exporting again.' });
    } finally {
      setPreparingExport(false);
    }
  }

  const handleExportExcel = (itemsToExport: Customer[] = filtered, period?: ExportPeriodRange) => {
    if (!itemsToExport.length) {
      toast({ type: 'error', message: isAr ? 'لا توجد جهات اتصال لتصديرها' : 'No customers to export' });
      return;
    }

    const pLabel = period?.periodLabel || (isAr ? 'جميع الفترات' : 'All Time');

    exportToExcel({
      fileName: `Telal_Customers_${new Date().toISOString().split('T')[0]}`,
      sheetName: isAr ? 'العملاء' : 'Customers',
      periodLabel: pLabel,
      columns: [
        { header: isAr ? 'الرمز' : 'Code', key: 'code' },
        { header: isAr ? 'الاسم الكامل' : 'Full Name', key: 'fullName' },
        { header: isAr ? 'رقم الهاتف' : 'Phone', key: 'phone' },
        { header: isAr ? 'البريد الإلكتروني' : 'Email', key: 'email' },
        { header: isAr ? 'الرقم المدني / الجواز' : 'Civil/National ID', key: 'idNumber1' },
        { header: isAr ? 'التصنيف' : 'Category', key: 'stakeholderCategory' },
        { header: isAr ? 'العقار النشط' : 'Active Property', key: 'activePropertyName' },
        { header: isAr ? 'الإيجار الشهري (ر.ع)' : 'Monthly Rent (OMR)', render: (c) => Number(c.monthlyRent || 0).toFixed(3) },
        { header: isAr ? 'أيام التأخير' : 'Overdue Days', key: 'daysOverdue' },
      ],
      data: itemsToExport,
    });
    toast({ type: 'success', message: isAr ? 'تم تصدير العملاء إلى Excel' : 'Customers exported to Excel' });
  };

  const handleExportPdf = (itemsToExport: Customer[] = filtered, period?: ExportPeriodRange) => {
    if (!itemsToExport.length) {
      toast({ type: 'error', message: isAr ? 'لا توجد جهات اتصال لتصديرها' : 'No customers to export' });
      return;
    }

    const pLabel = period?.periodLabel || (isAr ? 'جميع الفترات' : 'All Time');

    exportToPdfTable({
      title: isAr ? 'دليل العملاء والمستأجرين' : 'Customers & Stakeholders Directory',
      subtitle: isAr ? `إجمالي السجلات: ${itemsToExport.length}` : `Total Stakeholders: ${itemsToExport.length}`,
      periodLabel: pLabel,
      isArabic: isAr,
      kpis: [
        { label: isAr ? 'إجمالي العملاء' : 'Total Customers', value: itemsToExport.length },
        { label: isAr ? 'المستأجرين النشطين' : 'Active Tenants', value: itemsToExport.filter((c) => c.stakeholderCategory?.includes('tenant')).length, color: '#22c55e' },
        { label: isAr ? 'المشترين' : 'Buyers', value: itemsToExport.filter((c) => c.stakeholderCategory === 'buyer').length, color: '#3b82f6' },
      ],
      columns: [
        isAr ? 'الرمز' : 'Code',
        isAr ? 'الاسم الكامل' : 'Full Name',
        isAr ? 'الهاتف' : 'Phone',
        isAr ? 'الرقم المدني' : 'ID Number',
        isAr ? 'التصنيف' : 'Category',
        isAr ? 'العقار النشط' : 'Property',
        isAr ? 'الإيجار (ر.ع)' : 'Rent (OMR)',
      ],
      rows: itemsToExport.map((c) => [
        c.code || '—',
        c.fullName || '—',
        c.phone || '—',
        c.idNumber1 || '—',
        c.stakeholderCategory || '—',
        c.activePropertyName || '—',
        Number(c.monthlyRent || 0).toFixed(3),
      ]),
      fileName: `Customers_Directory_${new Date().toISOString().split('T')[0]}`,
    });
  };

  return (
    <div className={styles.page}>
      {/* ── Header ── */}
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <h1 className="text-display">{isAr ? 'العملاء والمستأجرون' : 'Customers & Stakeholders'}</h1>
          {customers && (
            <span className={styles.count}>{counts.all}</span>
          )}
        </div>

        <div className={styles.headerActions}>
          <ExportActions
            items={filtered}
            dateExtractor={(c) => c.createdAt || c.paidUntil}
            serverFiltered={paged}
            disabled={preparingExport || isLoading || Boolean(error)}
            onExportExcel={(items, period) => void exportRecords('excel', items, period)}
            onExportPdf={(items, period) => void exportRecords('pdf', items, period)}
            modalTitle={isAr ? 'تحديد فترة تصدير دليل العملاء' : 'Select Customers Export Time Period'}
          />

          <Button
            onClick={() => {
              setEditCustomer(null);
              setDialogOpen(true);
            }}
          >
            <Plus size={16} />
            {isAr ? 'إضافة عميل / مهتم' : 'Add Contact / Lead'}
          </Button>
        </div>
      </div>

      {/* ── Stakeholders Executive KPIs Ribbon ── */}
      <CustomerKPIs
        customers={customers ?? []}
        overview={overview}
        selectedCategory={categoryFilter}
        onSelectCategory={setCategoryFilter}
      />

      {/* ── Toolbar: Search, Filters, View Switcher ── */}
      <div className={styles.toolbar}>
        <div className={styles.toolbarTop}>
          {/* Search */}
          <div className={styles.searchWrap}>
            <Search size={15} className={styles.searchIcon} />
            <input
              type="text"
              placeholder={isAr ? 'ابحث بالاسم، الهاتف، الرقم المدني، الوحدة...' : 'Search by name, phone, civil ID, unit...'}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={styles.searchInput}
            />
          </div>

          {/* Filters & View Modes */}
          <div className={styles.filterControls}>
            <div className={styles.selectWrap}>
              <Select
                value={categoryFilter}
                onChange={setCategoryFilter}
                options={categoryOptions}
                placeholder={isAr ? 'جميع الفئات' : 'All Categories'}
              />
            </div>

            <div className={styles.selectWrap}>
              <Select
                value={sortBy}
                onChange={setSortBy}
                options={sortOptions}
                placeholder={isAr ? 'ترتيب حسب' : 'Sort by'}
              />
            </div>

            {/* View Mode Switcher */}
            <div className={styles.viewSwitcher}>
              <button
                type="button"
                className={`${styles.viewBtn} ${
                  viewMode === 'grid' ? styles.viewBtnActive : ''
                }`}
                onClick={() => setViewMode('grid')}
                title={isAr ? 'عرض البطاقات' : 'Cards View'}
                aria-label="Cards View"
              >
                <LayoutGrid size={15} />
                <span>{isAr ? 'بطاقات' : 'Cards'}</span>
              </button>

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
              <span>{isAr ? 'جميع جهات الاتصال' : 'All Contacts'}</span>
              <span className={styles.chipBadge}>{counts.all}</span>
            </button>

            <button
              type="button"
              className={`${styles.chip} ${
                categoryFilter === 'paid_tenant' ? styles.chipActive : ''
              }`}
              onClick={() => setCategoryFilter('paid_tenant')}
            >
              <span>{isAr ? '🟢 مسدد' : '🟢 Paid Tenants'}</span>
              <span className={styles.chipBadge}>{counts.paid}</span>
            </button>

            <button
              type="button"
              className={`${styles.chip} ${
                categoryFilter === 'unpaid_tenant' ? styles.chipActive : ''
              }`}
              onClick={() => setCategoryFilter('unpaid_tenant')}
            >
              <span>{isAr ? '🟡 مستحق' : '🟡 Unpaid (Due)'}</span>
              <span className={styles.chipBadge}>{counts.unpaid}</span>
            </button>

            <button
              type="button"
              className={`${styles.chip} ${
                categoryFilter === 'overdue_tenant' ? styles.chipActive : ''
              }`}
              onClick={() => setCategoryFilter('overdue_tenant')}
            >
              <span>{isAr ? '🔴 متأخر' : '🔴 Overdue'}</span>
              <span className={styles.chipBadge}>{counts.overdue}</span>
            </button>

            <button
              type="button"
              className={`${styles.chip} ${
                categoryFilter === 'lead' ? styles.chipActive : ''
              }`}
              onClick={() => setCategoryFilter('lead')}
            >
              <span>{isAr ? '🌟 عميل محتمل' : '🌟 Leads'}</span>
              <span className={styles.chipBadge}>{counts.lead}</span>
            </button>
          </div>

          {(search || categoryFilter || nationalityFilter) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearch('');
                setCategoryFilter('');
                setNationalityFilter('');
                setSortBy('newest');
              }}
            >
              {isAr ? 'إعادة تعيين الفلاتر' : 'Reset Filters'}
            </Button>
          )}
        </div>
      </div>

      {/* ── Content (Grid | Table) ── */}
      {isLoading ? (
        <div className={styles.grid}>
          {[...Array(6)].map((_, i) => (
            <PropertyCardSkeleton key={i} />
          ))}
        </div>
      ) : error ? (
        <div className={styles.errorState}>
          <p className="text-body text-danger">Failed to load customers</p>
          <Button variant="outline" size="sm" onClick={refetch}>
            {t('common.retry')}
          </Button>
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title={
            search || categoryFilter || nationalityFilter
              ? 'No matching contacts found'
              : 'No customers or leads registered yet'
          }
          description={
            !search && !categoryFilter && !nationalityFilter
              ? 'Add your first tenant or lead to track rent payments and contracts.'
              : undefined
          }
          action={
            !search && !categoryFilter && !nationalityFilter
              ? {
                  label: 'Add Contact / Lead',
                  onClick: () => {
                    setEditCustomer(null);
                    setDialogOpen(true);
                  },
                }
              : undefined
          }
        />
      ) : viewMode === 'grid' ? (
        <div className={styles.grid}>
          {filtered.map((cust) => (
            <CustomerCard
              key={cust.id}
              customer={cust}
              lang={lang}
              onEdit={handleEdit}
              onDelete={(c) => setDeleteCustomer(c)}
              onViewDetails={(c) => setDetailCustomer(c)}
              onSendReminder={handleOpenReminder}
            />
          ))}
        </div>
      ) : (
        <CustomerTableView
          customers={filtered}
          lang={lang}
          onEdit={handleEdit}
          onDelete={(c) => setDeleteCustomer(c)}
          onViewDetails={(c) => setDetailCustomer(c)}
        />
      )}

      {paged && <Pagination page={page} total={directory.data?.total ?? 0} pageSize={pageSize} loading={isLoading} onChange={setPage} />}

      {/* Modals & Dialogs */}
      <CustomerDialog
        open={dialogOpen}
        onClose={() => {
          setDialogOpen(false);
          setEditCustomer(null);
        }}
        onSaved={refetch}
        customer={editCustomer}
      />

      <ConfirmDialog
        open={!!deleteCustomer}
        onClose={() => setDeleteCustomer(null)}
        onConfirm={handleDelete}
        title="Delete Customer"
        description="Are you sure you want to delete this contact? If this customer has an active lease, you must terminate the lease first."
        itemName={deleteCustomer?.fullName}
      />

      {detailCustomer && (
        <CustomerDetailSheet
          customer={detailCustomer}
          onClose={() => setDetailCustomer(null)}
          onEdit={(c) => {
            setDetailCustomer(null);
            handleEdit(c);
          }}
          onDelete={(c) => {
            setDetailCustomer(null);
            setDeleteCustomer(c);
          }}
          onSendReminder={handleOpenReminder}
          lang={lang}
        />
      )}

      <SendReminderEmailModal
        open={reminderModalOpen}
        onClose={() => {
          setReminderModalOpen(false);
          setReminderPayload(null);
        }}
        payload={reminderPayload}
      />
    </div>
  );
}
