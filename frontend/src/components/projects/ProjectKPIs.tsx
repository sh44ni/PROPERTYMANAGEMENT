'use client';

import { Building2, Wallet, TrendingUp, Layers, CheckCircle2, Clock } from 'lucide-react';
import { formatCurrency, formatPercent } from '@/lib/formatters';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Project } from '@/types';
import styles from './ProjectKPIs.module.css';

interface ProjectKPIsProps {
  projects: Project[];
  statusFilter: string;
  onStatusFilterChange: (status: string) => void;
}

export function ProjectKPIs({
  projects,
  statusFilter,
  onStatusFilterChange,
}: ProjectKPIsProps) {
  const { lang } = useLanguage();
  const isAr = lang === 'ar';

  // Calculations
  const totalProjects = projects.length;

  const totalPortfolioValue = projects.reduce(
    (sum, p) => sum + (p.budget || 0),
    0
  );

  const totalUnits = projects.reduce(
    (sum, p) => sum + (p.totalUnits || 0),
    0
  );

  const avgProgress =
    totalProjects > 0
      ? Math.round(
          projects.reduce((sum, p) => sum + (p.progressPercent || 0), 0) /
            totalProjects
        )
      : 0;

  const planningCount = projects.filter((p) => p.status === 'Planning').length;
  const inProgressCount = projects.filter((p) => p.status === 'In Progress').length;
  const completedCount = projects.filter((p) => p.status === 'Completed').length;

  return (
    <div className={styles.grid}>
      {/* 1. Total Portfolio Value */}
      <div className={`${styles.card} glass-card`}>
        <div className={styles.header}>
          <span className={styles.label}>{isAr ? 'ميزانية المحفظة' : 'Portfolio Budget'}</span>
          <div
            className={styles.iconWrap}
            style={{ background: 'rgba(206, 162, 110, 0.15)', color: 'var(--color-primary)' }}
          >
            <Wallet size={16} />
          </div>
        </div>
        <div className={styles.value}>
          {formatCurrency(totalPortfolioValue)}
        </div>
        <div className={styles.subtext}>
          {isAr ? `عبر ${totalProjects} مشاريع مسجلة` : `Across ${totalProjects} registered projects`}
        </div>
      </div>

      {/* 2. Total Units Pipeline */}
      <div className={`${styles.card} glass-card`}>
        <div className={styles.header}>
          <span className={styles.label}>{isAr ? 'إجمالي الوحدات' : 'Pipeline Units'}</span>
          <div
            className={styles.iconWrap}
            style={{ background: 'rgba(59, 130, 246, 0.15)', color: 'var(--color-info)' }}
          >
            <Building2 size={16} />
          </div>
        </div>
        <div className={styles.value}>
          {totalUnits} <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--color-text-muted)' }}>{isAr ? 'وحدة' : 'Units'}</span>
        </div>
        <div className={styles.subtext}>
          {isAr ? 'شقق ومحلات تجارية' : 'Apartments & commercial shops'}
        </div>
      </div>

      {/* 3. Average Construction Progress */}
      <div className={`${styles.card} glass-card`}>
        <div className={styles.header}>
          <span className={styles.label}>{isAr ? 'متوسط نسبة الإنجاز' : 'Average Progress'}</span>
          <div
            className={styles.iconWrap}
            style={{ background: 'rgba(16, 185, 129, 0.15)', color: 'var(--color-success)' }}
          >
            <TrendingUp size={16} />
          </div>
        </div>
        <div className={styles.value}>
          {formatPercent(avgProgress)}
        </div>
        <div className={styles.progressTrack}>
          <div
            className={styles.progressFill}
            style={{ width: `${avgProgress}%` }}
          />
        </div>
      </div>

      {/* 4. Projects Status Breakdown */}
      <div className={`${styles.card} glass-card`}>
        <div className={styles.header}>
          <span className={styles.label}>{isAr ? 'حالات المشاريع' : 'Projects Status'}</span>
          <div
            className={styles.iconWrap}
            style={{ background: 'rgba(168, 85, 247, 0.15)', color: '#c084fc' }}
          >
            <Layers size={16} />
          </div>
        </div>
        <div className={styles.statusPills}>
          <button
            type="button"
            className={`${styles.statusPill} ${statusFilter === 'Planning' ? styles.statusPillActive : ''}`}
            onClick={() => onStatusFilterChange(statusFilter === 'Planning' ? '' : 'Planning')}
            title={isAr ? 'تصفية قيد التخطيط' : 'Filter by Planning'}
          >
            <Clock size={12} style={{ color: '#f59e0b' }} />
            <span>{isAr ? `تخطيط: ${planningCount}` : `Planning: ${planningCount}`}</span>
          </button>

          <button
            type="button"
            className={`${styles.statusPill} ${statusFilter === 'In Progress' ? styles.statusPillActive : ''}`}
            onClick={() => onStatusFilterChange(statusFilter === 'In Progress' ? '' : 'In Progress')}
            title={isAr ? 'تصفية قيد التنفيذ' : 'Filter by In Progress'}
          >
            <TrendingUp size={12} style={{ color: 'var(--color-primary)' }} />
            <span>{isAr ? `تنفيذ: ${inProgressCount}` : `In Progress: ${inProgressCount}`}</span>
          </button>

          <button
            type="button"
            className={`${styles.statusPill} ${statusFilter === 'Completed' ? styles.statusPillActive : ''}`}
            onClick={() => onStatusFilterChange(statusFilter === 'Completed' ? '' : 'Completed')}
            title={isAr ? 'تصفية المكتمل' : 'Filter by Completed'}
          >
            <CheckCircle2 size={12} style={{ color: 'var(--color-success)' }} />
            <span>{isAr ? `مكتمل: ${completedCount}` : `Done: ${completedCount}`}</span>
          </button>
        </div>
        <div className={styles.subtext}>
          {isAr ? 'انقر لتصفية المشاريع' : 'Click a status to toggle filter'}
        </div>
      </div>
    </div>
  );
}
