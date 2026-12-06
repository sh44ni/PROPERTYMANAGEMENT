'use client';

import styles from './Skeleton.module.css';

function SkBase({ className = '', style }: { className?: string; style?: React.CSSProperties }) {
  return <div className={`skeleton ${styles.sk} ${className}`} style={style} />;
}

// ─── Primitives ──────────────────────────────────────────────────────────────
export function SkLine({ width = '100%', height = '14px' }: { width?: string; height?: string }) {
  return <SkBase style={{ width, height, borderRadius: '6px' }} />;
}
export function SkCircle({ size = '40px' }: { size?: string }) {
  return <SkBase style={{ width: size, height: size, borderRadius: '50%', flexShrink: 0 }} />;
}
export function SkRect({ width = '100%', height = '100px' }: { width?: string; height?: string }) {
  return <SkBase style={{ width, height }} />;
}

// ─── Card Skeletons ───────────────────────────────────────────────────────────
export function PropertyCardSkeleton() {
  return (
    <div className={`glass-card ${styles.card}`}>
      <SkRect height="200px" />
      <div className={styles.cardBody}>
        <div className={styles.row} style={{ justifyContent: 'space-between' }}>
          <SkLine width="60%" />
          <SkBase style={{ width: '60px', height: '22px', borderRadius: '999px' }} />
        </div>
        <SkLine width="80%" />
        <SkLine width="40%" />
      </div>
    </div>
  );
}

export function RentalCardSkeleton() {
  return (
    <div className={`glass-card ${styles.card}`}>
      <div className={styles.cardBody}>
        <div className={styles.row}>
          <SkCircle size="48px" />
          <div className={styles.col} style={{ flex: 1, gap: '8px' }}>
            <SkLine width="70%" />
            <SkLine width="50%" />
          </div>
          <SkBase style={{ width: '70px', height: '22px', borderRadius: '999px' }} />
        </div>
        <SkLine width="100%" height="1px" />
        <div className={styles.row}>
          <SkLine width="40%" />
          <SkLine width="40%" />
        </div>
        <div className={styles.row}>
          <SkBase style={{ width: '90px', height: '32px', borderRadius: '8px' }} />
          <SkBase style={{ width: '90px', height: '32px', borderRadius: '8px' }} />
        </div>
      </div>
    </div>
  );
}

export function CustomerCardSkeleton() {
  return (
    <div className={`glass-card ${styles.card}`}>
      <div className={styles.cardBody}>
        <div className={styles.col} style={{ alignItems: 'center', gap: '12px' }}>
          <SkCircle size="56px" />
          <SkLine width="60%" />
          <SkLine width="40%" />
        </div>
        <div className={styles.row} style={{ justifyContent: 'space-between' }}>
          <SkLine width="30%" />
          <SkLine width="30%" />
          <SkLine width="30%" />
        </div>
      </div>
    </div>
  );
}

export function StatsRowSkeleton() {
  return (
    <div className={styles.statsRow}>
      {[...Array(4)].map((_, i) => (
        <div key={i} className={`glass-card ${styles.statCard}`}>
          <SkLine width="50%" height="12px" />
          <SkLine width="70%" height="24px" />
          <SkLine width="40%" height="12px" />
        </div>
      ))}
    </div>
  );
}

export function RentCollectionSkeleton() {
  return (
    <div className={`glass-card-elevated ${styles.rentSk}`}>
      <SkLine width="40%" />
      <SkLine width="60%" height="36px" />
      <SkRect height="8px" />
      <div className={styles.row}>
        <SkLine width="30%" />
        <SkLine width="30%" />
        <SkLine width="30%" />
      </div>
    </div>
  );
}

export function RevenueChartSkeleton() {
  return (
    <div className={`glass-card ${styles.card}`} style={{ height: '280px' }}>
      <div className={styles.cardBody} style={{ height: '100%' }}>
        <SkLine width="40%" />
        <SkRect height="200px" />
      </div>
    </div>
  );
}

export function ContractRowSkeleton() {
  return (
    <div className={styles.row} style={{ padding: '12px 0', borderBottom: '1px solid var(--color-border)' }}>
      {[...Array(5)].map((_, i) => (
        <SkLine key={i} width={`${[20,15,12,10,8][i]}%`} />
      ))}
    </div>
  );
}

export function DashboardListSkeleton() {
  return (
    <div className={styles.col}>
      {[...Array(5)].map((_, i) => (
        <div key={i} className={`${styles.row} ${styles.listRow}`}>
          <SkCircle size="36px" />
          <div className={styles.col} style={{ flex: 1, gap: '6px' }}>
            <SkLine width="60%" />
            <SkLine width="40%" />
          </div>
          <SkLine width="80px" />
        </div>
      ))}
    </div>
  );
}
