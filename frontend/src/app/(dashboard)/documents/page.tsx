'use client';

import { useState, useCallback, useRef, useMemo } from 'react';
import {
  Plus, Search, Download, Trash2,
  FileText, Folder, Upload, X,
  FileSpreadsheet, Image as ImageIcon, File, Layers,
  ChevronRight, ArrowLeft, Eye, LayoutGrid, List,
  Building2
} from 'lucide-react';
import { useApi } from '@/hooks/useApi';
import { useDebounce } from '@/hooks/useDebounce';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/useToast';
import { api, apiUpload } from '@/lib/apiFetch';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { SearchableDropdown, type DropdownOption } from '@/components/ui/SearchableDropdown';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ImageViewer } from '@/components/ui/ImageViewer';
import { DocumentKPIs } from '@/components/documents/DocumentKPIs';
import { formatFileSize, formatDate } from '@/lib/formatters';
import { buildImageUrl } from '@/lib/utils';
import type { Document, Project } from '@/types';
import styles from './page.module.css';

type ViewMode = 'grid' | 'table';

interface ProjectFolderSummary {
  projectId: number;
  projectName: string;
  docCount: number;
}

const DOCUMENT_SLOTS_EN = [
  'Property Ownership',
  'Site Sketch (Croquis)',
  'Building Permit',
  'Plans / Drawings',
  "Owner's ID Card",
  'Certificate of Completion',
  'Municipality Approval',
  'General Document',
];

const DOCUMENT_SLOTS_AR = [
  'سند ملكية العقار',
  'الرسم المساحي (الكروكي)',
  'إباحة / ترخيص البناء',
  'المخططات والرسومات الهندسية',
  'البطاقة المدنية للمالك',
  'شهادة إتمام البناء',
  'موافقة البلدية',
  'مستند عام',
];

function getCategoryOptions(isAr: boolean) {
  return [
    { value: '', label: isAr ? 'جميع الفئات' : 'All Categories' },
    { value: 'Project Documents', label: isAr ? 'مستندات المشروع' : 'Project Document' },
    { value: 'Legal', label: isAr ? 'مستندات قانونية' : 'Legal' },
    { value: 'Rental Agreement', label: isAr ? 'عقد إيجار' : 'Rental Agreement' },
    { value: 'Sale Contract', label: isAr ? 'عقد بيع' : 'Sale Contract' },
    { value: 'Invoice', label: isAr ? 'فاتورة' : 'Invoice' },
    { value: 'Receipt', label: isAr ? 'سند قبض' : 'Receipt' },
    { value: 'ID Document', label: isAr ? 'إثبات هوية' : 'ID Document' },
    { value: 'Property Deed', label: isAr ? 'صك / ملكية عقار' : 'Property Deed' },
    { value: 'Insurance', label: isAr ? 'تأمين' : 'Insurance' },
    { value: 'General', label: isAr ? 'عام / أخرى' : 'General / Other' },
  ];
}

function getSortOptions(isAr: boolean) {
  return [
    { value: 'newest', label: isAr ? 'الأحدث أولاً' : 'Newest First' },
    { value: 'name_asc', label: isAr ? 'الاسم: أ إلى ي' : 'Name: A to Z' },
    { value: 'size_desc', label: isAr ? 'الحجم: الأكبر أولاً' : 'Size: Largest First' },
  ];
}

type FileKind = 'image' | 'pdf' | 'spreadsheet' | 'word' | 'archive' | 'other';

interface FileTypeInfo {
  kind: FileKind;
  extension: string;
  badgeLabel: string;
  badgeClass: string;
  thumbClass: string;
  icon: React.ReactNode;
}

function getFileTypeInfo(doc: Document): FileTypeInfo {
  const mime = (doc.mimeType || '').toLowerCase();
  const extFromName = doc.name.split('.').pop()?.toLowerCase() || '';
  const extFromPath = doc.filePath?.split('.').pop()?.toLowerCase() || '';
  const ext = (extFromPath || extFromName || 'doc').toUpperCase();

  // 1. Images
  if (
    mime.startsWith('image/') ||
    ['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg', 'heic', 'heif'].includes(extFromPath) ||
    ['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg', 'heic', 'heif'].includes(extFromName)
  ) {
    return {
      kind: 'image',
      extension: ext === 'JPEG' ? 'JPG' : (ext || 'IMG'),
      badgeLabel: ext === 'JPEG' ? 'JPG' : (ext || 'IMG'),
      badgeClass: styles.badgeImage,
      thumbClass: styles.docThumbImage,
      icon: <ImageIcon size={22} />,
    };
  }

  // 2. PDFs
  if (mime.includes('pdf') || extFromPath === 'pdf' || extFromName === 'pdf') {
    return {
      kind: 'pdf',
      extension: 'PDF',
      badgeLabel: 'PDF',
      badgeClass: styles.badgePdf,
      thumbClass: styles.docThumbPdf,
      icon: (
        <>
          <FileText size={22} />
          <span className={styles.microExt}>PDF</span>
        </>
      ),
    };
  }

  // 3. Spreadsheets / Excel
  if (
    mime.includes('sheet') ||
    mime.includes('excel') ||
    ['xls', 'xlsx', 'csv'].includes(extFromPath) ||
    ['xls', 'xlsx', 'csv'].includes(extFromName)
  ) {
    return {
      kind: 'spreadsheet',
      extension: ext || 'XLSX',
      badgeLabel: ext || 'XLSX',
      badgeClass: styles.badgeSheet,
      thumbClass: styles.docThumbSheet,
      icon: (
        <>
          <FileSpreadsheet size={22} />
          <span className={styles.microExt}>{ext || 'XLS'}</span>
        </>
      ),
    };
  }

  // 4. Word Docs
  if (
    mime.includes('word') ||
    mime.includes('document') ||
    ['doc', 'docx'].includes(extFromPath) ||
    ['doc', 'docx'].includes(extFromName)
  ) {
    return {
      kind: 'word',
      extension: ext || 'DOC',
      badgeLabel: ext || 'DOC',
      badgeClass: styles.badgeWord,
      thumbClass: styles.docThumbWord,
      icon: (
        <>
          <FileText size={22} />
          <span className={styles.microExt}>{ext || 'DOC'}</span>
        </>
      ),
    };
  }

  // 5. Archives
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(extFromPath) || ['zip', 'rar', '7z', 'tar', 'gz'].includes(extFromName)) {
    return {
      kind: 'archive',
      extension: ext || 'ZIP',
      badgeLabel: ext || 'ZIP',
      badgeClass: styles.badgeArchive,
      thumbClass: styles.docThumbArchive,
      icon: (
        <>
          <Layers size={22} />
          <span className={styles.microExt}>{ext || 'ZIP'}</span>
        </>
      ),
    };
  }

  return {
    kind: 'other',
    extension: ext || 'DOC',
    badgeLabel: ext || 'DOC',
    badgeClass: styles.badgeDefault,
    thumbClass: styles.docThumbDefault,
    icon: (
      <>
        <File size={22} />
        <span className={styles.microExt}>{ext || 'DOC'}</span>
      </>
    ),
  };
}

export default function DocumentsPage() {
  const { t, lang } = useLanguage();
  const isAr = lang === 'ar';
  const { toast } = useToast();

  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  // Filter state
  const [search, setSearch] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [selectedDocType, setSelectedDocType] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [sortBy, setSortBy] = useState('newest');
  const debouncedSearch = useDebounce(search, 300);

  // Lightbox Image Viewer
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerImages, setViewerImages] = useState<string[]>([]);
  const [viewerIndex, setViewerIndex] = useState(0);

  // Upload dialog state
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadLoading, setUploadLoading] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadCategory, setUploadCategory] = useState('Project Documents');
  const [uploadProjectId, setUploadProjectId] = useState<string>('');
  const [uploadDocType, setUploadDocType] = useState('Property Ownership');
  const [uploadErrors, setUploadErrors] = useState<Record<string, string>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Delete state
  const [deleteDoc, setDeleteDoc] = useState<Document | null>(null);

  // Data fetching
  const {
    data: documents,
    isLoading,
    error,
    refetch: refetchDocs,
  } = useApi<Document[]>('/documents');

  const {
    data: projectFolders,
    refetch: refetchFolders,
  } = useApi<ProjectFolderSummary[]>('/documents/projects-summary');

  const { data: projects } = useApi<Project[]>('/projects');

  // Project Folders list (combine projects and summarized counts)
  const allProjectFolders = useMemo(() => {
    const map = new Map<number, { projectId: number; projectName: string; docCount: number }>();

    // Initial from project folders summary
    (projectFolders ?? []).forEach((pf) => {
      map.set(pf.projectId, { ...pf });
    });

    // Also populate with registered projects
    (projects ?? []).forEach((p) => {
      if (!map.has(p.id)) {
        map.set(p.id, {
          projectId: p.id,
          projectName: p.name,
          docCount: 0,
        });
      }
    });

    return Array.from(map.values());
  }, [projectFolders, projects]);

  // Active Project for Breadcrumbs
  const activeProject = useMemo(() => {
    if (selectedProjectId === null) return null;
    return allProjectFolders.find((f) => f.projectId === selectedProjectId) || null;
  }, [allProjectFolders, selectedProjectId]);

  // Filter documents
  const filtered = useMemo(() => {
    let list = (documents ?? []).filter((doc) => {
      // Project filter
      if (selectedProjectId !== null && doc.projectId !== selectedProjectId) {
        return false;
      }
      // Doc type filter
      if (selectedDocType && doc.docType !== selectedDocType) {
        return false;
      }
      // Category filter
      if (selectedCategory && doc.category !== selectedCategory) {
        return false;
      }
      // Search filter
      if (debouncedSearch) {
        const q = debouncedSearch.toLowerCase();
        const matchName = doc.name.toLowerCase().includes(q);
        const matchProject = (doc.projectName ?? '').toLowerCase().includes(q);
        const matchType = (doc.docType ?? '').toLowerCase().includes(q);
        const matchCat = (doc.category ?? '').toLowerCase().includes(q);
        if (!matchName && !matchProject && !matchType && !matchCat) {
          return false;
        }
      }
      return true;
    });

    list = [...list].sort((a, b) => {
      if (sortBy === 'name_asc') {
        return a.name.localeCompare(b.name);
      }
      if (sortBy === 'size_desc') {
        return (b.fileSize || 0) - (a.fileSize || 0);
      }
      return (b.id || 0) - (a.id || 0);
    });

    return list;
  }, [documents, selectedProjectId, selectedDocType, selectedCategory, debouncedSearch, sortBy]);

  const handleDownload = (doc: Document) => {
    const base = process.env.NEXT_PUBLIC_TELAL_SERVERLESS === 'true' ? '/api/v1' : process.env.NEXT_PUBLIC_API_URL || '/api/v1';
    window.open(`${base}/documents/${doc.id}/download`, '_blank');
  };

  const handleOpenImage = (doc: Document) => {
    if (doc.filePath) {
      setViewerImages([doc.filePath]);
      setViewerIndex(0);
      setViewerOpen(true);
    }
  };

  const handlePreview = (doc: Document) => {
    const fileInfo = getFileTypeInfo(doc);
    if (fileInfo.kind === 'image' && doc.filePath) {
      handleOpenImage(doc);
    } else if (fileInfo.kind === 'pdf') {
      const base = process.env.NEXT_PUBLIC_TELAL_SERVERLESS === 'true' ? '/api/v1' : process.env.NEXT_PUBLIC_API_URL || '/api/v1';
      window.open(`${base}/documents/${doc.id}/view`, '_blank');
    } else if (doc.filePath) {
      window.open(buildImageUrl(doc.filePath), '_blank');
    } else {
      handleDownload(doc);
    }
  };

  const handleDelete = useCallback(async () => {
    if (!deleteDoc) return;
    try {
      await api.delete(`/documents/${deleteDoc.id}`);
      toast({ type: 'success', message: t('toast.deleted') });
      refetchDocs();
      refetchFolders();
      setDeleteDoc(null);
    } catch {
      toast({ type: 'error', message: 'Failed to delete document' });
    }
  }, [deleteDoc, toast, t, refetchDocs, refetchFolders]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setUploadFile(file);
      setUploadErrors((prev) => ({ ...prev, file: '' }));
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    if (!uploadFile) newErrors.file = 'Please select a file to upload';
    if (uploadCategory === 'Project Documents' && !uploadProjectId) {
      newErrors.projectId = 'Please select a project for project documents';
    }

    if (Object.keys(newErrors).length > 0) {
      setUploadErrors(newErrors);
      return;
    }

    setUploadLoading(true);
    try {
      const fd = new FormData();
      if (uploadFile) fd.append('file', uploadFile);
      fd.append('category', uploadCategory);

      if (uploadCategory === 'Project Documents') {
        if (uploadProjectId) fd.append('projectId', uploadProjectId);
        if (uploadDocType) fd.append('docType', uploadDocType);
      }

      await apiUpload('/documents', fd);
      toast({ type: 'success', message: t('toast.uploaded') });
      setUploadOpen(false);
      setUploadFile(null);
      setUploadProjectId('');
      setUploadDocType('Property Ownership');
      refetchDocs();
      refetchFolders();
    } catch (err) {
      toast({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to upload document',
      });
    } finally {
      setUploadLoading(false);
    }
  };

  const [extraProjects, setExtraProjects] = useState<Project[]>([]);
  const projectList = useMemo(
    () => [
      ...(projects ?? []),
      ...extraProjects.filter((e) => !(projects ?? []).some((p) => p.id === e.id)),
    ],
    [projects, extraProjects]
  );

  const handleCreateProject = async (newProjectName: string) => {
    try {
      const res = await api.post<Project>('/projects', {
        name: newProjectName.trim(),
        status: 'In Progress',
      });
      const newProj = ((res as { data?: Project }).data ?? res) as Project;
      setExtraProjects((prev) => [...prev, newProj]);
      setUploadProjectId(String(newProj.id));
      toast({
        type: 'success',
        message: `Project "${newProjectName}" created and selected!`,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to create project';
      toast({ type: 'error', message });
    }
  };

  const projectDropdownOptions = [
    { value: '', label: 'All Project Folders' },
    ...projectList.map((p) => ({
      value: String(p.id),
      label: `${p.code} - ${p.name}`,
    })),
  ];

  const projectUploadOptions: DropdownOption[] = projectList.map((p) => ({
    value: String(p.id),
    label: `${p.code} - ${p.name}`,
  }));

  const slots = isAr ? DOCUMENT_SLOTS_AR : DOCUMENT_SLOTS_EN;

  const docTypeDropdownOptions = [
    { value: '', label: isAr ? 'جميع أنواع المستندات' : 'All Document Types' },
    ...slots.map((slot) => ({
      value: slot,
      label: slot,
    })),
  ];

  const categoryOptions = getCategoryOptions(isAr);
  const sortOptions = getSortOptions(isAr);

  return (
    <div className={styles.page}>
      {/* ── Page Header ── */}
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <h1 className="text-display">{isAr ? 'المستندات والأرشيف الإلكتروني' : 'Documents & Vault'}</h1>
          {documents && <span className={styles.count}>{documents.length}</span>}
        </div>

        <Button id="upload-doc-btn" onClick={() => setUploadOpen(true)}>
          <Plus size={16} />
          {isAr ? 'رفع مستند جديد' : t('documents.add')}
        </Button>
      </div>

      {/* ── Executive Document Vault KPIs Ribbon ── */}
      <DocumentKPIs
        documents={documents ?? []}
        selectedDocType={selectedDocType}
        onSelectDocType={setSelectedDocType}
        projectCount={allProjectFolders.length}
      />

      {/* ── Google Drive Style Breadcrumb & Folder Navigation Bar ── */}
      <div className={styles.navBar}>
        <div className={styles.breadcrumbs}>
          <button
            type="button"
            className={`${styles.breadcrumbItem} ${
              selectedProjectId === null ? styles.breadcrumbActive : ''
            }`}
            onClick={() => setSelectedProjectId(null)}
          >
            <Folder size={15} style={{ color: 'var(--color-primary)' }} />
            <span>{isAr ? 'جميع مجلدات المشاريع' : 'All Project Repositories'}</span>
          </button>

          {activeProject && (
            <>
              <ChevronRight size={14} className={styles.breadcrumbSep} />
              <button
                type="button"
                className={`${styles.breadcrumbItem} ${styles.breadcrumbActive}`}
              >
                <Building2 size={15} style={{ color: 'var(--color-primary)' }} />
                <span>{activeProject.projectName}</span>
              </button>
            </>
          )}
        </div>

        {selectedProjectId !== null && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setSelectedProjectId(null)}
          >
            <ArrowLeft size={14} />
            <span>{isAr ? 'العودة لجميع المجلدات' : 'Back to All Folders'}</span>
          </Button>
        )}
      </div>

      {/* ── Project Folders Grid (Shown at Root Level) ── */}
      {selectedProjectId === null && allProjectFolders.length > 0 && (
        <div className={styles.foldersSection}>
          <span className={styles.sectionTitle}>
            <Folder size={14} />
            {isAr ? `مجلدات المشاريع (${allProjectFolders.length})` : `Project Repositories (${allProjectFolders.length})`}
          </span>

          <div className={styles.folderGrid}>
            {allProjectFolders.map((folder) => (
              <div
                key={folder.projectId}
                className={styles.folderCard}
                onClick={() => setSelectedProjectId(folder.projectId)}
              >
                <div className={styles.folderLeft}>
                  <div className={styles.folderIconWrap}>
                    <Folder size={18} />
                  </div>
                  <div className={styles.folderInfo}>
                    <span className={styles.folderName}>{folder.projectName}</span>
                    <span className={styles.folderCount}>
                      {folder.docCount} {isAr ? 'مستند' : folder.docCount === 1 ? 'document' : 'documents'}
                    </span>
                  </div>
                </div>

                <ChevronRight size={15} style={{ color: 'var(--color-text-muted)' }} />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Unified Dropdown Toolbar (Zero Clutter) ── */}
      <div className={styles.toolbar}>
        {/* Search */}
        <div className={styles.searchWrap}>
          <Search size={15} className={styles.searchIcon} />
          <input
            type="text"
            placeholder={isAr ? 'ابحث بالاسم، نوع المستند، المشروع...' : 'Search documents by name, type, project...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={styles.searchInput}
          />
        </div>

        {/* Dropdown Filters & View Modes */}
        <div className={styles.filterControls}>
          <div className={styles.selectWrap}>
            <Select
              value={selectedProjectId !== null ? String(selectedProjectId) : ''}
              onChange={(val) => setSelectedProjectId(val ? Number(val) : null)}
              options={projectDropdownOptions}
              placeholder={isAr ? 'جميع المشاريع' : 'All Projects'}
            />
          </div>

          <div className={styles.selectWrap}>
            <Select
              value={selectedDocType}
              onChange={setSelectedDocType}
              options={docTypeDropdownOptions}
              placeholder={isAr ? 'جميع أنواع المستندات' : 'All Document Types'}
            />
          </div>

          <div className={styles.selectWrap}>
            <Select
              value={selectedCategory}
              onChange={setSelectedCategory}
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

          {/* View Switcher */}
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

      {/* ── Document List (Grid | Table) ── */}
      {isLoading ? (
        <div className={styles.docGrid}>
          {[...Array(6)].map((_, i) => (
            <div key={i} className="skeleton" style={{ height: 140, borderRadius: 'var(--radius-lg)' }} />
          ))}
        </div>
      ) : error ? (
        <div className={styles.errorState}>
          <p className="text-body text-danger">{isAr ? 'تعذر تحميل المستندات' : 'Failed to load documents'}</p>
          <Button variant="outline" size="sm" onClick={refetchDocs}>
            {isAr ? 'إعادة المحاولة' : t('common.retry')}
          </Button>
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={
            search || selectedProjectId !== null || selectedDocType || selectedCategory
              ? (isAr ? 'لم يتم العثور على مستندات مطابقة' : 'No matching documents found')
              : (isAr ? 'لا توجد مستندات في هذا المجلد حتى الآن' : 'No documents in this repository yet')
          }
          description={
            !search && selectedProjectId === null
              ? (isAr ? 'قم برفع الصكوك، التراخيص، العقود أو المخططات الهندسية للأرشفة.' : 'Upload deeds, permits, contracts, or engineering drawings to start archiving.')
              : undefined
          }
          action={
            !search && selectedProjectId === null
              ? {
                  label: isAr ? 'رفع مستند' : 'Upload Document',
                  onClick: () => setUploadOpen(true),
                }
              : undefined
          }
        />
      ) : viewMode === 'grid' ? (
        <div className={styles.docGrid}>
          {filtered.map((doc) => {
            const fileInfo = getFileTypeInfo(doc);

            return (
              <div key={doc.id} className={styles.docCard}>
                <div className={styles.docHeader}>
                  <div
                    className={`${styles.docThumb} ${fileInfo.thumbClass}`}
                    onClick={() => handlePreview(doc)}
                    title={isAr ? 'انقر للمعاينة' : 'Click to preview'}
                  >
                    {fileInfo.kind === 'image' && doc.filePath ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={buildImageUrl(doc.filePath)}
                        alt={doc.name}
                        className={styles.docThumbImg}
                      />
                    ) : (
                      fileInfo.icon
                    )}
                  </div>

                  <div className={styles.docMainInfo}>
                    <div className={styles.docFileNameRow}>
                      <span className={styles.docFileName}>{doc.name}</span>
                      <span className={`${styles.fileTypeBadge} ${fileInfo.badgeClass}`}>
                        {fileInfo.badgeLabel}
                      </span>
                    </div>
                    <div className={styles.docMeta}>
                      <span>{formatDate(doc.createdAt)}</span>
                      <span>•</span>
                      <span>{formatFileSize(doc.fileSize)}</span>
                    </div>
                  </div>
                </div>

                <div className={styles.tagsRow}>
                  {doc.projectName && (
                    <span className={styles.projectTag}>
                      <Folder size={11} />
                      <span>{doc.projectName}</span>
                    </span>
                  )}
                  {doc.docType && (
                    <span className={styles.docTypeTag}>{doc.docType}</span>
                  )}
                </div>

                <div className={styles.docFooter}>
                  {(fileInfo.kind === 'image' || fileInfo.kind === 'pdf') && (
                    <button
                      type="button"
                      className={styles.actionBtn}
                      onClick={() => handlePreview(doc)}
                      title={isAr ? 'معاينة' : 'Preview'}
                    >
                      <Eye size={14} />
                    </button>
                  )}

                  <button
                    type="button"
                    className={styles.actionBtn}
                    onClick={() => handleDownload(doc)}
                    title={isAr ? 'تنزيل الملف' : 'Download File'}
                  >
                    <Download size={14} />
                  </button>

                  <button
                    type="button"
                    className={`${styles.actionBtn} ${styles.actionBtnDanger}`}
                    onClick={() => setDeleteDoc(doc)}
                    title={isAr ? 'حذف الملف' : 'Delete File'}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th className={styles.th}>{isAr ? 'اسم الملف' : 'File Name'}</th>
                <th className={styles.th}>{isAr ? 'المشروع' : 'Project'}</th>
                <th className={styles.th}>{isAr ? 'نوع المستند' : 'Document Type'}</th>
                <th className={styles.th}>{isAr ? 'الفئة' : 'Category'}</th>
                <th className={styles.th}>{isAr ? 'الحجم' : 'Size'}</th>
                <th className={styles.th}>{isAr ? 'تاريخ الرفع' : 'Uploaded Date'}</th>
                <th className={styles.th} style={{ textAlign: 'right' }}>
                  {isAr ? 'الإجراءات' : 'Actions'}
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((doc) => {
                const fileInfo = getFileTypeInfo(doc);

                return (
                  <tr key={doc.id} className={styles.tr}>
                    <td className={styles.td}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div
                          className={`${styles.docThumb} ${fileInfo.thumbClass}`}
                          style={{ width: 38, height: 38, borderRadius: 'var(--radius-sm)' }}
                          onClick={() => handlePreview(doc)}
                          title={isAr ? 'معاينة' : 'Preview'}
                        >
                          {fileInfo.kind === 'image' && doc.filePath ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={buildImageUrl(doc.filePath)}
                              alt={doc.name}
                              className={styles.docThumbImg}
                            />
                          ) : (
                            fileInfo.icon
                          )}
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                          <span style={{ fontWeight: 600 }}>{doc.name}</span>
                          <span className={`${styles.fileTypeBadge} ${fileInfo.badgeClass}`} style={{ alignSelf: 'flex-start' }}>
                            {fileInfo.badgeLabel}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className={styles.td}>
                      {doc.projectName ? (
                        <span style={{ fontWeight: 600, color: 'var(--color-primary)' }}>
                          {doc.projectName}
                        </span>
                      ) : (
                        <span style={{ color: 'var(--color-text-muted)' }}>—</span>
                      )}
                    </td>
                    <td className={styles.td}>{doc.docType || '—'}</td>
                    <td className={styles.td}>{doc.category || (isAr ? 'عام' : 'General')}</td>
                    <td className={styles.td}>{formatFileSize(doc.fileSize)}</td>
                    <td className={styles.td}>{formatDate(doc.createdAt)}</td>
                    <td className={styles.td}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}>
                        {(fileInfo.kind === 'image' || fileInfo.kind === 'pdf') && (
                          <button
                            type="button"
                            className={styles.actionBtn}
                            onClick={() => handlePreview(doc)}
                            title={isAr ? 'معاينة' : 'Preview'}
                          >
                            <Eye size={14} />
                          </button>
                        )}
                        <button
                          type="button"
                          className={styles.actionBtn}
                          onClick={() => handleDownload(doc)}
                          title={isAr ? 'تنزيل' : 'Download'}
                        >
                          <Download size={14} />
                        </button>
                        <button
                          type="button"
                          className={`${styles.actionBtn} ${styles.actionBtnDanger}`}
                          onClick={() => setDeleteDoc(doc)}
                          title={isAr ? 'حذف' : 'Delete'}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* ── Upload Document Dialog ── */}
      <Dialog
        open={uploadOpen}
        onClose={() => {
          setUploadOpen(false);
          setUploadFile(null);
          setUploadErrors({});
        }}
        title={isAr ? 'رفع مستند إلى الأرشيف' : 'Upload Document to Vault'}
        size="md"
      >
        <form onSubmit={handleUploadSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            style={{ display: 'none' }}
          />

          {!uploadFile ? (
            <div
              className={styles.uploadZone}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={28} style={{ color: 'var(--color-primary)' }} />
              <span style={{ fontSize: 13, fontWeight: 600 }}>{isAr ? 'انقر لاختيار ملف من جهازك' : 'Click to select a file from computer'}</span>
              <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                {isAr ? 'PDF، JPG، PNG، Excel بحجم أقصى 50 ميجابايت' : 'PDF, JPG, PNG, Excel up to 50MB'}
              </span>
            </div>
          ) : (
            <div className={styles.selectedFileBar}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                {getFileTypeInfo({ name: uploadFile.name, mimeType: uploadFile.type } as Document).icon}
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{uploadFile.name}</div>
                  <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                    {formatFileSize(uploadFile.size)}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setUploadFile(null)}
                style={{ background: 'none', border: 'none', color: 'var(--color-danger)', cursor: 'pointer' }}
              >
                <X size={16} />
              </button>
            </div>
          )}
          {uploadErrors.file && (
            <span style={{ fontSize: 11, color: 'var(--color-danger)' }}>{uploadErrors.file}</span>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={{ fontSize: 12, fontWeight: 600 }}>{isAr ? 'تصنيف المستند' : 'Document Category'}</label>
            <Select
              value={uploadCategory}
              onChange={setUploadCategory}
              options={categoryOptions.filter((o) => o.value !== '')}
            />
          </div>

          {uploadCategory === 'Project Documents' && (
            <>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <label style={{ fontSize: 12, fontWeight: 600 }}>{isAr ? 'مجلد المشروع *' : 'Project Repository *'}</label>
                <SearchableDropdown
                  value={uploadProjectId}
                  onChange={(val) => {
                    setUploadProjectId(val ? String(val) : '');
                    setUploadErrors((prev) => ({ ...prev, projectId: '' }));
                  }}
                  options={projectUploadOptions}
                  onCreate={handleCreateProject}
                  createLabel={isAr ? 'إنشاء مشروع جديد' : 'Create New Project'}
                  placeholder={isAr ? 'اختر أو اكتب اسم المشروع...' : 'Select or type project name...'}
                />
                {uploadErrors.projectId && (
                  <span style={{ fontSize: 11, color: 'var(--color-danger)' }}>
                    {uploadErrors.projectId}
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <label style={{ fontSize: 12, fontWeight: 600 }}>{isAr ? 'نوع المستند / الخانة' : 'Document Type / Slot'}</label>
                <Select
                  value={uploadDocType}
                  onChange={setUploadDocType}
                  options={slots.map((s) => ({ value: s, label: s }))}
                />
              </div>
            </>
          )}

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 10, marginTop: 10 }}>
            <Button
              variant="ghost"
              type="button"
              onClick={() => setUploadOpen(false)}
              disabled={uploadLoading}
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button type="submit" loading={uploadLoading}>
              {isAr ? 'رفع المستند' : 'Upload Document'}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* ── Confirm Delete Dialog ── */}
      <ConfirmDialog
        open={!!deleteDoc}
        onClose={() => setDeleteDoc(null)}
        onConfirm={handleDelete}
        title={isAr ? 'حذف المستند' : 'Delete Document'}
        description={isAr ? 'هل أنت متأكد من رغبتك في حذف هذا المستند نهائياً من الأرشيف؟' : 'Are you sure you want to permanently delete this document from the vault?'}
        itemName={deleteDoc?.name}
      />

      {/* ── Lightbox Image Zoom Viewer ── */}
      <ImageViewer
        open={viewerOpen}
        onClose={() => setViewerOpen(false)}
        images={viewerImages}
        initialIndex={viewerIndex}
        title={isAr ? 'معاينة المستند' : 'Document Preview'}
      />
    </div>
  );
}
