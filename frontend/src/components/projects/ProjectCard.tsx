'use client';

import { useState, useRef, useEffect } from 'react';
import {
  MapPin, Calendar, MoreVertical, Pencil, Trash2,
  PlusCircle, Building2, Eye,
  Layers, ArrowUpRight
} from 'lucide-react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatCurrency, formatDate } from '@/lib/formatters';
import { buildImageUrl } from '@/lib/utils';
import type { Project } from '@/types';
import styles from './ProjectCard.module.css';

interface ProjectCardProps {
  project: Project;
  onEdit: (p: Project) => void;
  onDelete: (p: Project) => void;
  onAddProgress: (p: Project) => void;
  onViewDetails: (p: Project) => void;
  lang: 'en' | 'ar';
}

export function ProjectCard({
  project,
  onEdit,
  onDelete,
  onAddProgress,
  onViewDetails,
  lang,
}: ProjectCardProps) {
  const isAr = lang === 'ar';
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [menuOpen]);

  const progress = Math.min(100, Math.max(0, project.progressPercent ?? 0));
  const coverUrl = project.coverImage ? buildImageUrl(project.coverImage) : null;

  // SVG Circular Gauge calculation
  const radius = 20;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  return (
    <div className={`${styles.card} glass-card`} onClick={() => onViewDetails(project)}>
      {/* Cover image & Backdrop */}
      <div className={styles.coverWrap}>
        {coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={coverUrl} alt={project.name} className={styles.cover} />
        ) : (
          <div className={styles.coverPlaceholder}>
            <Building2 size={36} className={styles.placeholderIcon} />
          </div>
        )}
        <div className={styles.coverOverlay} />

        {/* Top Badges */}
        <div className={styles.topBadges}>
          <span className={styles.code}>{project.code}</span>
          <StatusBadge status={project.status} size="sm" />
        </div>

        {/* Circular Progress Gauge floating badge */}
        <div className={styles.progressGaugeBadge} title={`${isAr ? 'نسبة الإنجاز:' : 'Progress:'} ${progress}%`}>
          <svg className={styles.gaugeSvg} width="46" height="46" viewBox="0 0 46 46">
            <circle
              className={styles.gaugeBg}
              cx="23"
              cy="23"
              r={radius}
              strokeWidth="3.5"
            />
            <circle
              className={styles.gaugeFill}
              cx="23"
              cy="23"
              r={radius}
              strokeWidth="3.5"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
            />
          </svg>
          <span className={styles.gaugeText}>{progress}%</span>
        </div>
      </div>

      {/* Body */}
      <div className={styles.body}>
        {/* Name + Kebab Options */}
        <div className={styles.nameRow}>
          <div className={styles.titleCol}>
            <h3 className={styles.name}>{project.name}</h3>
            {(project.cityLocation || project.district) && (
              <div className={styles.location}>
                <MapPin size={13} className={styles.locIcon} />
                <span className={styles.locationText}>
                  {[project.cityLocation, project.district].filter(Boolean).join(' · ')}
                </span>
              </div>
            )}
          </div>

          <div ref={menuRef} className={styles.menuWrap} onClick={(e) => e.stopPropagation()}>
            <button
              className={styles.menuBtn}
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="More options"
              title={isAr ? 'خيارات إضافية' : 'More options'}
            >
              <MoreVertical size={16} />
            </button>
            {menuOpen && (
              <div className={`${styles.dropdown} glass-card-elevated animate-scale`}>
                <button className={styles.menuItem} onClick={() => { setMenuOpen(false); onViewDetails(project); }}>
                  <Eye size={14} /> {isAr ? 'عرض الملف الشامل' : 'View Dossier'}
                </button>
                <button className={styles.menuItem} onClick={() => { setMenuOpen(false); onAddProgress(project); }}>
                  <PlusCircle size={14} /> {isAr ? 'إضافة تحديث إنجاز' : 'Add Progress Update'}
                </button>
                <button className={styles.menuItem} onClick={() => { setMenuOpen(false); onEdit(project); }}>
                  <Pencil size={14} /> {isAr ? 'تعديل المشروع' : 'Edit Project'}
                </button>
                <div className={styles.menuDivider} />
                <button
                  className={`${styles.menuItem} ${styles.menuItemDanger}`}
                  onClick={() => { setMenuOpen(false); onDelete(project); }}
                >
                  <Trash2 size={14} /> {isAr ? 'حذف المشروع' : 'Delete'}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Specs Pills Grid */}
        <div className={styles.specPills}>
          {project.totalUnits != null && (
            <div className={styles.pill}>
              <Layers size={13} className={styles.pillIcon} />
              <span><strong>{project.totalUnits}</strong> {isAr ? 'وحدة' : 'units'}</span>
            </div>
          )}
          {project.budget != null && (
            <div className={`${styles.pill} ${styles.pillGold}`}>
              <span className={styles.budgetAmount}>{formatCurrency(project.budget)}</span>
            </div>
          )}
        </div>

        {/* Progress bar line */}
        <div className={styles.progressBarWrapper}>
          <div className={styles.progressTrack}>
            <div
              className={styles.progressFill}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* Footer info & Quick Action */}
        <div className={styles.footerRow}>
          {(project.startDate || project.endDate) ? (
            <div className={styles.dates}>
              <Calendar size={12} className={styles.dateIcon} />
              <span>
                {project.startDate ? formatDate(project.startDate, lang) : '—'}
                {' → '}
                {project.endDate ? formatDate(project.endDate, lang) : '—'}
              </span>
            </div>
          ) : (
            <div className={styles.dates}>
              <span>{isAr ? 'مشروع نشط' : 'Active Development'}</span>
            </div>
          )}

          <button
            type="button"
            className={styles.quickViewBtn}
            onClick={(e) => {
              e.stopPropagation();
              onViewDetails(project);
            }}
            title={isAr ? 'فتح ملف المشروع' : 'Open Project Dossier'}
          >
            <span>{isAr ? 'التفاصيل' : 'Dossier'}</span>
            <ArrowUpRight size={13} />
          </button>
        </div>
      </div>
    </div>
  );
}
