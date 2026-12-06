'use client';

import { useState, useCallback, useMemo } from 'react';
import {
  FolderKanban, Plus, Search, LayoutGrid, List,
  Calendar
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
import { ProjectCard } from '@/components/projects/ProjectCard';
import { ProjectDialog } from '@/components/projects/ProjectDialog';
import { ProjectDetailSheet } from '@/components/projects/ProjectDetailSheet';
import { ProgressUpdateDialog } from '@/components/projects/ProgressUpdateDialog';
import { ProjectKPIs } from '@/components/projects/ProjectKPIs';
import { ProjectTableView } from '@/components/projects/ProjectTableView';
import { ProjectTimelineView } from '@/components/projects/ProjectTimelineView';
import { PropertyCardSkeleton } from '@/components/ui/Skeleton';
import { ExportActions } from '@/components/ui/ExportActions';
import type { ExportPeriodRange } from '@/components/ui/ExportPeriodModal';
import { exportToExcel, exportToPdfTable } from '@/lib/exportUtils';
import type { Project, Owner } from '@/types';
import styles from './page.module.css';

type ViewMode = 'grid' | 'table' | 'timeline';

export default function ProjectsPage() {
  const { t, lang } = useLanguage();
  const isAr = lang === 'ar';
  const { toast } = useToast();

  const sortOptions = [
    { value: 'newest', label: isAr ? 'الأحدث أولاً' : 'Newest First' },
    { value: 'budget_desc', label: isAr ? 'الميزانية: من الأعلى للأقل' : 'Budget: High to Low' },
    { value: 'budget_asc', label: isAr ? 'الميزانية: من الأقل للأعلى' : 'Budget: Low to High' },
    { value: 'progress_desc', label: isAr ? 'نسبة الإنجاز: من الأعلى للأقل' : 'Progress: High to Low' },
    { value: 'progress_asc', label: isAr ? 'نسبة الإنجاز: من الأقل للأعلى' : 'Progress: Low to High' },
    { value: 'deadline', label: isAr ? 'تاريخ الانتهاء' : 'Completion Date' },
    { value: 'name_asc', label: isAr ? 'الاسم: أ - ي' : 'Name: A to Z' },
  ];

  // View mode
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  // Filters & Sorting
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const debouncedSearch = useDebounce(search, 300);

  // Dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editProject, setEditProject] = useState<Project | null>(null);
  const [deleteProject, setDeleteProject] = useState<Project | null>(null);
  const [detailProject, setDetailProject] = useState<Project | null>(null);
  const [progressProject, setProgressProject] = useState<Project | null>(null);

  // API
  const {
    data: projects,
    isLoading,
    error,
    refetch,
  } = useApi<Project[]>('/projects');

  const { data: owners } = useApi<Owner[]>('/owners');

  // Dynamically extract unique cities from projects
  const cityOptions = useMemo(() => {
    const set = new Set<string>();
    for (const p of projects ?? []) {
      if (p.cityLocation) set.add(p.cityLocation.trim());
    }
    return [
      { value: '', label: isAr ? 'جميع المواقع' : 'All Locations' },
      ...Array.from(set).map((city) => ({ value: city, label: city })),
    ];
  }, [projects, isAr]);

  // Status counts
  const statusCounts = useMemo(() => {
    const all = projects ?? [];
    return {
      all: all.length,
      planning: all.filter((p) => p.status === 'Planning').length,
      inProgress: all.filter((p) => p.status === 'In Progress').length,
      completed: all.filter((p) => p.status === 'Completed').length,
    };
  }, [projects]);

  // Filter & Sort projects
  const filtered = useMemo(() => {
    const list = (projects ?? []).filter((p) => {
      // Search
      if (debouncedSearch) {
        const q = debouncedSearch.toLowerCase();
        const matchName = p.name.toLowerCase().includes(q);
        const matchCode = p.code.toLowerCase().includes(q);
        const matchCity = (p.cityLocation ?? '').toLowerCase().includes(q);
        const matchDistrict = (p.district ?? '').toLowerCase().includes(q);
        const matchBuilding = (p.buildingName ?? '').toLowerCase().includes(q);
        if (!matchName && !matchCode && !matchCity && !matchDistrict && !matchBuilding) {
          return false;
        }
      }
      // Status
      if (statusFilter && p.status !== statusFilter) {
        return false;
      }
      // City
      if (cityFilter && (p.cityLocation ?? '').trim() !== cityFilter) {
        return false;
      }
      return true;
    });

    // Sorting
    return list.sort((a, b) => {
      if (sortBy === 'newest') return (b.id ?? 0) - (a.id ?? 0);
      if (sortBy === 'budget_desc') return (b.budget ?? 0) - (a.budget ?? 0);
      if (sortBy === 'budget_asc') return (a.budget ?? 0) - (b.budget ?? 0);
      if (sortBy === 'progress_desc') return (b.progressPercent ?? 0) - (a.progressPercent ?? 0);
      if (sortBy === 'progress_asc') return (a.progressPercent ?? 0) - (b.progressPercent ?? 0);
      if (sortBy === 'deadline') {
        return new Date(a.endDate || '9999').getTime() - new Date(b.endDate || '9999').getTime();
      }
      if (sortBy === 'name_asc') return (a.name || '').localeCompare(b.name || '');
      return 0;
    });
  }, [projects, debouncedSearch, statusFilter, cityFilter, sortBy]);

  const handleEdit = useCallback((p: Project) => {
    setEditProject(p);
    setDialogOpen(true);
  }, []);

  const handleDelete = useCallback(async () => {
    if (!deleteProject) return;
    try {
      await api.delete(`/projects/${deleteProject.id}`);
      toast({ type: 'success', message: isAr ? 'تم حذف المشروع بنجاح' : 'Project deleted successfully' });
      setDeleteProject(null);
      refetch();
    } catch {
      toast({ type: 'error', message: isAr ? 'فشل حذف المشروع' : 'Failed to delete project' });
    }
  }, [deleteProject, toast, isAr, refetch]);

  const handleSaved = useCallback(() => {
    refetch();
    setEditProject(null);
  }, [refetch]);

  const handleCloseDialog = useCallback(() => {
    setDialogOpen(false);
    setEditProject(null);
  }, []);

  // Export to Excel & PDF
  const handleExportExcel = (itemsToExport: Project[] = filtered, period?: ExportPeriodRange) => {
    if (!itemsToExport.length) {
      toast({ type: 'error', message: isAr ? 'لا توجد مشاريع لتصديرها' : 'No projects to export' });
      return;
    }

    const pLabel = period?.periodLabel || (isAr ? 'جميع الفترات' : 'All Time');

    exportToExcel({
      fileName: `Telal_Projects_${new Date().toISOString().split('T')[0]}`,
      sheetName: isAr ? 'المشاريع' : 'Projects',
      periodLabel: pLabel,
      columns: [
        { header: isAr ? 'الرمز' : 'Code', key: 'code' },
        { header: isAr ? 'اسم المشروع' : 'Name', key: 'name' },
        { header: isAr ? 'الحالة' : 'Status', key: 'status' },
        { header: isAr ? 'نسبة الإنجاز %' : 'Progress %', key: 'progressPercent' },
        { header: isAr ? 'الميزانية (ر.ع)' : 'Budget (OMR)', render: (p) => Number(p.budget || 0).toFixed(3) },
        { header: isAr ? 'عدد الوحدات' : 'Total Units', key: 'totalUnits' },
        { header: isAr ? 'الموقع' : 'Location', key: 'cityLocation' },
        { header: isAr ? 'الحي / المنطقة' : 'District', key: 'district' },
        { header: isAr ? 'المبنى' : 'Building Name', key: 'buildingName' },
        { header: isAr ? 'تاريخ البدء' : 'Start Date', key: 'startDate' },
        { header: isAr ? 'تاريخ التسليم' : 'End Date', key: 'endDate' },
      ],
      data: itemsToExport,
    });

    toast({ type: 'success', message: isAr ? 'تم تصدير المشاريع إلى Excel' : 'Projects exported to Excel' });
  };

  const handleExportPdf = (itemsToExport: Project[] = filtered, period?: ExportPeriodRange) => {
    if (!itemsToExport.length) {
      toast({ type: 'error', message: isAr ? 'لا توجد مشاريع لتصديرها' : 'No projects to export' });
      return;
    }

    const pLabel = period?.periodLabel || (isAr ? 'جميع الفترات' : 'All Time');
    const totalBudget = itemsToExport.reduce((acc, p) => acc + (p.budget || 0), 0);
    const totalUnits = itemsToExport.reduce((acc, p) => acc + (p.totalUnits || 0), 0);

    exportToPdfTable({
      title: isAr ? 'سجل محفظة المشاريع التطويرية' : 'Real Estate Development Projects Portfolio',
      subtitle: isAr ? `إجمالي المشاريع: ${itemsToExport.length}` : `Total Projects: ${itemsToExport.length}`,
      periodLabel: pLabel,
      isArabic: isAr,
      kpis: [
        { label: isAr ? 'إجمالي المشاريع' : 'Total Projects', value: itemsToExport.length },
        { label: isAr ? 'إجمالي الوحدات' : 'Total Units', value: totalUnits, color: '#3b82f6' },
        { label: isAr ? 'الميزانية الإجمالية' : 'Total Budget', value: `OMR ${totalBudget.toFixed(3)}`, color: '#cea26e' },
      ],
      columns: [
        isAr ? 'الرمز' : 'Code',
        isAr ? 'المشروع' : 'Project Name',
        isAr ? 'الحالة' : 'Status',
        isAr ? 'الإنجاز' : 'Progress',
        isAr ? 'الوحدات' : 'Units',
        isAr ? 'الموقع' : 'Location',
        isAr ? 'الميزانية (ر.ع)' : 'Budget (OMR)',
      ],
      rows: itemsToExport.map((p) => [
        p.code || '—',
        p.name || '—',
        p.status || '—',
        `${p.progressPercent || 0}%`,
        p.totalUnits || 0,
        p.cityLocation || p.district || '—',
        Number(p.budget || 0).toFixed(3),
      ]),
      fileName: `Projects_Portfolio_${new Date().toISOString().split('T')[0]}`,
    });
  };

  return (
    <div className={styles.page}>
      {/* ── Page Header ── */}
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <h1 className="text-display">{isAr ? 'إدارة المشاريع التطويرية' : t('projects.title')}</h1>
          {projects && <span className={styles.count}>{projects.length}</span>}
        </div>
        <div className={styles.headerActions}>
          <ExportActions
            items={filtered}
            dateExtractor={(p) => p.createdAt || p.startDate}
            onExportExcel={handleExportExcel}
            onExportPdf={handleExportPdf}
            modalTitle={isAr ? 'تحديد فترة تصدير المشاريع' : 'Select Projects Export Time Period'}
          />
          <Button
            id="new-project-btn"
            onClick={() => {
              setEditProject(null);
              setDialogOpen(true);
            }}
          >
            <Plus size={16} />
            {isAr ? 'مشروع جديد' : t('projects.add')}
          </Button>
        </div>
      </div>

      {/* ── Executive Portfolio KPIs Ribbon ── */}
      <ProjectKPIs
        projects={projects ?? []}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
      />

      {/* ── Toolbar: Search, Filters, View Modes ── */}
      <div className={styles.toolbar}>
        <div className={styles.toolbarTop}>
          {/* Search */}
          <div className={styles.searchWrap}>
            <Search size={15} className={styles.searchIcon} />
            <input
              type="text"
              placeholder={isAr ? 'ابحث باسم المشروع، الكود، الموقع...' : t('projects.search')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={styles.searchInput}
            />
          </div>

          {/* Filter Dropdowns & View Switcher */}
          <div className={styles.filterControls}>
            {/* City Dropdown */}
            {cityOptions.length > 2 && (
              <div className={styles.selectWrap}>
                <Select
                  value={cityFilter}
                  onChange={setCityFilter}
                  options={cityOptions}
                  placeholder={isAr ? 'جميع المواقع' : 'All Locations'}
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
                title={isAr ? 'عرض البطاقات' : 'Grid Card View'}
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
                  viewMode === 'timeline' ? styles.viewBtnActive : ''
                }`}
                onClick={() => setViewMode('timeline')}
                title={isAr ? 'عرض الجدول الزمني' : 'Timeline & Schedule View'}
                aria-label="Timeline View"
              >
                <Calendar size={15} />
                <span>{isAr ? 'المخطط الزمني' : 'Timeline'}</span>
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
              <span>{isAr ? 'جميع المشاريع' : 'All Projects'}</span>
              <span className={styles.chipBadge}>{statusCounts.all}</span>
            </button>
            <button
              type="button"
              className={`${styles.chip} ${
                statusFilter === 'Planning' ? styles.chipActive : ''
              }`}
              onClick={() => setStatusFilter('Planning')}
            >
              <span>{isAr ? 'قيد التخطيط' : 'Planning'}</span>
              <span className={styles.chipBadge}>{statusCounts.planning}</span>
            </button>
            <button
              type="button"
              className={`${styles.chip} ${
                statusFilter === 'In Progress' ? styles.chipActive : ''
              }`}
              onClick={() => setStatusFilter('In Progress')}
            >
              <span>{isAr ? 'قيد التنفيذ' : 'In Progress'}</span>
              <span className={styles.chipBadge}>{statusCounts.inProgress}</span>
            </button>
            <button
              type="button"
              className={`${styles.chip} ${
                statusFilter === 'Completed' ? styles.chipActive : ''
              }`}
              onClick={() => setStatusFilter('Completed')}
            >
              <span>{isAr ? 'مكتمل' : 'Completed'}</span>
              <span className={styles.chipBadge}>{statusCounts.completed}</span>
            </button>
          </div>

          {(search || statusFilter || cityFilter) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearch('');
                setStatusFilter('');
                setCityFilter('');
                setSortBy('newest');
              }}
            >
              {isAr ? 'إعادة تعيين الفلاتر' : 'Reset Filters'}
            </Button>
          )}
        </div>
      </div>

      {/* ── Content (Grid | Table | Timeline) ── */}
      {isLoading ? (
        <div className={styles.grid}>
          {[...Array(6)].map((_, i) => (
            <PropertyCardSkeleton key={i} />
          ))}
        </div>
      ) : error ? (
        <div className={styles.errorState}>
          <p className="text-body text-danger">{isAr ? 'فشل تحميل المشاريع' : 'Failed to load projects'}</p>
          <Button variant="outline" size="sm" onClick={refetch}>
            {isAr ? 'إعادة المحاولة' : t('common.retry')}
          </Button>
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title={
            search || statusFilter || cityFilter
              ? t('common.noResults')
              : t('projects.noProjects')
          }
          description={
            !search && !statusFilter && !cityFilter
              ? t('projects.noProjectsDesc')
              : undefined
          }
          action={
            !search && !statusFilter && !cityFilter
              ? { label: t('projects.add'), onClick: () => setDialogOpen(true) }
              : undefined
          }
        />
      ) : viewMode === 'grid' ? (
        /* 1. Grid Cards View */
        <div className={styles.grid}>
          {filtered.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              lang={lang}
              onEdit={handleEdit}
              onDelete={(p) => setDeleteProject(p)}
              onAddProgress={(p) => setProgressProject(p)}
              onViewDetails={(p) => setDetailProject(p)}
            />
          ))}
        </div>
      ) : viewMode === 'table' ? (
        /* 2. Table Sheet View */
        <ProjectTableView
          projects={filtered}
          lang={lang}
          onEdit={handleEdit}
          onDelete={(p) => setDeleteProject(p)}
          onAddProgress={(p) => setProgressProject(p)}
          onViewDetails={(p) => setDetailProject(p)}
        />
      ) : (
        /* 3. Timeline / Schedule View */
        <ProjectTimelineView
          projects={filtered}
          lang={lang}
          onEdit={handleEdit}
          onAddProgress={(p) => setProgressProject(p)}
          onViewDetails={(p) => setDetailProject(p)}
        />
      )}

      {/* ── Dialogs ── */}
      <ProjectDialog
        open={dialogOpen}
        onClose={handleCloseDialog}
        onSaved={handleSaved}
        project={editProject}
        owners={owners ?? []}
      />

      <ConfirmDialog
        open={!!deleteProject}
        onClose={() => setDeleteProject(null)}
        onConfirm={handleDelete}
        title={t('projects.delete')}
        description={t('projects.deleteConfirm')}
        itemName={deleteProject?.name}
      />

      <ProgressUpdateDialog
        open={!!progressProject}
        onClose={() => setProgressProject(null)}
        onSaved={refetch}
        project={progressProject}
      />

      {detailProject && (
        <ProjectDetailSheet
          project={detailProject}
          onClose={() => setDetailProject(null)}
          onEdit={(p) => {
            setDetailProject(null);
            handleEdit(p);
          }}
          onAddProgress={(p) => {
            setProgressProject(p);
          }}
          lang={lang}
        />
      )}
    </div>
  );
}
