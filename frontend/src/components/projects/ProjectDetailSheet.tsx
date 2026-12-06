'use client';

import { useState, useEffect } from 'react';
import {
  X, Building2, TrendingUp,
  FileText, Download, Trash2,
} from 'lucide-react';
import { useApi } from '@/hooks/useApi';
import { api } from '@/lib/apiFetch';
import { useToast } from '@/hooks/useToast';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ImageViewer } from '@/components/ui/ImageViewer';
import { buildImageUrl } from '@/lib/utils';
import { formatCurrency, formatDate, formatFileSize } from '@/lib/formatters';
import { ExportActions } from '@/components/ui/ExportActions';
import { exportToExcel, exportToPdfTable } from '@/lib/exportUtils';
import type { Project, Property, ProjectProgressUpdate, ProjectDocument } from '@/types';
import styles from './ProjectDetailSheet.module.css';

type Tab = 'overview' | 'properties' | 'progress' | 'documents';

interface ProjectDetailSheetProps {
  project: Project | null;
  onClose: () => void;
  onEdit: (p: Project) => void;
  onAddProgress: (p: Project) => void;
  lang: 'en' | 'ar';
}

export function ProjectDetailSheet({
  project,
  onClose,
  onEdit,
  onAddProgress,
  lang,
}: ProjectDetailSheetProps) {
  const [tab, setTab] = useState<Tab>('overview');
  const [docToDelete, setDocToDelete] = useState<ProjectDocument | null>(null);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerImages, setViewerImages] = useState<string[]>([]);
  const [viewerIndex, setViewerIndex] = useState(0);
  const [viewerTitle, setViewerTitle] = useState('');
  const { toast } = useToast();

  const handleOpenViewer = (images: string[], index = 0, title = '') => {
    setViewerImages(images);
    setViewerIndex(index);
    setViewerTitle(title);
    setViewerOpen(true);
  };

  const { data: properties } = useApi<Property[]>(
    project ? `/properties?projectId=${project.id}` : null
  );
  const { data: progressUpdates } = useApi<ProjectProgressUpdate[]>(
    project ? `/projects/${project.id}/progress-updates` : null
  );
  const { data: documents, refetch: refetchDocs } = useApi<ProjectDocument[]>(
    project ? `/projects/${project.id}/documents` : null
  );

  // Close on Escape & prevent background scroll
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  if (!project) return null;

  const isAr = lang === 'ar';

  const handleDeleteDoc = async () => {
    if (!docToDelete) return;
    await api.delete(`/projects/${project.id}/documents/${docToDelete.id}`);
    toast({ type: 'success', message: isAr ? 'تم حذف الوثيقة' : 'Document deleted' });
    refetchDocs();
  };

  const handleDownloadDoc = (doc: ProjectDocument) => {
    const base = process.env.NEXT_PUBLIC_API_URL || '/api/v1';
    window.open(`${base}/projects/${project.id}/documents/${doc.id}/download`, '_blank');
  };

  const progress = project.progressPercent ?? 0;

  // Export Project Dossier to Excel
  const handleExportExcel = () => {
    const unitList = properties || [];
    exportToExcel({
      fileName: `Dossier_${project.code}_${project.name.replace(/\s+/g, '_')}`,
      sheetName: isAr ? 'وحدات المشروع' : 'Project Units',
      columns: [
        { header: isAr ? 'الرمز' : 'Code', key: 'code' },
        { header: isAr ? 'اسم الوحدة' : 'Unit Name', key: 'name' },
        { header: isAr ? 'رقم الوحدة' : 'Unit Number', key: 'unitNumber' },
        { header: isAr ? 'النوع' : 'Type', key: 'type' },
        { header: isAr ? 'المعاملة' : 'Listing', key: 'listingType' },
        { header: isAr ? 'الحالة' : 'Status', key: 'status' },
        { header: isAr ? 'السعر (ر.ع)' : 'Price (OMR)', render: (p) => Number(p.price || 0).toFixed(3) },
        { header: isAr ? 'المساحة (م²)' : 'Area (sqm)', key: 'areaSqm' },
        { header: isAr ? 'الطابق' : 'Floor', key: 'floor' },
      ],
      data: unitList,
    });
    toast({ type: 'success', message: isAr ? 'تم تصدير ملف المشروع إلى Excel' : 'Project dossier exported to Excel' });
  };

  // Export Project Dossier to PDF
  const handleExportPdf = () => {
    const unitList = properties || [];
    const totalVal = unitList.reduce((acc, p) => acc + (p.price || 0), 0);

    exportToPdfTable({
      title: `${isAr ? 'الملف الشامل للمشروع:' : 'Executive Project Dossier:'} ${project.name}`,
      subtitle: `${isAr ? 'رمز المشروع:' : 'Code:'} ${project.code} | ${isAr ? 'الموقع:' : 'Location:'} ${project.cityLocation || ''} ${project.district || ''}`,
      isArabic: isAr,
      kpis: [
        { label: isAr ? 'نسبة الإنجاز' : 'Progress', value: `${progress}%`, color: '#cea26e' },
        { label: isAr ? 'الميزانية' : 'Budget', value: project.budget ? `OMR ${project.budget.toFixed(3)}` : '—', color: '#22c55e' },
        { label: isAr ? 'إجمالي الوحدات' : 'Total Units', value: project.totalUnits || unitList.length },
        { label: isAr ? 'قيمة الوحدات المسجلة' : 'Units Total Value', value: `OMR ${totalVal.toFixed(3)}`, color: '#38bdf8' },
      ],
      columns: [
        isAr ? 'الرمز' : 'Code',
        isAr ? 'الوحدة' : 'Unit',
        isAr ? 'النوع' : 'Type',
        isAr ? 'المعاملة' : 'Listing',
        isAr ? 'الحالة' : 'Status',
        isAr ? 'السعر (ر.ع)' : 'Price (OMR)',
      ],
      rows: unitList.map((u) => [
        u.code || '—',
        u.name || (u.unitNumber ? `Unit ${u.unitNumber}` : '—'),
        u.type || '—',
        u.listingType || '—',
        u.status || '—',
        Number(u.price || 0).toFixed(3),
      ]),
      fileName: `Dossier_${project.code}`,
    });
  };

  return (
    <>
      {/* Backdrop container with centered modal pop-up */}
      <div className={styles.backdrop} onClick={onClose}>
        <div
          className={`${styles.sheet} glass-card-elevated`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className={styles.header}>
            <div className={styles.headerInfo}>
              <span className={styles.code}>{project.code}</span>
              <StatusBadge status={project.status} size="sm" />
            </div>
            <div className={styles.headerRightActions}>
              <ExportActions
                onExportExcel={handleExportExcel}
                onExportPdf={handleExportPdf}
              />
              <button className={styles.closeBtn} onClick={onClose} aria-label={isAr ? 'إغلاق' : 'Close'}>
                <X size={20} />
              </button>
            </div>
          </div>

        {/* Project name + actions */}
        <div className={styles.titleRow}>
          <h2 className={styles.title}>{project.name}</h2>
          <div className={styles.actions}>
            <Button variant="outline" size="sm" onClick={() => onEdit(project)}>
              {isAr ? 'تعديل المشروع' : 'Edit'}
            </Button>
            <Button size="sm" onClick={() => onAddProgress(project)}>
              {isAr ? '+ تحديث إنجاز' : '+ Progress'}
            </Button>
          </div>
        </div>

        {/* Progress bar */}
        <div className={styles.progressWrap}>
          <div className={styles.progressHeader}>
            <span className="text-small text-secondary">{isAr ? 'نسبة الإنجاز الإجمالية' : 'Overall Progress'}</span>
            <span className={styles.progressVal}>{progress}%</span>
          </div>
          <div className={styles.progressTrack}>
            <div className={styles.progressFill} style={{ width: `${progress}%` }} />
          </div>
        </div>

        {/* Tabs */}
        <div className={styles.tabs}>
          {(['overview', 'properties', 'progress', 'documents'] as Tab[]).map((t) => (
            <button
              key={t}
              className={`${styles.tab} ${tab === t ? styles.tabActive : ''}`}
              onClick={() => setTab(t)}
            >
              {t === 'overview' ? (isAr ? 'نظرة عامة' : 'Overview') :
               t === 'properties' ? (isAr ? `الوحدات (${properties ? properties.length : 0})` : `Properties ${properties ? `(${properties.length})` : ''}`) :
               t === 'progress' ? (isAr ? 'سجل الإنجاز' : 'Progress Log') :
               (isAr ? `الوثائق (${documents ? documents.length : 0})` : `Documents ${documents ? `(${documents.length})` : ''}`)}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className={styles.content}>
          {tab === 'overview' && (
            <OverviewTab
              project={project}
              lang={lang}
              onImageClick={(img, title) => handleOpenViewer([img], 0, title)}
            />
          )}
          {tab === 'properties' && (
            <PropertiesTab properties={properties ?? []} lang={lang} />
          )}
          {tab === 'progress' && (
            <ProgressTab
              updates={progressUpdates ?? []}
              lang={lang}
              onImageClick={(images, idx, title) => handleOpenViewer(images, idx, title)}
            />
          )}
          {tab === 'documents' && (
            <DocumentsTab
              documents={documents ?? []}
              onDelete={(d) => setDocToDelete(d)}
              onDownload={handleDownloadDoc}
              lang={lang}
            />
          )}
        </div>
      </div>
    </div>

      <ConfirmDialog
        open={!!docToDelete}
        onClose={() => setDocToDelete(null)}
        onConfirm={handleDeleteDoc}
        title={isAr ? 'حذف الوثيقة' : 'Delete Document'}
        description={
          isAr
            ? `هل أنت متأكد من حذف "${docToDelete?.name}"؟ لا يمكن التراجع عن هذا الإجراء.`
            : `Delete "${docToDelete?.name}"? This cannot be undone.`
        }
      />

      <ImageViewer
        open={viewerOpen}
        onClose={() => setViewerOpen(false)}
        images={viewerImages}
        initialIndex={viewerIndex}
        title={viewerTitle}
      />
    </>
  );
}

// ─── Sub-tabs ────────────────────────────────────────────────────────────────

function OverviewTab({
  project,
  lang,
  onImageClick,
}: {
  project: Project;
  lang: 'en' | 'ar';
  onImageClick: (img: string, title?: string) => void;
}) {
  const isAr = lang === 'ar';
  const coverUrl = project.coverImage ? buildImageUrl(project.coverImage) : null;

  return (
    <div className={styles.overviewGrid}>
      {coverUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={coverUrl}
          alt={project.name}
          className={styles.coverImg}
          onClick={() => onImageClick(project.coverImage!, project.name)}
          title={isAr ? 'انقر للتكبير وعرض الصورة' : 'Click to zoom / view full image'}
        />
      )}

      {project.description && (
        <p className={styles.description}>{project.description}</p>
      )}

      <div className={styles.metaGrid}>
        {project.ownerName && (
          <MetaRow label={isAr ? 'مالك المشروع' : 'Owner'} value={project.ownerName} />
        )}
        {project.startDate && (
          <MetaRow label={isAr ? 'تاريخ البدء' : 'Start Date'} value={formatDate(project.startDate, lang)} />
        )}
        {project.endDate && (
          <MetaRow label={isAr ? 'تاريخ الانتهاء' : 'End Date'} value={formatDate(project.endDate, lang)} />
        )}
        {project.totalUnits != null && (
          <MetaRow label={isAr ? 'إجمالي الوحدات' : 'Total Units'} value={String(project.totalUnits)} />
        )}
        {project.budget != null && (
          <MetaRow label={isAr ? 'الميزانية التقديرية' : 'Budget'} value={formatCurrency(project.budget)} />
        )}
        {project.cityLocation && (
          <MetaRow label={isAr ? 'المدينة / الموقع' : 'Location'} value={project.cityLocation} />
        )}
        {project.district && (
          <MetaRow label={isAr ? 'الحي / المنطقة' : 'District'} value={project.district} />
        )}
        {project.buildingName && (
          <MetaRow label={isAr ? 'اسم المبنى' : 'Building'} value={project.buildingName} />
        )}
        {project.propertyNo && (
          <MetaRow label={isAr ? 'رقم العقار' : 'Property No.'} value={project.propertyNo} />
        )}
        {project.floors != null && (
          <MetaRow label={isAr ? 'عدد الطوابق' : 'Floors'} value={String(project.floors)} />
        )}
        {project.propertyType && (
          <MetaRow label={isAr ? 'نوع العقار' : 'Property Type'} value={project.propertyType} />
        )}
        {project.transactionType && (
          <MetaRow label={isAr ? 'نوع المعاملة' : 'Transaction Type'} value={project.transactionType} />
        )}
        {project.mobile && (
          <MetaRow label={isAr ? 'رقم الهاتف' : 'Mobile'} value={project.mobile} />
        )}
      </div>
    </div>
  );
}

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <div className={styles.metaRow}>
      <span className={styles.metaLabel}>{label}</span>
      <span className={styles.metaValue}>{value}</span>
    </div>
  );
}

function PropertiesTab({ properties, lang }: { properties: Property[]; lang: 'en' | 'ar' }) {
  const isAr = lang === 'ar';
  if (!properties.length) {
    return (
      <div className={styles.empty}>
        <Building2 size={32} style={{ color: 'var(--color-text-muted)' }} />
        <p>{isAr ? 'لا توجد وحدات عقارية مرتبطة بهذا المشروع' : 'No properties linked to this project'}</p>
      </div>
    );
  }
  return (
    <div className={styles.propList}>
      {properties.map((p) => (
        <div key={p.id} className={styles.propRow}>
          <div className={styles.propInfo}>
            <span className={styles.propName}>{p.name}</span>
            <span className={styles.propCode}>{p.code}</span>
          </div>
          <StatusBadge status={p.status} size="sm" />
          <span className={styles.propPrice}>{formatCurrency(p.price)}</span>
        </div>
      ))}
    </div>
  );
}

function ProgressTab({
  updates,
  lang,
  onImageClick,
}: {
  updates: ProjectProgressUpdate[];
  lang: 'en' | 'ar';
  onImageClick: (images: string[], index: number, title?: string) => void;
}) {
  const isAr = lang === 'ar';
  if (!updates.length) {
    return (
      <div className={styles.empty}>
        <TrendingUp size={32} style={{ color: 'var(--color-text-muted)' }} />
        <p>{isAr ? 'لا توجد تحديثات إنجاز مسجلة بعد' : 'No progress updates yet'}</p>
      </div>
    );
  }
  return (
    <div className={styles.timeline}>
      {[...updates].reverse().map((u) => (
        <div key={u.id} className={styles.timelineItem}>
          <div className={styles.timelineDot} />
          <div className={styles.timelineBody}>
            <div className={styles.timelineHeader}>
              <span className={styles.timelinePercent}>{u.percent}%</span>
              <span className={styles.timelineDate}>{formatDate(u.createdAt, lang)}</span>
            </div>
            {u.comment && <p className={styles.timelineComment}>{u.comment}</p>}
            {u.images && u.images.length > 0 && (
              <div className={styles.timelineImages}>
                {u.images.map((img, i) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={i}
                    src={buildImageUrl(img)}
                    alt={`Progress ${i + 1}`}
                    className={styles.timelineImg}
                    onClick={() =>
                      onImageClick(
                        u.images!,
                        i,
                        isAr
                          ? `تحديث الإنجاز (${u.percent}%) - ${formatDate(u.createdAt, lang)}`
                          : `Progress Update (${u.percent}%) - ${formatDate(u.createdAt, lang)}`
                      )
                    }
                    title={isAr ? 'انقر لتكبير واستعراض الصور' : 'Click to zoom / view photo gallery'}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

const DOCUMENT_SLOT_MAP_AR: Record<string, string> = {
  'Property Ownership': 'سند ملكية العقار',
  'Site Sketch (Croquis)': 'الرسم المساحي (الكروكي)',
  'Building Permit': 'إباحة / ترخيص البناء',
  'Plans / Drawings': 'المخططات والرسومات الهندسية',
  "Owner's ID Card": 'بطاقة هوية المالك',
  'Certificate of Completion': 'شهادة إتمام البناء',
  'Municipality Approval': 'موافقة البلدية',
};

const DOCUMENT_SLOT_ORDER = [
  'Property Ownership',
  'Site Sketch (Croquis)',
  'Building Permit',
  'Plans / Drawings',
  "Owner's ID Card",
  'Certificate of Completion',
  'Municipality Approval',
];

function DocumentsTab({
  documents,
  onDelete,
  onDownload,
  lang,
}: {
  documents: ProjectDocument[];
  onDelete: (d: ProjectDocument) => void;
  onDownload: (d: ProjectDocument) => void;
  lang: 'en' | 'ar';
}) {
  const isAr = lang === 'ar';
  if (!documents.length) {
    return (
      <div className={styles.empty}>
        <FileText size={32} style={{ color: 'var(--color-text-muted)' }} />
        <p>{isAr ? 'لا توجد وثائق مرفقة بهذا المشروع' : 'No documents attached'}</p>
      </div>
    );
  }

  // Group by docType
  const grouped: Record<string, ProjectDocument[]> = {};
  for (const doc of documents) {
    const type = doc.docType || (isAr ? 'وثيقة عامة' : 'General Document');
    if (!grouped[type]) grouped[type] = [];
    grouped[type].push(doc);
  }

  // Order slots: predefined slots first, then any other types
  const sortedTypes = Object.keys(grouped).sort((a, b) => {
    const idxA = DOCUMENT_SLOT_ORDER.indexOf(a);
    const idxB = DOCUMENT_SLOT_ORDER.indexOf(b);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return a.localeCompare(b);
  });

  return (
    <div className={styles.docGroups}>
      {sortedTypes.map((type) => {
        const docs = grouped[type];
        const displayTitle = isAr && DOCUMENT_SLOT_MAP_AR[type] ? DOCUMENT_SLOT_MAP_AR[type] : type;
        return (
          <div key={type} className={styles.docGroup}>
            <div className={styles.docGroupHeader}>
              <span className={styles.docGroupTitle}>{displayTitle}</span>
              <span className={styles.docGroupBadge}>
                {isAr
                  ? (docs.length === 1 ? 'ملف واحد' : `${docs.length} ملفات`)
                  : `${docs.length} ${docs.length === 1 ? 'file' : 'files'}`}
              </span>
            </div>
            <div className={styles.docList}>
              {docs.map((d) => (
                <div key={d.id} className={styles.docRow}>
                  <div className={styles.docIcon}>
                    <FileText size={20} style={{ color: 'var(--color-primary)' }} />
                  </div>
                  <div className={styles.docInfo}>
                    <span className={styles.docName} title={d.name}>{d.name}</span>
                    <span className={styles.docMeta}>
                      {formatDate(d.createdAt, lang)} · {formatFileSize(d.fileSize)}
                    </span>
                  </div>
                  <div className={styles.docActions}>
                    <button
                      className={styles.docBtn}
                      onClick={() => onDownload(d)}
                      aria-label={isAr ? 'تحميل' : 'Download'}
                      title={isAr ? 'تحميل الملف' : 'Download'}
                    >
                      <Download size={15} />
                    </button>
                    <button
                      className={`${styles.docBtn} ${styles.docBtnDanger}`}
                      onClick={() => onDelete(d)}
                      aria-label={isAr ? 'حذف' : 'Delete'}
                      title={isAr ? 'حذف الملف' : 'Delete'}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
