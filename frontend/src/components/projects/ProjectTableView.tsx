'use client';

import {
  Building2, MapPin, Pencil, Trash2, PlusCircle,
  Eye
} from 'lucide-react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatCurrency, formatDate } from '@/lib/formatters';
import { buildImageUrl } from '@/lib/utils';
import type { Project } from '@/types';
import styles from './ProjectTableView.module.css';

interface ProjectTableViewProps {
  projects: Project[];
  lang: 'en' | 'ar';
  onEdit: (p: Project) => void;
  onDelete: (p: Project) => void;
  onAddProgress: (p: Project) => void;
  onViewDetails: (p: Project) => void;
}

export function ProjectTableView({
  projects,
  lang,
  onEdit,
  onDelete,
  onAddProgress,
  onViewDetails,
}: ProjectTableViewProps) {
  return (
    <div className={styles.tableWrapper}>
      <div className={styles.tableScroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th className={styles.th}>{lang === 'ar' ? 'المشروع' : 'Project'}</th>
              <th className={styles.th}>{lang === 'ar' ? 'الموقع' : 'Location'}</th>
              <th className={styles.th}>{lang === 'ar' ? 'الحالة' : 'Status'}</th>
              <th className={styles.th}>{lang === 'ar' ? 'نسبة الإنجاز' : 'Progress'}</th>
              <th className={styles.th}>{lang === 'ar' ? 'الوحدات' : 'Units'}</th>
              <th className={styles.th}>{lang === 'ar' ? 'الميزانية' : 'Budget'}</th>
              <th className={styles.th}>{lang === 'ar' ? 'الجدول الزمني' : 'Timeline'}</th>
              <th className={`${styles.th}`} style={{ textAlign: 'end' }}>
                {lang === 'ar' ? 'الإجراءات' : 'Actions'}
              </th>
            </tr>
          </thead>
          <tbody>
            {projects.map((project) => {
              const coverUrl = project.coverImage
                ? buildImageUrl(project.coverImage)
                : null;
              const progress = project.progressPercent ?? 0;

              return (
                <tr
                  key={project.id}
                  className={styles.tr}
                  onClick={() => onViewDetails(project)}
                >
                  {/* Project Info */}
                  <td className={styles.td}>
                    <div className={styles.projectCol}>
                      {coverUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={coverUrl}
                          alt={project.name}
                          className={styles.thumb}
                        />
                      ) : (
                        <div className={styles.thumbPlaceholder}>
                          <Building2 size={18} />
                        </div>
                      )}
                      <div className={styles.projectInfo}>
                        <span className={styles.projectName} title={project.name}>
                          {project.name}
                        </span>
                        <span className={styles.projectCode}>
                          {project.code}
                        </span>
                      </div>
                    </div>
                  </td>

                  {/* Location */}
                  <td className={styles.td}>
                    <div className={styles.locationText}>
                      <MapPin size={12} style={{ color: 'var(--color-text-muted)', flexShrink: 0 }} />
                      <span>
                        {[project.cityLocation, project.district]
                          .filter(Boolean)
                          .join(', ') || '—'}
                      </span>
                    </div>
                  </td>

                  {/* Status */}
                  <td className={styles.td}>
                    <StatusBadge status={project.status} size="sm" />
                  </td>

                  {/* Progress */}
                  <td className={styles.td}>
                    <div className={styles.progressCol}>
                      <div className={styles.progressHeader}>
                        <span className={styles.progressVal}>{progress}%</span>
                      </div>
                      <div className={styles.progressTrack}>
                        <div
                          className={styles.progressFill}
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>
                  </td>

                  {/* Units */}
                  <td className={styles.td}>
                    {project.totalUnits != null ? `${project.totalUnits} ${lang === 'ar' ? 'وحدة' : 'units'}` : '—'}
                  </td>

                  {/* Budget */}
                  <td className={styles.td}>
                    <span className={styles.budgetText}>
                      {project.budget != null ? formatCurrency(project.budget) : '—'}
                    </span>
                  </td>

                  {/* Timeline */}
                  <td className={styles.td}>
                    <div className={styles.datesText}>
                      {project.startDate ? formatDate(project.startDate, lang) : '—'}
                      {' → '}
                      {project.endDate ? formatDate(project.endDate, lang) : '—'}
                    </div>
                  </td>

                  {/* Actions */}
                  <td
                    className={styles.td}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className={styles.actionsCol}>
                      <button
                        type="button"
                        className={styles.actionBtn}
                        onClick={() => onViewDetails(project)}
                        title={lang === 'ar' ? 'عرض التفاصيل' : 'View details'}
                      >
                        <Eye size={15} />
                      </button>
                      <button
                        type="button"
                        className={styles.actionBtn}
                        onClick={() => onAddProgress(project)}
                        title={lang === 'ar' ? 'إضافة تحديث إنجاز' : 'Add progress update'}
                      >
                        <PlusCircle size={15} />
                      </button>
                      <button
                        type="button"
                        className={styles.actionBtn}
                        onClick={() => onEdit(project)}
                        title={lang === 'ar' ? 'تعديل المشروع' : 'Edit project'}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        className={`${styles.actionBtn} ${styles.actionBtnDanger}`}
                        onClick={() => onDelete(project)}
                        title={lang === 'ar' ? 'حذف المشروع' : 'Delete project'}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
