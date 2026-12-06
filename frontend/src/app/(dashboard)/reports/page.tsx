'use client';

import { openStoredPdf } from '@/lib/pdf/pdfClient';

import { useState } from 'react';
import { Search, AlertTriangle } from 'lucide-react';
import { useApi } from '@/hooks/useApi';
import { useToast } from '@/hooks/useToast';
import { useLanguage } from '@/contexts/LanguageContext';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { EmptyState } from '@/components/ui/EmptyState';
import { ExportActions } from '@/components/ui/ExportActions';
import { exportToExcel } from '@/lib/exportUtils';
import { formatCurrency, formatDate } from '@/lib/formatters';
import { escapeHtml } from '@/lib/pdf/htmlEscape';
import styles from './page.module.css';

type Tab = 'occupancy' | 'financial' | 'units' | 'expiring';

interface ProjectOptionItem {
  id: number;
  name: string;
}

interface OccupancySummary {
  totalUnits: number;
  totalRented: number;
  totalVacant: number;
  totalOccupancy: number;
}

interface OccupancyBuildingRow {
  id: number;
  name: string;
  ownerName?: string | null;
  units: number;
  rented: number;
  vacant: number;
  occupancy: number;
}

interface FinancialBuildingRow {
  id: number;
  name: string;
  ownerName?: string | null;
  count: number;
  monthlyIncome: number;
}

interface FinancialOwnerRow {
  id?: number;
  name: string;
  count: number;
  monthlyIncome: number;
}

interface ReportUnitRow {
  id: number;
  projectName: string;
  unitNumber: string;
  floor?: string | number | null;
  area?: string | number | null;
  status: string;
  tenantName?: string | null;
  rentValue?: number | null;
  contractStart?: string | null;
  contractEnd?: string | null;
}

interface ExpiringContractRow {
  id: number;
  tenantName: string;
  projectName: string;
  unitNumber: string;
  contractEnd: string;
  daysRemaining: number;
  monthlyRent: number;
}

interface ReportResponse {
  summary?: OccupancySummary;
  buildings?: OccupancyBuildingRow[];
  totalMonthlyIncome?: number;
  activeContracts?: number;
  byBuilding?: FinancialBuildingRow[];
  byOwner?: FinancialOwnerRow[];
  units?: ReportUnitRow[];
  contracts?: ExpiringContractRow[];
}

export default function ReportsPage() {
  const { lang } = useLanguage();
  const isAr = lang === 'ar';
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<Tab>('occupancy');
  
  // Filters
  const [projectId, setProjectId] = useState<string>('');
  const [district, setDistrict] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [daysFilter, setDaysFilter] = useState<number>(30);

  // Projects for dropdown
  const { data: projectsData } = useApi<ProjectOptionItem[] | { data?: ProjectOptionItem[] }>(
    '/projects',
    []
  );
  const projectItems = Array.isArray(projectsData)
    ? projectsData
    : projectsData?.data || [];

  const projectOptions = [
    { value: '', label: isAr ? 'جميع المشاريع' : 'All Projects' },
    ...projectItems.map((p) => ({ value: String(p.id), label: p.name })),
  ];

  // Fetch report data
  const { data, isLoading } = useApi<ReportResponse>(
    `/reports?type=${activeTab}${projectId ? `&projectId=${encodeURIComponent(projectId)}` : ''}${district ? `&district=${encodeURIComponent(district)}` : ''}${statusFilter ? `&status=${encodeURIComponent(statusFilter)}` : ''}${dateFrom ? `&from=${encodeURIComponent(dateFrom)}` : ''}${dateTo ? `&to=${encodeURIComponent(dateTo)}` : ''}&days=${daysFilter}`,
    [activeTab, projectId, district, statusFilter, dateFrom, dateTo, daysFilter]
  );

  const handlePrint = () => {
    const win = window.open('', '_blank', 'width=1100,height=900');
    if (!win || !data) return;

    const gold = '#cea26e';
    const tabLabels: Record<Tab, string> = {
      occupancy: isAr ? 'تقرير الإشغال والوحدات' : 'Occupancy Report',
      financial: isAr ? 'التقرير المالي' : 'Financial Report',
      units: isAr ? 'قائمة الوحدات' : 'Units List',
      expiring: isAr ? 'العقود المنتهية وقيد الانتهاء' : 'Expiring Contracts',
    };

    const fmtCur = (n: number) => `OMR ${Number(n || 0).toFixed(3)}`;
    const fmtDate = (d?: string | null) =>
      d
        ? new Date(d).toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })
        : '-';

    let body = '';

    if (activeTab === 'occupancy' && data.summary) {
      const s = data.summary;
      body = `
        <div class="stats">
          <div class="stat"><div class="val">${Number(s.totalUnits || 0)}</div><div class="lbl">${isAr ? 'إجمالي الوحدات' : 'Total Units'}</div></div>
          <div class="stat"><div class="val blue">${Number(s.totalRented || 0)}</div><div class="lbl">${isAr ? 'المؤجرة' : 'Rented'}</div></div>
          <div class="stat"><div class="val green">${Number(s.totalVacant || 0)}</div><div class="lbl">${isAr ? 'الشاغرة' : 'Vacant'}</div></div>
          <div class="stat"><div class="val gold">${Number(s.totalOccupancy || 0).toFixed(1)}%</div><div class="lbl">${isAr ? 'نسبة الإشغال' : 'Occupancy'}</div></div>
        </div>
        <table><thead><tr><th>${isAr ? 'المشروع' : 'Project'}</th><th>${isAr ? 'المالك' : 'Owner'}</th><th>${isAr ? 'الإجمالي' : 'Total'}</th><th>${isAr ? 'مؤجر' : 'Rented'}</th><th>${isAr ? 'شاغر' : 'Vacant'}</th><th>${isAr ? 'الإشغال' : 'Occupancy'}</th></tr></thead><tbody>
          ${(data.buildings || []).map((b) => `<tr><td><b>${escapeHtml(b.name)}</b></td><td>${escapeHtml(b.ownerName || '-')}</td><td>${Number(b.units || 0)}</td><td style="color:#2563eb">${Number(b.rented || 0)}</td><td style="color:#16a34a">${Number(b.vacant || 0)}</td><td class="gold">${Number(b.occupancy || 0).toFixed(1)}%</td></tr>`).join('')}
        </tbody></table>`;
    } else if (activeTab === 'financial' && data.byBuilding) {
      body = `
        <div class="stats">
          <div class="stat"><div class="val gold">${escapeHtml(fmtCur(data.totalMonthlyIncome ?? 0))}</div><div class="lbl">${isAr ? 'الدخل الشهري' : 'Monthly Income'}</div></div>
          <div class="stat"><div class="val">${Number(data.activeContracts ?? 0)}</div><div class="lbl">${isAr ? 'العقود النشطة' : 'Active Contracts'}</div></div>
        </div>
        <h2>${isAr ? 'حسب المشروع' : 'By Project'}</h2>
        <table><thead><tr><th>${isAr ? 'المشروع' : 'Project'}</th><th>${isAr ? 'المالك' : 'Owner'}</th><th>${isAr ? 'العقود' : 'Contracts'}</th><th>${isAr ? 'الدخل الشهري' : 'Monthly Income'}</th></tr></thead><tbody>
          ${(data.byBuilding || []).map((b) => `<tr><td><b>${escapeHtml(b.name)}</b></td><td>${escapeHtml(b.ownerName || '-')}</td><td>${Number(b.count || 0)}</td><td class="gold">${escapeHtml(fmtCur(b.monthlyIncome))}</td></tr>`).join('')}
        </tbody></table>
        <h2>${isAr ? 'حسب المالك' : 'By Owner'}</h2>
        <table><thead><tr><th>${isAr ? 'المالك' : 'Owner'}</th><th>${isAr ? 'العقود' : 'Contracts'}</th><th>${isAr ? 'الدخل الشهري' : 'Monthly Income'}</th></tr></thead><tbody>
          ${(data.byOwner || []).map((o) => `<tr><td><b>${escapeHtml(o.name)}</b></td><td>${Number(o.count || 0)}</td><td class="gold">${escapeHtml(fmtCur(o.monthlyIncome))}</td></tr>`).join('')}
        </tbody></table>`;
    } else if (activeTab === 'units' && data.units) {
      body = `<table><thead><tr><th>${isAr ? 'المشروع' : 'Project'}</th><th>${isAr ? 'الوحدة' : 'Unit'}</th><th>${isAr ? 'الطابق' : 'Floor'}</th><th>${isAr ? 'المساحة' : 'Area'}</th><th>${isAr ? 'الحالة' : 'Status'}</th><th>${isAr ? 'المستأجر' : 'Tenant'}</th><th>${isAr ? 'الإيجار' : 'Rent'}</th><th>${isAr ? 'البداية' : 'Start'}</th><th>${isAr ? 'النهاية' : 'End'}</th></tr></thead><tbody>
        ${(data.units || []).map((u) => `<tr><td>${escapeHtml(u.projectName)}</td><td>${escapeHtml(u.unitNumber)}</td><td>${escapeHtml(u.floor ?? '-')}</td><td>${escapeHtml(u.area ?? '-')}</td><td>${escapeHtml(u.status)}</td><td>${escapeHtml(u.tenantName || '-')}</td><td class="gold">${escapeHtml(fmtCur(u.rentValue ?? 0))}</td><td>${escapeHtml(fmtDate(u.contractStart))}</td><td>${escapeHtml(fmtDate(u.contractEnd))}</td></tr>`).join('')}
      </tbody></table>`;
    } else if (activeTab === 'expiring' && data.contracts) {
      body = `<table><thead><tr><th>${isAr ? 'المستأجر' : 'Tenant'}</th><th>${isAr ? 'المشروع' : 'Project'}</th><th>${isAr ? 'الوحدة' : 'Unit'}</th><th>${isAr ? 'تاريخ الانتهاء' : 'End Date'}</th><th>${isAr ? 'المتبقي' : 'Days Left'}</th><th>${isAr ? 'الإيجار الشهري' : 'Monthly Rent'}</th></tr></thead><tbody>
        ${(data.contracts || []).map((c) => `<tr><td><b>${escapeHtml(c.tenantName)}</b></td><td>${escapeHtml(c.projectName)}</td><td>${escapeHtml(c.unitNumber)}</td><td>${escapeHtml(fmtDate(c.contractEnd))}</td><td style="color:${c.daysRemaining<=7?'#dc2626':c.daysRemaining<=30?'#ea580c':'#ca8a04'};font-weight:600">${Number(c.daysRemaining || 0)} ${isAr ? 'يوم' : 'days'}</td><td class="gold">${escapeHtml(fmtCur(c.monthlyRent))}</td></tr>`).join('')}
      </tbody></table>`;
    }

    const html = `<!DOCTYPE html><html dir="${isAr ? 'rtl' : 'ltr'}"><head><title>${escapeHtml(tabLabels[activeTab])}</title><style>
      body{font-family:'Segoe UI',Arial,sans-serif;padding:24px;color:#1a1a1a;font-size:13px;margin:0}
      h1{color:${gold};margin:0 0 4px;font-size:20px}h2{color:${gold};margin:20px 0 8px;font-size:15px}
      p{margin:0;color:#555;font-size:12px}.header{text-align:center;border-bottom:2px solid ${gold};padding-bottom:16px;margin-bottom:20px}
      .stats{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:20px}
      .stat{background:#f9f9f9;border:1px solid #e5e5e5;border-radius:8px;padding:14px;text-align:center}
      .val{font-size:26px;font-weight:bold;color:#333}.val.gold{color:${gold}}.val.blue{color:#2563eb}.val.green{color:#16a34a}
      .lbl{font-size:11px;color:#888;margin-top:2px}
      table{width:100%;border-collapse:collapse;margin-top:8px;font-size:12px}
      th{background:#f3f3f3;padding:9px 10px;text-align:${isAr ? 'right' : 'left'};font-weight:600;border:1px solid #ddd;color:#444}
      td{padding:7px 10px;border:1px solid #e0e0e0;vertical-align:middle}tr:nth-child(even)td{background:#fafafa}
      .gold{color:${gold};font-weight:600}@media print{body{padding:12px}}
    </style></head><body>
      <div class="header"><h1>${isAr ? 'تلال البداية العقارية — إدارة العقارات' : 'Telal Al-Bidaya — Property Management'}</h1>
      <p>${escapeHtml(tabLabels[activeTab])} &nbsp;|&nbsp; ${isAr ? 'تاريخ الطباعة:' : 'Printed:'} ${escapeHtml(new Date().toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'}))}</p></div>
      ${body}
    </body></html>`;
    if (openStoredPdf(win, 'report', html, activeTab + '-report.pdf')) return;
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => { win.print(); }, 500);
  };

  const handleExportExcel = () => {
    if (!data) {
      toast({ type: 'error', message: isAr ? 'لا توجد بيانات متاحة للتصدير' : 'No data to export' });
      return;
    }

    if (activeTab === 'occupancy' && data.buildings) {
      exportToExcel<OccupancyBuildingRow>({
        fileName: `Telal_Occupancy_Report_${new Date().toISOString().split('T')[0]}`,
        sheetName: isAr ? 'تقرير الإشغال' : 'Occupancy',
        columns: [
          { header: isAr ? 'المشروع' : 'Project', key: 'name' },
          { header: isAr ? 'المالك' : 'Owner', key: 'ownerName' },
          { header: isAr ? 'إجمالي الوحدات' : 'Total Units', key: 'units' },
          { header: isAr ? 'الوحدات المؤجرة' : 'Rented Units', key: 'rented' },
          { header: isAr ? 'الوحدات الشاغرة' : 'Vacant Units', key: 'vacant' },
          { header: isAr ? 'نسبة الإشغال %' : 'Occupancy %', render: (b) => `${Number(b.occupancy || 0).toFixed(1)}%` },
        ],
        data: data.buildings,
      });
    } else if (activeTab === 'financial') {
      exportToExcel<FinancialBuildingRow | FinancialOwnerRow>({
        fileName: `Telal_Financial_Report_${new Date().toISOString().split('T')[0]}`,
        sheetName: isAr ? 'التقرير المالي' : 'Financial',
        columns: [
          { header: isAr ? 'المشروع / الجهة' : 'Project / Entity', key: 'name' },
          { header: isAr ? 'المالك' : 'Owner', key: 'ownerName' },
          { header: isAr ? 'عدد العقود' : 'Contracts Count', key: 'count' },
          { header: isAr ? 'الدخل الشهري (ر.ع)' : 'Monthly Income (OMR)', render: (b) => Number(b.monthlyIncome || 0).toFixed(3) },
        ],
        data: data.byBuilding || data.byOwner || [],
      });
    } else if (activeTab === 'units' && data.units) {
      exportToExcel<ReportUnitRow>({
        fileName: `Telal_Units_Report_${new Date().toISOString().split('T')[0]}`,
        sheetName: isAr ? 'الوحدات' : 'Units',
        columns: [
          { header: isAr ? 'المشروع' : 'Project', key: 'projectName' },
          { header: isAr ? 'رقم الوحدة' : 'Unit', key: 'unitNumber' },
          { header: isAr ? 'الطابق' : 'Floor', key: 'floor' },
          { header: isAr ? 'المساحة' : 'Area', key: 'area' },
          { header: isAr ? 'الحالة' : 'Status', key: 'status' },
          { header: isAr ? 'المستأجر' : 'Tenant', key: 'tenantName' },
          { header: isAr ? 'الإيجار (ر.ع)' : 'Rent (OMR)', render: (u) => Number(u.rentValue || 0).toFixed(3) },
          { header: isAr ? 'بداية العقد' : 'Start Date', key: 'contractStart' },
          { header: isAr ? 'نهاية العقد' : 'End Date', key: 'contractEnd' },
        ],
        data: data.units,
      });
    } else if (activeTab === 'expiring' && data.contracts) {
      exportToExcel<ExpiringContractRow>({
        fileName: `Telal_Expiring_Contracts_${new Date().toISOString().split('T')[0]}`,
        sheetName: isAr ? 'العقود المنتهية' : 'Expiring Contracts',
        columns: [
          { header: isAr ? 'المستأجر' : 'Tenant', key: 'tenantName' },
          { header: isAr ? 'المشروع' : 'Project', key: 'projectName' },
          { header: isAr ? 'رقم الوحدة' : 'Unit', key: 'unitNumber' },
          { header: isAr ? 'تاريخ الانتهاء' : 'End Date', key: 'contractEnd' },
          { header: isAr ? 'الأيام المتبقية' : 'Days Left', key: 'daysRemaining' },
          { header: isAr ? 'الإيجار الشهري (ر.ع)' : 'Monthly Rent (OMR)', render: (c) => Number(c.monthlyRent || 0).toFixed(3) },
        ],
        data: data.contracts,
      });
    }

    toast({ type: 'success', message: isAr ? 'تم تصدير التقرير إلى Excel' : 'Report exported to Excel' });
  };

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1 className="text-display">{isAr ? 'التقارير التحليلية' : 'Reports'}</h1>
        <ExportActions
          onExportExcel={handleExportExcel}
          onExportPdf={handlePrint}
          pdfLabel={isAr ? 'طباعة / PDF' : 'Print / PDF'}
        />
      </div>

      <div className={styles.tabs}>
        <button 
          className={`${styles.tab} ${activeTab === 'occupancy' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('occupancy')}
        >
          {isAr ? 'تقرير الإشغال' : 'Occupancy Report'}
        </button>
        <button 
          className={`${styles.tab} ${activeTab === 'financial' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('financial')}
        >
          {isAr ? 'التقرير المالي' : 'Financial Report'}
        </button>
        <button 
          className={`${styles.tab} ${activeTab === 'units' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('units')}
        >
          {isAr ? 'قائمة الوحدات' : 'Units List'}
        </button>
        <button 
          className={`${styles.tab} ${activeTab === 'expiring' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('expiring')}
        >
          {isAr ? 'العقود المنتهية' : 'Expiring Contracts'}
        </button>
      </div>

      <div className="glass-card">
        <div className={styles.filters}>
          <div style={{ width: 200 }}>
            <Select 
              value={projectId}
              onChange={setProjectId}
              options={projectOptions}
              placeholder={isAr ? 'اختر المشروع' : 'Select Project'}
            />
          </div>
          
          {activeTab === 'occupancy' && (
            <div style={{ width: 200 }}>
              <Input 
                value={district}
                onChange={setDistrict}
                placeholder={isAr ? 'تصفية بالمنطقة...' : 'Filter District...'}
                icon={<Search size={16} />}
              />
            </div>
          )}

          {activeTab === 'units' && (
            <div style={{ width: 200 }}>
              <Select 
                value={statusFilter}
                onChange={setStatusFilter}
                options={[
                  { value: '', label: isAr ? 'جميع الحالات' : 'All Statuses' },
                  { value: 'rented', label: isAr ? 'مؤجر' : 'Rented' },
                  { value: 'vacant', label: isAr ? 'شاغر' : 'Vacant' },
                  { value: 'maintenance', label: isAr ? 'صيانة' : 'Maintenance' }
                ]}
                placeholder={isAr ? 'الحالة' : 'Filter Status'}
              />
            </div>
          )}

          {(activeTab === 'financial' || activeTab === 'units') && (
            <>
              <Input 
                type="date"
                value={dateFrom}
                onChange={setDateFrom}
                placeholder={isAr ? 'من تاريخ' : 'From Date'}
              />
              <Input 
                type="date"
                value={dateTo}
                onChange={setDateTo}
                placeholder={isAr ? 'إلى تاريخ' : 'To Date'}
              />
            </>
          )}

          {activeTab === 'expiring' && (
            <div className={styles.chips}>
              {[30, 60, 90].map(days => (
                <button
                  key={days}
                  className={`${styles.chip} ${daysFilter === days ? styles.chipActive : ''}`}
                  onClick={() => setDaysFilter(days)}
                >
                  {days} {isAr ? 'يوم' : 'Days'}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {isLoading ? (
        <div style={{ padding: 40, textAlign: 'center', color: 'var(--color-text-muted)' }}>
          {isAr ? 'جارٍ تحميل بيانات التقرير...' : 'Loading report data...'}
        </div>
      ) : !data ? (
        <EmptyState
          icon={AlertTriangle}
          title={isAr ? 'لا توجد بيانات' : 'No Data'}
          description={isAr ? 'تعذر تحميل بيانات التقرير' : 'Could not load report data'}
        />
      ) : (
        <>
          {/* OCCUPANCY */}
          {activeTab === 'occupancy' && data.summary && (
            <>
              <div className={styles.kpiGrid}>
                <div className={`glass-card ${styles.kpiCard}`}>
                  <span className={styles.kpiLabel}>{isAr ? 'إجمالي الوحدات' : 'Total Units'}</span>
                  <span className={styles.kpiValue}>{data.summary.totalUnits}</span>
                </div>
                <div className={`glass-card ${styles.kpiCard}`}>
                  <span className={styles.kpiLabel}>{isAr ? 'الوحدات المؤجرة' : 'Rented Units'}</span>
                  <span className={styles.kpiValue}>{data.summary.totalRented}</span>
                </div>
                <div className={`glass-card ${styles.kpiCard}`}>
                  <span className={styles.kpiLabel}>{isAr ? 'الوحدات الشاغرة' : 'Vacant Units'}</span>
                  <span className={styles.kpiValue}>{data.summary.totalVacant}</span>
                </div>
                <div className={`glass-card ${styles.kpiCard}`}>
                  <span className={styles.kpiLabel}>{isAr ? 'نسبة الإشغال' : 'Occupancy Rate'}</span>
                  <span className={styles.kpiValue}>{Number(data.summary.totalOccupancy).toFixed(1)}%</span>
                </div>
              </div>
              
              <div className={`glass-card ${styles.tableWrap}`}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>{isAr ? 'المشروع' : 'Project'}</th>
                      <th>{isAr ? 'المالك' : 'Owner'}</th>
                      <th>{isAr ? 'الوحدات' : 'Units'}</th>
                      <th>{isAr ? 'مؤجر' : 'Rented'}</th>
                      <th>{isAr ? 'شاغر' : 'Vacant'}</th>
                      <th>{isAr ? 'نسبة الإشغال' : 'Occupancy'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data.buildings || []).map((b) => (
                      <tr key={b.id}>
                        <td>{b.name}</td>
                        <td>{b.ownerName || '-'}</td>
                        <td>{b.units}</td>
                        <td>{b.rented}</td>
                        <td>{b.vacant}</td>
                        <td style={{ minWidth: 150 }}>
                          {Number(b.occupancy).toFixed(1)}%
                          <div className={styles.progressBar}>
                            <div className={styles.progressFill} style={{ width: b.occupancy + '%' }} />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {/* FINANCIAL */}
          {activeTab === 'financial' && data.byBuilding && (
            <>
              <div className={styles.kpiGrid} style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
                <div className={`glass-card ${styles.kpiCard}`}>
                  <span className={styles.kpiLabel}>{isAr ? 'إجمالي الدخل الشهري' : 'Total Monthly Income'}</span>
                  <span className={styles.kpiValue}>{formatCurrency(data.totalMonthlyIncome ?? 0)}</span>
                </div>
                <div className={`glass-card ${styles.kpiCard}`}>
                  <span className={styles.kpiLabel}>{isAr ? 'العقود النشطة' : 'Active Contracts'}</span>
                  <span className={styles.kpiValue}>{data.activeContracts}</span>
                </div>
              </div>

              <div className={`glass-card ${styles.tableWrap}`}>
                <h3 style={{ padding: '16px', margin: 0, borderBottom: '1px solid var(--color-border)' }}>
                  {isAr ? 'الإيرادات حسب المشروع' : 'Income by Project'}
                </h3>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>{isAr ? 'المشروع' : 'Project'}</th>
                      <th>{isAr ? 'المالك' : 'Owner'}</th>
                      <th>{isAr ? 'العقود النشطة' : 'Active Contracts'}</th>
                      <th>{isAr ? 'الدخل الشهري' : 'Monthly Income'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.byBuilding.map((b) => (
                      <tr key={b.id}>
                        <td>{b.name}</td>
                        <td>{b.ownerName || '-'}</td>
                        <td>{b.count}</td>
                        <td>{formatCurrency(b.monthlyIncome)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {/* UNITS */}
          {activeTab === 'units' && data.units && (
            <div className={`glass-card ${styles.tableWrap}`}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>{isAr ? 'المشروع' : 'Project'}</th>
                    <th>{isAr ? 'رقم الوحدة' : 'Unit No.'}</th>
                    <th>{isAr ? 'الحالة' : 'Status'}</th>
                    <th>{isAr ? 'المستأجر' : 'Tenant'}</th>
                    <th>{isAr ? 'الإيجار' : 'Rent'}</th>
                    <th>{isAr ? 'تاريخ البدء' : 'Start Date'}</th>
                    <th>{isAr ? 'تاريخ الانتهاء' : 'End Date'}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.units.map((u) => {
                    const statusClass = 
                      u.status === 'rented' ? styles.badgeBlue :
                      u.status === 'vacant' ? styles.badgeGreen :
                      styles.badgeOrange;
                      
                    return (
                      <tr key={u.id}>
                        <td>{u.projectName}</td>
                        <td>
                          {u.unitNumber}
                          <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                            {isAr ? 'طابق:' : 'Fl:'} {u.floor} | {isAr ? 'مساحة:' : 'Area:'} {u.area}
                          </div>
                        </td>
                        <td>
                          <span className={`${styles.badge} ${statusClass}`}>
                            {isAr ? (u.status === 'rented' ? 'مؤجر' : u.status === 'vacant' ? 'شاغر' : 'صيانة') : u.status}
                          </span>
                        </td>
                        <td>{u.tenantName || '-'}</td>
                        <td>{formatCurrency(u.rentValue || 0)}</td>
                        <td>{u.contractStart ? formatDate(u.contractStart) : '-'}</td>
                        <td>{u.contractEnd ? formatDate(u.contractEnd) : '-'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* EXPIRING */}
          {activeTab === 'expiring' && data.contracts && (
            <>
              {data.contracts.length > 0 && (
                <div style={{ background: 'rgba(239,68,68,0.1)', color: '#ef4444', padding: 16, borderRadius: 8, border: '1px solid rgba(239,68,68,0.2)' }}>
                  <strong>{isAr ? 'تنبيه:' : 'Warning:'}</strong>{' '}
                  {isAr ? `لديك ${data.contracts.length} عقد ينتهي خلال ${daysFilter} يوماً.` : `You have ${data.contracts.length} contracts expiring within ${daysFilter} days.`}
                </div>
              )}
              <div className={`glass-card ${styles.tableWrap}`}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>{isAr ? 'المستأجر' : 'Tenant'}</th>
                      <th>{isAr ? 'المشروع' : 'Project'}</th>
                      <th>{isAr ? 'الوحدة' : 'Unit'}</th>
                      <th>{isAr ? 'تاريخ الانتهاء' : 'End Date'}</th>
                      <th>{isAr ? 'الأيام المتبقية' : 'Days Remaining'}</th>
                      <th>{isAr ? 'الإيجار الشهري' : 'Monthly Rent'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.contracts.map((c) => (
                      <tr key={c.id}>
                        <td>{c.tenantName}</td>
                        <td>{c.projectName}</td>
                        <td>{c.unitNumber}</td>
                        <td>{formatDate(c.contractEnd)}</td>
                        <td>
                          <span style={{ 
                            color: c.daysRemaining <= 7 ? '#ef4444' : c.daysRemaining <= 30 ? '#f97316' : 'inherit',
                            fontWeight: c.daysRemaining <= 30 ? 600 : 400
                          }}>
                            {c.daysRemaining} {isAr ? 'يوم' : 'days'}
                          </span>
                        </td>
                        <td>{formatCurrency(c.monthlyRent)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
