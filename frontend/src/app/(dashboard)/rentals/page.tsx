'use client';

import { useState, useCallback, useMemo } from 'react';
import {
  KeyRound, Plus, Search, LayoutGrid, List,
  Building2
} from 'lucide-react';
import { useApi } from '@/hooks/useApi';
import { useDebounce } from '@/hooks/useDebounce';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/useToast';
import { api } from '@/lib/apiFetch';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { EmptyState } from '@/components/ui/EmptyState';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { RentalKPIs } from '@/components/rentals/RentalKPIs';
import { RentalCard } from '@/components/rentals/RentalCard';
import { RentalTableView } from '@/components/rentals/RentalTableView';
import { RentalDialog } from '@/components/rentals/RentalDialog';
import { RentalDetailSheet } from '@/components/rentals/RentalDetailSheet';
import { RegisterBuildingDialog } from '@/components/properties/RegisterBuildingDialog';
import { SendReminderEmailModal, ReminderPayload } from '@/components/reminders/SendReminderEmailModal';
import { PropertyCardSkeleton } from '@/components/ui/Skeleton';
import { ExportActions } from '@/components/ui/ExportActions';
import type { ExportPeriodRange } from '@/components/ui/ExportPeriodModal';
import { exportToExcel, exportToPdfTable } from '@/lib/exportUtils';
import type { Rental, Property, Customer, Project, Owner } from '@/types';
import styles from './page.module.css';

type ViewMode = 'grid' | 'table';

export default function RentalsPage() {
  const { t, lang } = useLanguage();
  const isAr = lang === 'ar';
  const { toast } = useToast();

  const statusOptions = [
    { value: '', label: isAr ? 'جميع الحالات' : 'All Statuses' },
    { value: 'paid', label: isAr ? '🟢 مكتمل السداد / مدفوع' : '🟢 Payment Completed / Paid' },
    { value: 'pending', label: isAr ? '🟡 معلق / نشط' : '🟡 Pending / Active' },
    { value: 'overdue', label: isAr ? '🔴 متأخر' : '🔴 Overdue' },
  ];

  const sortOptions = [
    { value: 'newest', label: isAr ? 'الأحدث أولاً' : 'Newest First' },
    { value: 'rent_desc', label: isAr ? 'قيمة الإيجار: من الأعلى للأقل' : 'Rent: High to Low' },
    { value: 'rent_asc', label: isAr ? 'قيمة الإيجار: من الأقل للأعلى' : 'Rent: Low to High' },
  ];

  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const debouncedSearch = useDebounce(search, 300);

  // Modals
  const [dialogOpen, setDialogOpen] = useState(false);
  const [bulkDialogOpen, setBulkDialogOpen] = useState(false);
  const [editRental, setEditRental] = useState<Rental | null>(null);
  const [deleteRental, setDeleteRental] = useState<Rental | null>(null);
  const [detailRental, setDetailRental] = useState<Rental | null>(null);
  const [reminderModalOpen, setReminderModalOpen] = useState(false);
  const [reminderPayload, setReminderPayload] = useState<ReminderPayload | null>(null);

  // Data
  const {
    data: rentals,
    isLoading,
    error,
    refetch,
  } = useApi<Rental[]>('/rentals');

  const { data: properties, refetch: refetchProperties } = useApi<Property[]>(dialogOpen ? '/properties' : null);
  const compact = process.env.NEXT_PUBLIC_TELAL_SERVERLESS === 'true' ? '?compact=1' : '';
  const { data: customers, refetch: refetchCustomers } = useApi<Customer[]>(dialogOpen ? '/customers' + compact : null);
  const { data: projects } = useApi<Project[]>(bulkDialogOpen ? '/projects' : null);
  const { data: owners } = useApi<Owner[]>(bulkDialogOpen ? '/owners' : null);

  // Trigger Email Reminder
  const handleOpenReminder = useCallback((rental: Rental) => {
    // Find customer email from customers list if not directly on rental object
    const matchedCust = (customers ?? []).find((c) => c.id === rental.customerId);
    const email = rental.customerEmail || matchedCust?.email || '';

    setReminderPayload({
      recipientEmail: email,
      recipientName: rental.customerName || matchedCust?.fullName || (isAr ? 'المستأجر' : 'Tenant'),
      propertyName: rental.propertyName || '',
      unitNumber: rental.unitNumber || '',
      rentalCode: rental.code,
      monthlyRent: rental.monthlyRent,
      dueDate: rental.paidUntil || rental.leaseStart || '',
    });
    setReminderModalOpen(true);
  }, [customers, isAr]);

  // Counts
  const counts = useMemo(() => {
    const all = rentals ?? [];
    return {
      all: all.length,
      paid: all.filter((r) => r.status === 'paid' || r.status === 'payment_completed').length,
      pending: all.filter((r) => r.status === 'pending' || r.status === 'active').length,
      overdue: all.filter((r) => r.status === 'overdue').length,
    };
  }, [rentals]);

  // Filtering & Sorting
  const filtered = useMemo(() => {
    let list = (rentals ?? []).filter((r) => {
      // Search
      if (debouncedSearch) {
        const q = debouncedSearch.toLowerCase();
        const matchCode = (r.code || '').toLowerCase().includes(q);
        const matchProp = (r.propertyName || '').toLowerCase().includes(q);
        const matchUnit = (r.unitNumber || '').toLowerCase().includes(q);
        const matchCust = (r.customerName || '').toLowerCase().includes(q);
        const matchPhone = (r.customerPhone || '').toLowerCase().includes(q);
        if (!matchCode && !matchProp && !matchUnit && !matchCust && !matchPhone) {
          return false;
        }
      }

      // Status
      if (statusFilter) {
        if (statusFilter === 'paid') {
          if (r.status !== 'paid' && r.status !== 'payment_completed') return false;
        } else if (statusFilter === 'pending') {
          if (r.status !== 'pending' && r.status !== 'active') return false;
        } else if (r.status !== statusFilter) {
          return false;
        }
      }

      return true;
    });

    // Sorting
    list = [...list].sort((a, b) => {
      if (sortBy === 'rent_desc') {
        return (b.monthlyRent || 0) - (a.monthlyRent || 0);
      }
      if (sortBy === 'rent_asc') {
        return (a.monthlyRent || 0) - (b.monthlyRent || 0);
      }
      // Default: newest
      return (b.id || 0) - (a.id || 0);
    });

    return list;
  }, [rentals, debouncedSearch, statusFilter, sortBy]);

  // Handlers
  const handleEdit = useCallback((rental: Rental) => {
    setEditRental(rental);
    setDialogOpen(true);
  }, []);

  const handleDelete = useCallback(async () => {
    if (!deleteRental) return;
    try {
      await api.delete(`/rentals/${deleteRental.id}`);
      toast({ type: 'success', message: isAr ? 'تم حذف عقد الإيجار بنجاح' : 'Rental deleted successfully' });
      setDeleteRental(null);
      refetch();
    } catch {
      toast({ type: 'error', message: isAr ? 'فشل حذف عقد الإيجار' : 'Failed to delete rental' });
    }
  }, [deleteRental, toast, isAr, refetch]);

  const handleMarkPaid = useCallback(async (r: Rental) => {
    try {
      await api.patch(`/rentals/${r.id}/mark-paid`, {});
      toast({ type: 'success', message: `Rent marked as paid for ${r.propertyName}` });
      refetch();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to update payment status';
      toast({ type: 'error', message });
    }
  }, [toast, refetch]);

  // Export to Excel & PDF
  const handleExportExcel = (itemsToExport: Rental[] = filtered, period?: ExportPeriodRange) => {
    if (!itemsToExport.length) {
      toast({ type: 'error', message: isAr ? 'لا توجد عقود إيجار لتصديرها' : 'No rentals to export' });
      return;
    }

    const pLabel = period?.periodLabel || (isAr ? 'جميع الفترات' : 'All Time');

    exportToExcel({
      fileName: `Telal_Rentals_${new Date().toISOString().split('T')[0]}`,
      sheetName: isAr ? 'عقود الإيجار' : 'Rentals',
      periodLabel: pLabel,
      columns: [
        { header: isAr ? 'الرمز' : 'Code', key: 'code' },
        { header: isAr ? 'العقار / المبنى' : 'Property', key: 'propertyName' },
        { header: isAr ? 'رقم الوحدة' : 'Unit Number', key: 'unitNumber' },
        { header: isAr ? 'المستأجر' : 'Tenant', key: 'customerName' },
        { header: isAr ? 'رقم الهاتف' : 'Phone', key: 'customerPhone' },
        { header: isAr ? 'الإيجار الشهري (ر.ع)' : 'Monthly Rent (OMR)', render: (r) => Number(r.monthlyRent || 0).toFixed(3) },
        { header: isAr ? 'الضمان (ر.ع)' : 'Deposit (OMR)', render: (r) => Number(r.deposit || 0).toFixed(3) },
        { header: isAr ? 'تاريخ البدء' : 'Start Date', key: 'leaseStart' },
        { header: isAr ? 'تاريخ الانتهاء' : 'End Date', key: 'leaseEnd' },
        { header: isAr ? 'الحالة' : 'Status', key: 'status' },
      ],
      data: itemsToExport,
    });

    toast({ type: 'success', message: isAr ? 'تم تصدير عقود الإيجار إلى Excel' : 'Rental agreements exported to Excel' });
  };

  const handleExportPdf = (itemsToExport: Rental[] = filtered, period?: ExportPeriodRange) => {
    if (!itemsToExport.length) {
      toast({ type: 'error', message: isAr ? 'لا توجد عقود إيجار لتصديرها' : 'No rentals to export' });
      return;
    }

    const pLabel = period?.periodLabel || (isAr ? 'جميع الفترات' : 'All Time');
    const totalIncome = itemsToExport.reduce((acc, r) => acc + (r.monthlyRent || 0), 0);

    exportToPdfTable({
      title: isAr ? 'كشف عقود الإيجار والتحصيل المالي' : 'Tenancy Agreements & Rental Collections Ledger',
      subtitle: isAr ? `إجمالي العقود: ${itemsToExport.length}` : `Total Active Leases: ${itemsToExport.length}`,
      periodLabel: pLabel,
      isArabic: isAr,
      kpis: [
        { label: isAr ? 'إجمالي العقود' : 'Total Leases', value: itemsToExport.length },
        { label: isAr ? 'الإيجار الشهري الكلي' : 'Total Monthly Rent', value: `OMR ${totalIncome.toFixed(3)}`, color: '#cea26e' },
      ],
      columns: [
        isAr ? 'الرمز' : 'Code',
        isAr ? 'العقار' : 'Property',
        isAr ? 'الوحدة' : 'Unit',
        isAr ? 'المستأجر' : 'Tenant',
        isAr ? 'الهاتف' : 'Phone',
        isAr ? 'الإيجار (ر.ع)' : 'Rent (OMR)',
        isAr ? 'الحالة' : 'Status',
      ],
      rows: itemsToExport.map((r) => [
        r.code || '—',
        r.propertyName || '—',
        r.unitNumber || '—',
        r.customerName || '—',
        r.customerPhone || '—',
        Number(r.monthlyRent || 0).toFixed(3),
        r.status || '—',
      ]),
      fileName: `Rentals_Ledger_${new Date().toISOString().split('T')[0]}`,
    });
  };

  return (
    <div className={styles.page}>
      {/* ── Header ── */}
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <div className={styles.titleRow}>
            <h1 className="text-display">{isAr ? 'عقود الإيجار والتحصيل' : 'Rentals'}</h1>
            {rentals && <span className={styles.count}>{rentals.length}</span>}
          </div>
          <span className={styles.subtitle}>{isAr ? 'إدارة عقود الإيجار ومتابعة التحصيل' : 'Manage rental agreements'}</span>
        </div>

        <div className={styles.headerActions}>
          <ExportActions
            items={filtered}
            dateExtractor={(r) => r.leaseStart || r.paidUntil || r.createdAt}
            onExportExcel={handleExportExcel}
            onExportPdf={handleExportPdf}
            modalTitle={isAr ? 'تحديد فترة تصدير عقود الإيجار' : 'Select Rental Export Time Period'}
          />

          <Button
            variant="outline"
            onClick={() => setBulkDialogOpen(true)}
            title={isAr ? 'إضافة عمارة للإيجار وتوليد الوحدات' : 'Add Building for Rent & bulk generate units'}
          >
            <Building2 size={15} />
            <span>{isAr ? 'إضافة عمارة للإيجار' : 'Add Building for Rent'}</span>
          </Button>

          <Button
            onClick={() => {
              setEditRental(null);
              setDialogOpen(true);
            }}
          >
            <Plus size={16} />
            {isAr ? 'إيجار جديد' : 'Add Rental'}
          </Button>
        </div>
      </div>

      {/* ── Executive Rentals KPIs Ribbon ── */}
      <RentalKPIs
        rentals={rentals ?? []}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
      />

      {/* ── Toolbar: Search, Multi-Criteria Filters, View Switcher ── */}
      <div className={styles.toolbar}>
        <div className={styles.toolbarTop}>
          {/* Search */}
          <div className={styles.searchWrap}>
            <Search size={15} className={styles.searchIcon} />
            <input
              type="text"
              placeholder={isAr ? 'ابحث بالعقار، الوحدة، اسم المستأجر، الهاتف...' : 'Search by property, unit, tenant name, phone...'}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={styles.searchInput}
            />
          </div>

          {/* Filters & View Modes */}
          <div className={styles.filterControls}>
            <div className={styles.selectWrap}>
              <Select
                value={statusFilter}
                onChange={setStatusFilter}
                options={statusOptions}
                placeholder={isAr ? 'جميع الحالات' : 'All Statuses'}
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

        {/* Status Chips */}
        <div className={styles.toolbarBottom}>
          <div className={styles.chips}>
            <button
              type="button"
              className={`${styles.chip} ${!statusFilter ? styles.chipActive : ''}`}
              onClick={() => setStatusFilter('')}
            >
              <span>{isAr ? 'جميع العقود' : 'All Agreements'}</span>
              <span className={styles.chipBadge}>{counts.all}</span>
            </button>

            <button
              type="button"
              className={`${styles.chip} ${
                statusFilter === 'paid' ? styles.chipActive : ''
              }`}
              onClick={() => setStatusFilter('paid')}
            >
              <span>{isAr ? '🟢 مدفوع' : '🟢 Paid'}</span>
              <span className={styles.chipBadge}>{counts.paid}</span>
            </button>

            <button
              type="button"
              className={`${styles.chip} ${
                statusFilter === 'pending' ? styles.chipActive : ''
              }`}
              onClick={() => setStatusFilter('pending')}
            >
              <span>{isAr ? '🟡 معلق' : '🟡 Pending'}</span>
              <span className={styles.chipBadge}>{counts.pending}</span>
            </button>

            <button
              type="button"
              className={`${styles.chip} ${
                statusFilter === 'overdue' ? styles.chipActive : ''
              }`}
              onClick={() => setStatusFilter('overdue')}
            >
              <span>{isAr ? '🔴 متأخر' : '🔴 Overdue'}</span>
              <span className={styles.chipBadge}>{counts.overdue}</span>
            </button>
          </div>

          {(search || statusFilter) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearch('');
                setStatusFilter('');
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
          <p className="text-body text-danger">{isAr ? 'تعذر تحميل عقود الإيجار' : 'Failed to load rental agreements'}</p>
          <Button variant="outline" size="sm" onClick={refetch}>
            {isAr ? 'إعادة المحاولة' : t('common.retry')}
          </Button>
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={KeyRound}
          title={
            search || statusFilter
              ? (isAr ? 'لم يتم العثور على عقود مطابقة' : 'No matching rental agreements found')
              : (isAr ? 'لم يتم تسجيل أي عقود إيجار حتى الآن' : 'No rental agreements created yet')
          }
          description={
            !search && !statusFilter
              ? (isAr ? 'قم بربط مستأجر بوحدة عقارية لبدء متابعة دورات الإيجار ومواعيد الاستحقاق.' : 'Assign a tenant to a property to start tracking rent cycles, due dates, and contracts.')
              : undefined
          }
          action={
            !search && !statusFilter
              ? {
                  label: isAr ? 'إضافة عقد إيجار' : 'Add Rental Agreement',
                  onClick: () => {
                    setEditRental(null);
                    setDialogOpen(true);
                  },
                }
              : undefined
          }
        />
      ) : viewMode === 'grid' ? (
        <div className={styles.grid}>
          {filtered.map((rental) => (
            <RentalCard
              key={rental.id}
              rental={rental}
              lang={lang}
              onEdit={handleEdit}
              onDelete={(r) => setDeleteRental(r)}
              onViewDetails={(r) => setDetailRental(r)}
              onMarkPaid={handleMarkPaid}
              onSendReminder={handleOpenReminder}
            />
          ))}
        </div>
      ) : (
        <RentalTableView
          rentals={filtered}
          lang={lang}
          onEdit={handleEdit}
          onDelete={(r) => setDeleteRental(r)}
          onViewDetails={(r) => setDetailRental(r)}
          onMarkPaid={handleMarkPaid}
          onSendReminder={handleOpenReminder}
        />
      )}

      {/* ── Modals & Dialogs ── */}
      <RentalDialog
        open={dialogOpen}
        onClose={() => {
          setDialogOpen(false);
          setEditRental(null);
        }}
        onSaved={() => {
          refetch();
          refetchProperties();
          refetchCustomers();
        }}
        rental={editRental}
        properties={properties ?? []}
        customers={customers ?? []}
      />

      <RegisterBuildingDialog
        open={bulkDialogOpen}
        onClose={() => setBulkDialogOpen(false)}
        onSaved={() => {
          refetch();
          refetchProperties();
        }}
        projects={projects ?? []}
        owners={owners ?? []}
      />

      <ConfirmDialog
        open={!!deleteRental}
        onClose={() => setDeleteRental(null)}
        onConfirm={handleDelete}
        title={isAr ? 'إنهاء عقد الإيجار' : 'Terminate Rental Agreement'}
        description={isAr ? 'هل أنت متأكد من رغبتك في إنهاء عقد الإيجار؟ سيتم إعادة العقار لحالة متاح تلقائياً.' : 'Are you sure you want to terminate this rental agreement? The assigned property will automatically be set back to Available.'}
        itemName={deleteRental?.propertyName}
      />

      {detailRental && (
        <RentalDetailSheet
          rental={detailRental}
          onClose={() => setDetailRental(null)}
          onEdit={(r) => {
            setDetailRental(null);
            handleEdit(r);
          }}
          onDelete={(r) => {
            setDetailRental(null);
            setDeleteRental(r);
          }}
          onMarkPaid={handleMarkPaid}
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
