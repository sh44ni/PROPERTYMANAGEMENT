'use client';

import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { Sparkles, BookOpen } from 'lucide-react';
import { Sidebar } from '@/components/layout/Sidebar';
import { MobileHeader } from '@/components/layout/MobileHeader';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';
import { MobileDrawer } from '@/components/layout/MobileDrawer';
import { useAuth } from '@/contexts/AuthContext';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { user } = useAuth();
  const demoCookie = useSyncExternalStore(
    () => () => {},
    () => document.cookie.includes('telal_is_demo=true'),
    () => false
  );
  const isDemo = Boolean(user?.isDemo || user?.role === 'demo' || demoCookie);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--color-bg)' }}>
      {/* Demo Sandbox Top Banner */}
      {isDemo && (
        <aside
          aria-label="Demo mode announcement"
          style={{
            background: 'linear-gradient(90deg, rgba(206, 162, 110, 0.15) 0%, rgba(184, 141, 85, 0.25) 50%, rgba(206, 162, 110, 0.15) 100%)',
            borderBottom: '1px solid rgba(206, 162, 110, 0.35)',
            padding: '7px 16px',
            fontSize: '12px',
            fontWeight: '600',
            color: 'var(--color-gold, #cea26e)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            position: 'sticky',
            top: 0,
            zIndex: 100,
            backdropFilter: 'blur(10px)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Sparkles size={14} style={{ color: 'var(--color-gold, #cea26e)', flexShrink: 0 }} />
            <span>
              <strong>وضع العرض التجريبي الحي (Interactive Demo Sandbox)</strong> — تصفح كافة النماذج والعقود والتقارير بأمان.
            </span>
          </div>

          <Link
            href="/casestudy"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              background: 'rgba(206, 162, 110, 0.2)',
              border: '1px solid rgba(206, 162, 110, 0.4)',
              color: '#ffffff',
              padding: '3px 10px',
              borderRadius: '6px',
              fontSize: '11.5px',
              textDecoration: 'none',
              transition: 'all 0.15s ease',
              whiteSpace: 'nowrap',
            }}
          >
            <BookOpen size={12} />
            <span>دراسة المشروع (Case Study)</span>
          </Link>
        </aside>
      )}

      {/* Mobile only */}
      <MobileHeader onMenuOpen={() => setDrawerOpen(true)} />

      {/* Desktop only */}
      <Sidebar />

      {/* Main content */}
      <main className="dashboard-main">
        <div style={{ maxWidth: '1400px', margin: '0 auto' }}>
          {children}
        </div>
      </main>

      {/* Mobile only */}
      <MobileBottomNav onMoreOpen={() => setDrawerOpen(true)} />
      <MobileDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </div>
  );
}
