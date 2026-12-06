'use client';

import {
  Clock, CheckCircle2, AlertTriangle,
  Building2, Wallet, MapPin, Plus, Eye
} from 'lucide-react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Button } from '@/components/ui/Button';
import { formatDate, formatCurrency, getDaysLeft } from '@/lib/formatters';
import type { Project } from '@/types';
import styles from './ProjectTimelineView.module.css';

interface ProjectTimelineViewProps {
  projects: Project[];
  lang: 'en' | 'ar';
  onEdit: (p: Project) => void;
  onAddProgress: (p: Project) => void;
  onViewDetails: (p: Project) => void;
}

export function ProjectTimelineView({
  projects,
  lang,
  onAddProgress,
  onViewDetails,
}: ProjectTimelineViewProps) {
  return (
    <div className={styles.timelineList}>
      {projects.map((project) => {
        const progress = project.progressPercent ?? 0;
        const daysLeft = project.endDate ? getDaysLeft(project.endDate) : null;
        const isCompleted = project.status === 'Completed';

        let deadlineBadge = null;
        if (isCompleted) {
          deadlineBadge = (
            <span className={`${styles.deadlineBadge} ${styles.deadlineOk}`}>
              <CheckCircle2 size={12} />
              {lang === 'ar' ? 'مكتمل' : 'Completed'}
            </span>
          );
        } else if (daysLeft !== null) {
          if (daysLeft < 0) {
            deadlineBadge = (
              <span className={`${styles.deadlineBadge} ${styles.deadlineOverdue}`}>
                <AlertTriangle size={12} />
                {lang === 'ar' ? `متأخر ${Math.abs(daysLeft)} يوم` : `${Math.abs(daysLeft)} days overdue`}
              </span>
            );
          } else if (daysLeft <= 30) {
            deadlineBadge = (
              <span className={`${styles.deadlineBadge} ${styles.deadlineSoon}`}>
                <Clock size={12} />
                {lang === 'ar' ? `متبقي ${daysLeft} يوم` : `${daysLeft} days remaining`}
              </span>
            );
          } else {
            deadlineBadge = (
              <span className={`${styles.deadlineBadge} ${styles.deadlineOk}`}>
                <Clock size={12} />
                {lang === 'ar' ? `متبقي ${daysLeft} يوم` : `${daysLeft} days remaining`}
              </span>
            );
          }
        }

        return (
          <div
            key={project.id}
            className={styles.timelineCard}
            onClick={() => onViewDetails(project)}
          >
            {/* Top Row: Code, Name, Status, Days remaining */}
            <div className={styles.topRow}>
              <div className={styles.projectHeader}>
                <span className={styles.code}>{project.code}</span>
                <span className={styles.name}>{project.name}</span>
                <StatusBadge status={project.status} size="sm" />
              </div>
              <div className={styles.deadlineContainer}>
                {deadlineBadge}
              </div>
            </div>

            {/* Visual Schedule Bar */}
            <div className={styles.scheduleTrack}>
              <div
                className={styles.scheduleFill}
                style={{ width: `${Math.max(progress, 4)}%` }}
              >
                {progress >= 10 && (
                  <span className={styles.progressLabelInside}>
                    {progress}%
                  </span>
                )}
              </div>
            </div>

            {/* Schedule Meta (Start Date -> End Date) */}
            <div className={styles.scheduleMeta}>
              <span>
                <strong>{lang === 'ar' ? 'تاريخ البدء:' : 'Agreement:'}</strong>{' '}
                {project.startDate ? formatDate(project.startDate, lang) : (lang === 'ar' ? 'غير محدد' : 'Not specified')}
              </span>
              <span>
                <strong>{lang === 'ar' ? 'تاريخ الإنجاز المتوقع:' : 'Target Completion:'}</strong>{' '}
                {project.endDate ? formatDate(project.endDate, lang) : (lang === 'ar' ? 'غير محدد' : 'Not specified')}
              </span>
            </div>

            {/* Bottom Row: Units, Budget, Location & Actions */}
            <div className={styles.bottomRow}>
              <div className={styles.metaItems}>
                {project.budget != null && (
                  <div className={styles.metaItem}>
                    <Wallet size={13} style={{ color: 'var(--color-primary)' }} />
                    <span>{formatCurrency(project.budget)}</span>
                  </div>
                )}
                {project.totalUnits != null && (
                  <div className={styles.metaItem}>
                    <Building2 size={13} style={{ color: 'var(--color-info)' }} />
                    <span>{project.totalUnits} {lang === 'ar' ? 'وحدة' : 'Units'}</span>
                  </div>
                )}
                {(project.cityLocation || project.district) && (
                  <div className={styles.metaItem}>
                    <MapPin size={13} style={{ color: 'var(--color-text-muted)' }} />
                    <span>
                      {[project.cityLocation, project.district]
                        .filter(Boolean)
                        .join(', ')}
                    </span>
                  </div>
                )}
              </div>

              <div className={styles.actions} onClick={(e) => e.stopPropagation()}>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onAddProgress(project)}
                >
                  <Plus size={14} /> {lang === 'ar' ? 'نسبة الإنجاز' : 'Progress'}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onViewDetails(project)}
                >
                  <Eye size={14} /> {lang === 'ar' ? 'التفاصيل' : 'Details'}
                </Button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
