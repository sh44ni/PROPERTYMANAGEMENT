'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Building2,
  FileText,
  DollarSign,
  Users,
  Calendar,
  Layers,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ShieldCheck,
  Globe,
  Database,
  Cpu,
  Server,
  Mail,
  Code,
  Palette,
  FileSpreadsheet,
} from 'lucide-react';
import { useToast } from '@/hooks/useToast';
import styles from './page.module.css';

interface ModuleTab {
  id: string;
  name: string;
  nameAr: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  badge: string;
  heading: string;
  description: string;
  highlights: string[];
  mockupTitle: string;
  mockupPlaceholderHeading: string;
  mockupPlaceholderSub: string;
  mockupTag: string;
}

const MODULES_DATA: ModuleTab[] = [
  {
    id: 'contracts',
    name: 'Legal Contract Generator',
    nameAr: 'نظام العقود القانونية الذكية',
    icon: FileText,
    badge: 'Legal Vault & Vector Engine',
    heading: 'Bilingual Tenancy & Multi-Page Sale Contract Engine',
    description:
      'Engineered an exact-fidelity PDF synthesis pipeline with dynamic installment table pagination. Generates 2-page bilingual tenancy agreements and complex multi-page Arabic sale & construction deeds with decorative Islamic borders and zero layout clipping.',
    highlights: [
      'Zero-compromise Arabic RTL shaping with Tajawal and Noto Naskh typography.',
      'Dynamic pagination preventing long 20+ payment milestone tables from colliding with footer boundaries.',
      'Instant vector PDF streaming & browser popup print preview modal.',
      'Embedded digital watermarks and contract hash verification.',
    ],
    mockupTitle: 'Legal Contract Generator Modal',
    mockupPlaceholderHeading: 'Official Bilingual Tenancy Agreement (Vector PDF)',
    mockupPlaceholderSub: 'Exact replica of Sultanate of Oman Ministry-approved leasing contracts with dynamic installment tables & watermark.',
    mockupTag: 'High-Resolution PDF Synthesis',
  },
  {
    id: 'rentals',
    name: 'Rentals & Automated Alerts',
    nameAr: 'الإيجارات والتنبيهات التلقائية',
    icon: Calendar,
    badge: 'Collections & Communications',
    heading: 'Lease Lifecycle & Executive Payment Reminders',
    description:
      'Automated tenant rent collections tracking with expiry countdowns, security deposit auditing, and executive bilingual (EN/AR) email payment reminder dispatch via Resend with dynamic tenant details and gold rent callout boxes.',
    highlights: [
      'Visual occupancy matrix with Real-time Paid, Pending, and Overdue status flags.',
      'One-click executive email reminders via Resend with editable recipient address.',
      'WhatsApp integration triggers with built-in API configuration safeguards.',
      'Auto-calculation of contract expiry days remaining and lease renewals.',
    ],
    mockupTitle: 'Rentals Management & Reminder Dispatch',
    mockupPlaceholderHeading: 'Executive Bilingual Payment Reminder (Resend API)',
    mockupPlaceholderSub: 'Dark obsidian brand email with English/Arabic layout, bank transfer details, and dynamic rent callouts.',
    mockupTag: 'Transactional Email Engine',
  },
  {
    id: 'accounts',
    name: 'Financial Ledger & Auditing',
    nameAr: 'الحسابات ودفتر الأستاذ المالي',
    icon: DollarSign,
    badge: 'Double-Entry Accounting',
    heading: 'Real-Time Cashflow & Landlord Settlement Engine',
    description:
      'Comprehensive financial double-entry ledger tracking rental collections, operating expenses, and owner payout disbursements. Features instant net cashflow analytics and automated reconciliation.',
    highlights: [
      'Categorized transaction streams (Rent Payments, Deposits, Maintenance, Management Fees, Owner Payouts).',
      'Real-time financial KPI cards (Total Income, Total Expenses, Net Margin).',
      'Landlord payout settlement generator with automated owner balance calculations.',
      'Comprehensive audit trail with payment method breakdowns (Bank Transfer, Cheque, Cash).',
    ],
    mockupTitle: 'Financial Accounts & Cashflow Ledger',
    mockupPlaceholderHeading: 'Double-Entry General Ledger & Settlement Portal',
    mockupPlaceholderSub: 'Live cashflow ledger with income/expense filtering, receipt generation, and landlord payout settlement.',
    mockupTag: 'Financial Accounting Engine',
  },
  {
    id: 'export',
    name: 'Multi-Period Export Engine',
    nameAr: 'محرك التصدير متعدد الفترات',
    icon: FileSpreadsheet,
    badge: 'Data Intelligence & Reporting',
    heading: 'Precision Excel (.xlsx) & Vector PDF Export Pipeline',
    description:
      'Replaced flat CSV exports with a high-fidelity data export engine supporting interactive period filtering (This Month, Last Month, This Quarter, This Year, Custom Range) with stamped period metadata.',
    highlights: [
      'Interactive date range picker modal with live record match counter.',
      'Custom styled Excel (.xlsx) generation with formatted headers, auto-width columns, and currency formats.',
      'Vector PDF tabular reports with executive gold header badges and period metadata.',
      'Integrated across Accounts, Rentals, Contracts, Customers, Owners, Properties, and Projects.',
    ],
    mockupTitle: 'Export Period Selector Modal',
    mockupPlaceholderHeading: 'Interactive Date Range & Period Export Pipeline',
    mockupPlaceholderSub: 'Modal allowing users to filter output by preset or custom date ranges with live item counts before downloading.',
    mockupTag: 'SheetJS & Vector PDF Pipeline',
  },
  {
    id: 'crm',
    name: 'Stakeholders & Tenant CRM',
    nameAr: 'إدارة العملاء والمستأجرين (CRM)',
    icon: Users,
    badge: 'Stakeholder Intelligence',
    heading: 'Unified 360° Directory for Tenants, Owners & Leads',
    description:
      'Centralized stakeholder repository linking tenants to their leased units, active contracts, and payment history. Includes quick drawer profiles, ID document attachment viewer, and overdue balance tracking.',
    highlights: [
      'Multi-role classification: Active Tenants, Property Owners, Buyers, and Prospect Leads.',
      'Integrated ID document attachments viewer with full-screen image inspection.',
      'Direct communication shortcuts (Email payment reminder, Phone call dialer, WhatsApp notice).',
      'Overdue payment alerting with automated day-count tracking.',
    ],
    mockupTitle: 'Customer 360° Dossier & Profile Sheet',
    mockupPlaceholderHeading: 'Tenant Profile Drawer & Document Vault',
    mockupPlaceholderSub: 'Complete profile sheet displaying leased units, national ID scans, payment history, and one-click contact shortcuts.',
    mockupTag: 'Secure Document Vault',
  },
  {
    id: 'portfolio',
    name: 'Properties & Real Estate Projects',
    nameAr: 'المحفظة العقارية والمشاريع',
    icon: Building2,
    badge: 'Asset Portfolio Management',
    heading: 'Real Estate Catalog & Development Milestone Tracker',
    description:
      'End-to-end asset catalog for residential and commercial units alongside master development project tracking with milestone progress bars, construction phases, and budget utilization.',
    highlights: [
      'Dynamic property listings with status filters (Available, Rented, Sold, Maintenance).',
      'Multi-image property galleries with floor plans, area metrics, and amenities list.',
      'Development project tracking with completion percentage, budget allocations, and contractor details.',
      'Seamless 1-click contract generation directly from any property or unit profile.',
    ],
    mockupTitle: 'Property Catalog & Project Tracker',
    mockupPlaceholderHeading: 'Development Projects & Property Matrix',
    mockupPlaceholderSub: 'Interactive unit catalog and construction milestone tracking with budget utilization analytics.',
    mockupTag: 'Asset Portfolio Suite',
  },
  {
    id: 'analytics',
    name: 'Executive Analytics & Statements',
    nameAr: 'التحليلات التنفيذية والبيانات المالية',
    icon: Layers,
    badge: 'Executive BI & Reporting',
    heading: '4-in-1 Reporting Suite & Financial Statement Generator',
    description:
      'Executive dashboard delivering deep visibility into portfolio occupancy rates, revenue projections, unit availability breakdown, and expiring lease forecasts with instant print formatting.',
    highlights: [
      'Occupancy Report: Building-by-building unit breakdown with gold progress indicators.',
      'Financial Report: Monthly income aggregations grouped by property and owner.',
      'Expiring Contracts Alerting: 30/60/90 days lease expiration forecast matrix.',
      'Dedicated Financial Statement Generator with date range filtering and print styling.',
    ],
    mockupTitle: 'Executive BI & Reports Suite',
    mockupPlaceholderHeading: 'Financial Statements & Portfolio Occupancy Analytics',
    mockupPlaceholderSub: 'Executive analytics suite aggregating revenue trends, occupancy percentages, and lease expiration forecasting.',
    mockupTag: 'Executive Intelligence',
  },
];

export default function CaseStudyPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<string>('contracts');
  const [isLaunchingDemo, setIsLaunchingDemo] = useState(false);
  const [demoNotice, setDemoNotice] = useState<string | null>(null);
  const [isAr, setIsAr] = useState(false);

  const selectedModule = MODULES_DATA.find((m) => m.id === activeTab) || MODULES_DATA[0];

  const handleLaunchDemo = async () => {
    setDemoNotice(null);
    try {
      setIsLaunchingDemo(true);
      const res = await fetch('/api/auth/demo', { method: 'POST' });
      if (res.ok) {
        router.push('/dashboard');
        return;
      }

      const payload = (await res.json().catch(() => null)) as
        | { error?: string; detail?: string; message?: string }
        | null;
      const isDisabled = res.status === 403;
      const message = isDisabled
        ? isAr
          ? 'تم تعطيل الدخول التجريبي المباشر في بيئة الإنتاج. يرجى تسجيل الدخول عبر صفحة الموظفين.'
          : 'Live demo bypass is disabled in production. Please sign in via Staff Login.'
        : payload?.error ||
          payload?.detail ||
          payload?.message ||
          (isAr
            ? 'تعذر تشغيل العرض التجريبي حالياً. يرجى استخدام صفحة دخول الموظفين.'
            : 'Unable to launch live demo right now. Please use Staff Login.');

      setDemoNotice(message);
      toast({ type: 'info', message });
    } catch {
      const message = isAr
        ? 'تعذر الاتصال بخدمة العرض التجريبي. يرجى تسجيل الدخول عبر صفحة الموظفين.'
        : 'Unable to reach demo authentication service. Please sign in via Staff Login.';
      setDemoNotice(message);
      toast({ type: 'error', message });
    } finally {
      setIsLaunchingDemo(false);
    }
  };

  return (
    <div className={styles.container} dir={isAr ? 'rtl' : 'ltr'}>
      {/* ── Top Navigation Bar ──────────────────────────────────────── */}
      <header className={styles.navbar}>
        <Link href="/casestudy" className={styles.brandLogo}>
          <div className={styles.brandCrest}>
            <Building2 size={18} />
          </div>
          <div className={styles.brandTitles}>
            <span className={styles.brandNameEn}>Telal Al-Bidaya</span>
            <span className={styles.brandNameAr}>شركة تلال البداية العقارية</span>
          </div>
        </Link>

        <nav className={styles.navLinks}>
          <a href="#overview" className={styles.navLink}>
            {isAr ? 'نظرة عامة' : 'Overview'}
          </a>
          <a href="#demo" className={styles.navLink}>
            {isAr ? 'العرض التفاعلي' : 'Interactive Demo'}
          </a>
          <a href="#modules" className={styles.navLink}>
            {isAr ? 'الموديولات' : 'Modules'}
          </a>
          <a href="#architecture" className={styles.navLink}>
            {isAr ? 'البنية التقنية' : 'Architecture'}
          </a>
          <a href="#team" className={styles.navLink}>
            {isAr ? 'فريق العمل' : 'Creators'}
          </a>
        </nav>

        <div className={styles.navActions}>
          <button
            type="button"
            onClick={() => setIsAr(!isAr)}
            className={styles.loginBtnNav}
            title={isAr ? 'Switch to English' : 'التحويل للغة العربية'}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
          >
            <Globe size={13} />
            <span>{isAr ? 'English' : 'عربي'}</span>
          </button>

          <button
            type="button"
            onClick={handleLaunchDemo}
            disabled={isLaunchingDemo}
            className={styles.demoBtnNav}
          >
            <Sparkles size={13} />
            <span>{isLaunchingDemo ? (isAr ? 'جاري التحميل...' : 'Launching...') : isAr ? 'تجربة العرض الحي' : 'Live Demo'}</span>
          </button>

          <Link href="/login" className={styles.loginBtnNav}>
            {isAr ? 'دخول الموظفين' : 'Staff Login'}
          </Link>
        </div>
      </header>

      {demoNotice && (
        <div
          role="alert"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            margin: '12px auto 0',
            maxWidth: '1120px',
            padding: '12px 18px',
            borderRadius: '12px',
            border: '1px solid rgba(206, 162, 110, 0.45)',
            background: 'rgba(206, 162, 110, 0.12)',
            color: '#f5e6d0',
            fontSize: '0.9rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <AlertTriangle size={18} style={{ color: '#cea26e', flexShrink: 0 }} />
            <span>{demoNotice}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
            <Link
              href="/login"
              style={{
                padding: '6px 12px',
                borderRadius: '8px',
                background: '#cea26e',
                color: '#111827',
                fontWeight: 600,
                fontSize: '0.82rem',
                textDecoration: 'none',
              }}
            >
              {isAr ? 'دخول الموظفين' : 'Staff Login'}
            </Link>
            <button
              type="button"
              onClick={() => setDemoNotice(null)}
              aria-label={isAr ? 'إغلاق التنبيه' : 'Dismiss notice'}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#f5e6d0',
                cursor: 'pointer',
                fontSize: '1.1rem',
                lineHeight: 1,
                padding: '2px 6px',
              }}
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* ── Hero Section ────────────────────────────────────────────── */}
      <section id="overview" className={styles.hero}>
        <div className={styles.heroBackgroundGlow} />

        <div className={styles.heroContent}>
          <div className={styles.eyebrowBadge}>
            <Sparkles size={13} />
            <span>
              {isAr ? 'دراسة مشروع وتوثيق هندسي متكامل' : 'Enterprise Engineering & UI/UX Case Study'}
            </span>
          </div>

          <h1 className={styles.heroTitle}>
            Telal Al-Bidaya Property Management &{' '}
            <span className={styles.heroTitleGold}>Legal Vault ERP Suite</span>
          </h1>

          <p className={styles.heroSubtitle}>
            {isAr
              ? 'نظام متطور لإدارة العقارات والأصول الاستثمارية، تم هندسته بدقة فائقة لتوليد العقود القانونية ثنائية اللغة وتتبع التدفقات المالية وإدارة شؤون المستأجرين مع محرك تقارير متعدد الفترات.'
              : 'A next-generation enterprise property management ecosystem engineered for high-precision bilingual legal contract automation, financial auditing, dynamic multi-period exports, and tenant CRM.'}
          </p>

          {/* Creators Spotlight Card (Rawan 1st, Zee 2nd) */}
          <div className={styles.creatorsHeroCard}>
            <div className={styles.creatorItem}>
              <div className={styles.creatorAvatar}>RS</div>
              <div className={styles.creatorMeta}>
                <span className={styles.creatorName}>Rawan Al siyabi</span>
                <span className={styles.creatorRole}>
                  {isAr ? 'مهندسة برمجيات شاملة' : 'Full Stack Engineer'}
                </span>
              </div>
            </div>

            <div className={styles.creatorDivider} />

            <div className={styles.creatorItem}>
              <div className={styles.creatorAvatar}>ZK</div>
              <div className={styles.creatorMeta}>
                <span className={styles.creatorName}>Zeeshan Khan</span>
                <span className={styles.creatorRole}>
                  {isAr ? 'مساعد مهندس برمجيات وتجربة المستخدم' : 'Assistant Software Engineer & UI/UX'}
                </span>
              </div>
            </div>
          </div>

          {/* Key Metrics Ribbon (2x2 on Mobile, 4x1 on Desktop) */}
          <div className={styles.metricsGrid}>
            <div className={styles.metricCard}>
              <div className={styles.metricNumber}>100%</div>
              <div className={styles.metricLabel}>
                {isAr ? 'دقة العقود القانونية' : 'Legal Vector Contract Precision'}
              </div>
            </div>

            <div className={styles.metricCard}>
              <div className={styles.metricNumber}>26+</div>
              <div className={styles.metricLabel}>
                {isAr ? 'مسار وموديول متكامل' : 'Integrated App Routes & Modules'}
              </div>
            </div>

            <div className={styles.metricCard}>
              <div className={styles.metricNumber}>10+</div>
              <div className={styles.metricLabel}>
                {isAr ? 'محركات تصدير (Excel و PDF)' : 'Data Export Engines (Excel & PDF)'}
              </div>
            </div>

            <div className={styles.metricCard}>
              <div className={styles.metricNumber}>0%</div>
              <div className={styles.metricLabel}>
                {isAr ? 'توافق كامل بين العربية والإنجليزية' : 'Bilingual Layout Drift (AR/EN)'}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Interactive Demo Sandbox Launchpad ───────────────────────── */}
      <section id="demo" className={styles.demoSandboxSection}>
        <div className={styles.demoSandboxCard}>
          <div className={styles.demoSandboxLeft}>
            <div className={styles.sandboxBadge}>
              <ShieldCheck size={14} />
              <span>{isAr ? 'بيئة تفاعلية آمنة (بيانات تجريبية)' : 'Interactive Read-Only Sandbox'}</span>
            </div>

            <h2 className={styles.sandboxTitle}>
              {isAr ? 'جرب النظام الفعلي مباشرة في الوضع التفاعلي' : 'Experience the Live System in Interactive Demo Mode'}
            </h2>

            <p className={styles.sandboxDesc}>
              {isAr
                ? 'استكشف كافة الشاشات والنوافذ المنبثقة، وتصفح العقود القانونية القابلة للطباعة، وجرب محدد الفترات الزمنية لتصدير ملفات Excel والتقارير مع بيانات تجريبية واقعية لأصول عقارية في سلطنة عمان.'
                : 'Explore real system interfaces, preview printable bilingual legal contracts, test custom date-range export modals, and navigate tenant profile drawers populated with rich Oman mock data.'}
            </p>

            <div className={styles.sandboxFeaturesList}>
              <div className={styles.sandboxFeatureItem}>
                <CheckCircle2 size={15} className={styles.sandboxFeatureIcon} />
                <span>{isAr ? 'معاينة وطباعة العقود ثنائية اللغة' : 'Printable Bilingual Contracts'}</span>
              </div>
              <div className={styles.sandboxFeatureItem}>
                <CheckCircle2 size={15} className={styles.sandboxFeatureIcon} />
                <span>{isAr ? 'محدد فترات التصدير المخصص' : 'Custom Period Export Modals'}</span>
              </div>
              <div className={styles.sandboxFeatureItem}>
                <CheckCircle2 size={15} className={styles.sandboxFeatureIcon} />
                <span>{isAr ? 'نموذج تذكير السداد بالبريد' : 'Brand Reminder Email Modal'}</span>
              </div>
              <div className={styles.sandboxFeatureItem}>
                <CheckCircle2 size={15} className={styles.sandboxFeatureIcon} />
                <span>{isAr ? 'دفتر الأستاذ المالي المزدوج' : 'Double-Entry Financial Ledger'}</span>
              </div>
            </div>
          </div>

          <div className={styles.demoSandboxRight}>
            <button
              type="button"
              onClick={handleLaunchDemo}
              disabled={isLaunchingDemo}
              className={styles.demoLaunchBtnLarge}
            >
              <Sparkles size={16} />
              <span>{isLaunchingDemo ? (isAr ? 'جاري فتح العرض التجريبي...' : 'Opening Sandbox...') : isAr ? 'بدء تجربة النظام الحي' : 'Launch Interactive Demo'}</span>
              <ArrowRight size={15} />
            </button>

            <div className={styles.demoNoticeText}>
              {isAr
                ? '⚡ دخول فوري بدون الحاجة لكلمة مرور • وضع القراءة فقط للحفاظ على سلامة النظام'
                : '⚡ Instant 1-click access (no credentials needed) • Safe sandbox mode'}
            </div>
          </div>
        </div>
      </section>

      {/* ── Problem & Solution Narrative ─────────────────────────────── */}
      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionTag}>
            {isAr ? 'التحدي والحل الهندسي' : 'The Challenge & Engineering Solution'}
          </span>
          <h2 className={styles.sectionTitle}>
            {isAr ? 'من الفوضى الورقية إلى التميز الرقمي' : 'From Legacy Friction to Enterprise Precision'}
          </h2>
          <p className={styles.sectionDesc}>
            {isAr
              ? 'كيف حوّلنا إدارة العقود المعقدة وجداول الدفعات المتعددة إلى نظام فائق الدقة والأناقة.'
              : 'How we engineered a unified luxury property management solution overcoming legacy contract formatting limitations.'}
          </p>
        </div>

        <div className={styles.problemSolutionGrid}>
          <div className={styles.problemCard}>
            <div className={styles.cardHeaderGroup}>
              <div className={styles.cardIconProblem}>
                <AlertTriangle size={17} />
              </div>
              <h3 className={styles.cardTitle}>
                {isAr ? 'عيوب الأنظمة التقليدية السابقة' : 'Legacy System Limitations'}
              </h3>
            </div>

            <ul className={styles.bulletList}>
              <li className={styles.bulletItem}>
                <span className={styles.bulletDotProblem}>✕</span>
                <span>
                  {isAr
                    ? 'قص جداول الدفعات الطويلة (20+ دفعة) واصطدامها بالهامش السفلي للعقد.'
                    : 'Severe clipping of 20+ installment payment schedules colliding into contract footers.'}
                </span>
              </li>
              <li className={styles.bulletItem}>
                <span className={styles.bulletDotProblem}>✕</span>
                <span>
                  {isAr
                    ? 'غياب التشكيل الصحيح للخطوط العربية في محركات توليد الـ PDF التقليدية.'
                    : 'Poor Arabic font shaping & broken RTL alignment in legacy PDF engines.'}
                </span>
              </li>
              <li className={styles.bulletItem}>
                <span className={styles.bulletDotProblem}>✕</span>
                <span>
                  {isAr
                    ? 'ملفات CSV مسطحة تفتقر للتنسيق والبيانات الوصفية ومحددات الفترات الزمنية.'
                    : 'Flat CSV data dumps lacking formatting, metadata headers, and date-range filtering.'}
                </span>
              </li>
              <li className={styles.bulletItem}>
                <span className={styles.bulletDotProblem}>✕</span>
                <span>
                  {isAr
                    ? 'تشتت بيانات المستأجرين والعقود والإيجارات عبر ملفات منفصلة.'
                    : 'Fragmented records spread across disconnected spreadsheets without real-time ledger auditing.'}
                </span>
              </li>
            </ul>
          </div>

          <div className={styles.solutionCard}>
            <div className={styles.cardHeaderGroup}>
              <div className={styles.cardIconSolution}>
                <CheckCircle2 size={17} />
              </div>
              <h3 className={styles.cardTitle}>
                {isAr ? 'الحلول الهندسية المبتكرة في الإصدار الثاني' : 'Telal V2 Architectural Breakthroughs'}
              </h3>
            </div>

            <ul className={styles.bulletList}>
              <li className={styles.bulletItem}>
                <span className={styles.bulletDotSolution}>✓</span>
                <span>
                  {isAr
                    ? 'محرك تقسيم صفحات ديناميكي يضمن نقل جداول الدفعات بسلاسة دون أدنى تشويه.'
                    : 'Dynamic multi-page installment pagination engine maintaining 100% legal layout fidelity.'}
                </span>
              </li>
              <li className={styles.bulletItem}>
                <span className={styles.bulletDotSolution}>✓</span>
                <span>
                  {isAr
                    ? 'دعم متكامل ومتقن للخطوط العربية (Tajawal / Noto Naskh) مع تناسق كامل للـ RTL.'
                    : 'Precision RTL font shaping pipeline using Tajawal & Noto Naskh typography with zero drift.'}
                </span>
              </li>
              <li className={styles.bulletItem}>
                <span className={styles.bulletDotSolution}>✓</span>
                <span>
                  {isAr
                    ? 'محرك تصدير ذكي لملفات Excel (.xlsx) وتقارير الـ PDF ببيانات الفترات الزمنية.'
                    : 'Intelligent multi-period export pipeline with custom SheetJS styling & vector PDF badges.'}
                </span>
              </li>
              <li className={styles.bulletItem}>
                <span className={styles.bulletDotSolution}>✓</span>
                <span>
                  {isAr
                    ? 'واجهة زجاجية داكنة فاخرة مجهزة بنظام تذكير سداد بريدي متكامل عبر Resend.'
                    : 'Dark luxury obsidian UI with automated bilingual Resend email payment reminders.'}
                </span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* ── Interactive Feature & Module Explorer ────────────────────── */}
      <section id="modules" className={styles.section}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionTag}>
            {isAr ? 'الموديولات والقدرات الوظيفية' : 'Core Capabilities & Modules'}
          </span>
          <h2 className={styles.sectionTitle}>
            {isAr ? 'استكشف قدرات النظام السبعة المتكاملة' : '7 Interconnected Enterprise Pillars'}
          </h2>
          <p className={styles.sectionDesc}>
            {isAr
              ? 'انقر على أي موديول لاستعراض تفاصيله الهندسية، مواصفاته التقنية، ونموذج الواجهة التفاعلي.'
              : 'Click or swipe across the pillars below to inspect their architecture and interactive UI preview.'}
          </p>
        </div>

        <div className={styles.moduleExplorerWrap}>
          {/* Tabs Navigation (Horizontally Swipeable on Mobile) */}
          <div className={styles.moduleTabsNav}>
            {MODULES_DATA.map((tab) => {
              const IconComp = tab.icon;
              const isActive = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`${styles.moduleTabBtn} ${isActive ? styles.moduleTabBtnActive : ''}`}
                >
                  <IconComp size={15} />
                  <span>{isAr ? tab.nameAr : tab.name}</span>
                </button>
              );
            })}
          </div>

          {/* Module Content Grid */}
          <div className={styles.moduleContentGrid}>
            <div className={styles.moduleDetails}>
              <div className={styles.moduleBadge}>
                <Sparkles size={12} />
                <span>{selectedModule.badge}</span>
              </div>

              <h3 className={styles.moduleHeading}>{selectedModule.heading}</h3>
              <p className={styles.moduleDesc}>{selectedModule.description}</p>

              <div className={styles.moduleHighlights}>
                {selectedModule.highlights.map((h, i) => (
                  <div key={i} className={styles.highlightItem}>
                    <CheckCircle2 size={14} className={styles.highlightCheck} />
                    <span>{h}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Mockup Frame Placeholder */}
            <div className={styles.mockupFrame}>
              <div className={styles.mockupHeader}>
                <div className={styles.mockupDots}>
                  <div className={styles.dotRed} />
                  <div className={styles.dotYellow} />
                  <div className={styles.dotGreen} />
                </div>
                <span className={styles.mockupTitle}>{selectedModule.mockupTitle}</span>
                <span className={styles.mockupTagPill}>{selectedModule.mockupTag}</span>
              </div>

              <div className={styles.mockupBody}>
                <div className={styles.mockupIconCircle}>
                  <selectedModule.icon size={24} />
                </div>
                <h4 className={styles.mockupPlaceholderHeading}>
                  {selectedModule.mockupPlaceholderHeading}
                </h4>
                <p className={styles.mockupPlaceholderSub}>
                  {selectedModule.mockupPlaceholderSub}
                </p>
                <button
                  type="button"
                  onClick={handleLaunchDemo}
                  className={styles.demoBtnNav}
                  style={{ marginTop: 6 }}
                >
                  <Sparkles size={12} />
                  <span>{isAr ? 'تجربة هذه الميزة في العرض الحي' : 'Test This Feature Live'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── System Architecture & Tech Stack Grid ───────────────────── */}
      <section id="architecture" className={styles.section}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionTag}>
            {isAr ? 'البنية التقنية' : 'System Architecture & Tech Stack'}
          </span>
          <h2 className={styles.sectionTitle}>
            {isAr ? 'بنية برمجية فائقة الأداء والأمان' : 'Engineered for Scale, Speed & Security'}
          </h2>
          <p className={styles.sectionDesc}>
            {isAr
              ? 'مبني بأحدث تقنيات الويب الحديثة مع معايير هندسية متطورة لضمان الاستجابة الفورية والأمان التام.'
              : 'A resilient monolithic modern stack utilizing Next.js 16 App Router and Python FastAPI for zero-latency operations.'}
          </p>
        </div>

        <div className={styles.techStackGrid}>
          {/* Frontend */}
          <div className={styles.techCard}>
            <div className={styles.techCardHeader}>
              <div className={styles.techCardIcon}>
                <Code size={18} />
              </div>
              <h3 className={styles.techCardTitle}>{isAr ? 'الواجهة الأمامية' : 'Frontend Layer'}</h3>
            </div>
            <div className={styles.techBadgesWrap}>
              <span className={styles.techBadge}>Next.js 16 (Turbopack)</span>
              <span className={styles.techBadge}>React 19</span>
              <span className={styles.techBadge}>CSS Modules (Zero-Bloat)</span>
              <span className={styles.techBadge}>Lucide Icons</span>
            </div>
            <p className={styles.techDesc}>
              {isAr
                ? 'واجهة تفاعلية فورية الاستجابة باستخدام أحدث إصدارات Next.js ونظام CSS Modules مخصص بدون أطر عمل خارجية ثقيلة.'
                : 'Blazing-fast App Router architecture with custom obsidian glassmorphism styles and zero external bloated CSS frameworks.'}
            </p>
          </div>

          {/* Backend */}
          <div className={styles.techCard}>
            <div className={styles.techCardHeader}>
              <div className={styles.techCardIcon}>
                <Server size={18} />
              </div>
              <h3 className={styles.techCardTitle}>{isAr ? 'الواجهة الخلفية (API)' : 'Backend & Core APIs'}</h3>
            </div>
            <div className={styles.techBadgesWrap}>
              <span className={styles.techBadge}>FastAPI (Python 3.12)</span>
              <span className={styles.techBadge}>SQLAlchemy 2.0</span>
              <span className={styles.techBadge}>Pydantic V2</span>
              <span className={styles.techBadge}>JWT Authentication</span>
            </div>
            <p className={styles.techDesc}>
              {isAr
                ? 'واجهات برمجة تطبيقات عالية الأداء بمعمارية RESTful غير متزامنة مع تحقق صارم من صحة البيانات.'
                : 'High-throughput asynchronous Python FastAPI backend with SQLAlchemy 2.0 ORM and Pydantic schema validation.'}
            </p>
          </div>

          {/* Database */}
          <div className={styles.techCard}>
            <div className={styles.techCardHeader}>
              <div className={styles.techCardIcon}>
                <Database size={18} />
              </div>
              <h3 className={styles.techCardTitle}>{isAr ? 'قواعد البيانات' : 'Database & Storage'}</h3>
            </div>
            <div className={styles.techBadgesWrap}>
              <span className={styles.techBadge}>PostgreSQL / SQLite</span>
              <span className={styles.techBadge}>Alembic Migrations</span>
              <span className={styles.techBadge}>Encrypted Storage</span>
            </div>
            <p className={styles.techDesc}>
              {isAr
                ? 'بنية بيانات علائقية متينة تضمن سلامة المعاملات المالية والعقود القانونية مع دعم النسخ الاحتياطي التلقائي.'
                : 'Robust relational schemas enforcing strict foreign key integrity, double-entry ledgers, and automated backups.'}
            </p>
          </div>

          {/* DevOps */}
          <div className={styles.techCard}>
            <div className={styles.techCardHeader}>
              <div className={styles.techCardIcon}>
                <Cpu size={18} />
              </div>
              <h3 className={styles.techCardTitle}>{isAr ? 'الاستضافة والتشغيل' : 'DevOps & Infrastructure'}</h3>
            </div>
            <div className={styles.techBadgesWrap}>
              <span className={styles.techBadge}>Ubuntu Linux VPS</span>
              <span className={styles.techBadge}>Nginx Reverse Proxy</span>
              <span className={styles.techBadge}>PM2 Process Manager</span>
              <span className={styles.techBadge}>SSL / TLS</span>
            </div>
            <p className={styles.techDesc}>
              {isAr
                ? 'تشغيل معزول ومستقر على خوادم VPS مخصصة مع مراقبة حية للعمليات وإعادة تشغيل تلقائي عبر PM2.'
                : 'Isolated deployment orchestrating FastAPI and Next.js under Nginx reverse proxy with PM2 auto-restart.'}
            </p>
          </div>

          {/* Communications */}
          <div className={styles.techCard}>
            <div className={styles.techCardHeader}>
              <div className={styles.techCardIcon}>
                <Mail size={18} />
              </div>
              <h3 className={styles.techCardTitle}>{isAr ? 'منظومة الاتصالات' : 'Communications & Alerts'}</h3>
            </div>
            <div className={styles.techBadgesWrap}>
              <span className={styles.techBadge}>Resend Email API</span>
              <span className={styles.techBadge}>WhatsApp Dispatch Gateway</span>
              <span className={styles.techBadge}>HTML Email Templates</span>
            </div>
            <p className={styles.techDesc}>
              {isAr
                ? 'محرك مراسلات متطور لإرسال تذكيرات الإيجارات والمدفوعات بتصاميم ثنائية اللغة متوافقة مع كافة الهواتف.'
                : 'High-deliverability transactional email engine generating luxury bilingual HTML payment notices.'}
            </p>
          </div>

          {/* Typography */}
          <div className={styles.techCard}>
            <div className={styles.techCardHeader}>
              <div className={styles.techCardIcon}>
                <Palette size={18} />
              </div>
              <h3 className={styles.techCardTitle}>{isAr ? 'الطباعة والخطوط' : 'Typography & PDF Engine'}</h3>
            </div>
            <div className={styles.techBadgesWrap}>
              <span className={styles.techBadge}>Playfair Display</span>
              <span className={styles.techBadge}>Tajawal Arabic</span>
              <span className={styles.techBadge}>Noto Naskh Arabic</span>
              <span className={styles.techBadge}>Inter / Source Sans 3</span>
            </div>
            <p className={styles.techDesc}>
              {isAr
                ? 'تشكيل طباعي عربي وإنجليزي فائق الدقة مع دعم كامل للاتجاهين RTL و LTR في المستندات وشاشات العرض.'
                : 'Pixel-perfect Arabic Harakat shaping and bidirectional Unicode handling for official Ministry contract formats.'}
            </p>
          </div>
        </div>
      </section>

      {/* ── Creators & Leadership Spotlight (Rawan 1st, Zee 2nd) ───────── */}
      <section id="team" className={styles.section}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionTag}>
            {isAr ? 'فريق العمل والقيادة الهندسية' : 'Creators & Engineering Leadership'}
          </span>
          <h2 className={styles.sectionTitle}>
            {isAr ? 'تم التصميم والتطوير بواسطة' : 'Designed & Developed By'}
          </h2>
          <p className={styles.sectionDesc}>
            {isAr
              ? 'الرؤية الهندسية والتصميمية وراء تطوير منظومة تلال البداية العقارية V2.'
              : 'The architectural vision and full-stack execution driving the Telal Al-Bidaya ERP transformation.'}
          </p>
        </div>

        <div className={styles.teamGrid}>
          {/* 1st: Rawan Al siyabi */}
          <div className={styles.teamCard}>
            <div className={styles.teamAvatarLarge}>RS</div>
            <h3 className={styles.teamName}>Rawan Al siyabi</h3>
            <div className={styles.teamRoleBadge}>
              {isAr ? 'مهندسة برمجيات شاملة' : 'Full Stack Engineer'}
            </div>
            <p className={styles.teamBio}>
              {isAr
                ? 'طوّرت واجهات برمجة التطبيقات (FastAPI)، وتكامل قواعد البيانات، وموديولات الحسابات ودفتر الأستاذ، وإدارة العملاء، ونظام المراسلات التلقائية.'
                : 'Engineered high-performance backend FastAPI endpoints, database schemas, financial ledger operations, customer CRM modules, and transactional email integrations.'}
            </p>
          </div>

          {/* 2nd: Zeeshan Khan */}
          <div className={styles.teamCard}>
            <div className={styles.teamAvatarLarge}>ZK</div>
            <h3 className={styles.teamName}>Zeeshan Khan</h3>
            <div className={styles.teamRoleBadge}>
              {isAr ? 'مساعد مهندس برمجيات وتجربة المستخدم' : 'Assistant Software Engineer & UI/UX'}
            </div>
            <p className={styles.teamBio}>
              {isAr
                ? 'ساهم في التصميم المعماري للمنظومة، وهندسة نظام توليد الـ PDF الديناميكي، وتطوير نظام التصميم الزجاجي الداكن (Obsidian Gold Design System) والواجهات التفاعلية.'
                : 'Assisted in core system architecture, engineered the dynamic vector PDF contract synthesis pipeline, and crafted the dark luxury Obsidian Gold UI/UX design system with responsive bilingual symmetry.'}
            </p>
          </div>
        </div>
      </section>

      {/* ── Footer & CTA ────────────────────────────────────────────── */}
      <footer className={styles.footer}>
        <div className={styles.footerContent}>
          <div className={styles.footerLogo}>TELAL AL-BIDAYA | شركة تلال البداية العقارية</div>

          <div className={styles.footerLinks}>
            <button
              type="button"
              onClick={handleLaunchDemo}
              className={styles.footerLink}
              style={{ background: 'none', border: 'none', cursor: 'pointer' }}
            >
              {isAr ? '✨ تجربة العرض الحي' : '✨ Launch Live Demo'}
            </button>
            <span>•</span>
            <Link href="/login" className={styles.footerLink}>
              {isAr ? 'بوابة دخول الموظفين' : 'Staff Login'}
            </Link>
            <span>•</span>
            <a href="mailto:info@telalalbidaya.cloud" className={styles.footerLink}>
              info@telalalbidaya.cloud
            </a>
          </div>

          <div className={styles.footerCopy}>
            © {new Date().getFullYear()} Telal Al-Bidaya Real Estate Development & Property Management LLC.
            <br />
            Muscat, Sultanate of Oman. Designed & Developed by <strong>Rawan Al siyabi</strong> &{' '}
            <strong>Zeeshan Khan</strong>.
          </div>
        </div>
      </footer>
    </div>
  );
}
