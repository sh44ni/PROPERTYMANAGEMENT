'use client';

import { useState, useCallback, useMemo } from 'react';
import {
  UserCog, Plus, Search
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
import { OwnerCard } from '@/components/owners/OwnerCard';
import { OwnerDialog } from '@/components/owners/OwnerDialog';
import { OwnerDetailSheet } from '@/components/owners/OwnerDetailSheet';
import { PropertyCardSkeleton } from '@/components/ui/Skeleton';
import { ExportActions } from '@/components/ui/ExportActions';
import type { ExportPeriodRange } from '@/components/ui/ExportPeriodModal';
import { exportToExcel, exportToPdfTable } from '@/lib/exportUtils';
import type { Owner } from '@/types';
import styles from './page.module.css';

export default function OwnersPage() {
  const { t, lang } = useLanguage();
  const isAr = lang === 'ar';
  const { toast } = useToast();

  const sortOptions = [
    { value: 'newest', label: isAr ? 'الأحدث أولاً' : 'Newest First' },
    { value: 'name_asc', label: isAr ? 'الاسم: أ إلى ي' : 'Name: A to Z' },
  ];

  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const debouncedSearch = useDebounce(search, 300);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editOwner, setEditOwner] = useState<Owner | null>(null);
  const [deleteOwner, setDeleteOwner] = useState<Owner | null>(null);
  const [detailOwner, setDetailOwner] = useState<Owner | null>(null);

  const {
    data: owners,
    isLoading,
    error,
    refetch,
  } = useApi<Owner[]>('/owners');

  const filtered = useMemo(() => {
    let list = (owners ?? []).filter((o) => {
      if (debouncedSearch) {
        const q = debouncedSearch.toLowerCase();
        const matchName = (o.fullName || '').toLowerCase().includes(q);
        const matchCode = (o.code || '').toLowerCase().includes(q);
        const matchPhone = (o.phone || '').toLowerCase().includes(q);
        const matchEmail = (o.email || '').toLowerCase().includes(q);
        const matchId = (o.idNumber1 || '').toLowerCase().includes(q);
        if (!matchName && !matchCode && !matchPhone && !matchEmail && !matchId) {
          return false;
        }
      }
      return true;
    });

    list = [...list].sort((a, b) => {
      if (sortBy === 'name_asc') {
        return (a.fullName || '').localeCompare(b.fullName || '');
      }
      return (b.id || 0) - (a.id || 0);
    });

    return list;
  }, [owners, debouncedSearch, sortBy]);

  const handleEdit = useCallback((o: Owner) => {
    setEditOwner(o);
    setDialogOpen(true);
  }, []);

  const handleDelete = useCallback(async () => {
    if (!deleteOwner) return;
    try {
      await api.delete(`/owners/${deleteOwner.id}`);
      toast({ type: 'success', message: isAr ? 'تم حذف المالك بنجاح' : 'Owner deleted successfully' });
      refetch();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : (isAr ? 'فشل حذف المالك' : 'Failed to delete owner');
      toast({ type: 'error', message });
    }
  }, [deleteOwner, toast, isAr, refetch]);

  const handleExportExcel = (itemsToExport: Owner[] = filtered, period?: ExportPeriodRange) => {
    if (!itemsToExport.length) {
      toast({ type: 'error', message: isAr ? 'لا يوجد ملاك لتصديرهم' : 'No owners to export' });
      return;
    }

    const pLabel = period?.periodLabel || (isAr ? 'جميع الفترات' : 'All Time');

    exportToExcel({
      fileName: `Telal_Owners_${new Date().toISOString().split('T')[0]}`,
      sheetName: isAr ? 'الملاك' : 'Owners',
      periodLabel: pLabel,
      columns: [
        { header: isAr ? 'الرمز' : 'Code', key: 'code' },
        { header: isAr ? 'الاسم الكامل' : 'Full Name', key: 'fullName' },
        { header: isAr ? 'رقم الهاتف' : 'Phone', key: 'phone' },
        { header: isAr ? 'البريد الإلكتروني' : 'Email', key: 'email' },
        { header: isAr ? 'الجنسية' : 'Nationality', key: 'nationality' },
        { header: isAr ? 'العنوان' : 'Address', key: 'address' },
        { header: isAr ? 'نوع الهوية' : 'ID Type', key: 'idType1' },
        { header: isAr ? 'رقم الهوية' : 'ID Number', key: 'idNumber1' },
      ],
      data: itemsToExport,
    });
    toast({ type: 'success', message: isAr ? 'تم تصدير الملاك إلى Excel' : 'Property owners exported to Excel' });
  };

  const handleExportPdf = (itemsToExport: Owner[] = filtered, period?: ExportPeriodRange) => {
    if (!itemsToExport.length) {
      toast({ type: 'error', message: isAr ? 'لا يوجد ملاك لتصديرهم' : 'No owners to export' });
      return;
    }

    const pLabel = period?.periodLabel || (isAr ? 'جميع الفترات' : 'All Time');

    exportToPdfTable({
      title: isAr ? 'سجل ملاك العقارات' : 'Property Owners & Landlords Directory',
      subtitle: isAr ? `إجمالي الملاك: ${itemsToExport.length}` : `Total Registered Landlords: ${itemsToExport.length}`,
      periodLabel: pLabel,
      isArabic: isAr,
      kpis: [
        { label: isAr ? 'إجمالي الملاك' : 'Total Owners', value: itemsToExport.length, color: '#cea26e' },
      ],
      columns: [
        isAr ? 'الرمز' : 'Code',
        isAr ? 'الاسم الكامل' : 'Full Name',
        isAr ? 'رقم الهاتف' : 'Phone',
        isAr ? 'الجنسية' : 'Nationality',
        isAr ? 'نوع الهوية' : 'ID Type',
        isAr ? 'رقم الهوية' : 'ID Number',
        isAr ? 'العنوان' : 'Address',
      ],
      rows: itemsToExport.map((o) => [
        o.code || '—',
        o.fullName || '—',
        o.phone || '—',
        o.nationality || '—',
        o.idType1 || '—',
        o.idNumber1 || '—',
        o.address || '—',
      ]),
      fileName: `Property_Owners_Directory_${new Date().toISOString().split('T')[0]}`,
    });
  };

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <h1 className="text-display">{isAr ? 'ملاك العقارات' : 'Property Owners (Landlords)'}</h1>
          {owners && <span className={styles.count}>{owners.length}</span>}
        </div>

        <div className={styles.headerActions}>
          <ExportActions
            items={filtered}
            dateExtractor={(o) => o.createdAt}
            onExportExcel={handleExportExcel}
            onExportPdf={handleExportPdf}
            modalTitle={isAr ? 'تحديد فترة تصدير سجل الملاك' : 'Select Landlords Export Time Period'}
          />

          <Button
            onClick={() => {
              setEditOwner(null);
              setDialogOpen(true);
            }}
          >
            <Plus size={16} />
            {isAr ? 'إضافة مالك عقار' : 'Add Property Owner'}
          </Button>
        </div>
      </div>

      {/* Toolbar */}
      <div className={styles.toolbar}>
        <div className={styles.searchWrap}>
          <Search size={15} className={styles.searchIcon} />
          <input
            type="text"
            placeholder={isAr ? 'ابحث بالاسم، الهاتف، الرقم المدني...' : 'Search owners by name, phone, civil ID...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={styles.searchInput}
          />
        </div>

        <div className={styles.filterControls}>
          <div className={styles.selectWrap}>
            <Select
              value={sortBy}
              onChange={setSortBy}
              options={sortOptions}
              placeholder={isAr ? 'ترتيب حسب' : 'Sort by'}
            />
          </div>
        </div>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className={styles.grid}>
          {[...Array(6)].map((_, i) => (
            <PropertyCardSkeleton key={i} />
          ))}
        </div>
      ) : error ? (
        <div className={styles.errorState}>
          <p className="text-body text-danger">{isAr ? 'تعذر تحميل بيانات الملاك' : 'Failed to load property owners'}</p>
          <Button variant="outline" size="sm" onClick={refetch}>
            {isAr ? 'إعادة المحاولة' : t('common.retry')}
          </Button>
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={UserCog}
          title={search ? (isAr ? 'لم يتم العثور على ملاك مطابقين' : 'No matching owners found') : (isAr ? 'لم يتم تسجيل ملاك حتى الآن' : 'No property owners registered yet')}
          description={
            !search
              ? (isAr ? 'أضف ملاك العقارات لربطهم بالمباني والوحدات العقارية.' : 'Add property landlords to link them to buildings and property units.')
              : undefined
          }
          action={
            !search
              ? {
                  label: isAr ? 'إضافة مالك عقار' : 'Add Property Owner',
                  onClick: () => {
                    setEditOwner(null);
                    setDialogOpen(true);
                  },
                }
              : undefined
          }
        />
      ) : (
        <div className={styles.grid}>
          {filtered.map((owner) => (
            <OwnerCard
              key={owner.id}
              owner={owner}
              lang={lang}
              onEdit={handleEdit}
              onDelete={(o) => setDeleteOwner(o)}
              onViewDetails={(o) => setDetailOwner(o)}
            />
          ))}
        </div>
      )}

      {/* Dialogs */}
      <OwnerDialog
        open={dialogOpen}
        onClose={() => {
          setDialogOpen(false);
          setEditOwner(null);
        }}
        onSaved={refetch}
        owner={editOwner}
      />

      <ConfirmDialog
        open={!!deleteOwner}
        onClose={() => setDeleteOwner(null)}
        onConfirm={handleDelete}
        title={isAr ? 'حذف مالك العقار' : 'Delete Property Owner'}
        description={isAr ? 'هل أنت متأكد من رغبتك في حذف هذا المالك؟ لا يمكن التراجع عن هذا الإجراء.' : 'Are you sure you want to delete this owner? This action cannot be undone.'}
        itemName={deleteOwner?.fullName}
      />

      {detailOwner && (
        <OwnerDetailSheet
          owner={detailOwner}
          onClose={() => setDetailOwner(null)}
          onEdit={(o) => {
            setDetailOwner(null);
            handleEdit(o);
          }}
          onDelete={(o) => {
            setDetailOwner(null);
            setDeleteOwner(o);
          }}
          lang={lang}
        />
      )}
    </div>
  );
}
