'use client';

import { useState, useCallback, useMemo } from 'react';
import {
  Building2, Plus, Search, LayoutGrid, List
} from 'lucide-react';
import { useApi } from '@/hooks/useApi';
import { readDirectory } from '@/lib/directory';
import { filterByDateRange } from '@/lib/exportUtils';
import { Pagination } from '@/components/ui/Pagination';
import type { DirectoryPage, PropertyCounts } from '@/types/api';
import { useDebounce } from '@/hooks/useDebounce';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/useToast';
import { api } from '@/lib/apiFetch';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { EmptyState } from '@/components/ui/EmptyState';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ImageViewer } from '@/components/ui/ImageViewer';
import { PropertyKPIs } from '@/components/properties/PropertyKPIs';
import { PropertyCard } from '@/components/properties/PropertyCard';
import { PropertyTableView } from '@/components/properties/PropertyTableView';
import { PropertyBuildingView } from '@/components/properties/PropertyBuildingView';
import { PropertyDialog } from '@/components/properties/PropertyDialog';
import { RegisterBuildingDialog } from '@/components/properties/RegisterBuildingDialog';
import { PropertyDetailSheet } from '@/components/properties/PropertyDetailSheet';
import { PropertyCardSkeleton } from '@/components/ui/Skeleton';
import { ExportActions } from '@/components/ui/ExportActions';
import type { ExportPeriodRange } from '@/components/ui/ExportPeriodModal';
import { exportToExcel, exportToPdfTable } from '@/lib/exportUtils';
import type { Property, Project, Owner, PropertyStatus } from '@/types';
import styles from './page.module.css';

type ViewMode = 'grid' | 'table' | 'building';

export default function PropertiesPage() {
  const { t, lang } = useLanguage();
  const isAr = lang === 'ar';
  const { toast } = useToast();

  const typeOptions = [
    { value: '', label: isAr ? 'جميع أنواع العقارات' : 'All Property Types' },
    { value: 'Apartment', label: isAr ? 'شقق سكنية' : 'Apartments' },
    { value: 'Villa', label: isAr ? 'فلل' : 'Villas' },
    { value: 'Shop', label: isAr ? 'محلات تجارية' : 'Commercial Shops' },
    { value: 'Office', label: isAr ? 'مكاتب' : 'Offices' },
    { value: 'Land', label: isAr ? 'أراضي / قطع' : 'Land / Plots' },
  ];

  const listingOptions = [
    { value: '', label: isAr ? 'جميع المعاملات' : 'All Listings' },
    { value: 'Rent', label: isAr ? 'للإيجار' : 'For Rent' },
    { value: 'Sale', label: isAr ? 'للبيع' : 'For Sale' },
  ];

  const sortOptions = [
    { value: 'newest', label: isAr ? 'الأحدث أولاً' : 'Newest First' },
    { value: 'price_desc', label: isAr ? 'السعر: من الأعلى للأقل' : 'Price: High to Low' },
    { value: 'price_asc', label: isAr ? 'السعر: من الأقل للأعلى' : 'Price: Low to High' },
    { value: 'area_desc', label: isAr ? 'المساحة: الأكبر أولاً' : 'Area: Largest First' },
    { value: 'name_asc', label: isAr ? 'الاسم: أ - ي' : 'Name: A to Z' },
  ];

  // View mode
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  const [page, setPage] = useState(1);
  const [preparingExport, setPreparingExport] = useState(false);
  const pageSize = 50;
  // Filters & Sorting
  const [search, updateSearch] = useState('');
  const setSearch = (value: string) => { setPage(1); updateSearch(value); };
  const [statusFilter, updateStatusFilter] = useState('');
  const setStatusFilter = (value: string) => { setPage(1); updateStatusFilter(value); };
  const [typeFilter, updateTypeFilter] = useState('');
  const setTypeFilter = (value: string) => { setPage(1); updateTypeFilter(value); };
  const [listingFilter, updateListingFilter] = useState('');
  const setListingFilter = (value: string) => { setPage(1); updateListingFilter(value); };
  const [projectFilter, updateProjectFilter] = useState('');
  const setProjectFilter = (value: string) => { setPage(1); updateProjectFilter(value); };
  const [sortBy, updateSortBy] = useState('newest');
  const setSortBy = (value: string) => { setPage(1); updateSortBy(value); };
  const debouncedSearch = useDebounce(search, 300);

  // Dialog State
  const [dialogOpen, setDialogOpen] = useState(false);
  const [bulkDialogOpen, setBulkDialogOpen] = useState(false);
  const [editProperty, setEditProperty] = useState<Property | null>(null);
  const [deleteProperty, setDeleteProperty] = useState<Property | null>(null);
  const [detailProperty, setDetailProperty] = useState<Property | null>(null);

  // Image Viewer State
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerImages, setViewerImages] = useState<string[]>([]);
  const [viewerIndex, setViewerIndex] = useState(0);
  const [viewerTitle, setViewerTitle] = useState('');

  // API Data
  const serverless = process.env.NEXT_PUBLIC_TELAL_SERVERLESS === 'true';
  const paged = serverless && viewMode !== 'building';
  const filterQuery = new URLSearchParams({ search: debouncedSearch, status: statusFilter, type: typeFilter, listingType: listingFilter, projectId: projectFilter, sort: sortBy });
  const directory = useApi<DirectoryPage<Property, PropertyCounts>>(paged
    ? '/properties/directory?' + filterQuery + '&page=' + page + '&page_size=' + pageSize
    : null);
  const legacy = useApi<Property[]>(paged ? null : '/properties');
  const { isLoading, error, refetch } = paged ? directory : legacy;
  const properties = paged ? directory.data?.items ?? null : legacy.data;
  const overview = paged ? directory.data?.overview : undefined;

  const { data: projects, refetch: refetchProjects } = useApi<Project[]>('/projects');
  const { data: owners, refetch: refetchOwners } = useApi<Owner[]>('/owners');

  // Project filter options
  const projectOptions = useMemo(() => {
    return [
      { value: '', label: 'All Projects' },
      ...(projects ?? []).map((p) => ({
        value: String(p.id),
        label: p.name,
      })),
    ];
  }, [projects]);

  // Status counts
  const statusCounts = useMemo(() => {
    if (overview) return overview;
    const all = properties ?? [];
    return {
      all: all.length,
      available: all.filter((p) => p.status === 'Available').length,
      rented: all.filter((p) => p.status === 'Rented').length,
      sold: all.filter((p) => p.status === 'Sold').length,
    };
  }, [properties, overview]);

  // Filter & Sort
  const filtered = useMemo(() => {
    if (paged) return properties ?? [];
    let list = (properties ?? []).filter((p) => {
      // Search
      if (debouncedSearch) {
        const q = debouncedSearch.toLowerCase();
        const matchName = p.name.toLowerCase().includes(q);
        const matchCode = p.code.toLowerCase().includes(q);
        const matchUnit = (p.unitNumber ?? '').toLowerCase().includes(q);
        const matchProj = (p.projectName ?? '').toLowerCase().includes(q);
        const matchOwner = (p.ownerName ?? '').toLowerCase().includes(q);
        if (!matchName && !matchCode && !matchUnit && !matchProj && !matchOwner) {
          return false;
        }
      }
      // Status
      if (statusFilter && p.status !== statusFilter) {
        return false;
      }
      // Type
      if (typeFilter && p.type !== typeFilter) {
        return false;
      }
      // Listing Type
      if (listingFilter && p.listingType !== listingFilter) {
        return false;
      }
      // Project
      if (projectFilter && String(p.projectId) !== projectFilter) {
        return false;
      }
      return true;
    });

    // Sorting
    list = [...list].sort((a, b) => {
      if (sortBy === 'price_desc') {
        return (b.price || 0) - (a.price || 0);
      }
      if (sortBy === 'price_asc') {
        return (a.price || 0) - (b.price || 0);
      }
      if (sortBy === 'area_desc') {
        return (b.areaSqm || 0) - (a.areaSqm || 0);
      }
      if (sortBy === 'name_asc') {
        return a.name.localeCompare(b.name);
      }
      // Default: newest
      return (b.id || 0) - (a.id || 0);
    });

    return list;
  }, [
    paged,
    properties,
    debouncedSearch,
    statusFilter,
    typeFilter,
    listingFilter,
    projectFilter,
    sortBy,
  ]);

  // Handlers
  const handleEdit = useCallback((p: Property) => {
    setEditProperty(p);
    setDialogOpen(true);
  }, []);

  const handleDelete = useCallback(async () => {
    if (!deleteProperty) return;
    try {
      await api.delete(`/properties/${deleteProperty.id}`);
      toast({ type: 'success', message: isAr ? 'تم حذف العقار بنجاح' : 'Property deleted successfully' });
      setDeleteProperty(null);
      refetch();
    } catch {
      toast({ type: 'error', message: isAr ? 'فشل حذف العقار' : 'Failed to delete property' });
    }
  }, [deleteProperty, toast, isAr, refetch]);

  const handleStatusChange = useCallback(
    async (p: Property, newStatus: PropertyStatus) => {
      try {
        await api.patch(`/properties/${p.id}/status`, { status: newStatus });
        toast({
          type: 'success',
          message: isAr ? `تم تغيير حالة العقار إلى ${newStatus}` : `Property status updated to ${newStatus}`,
        });
        refetch();
      } catch {
        toast({ type: 'error', message: isAr ? 'فشل تحديث حالة العقار' : 'Failed to update property status' });
      }
    },
    [toast, isAr, refetch]
  );

  const handleOpenImages = useCallback(
    (images: string[], index = 0, title = '') => {
      setViewerImages(images);
      setViewerIndex(index);
      setViewerTitle(title);
      setViewerOpen(true);
    },
    []
  );

  // Export to Excel & PDF
  async function exportRecords(format: 'excel' | 'pdf', items?: Property[], period?: ExportPeriodRange) {
    const action = format === 'excel' ? handleExportExcel : handleExportPdf;
    if (!paged) { action(items, period); return; }
    if (preparingExport) return;
    setPreparingExport(true);
    try {
      const rows = await readDirectory<Property>('/properties/directory', filterQuery);
      await action(filterByDateRange(rows, (item) => item.createdAt, period?.startDate, period?.endDate), period);
    } catch {
      toast({ type: 'error', message: isAr ? 'تعذّر تجهيز السجلات للتصدير' : 'Could not prepare the records. Try exporting again.' });
    } finally {
      setPreparingExport(false);
    }
  }

  const handleExportExcel = (itemsToExport: Property[] = filtered, period?: ExportPeriodRange) => {
    if (!itemsToExport.length) {
      toast({ type: 'error', message: isAr ? 'لا توجد عقارات لتصديرها' : 'No properties to export' });
      return;
    }

    const pLabel = period?.periodLabel || (isAr ? 'جميع الفترات' : 'All Time');

    exportToExcel({
      fileName: `Telal_Properties_${new Date().toISOString().split('T')[0]}`,
      sheetName: isAr ? 'العقارات والوحدات' : 'Properties',
      periodLabel: pLabel,
      columns: [
        { header: isAr ? 'الرمز' : 'Code', key: 'code' },
        { header: isAr ? 'اسم الوحدة / العقار' : 'Name', key: 'name' },
        { header: isAr ? 'النوع' : 'Type', key: 'type' },
        { header: isAr ? 'نوع العرض' : 'Listing', key: 'listingType' },
        { header: isAr ? 'الحالة' : 'Status', key: 'status' },
        { header: isAr ? 'السعر / الإيجار (ر.ع)' : 'Price (OMR)', render: (p) => Number(p.price || 0).toFixed(3) },
        { header: isAr ? 'المساحة (م²)' : 'Area (sqm)', key: 'areaSqm' },
        { header: isAr ? 'الغرف' : 'Bedrooms', key: 'bedrooms' },
        { header: isAr ? 'دورات المياه' : 'Bathrooms', key: 'bathrooms' },
        { header: isAr ? 'الطابق' : 'Floor', key: 'floor' },
        { header: isAr ? 'رقم الوحدة' : 'Unit Number', key: 'unitNumber' },
        { header: isAr ? 'المشروع / المبنى' : 'Project', key: 'projectName' },
        { header: isAr ? 'المنطقة' : 'District', key: 'areaName' },
      ],
      data: itemsToExport,
    });

    toast({ type: 'success', message: isAr ? 'تم تصدير العقارات إلى Excel' : 'Properties exported to Excel' });
  };

  const handleExportPdf = (itemsToExport: Property[] = filtered, period?: ExportPeriodRange) => {
    if (!itemsToExport.length) {
      toast({ type: 'error', message: isAr ? 'لا توجد عقارات لتصديرها' : 'No properties to export' });
      return;
    }

    const pLabel = period?.periodLabel || (isAr ? 'جميع الفترات' : 'All Time');
    const totalVal = itemsToExport.reduce((acc, p) => acc + (p.price || 0), 0);
    const rentedCount = itemsToExport.filter((p) => p.status === 'Rented').length;
    const availableCount = itemsToExport.filter((p) => p.status === 'Available').length;

    exportToPdfTable({
      title: isAr ? 'سجل العقارات والوحدات السكنية والتجارية' : 'Properties & Real Estate Units Catalog',
      subtitle: isAr ? `إجمالي العقارات: ${itemsToExport.length}` : `Total Properties: ${itemsToExport.length}`,
      periodLabel: pLabel,
      isArabic: isAr,
      kpis: [
        { label: isAr ? 'إجمالي الوحدات' : 'Total Units', value: itemsToExport.length },
        { label: isAr ? 'الوحدات المتاحة' : 'Available', value: availableCount, color: '#22c55e' },
        { label: isAr ? 'الوحدات المؤجرة' : 'Rented', value: rentedCount, color: '#3b82f6' },
        { label: isAr ? 'القيمة الإجمالية' : 'Total Value', value: `OMR ${totalVal.toFixed(3)}`, color: '#cea26e' },
      ],
      columns: [
        isAr ? 'الرمز' : 'Code',
        isAr ? 'اسم الوحدة' : 'Property / Unit',
        isAr ? 'النوع' : 'Type',
        isAr ? 'الحالة' : 'Status',
        isAr ? 'المشروع' : 'Project',
        isAr ? 'رقم الوحدة' : 'Unit #',
        isAr ? 'السعر (ر.ع)' : 'Price (OMR)',
      ],
      rows: itemsToExport.map((p) => [
        p.code || '—',
        p.name || '—',
        p.type || '—',
        p.status || '—',
        p.projectName || '—',
        p.unitNumber || '—',
        Number(p.price || 0).toFixed(3),
      ]),
      fileName: `Properties_Catalog_${new Date().toISOString().split('T')[0]}`,
    });
  };

  return (
    <div className={styles.page}>
      {/* ── Page Header ── */}
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <h1 className="text-display">{isAr ? 'إدارة العقارات والوحدات' : 'Properties'}</h1>
          {properties && (
            <span className={styles.count}>{statusCounts.all}</span>
          )}
        </div>

        <div className={styles.headerActions}>
          <ExportActions
            items={filtered}
            dateExtractor={(p) => p.createdAt}
            serverFiltered={paged}
            disabled={preparingExport || isLoading || Boolean(error)}
            onExportExcel={(items, period) => void exportRecords('excel', items, period)}
            onExportPdf={(items, period) => void exportRecords('pdf', items, period)}
            modalTitle={isAr ? 'تحديد فترة تصدير دليل العقارات' : 'Select Properties Export Time Period'}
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
            id="new-property-btn"
            onClick={() => {
              setEditProperty(null);
              setDialogOpen(true);
            }}
          >
            <Plus size={16} />
            {isAr ? 'إضافة عقار' : 'Add Property'}
          </Button>
        </div>
      </div>

      {/* ── Executive Property KPIs Ribbon ── */}
      <PropertyKPIs
        properties={properties ?? []}
        overview={overview}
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
              placeholder={isAr ? 'ابحث بالعقار، الوحدة، المشروع، المبنى...' : 'Search properties, units, projects...'}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={styles.searchInput}
            />
          </div>

          {/* Filter Dropdowns & View Switcher */}
          <div className={styles.filterControls}>
            {/* Property Type Dropdown */}
            <div className={styles.selectWrap}>
              <Select
                value={typeFilter}
                onChange={setTypeFilter}
                options={typeOptions}
                placeholder={isAr ? 'جميع الأنواع' : 'All Types'}
              />
            </div>

            {/* Listing Type Dropdown */}
            <div className={styles.selectWrap}>
              <Select
                value={listingFilter}
                onChange={setListingFilter}
                options={listingOptions}
                placeholder={isAr ? 'جميع المعاملات' : 'All Listings'}
              />
            </div>

            {/* Project Filter */}
            {projectOptions.length > 2 && (
              <div className={styles.selectWrap}>
                <Select
                  value={projectFilter}
                  onChange={setProjectFilter}
                  options={projectOptions}
                  placeholder={isAr ? 'جميع المشاريع' : 'All Projects'}
                />
              </div>
            )}

            {/* Sort Dropdown */}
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
                title={isAr ? 'عرض البطاقات' : 'Grid Cards View'}
                aria-label="Grid View"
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

              <button
                type="button"
                className={`${styles.viewBtn} ${
                  viewMode === 'building' ? styles.viewBtnActive : ''
                }`}
                onClick={() => setViewMode('building')}
                title={isAr ? 'عرض مصفوفة المباني' : 'Building / Project Grouped Matrix View'}
                aria-label="Building Matrix View"
              >
                <Building2 size={15} />
                <span>{isAr ? 'المبنى' : 'Building'}</span>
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
              <span>{isAr ? 'جميع العقارات' : 'All Properties'}</span>
              <span className={styles.chipBadge}>{statusCounts.all}</span>
            </button>
            <button
              type="button"
              className={`${styles.chip} ${
                statusFilter === 'Available' ? styles.chipActive : ''
              }`}
              onClick={() => setStatusFilter('Available')}
            >
              <span>{isAr ? 'متاح' : 'Available'}</span>
              <span className={styles.chipBadge}>{statusCounts.available}</span>
            </button>
            <button
              type="button"
              className={`${styles.chip} ${
                statusFilter === 'Rented' ? styles.chipActive : ''
              }`}
              onClick={() => setStatusFilter('Rented')}
            >
              <span>{isAr ? 'مؤجر' : 'Rented'}</span>
              <span className={styles.chipBadge}>{statusCounts.rented}</span>
            </button>
            <button
              type="button"
              className={`${styles.chip} ${
                statusFilter === 'Sold' ? styles.chipActive : ''
              }`}
              onClick={() => setStatusFilter('Sold')}
            >
              <span>{isAr ? 'مباع' : 'Sold'}</span>
              <span className={styles.chipBadge}>{statusCounts.sold}</span>
            </button>
          </div>

          {(search || statusFilter || typeFilter || listingFilter || projectFilter) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearch('');
                setStatusFilter('');
                setTypeFilter('');
                setListingFilter('');
                setProjectFilter('');
                setSortBy('newest');
              }}
            >
              {isAr ? 'إعادة تعيين الفلاتر' : 'Reset Filters'}
            </Button>
          )}
        </div>
      </div>

      {/* ── Content (Grid | Table | Building Matrix) ── */}
      {isLoading ? (
        <div className={styles.grid}>
          {[...Array(6)].map((_, i) => (
            <PropertyCardSkeleton key={i} />
          ))}
        </div>
      ) : error ? (
        <div className={styles.errorState}>
          <p className="text-body text-danger">{isAr ? 'فشل تحميل قائمة العقارات' : 'Failed to load properties'}</p>
          <Button variant="outline" size="sm" onClick={refetch}>
            {t('common.retry')}
          </Button>
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Building2}
          title={
            search || statusFilter || typeFilter || listingFilter || projectFilter
              ? (isAr ? 'لا توجد عقارات مطابقة للبحث' : 'No matching properties found')
              : (isAr ? 'لا توجد عقارات مسجلة حتى الآن' : 'No properties registered yet')
          }
          description={
            !search && !statusFilter && !typeFilter && !listingFilter && !projectFilter
              ? (isAr ? 'أضف أول وحدة عقارية أو قم بتسجيل وحدات مبنى كامل.' : 'Add your first property unit or bulk register units in a building project.')
              : undefined
          }
          action={
            !search && !statusFilter && !typeFilter && !listingFilter && !projectFilter
              ? {
                  label: isAr ? 'إضافة عقار' : 'Add Property',
                  onClick: () => {
                    setEditProperty(null);
                    setDialogOpen(true);
                  },
                }
              : undefined
          }
        />
      ) : viewMode === 'grid' ? (
        /* 1. Grid Cards View */
        <div className={styles.grid}>
          {filtered.map((prop) => (
            <PropertyCard
              key={prop.id}
              property={prop}
              lang={lang}
              onEdit={handleEdit}
              onDelete={(p) => setDeleteProperty(p)}
              onViewDetails={(p) => setDetailProperty(p)}
              onStatusChange={handleStatusChange}
              onOpenImages={handleOpenImages}
            />
          ))}
        </div>
      ) : viewMode === 'table' ? (
        /* 2. Table Sheet View */
        <PropertyTableView
          properties={filtered}
          lang={lang}
          onEdit={handleEdit}
          onDelete={(p) => setDeleteProperty(p)}
          onViewDetails={(p) => setDetailProperty(p)}
          onOpenImages={handleOpenImages}
        />
      ) : (
        /* 3. Building / Project Matrix View */
        <PropertyBuildingView
          properties={filtered}
          lang={lang}
          onViewDetails={(p) => setDetailProperty(p)}
        />
      )}

      {paged && <Pagination page={page} total={directory.data?.total ?? 0} pageSize={pageSize} loading={isLoading} onChange={setPage} />}

      {/* Dialogs */}
      <PropertyDialog
        open={dialogOpen}
        onClose={() => {
          setDialogOpen(false);
          setEditProperty(null);
        }}
        onSaved={() => {
          refetch();
          refetchProjects();
          refetchOwners();
        }}
        property={editProperty}
        projects={projects ?? []}
        owners={owners ?? []}
      />

      <RegisterBuildingDialog
        open={bulkDialogOpen}
        onClose={() => setBulkDialogOpen(false)}
        onSaved={() => {
          refetch();
          refetchProjects();
          refetchOwners();
        }}
        projects={projects ?? []}
        owners={owners ?? []}
      />

      <ConfirmDialog
        open={!!deleteProperty}
        onClose={() => setDeleteProperty(null)}
        onConfirm={handleDelete}
        title={isAr ? 'حذف العقار' : 'Delete Property'}
        description={isAr ? 'هل أنت متأكد من رغبتك في حذف هذا العقار؟ لا يمكن التراجع عن هذا الإجراء.' : 'Are you sure you want to delete this property? This action cannot be undone.'}
        itemName={deleteProperty?.name}
      />

      {detailProperty && (
        <PropertyDetailSheet
          property={detailProperty}
          onClose={() => setDetailProperty(null)}
          onEdit={(p) => {
            setDetailProperty(null);
            handleEdit(p);
          }}
          onStatusChange={handleStatusChange}
          lang={lang}
        />
      )}

      {/* Lightbox Image Viewer */}
      <ImageViewer
        open={viewerOpen}
        onClose={() => setViewerOpen(false)}
        images={viewerImages}
        initialIndex={viewerIndex}
        title={viewerTitle}
      />
    </div>
  );
}
