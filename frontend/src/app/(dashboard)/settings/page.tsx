'use client';

import { useState } from 'react';
import {
  Server, User, Globe, AlertTriangle,
  Building2, FolderKanban, Users, KeyRound, ScrollText,
  Files, Lock, ShieldCheck, Database,
  FileSpreadsheet
} from 'lucide-react';
import { useApi } from '@/hooks/useApi';
import { useToast } from '@/hooks/useToast';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { api } from '@/lib/apiFetch';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { exportToExcel, exportMultiSheetExcel } from '@/lib/exportUtils';
import { getInitials } from '@/lib/utils';
import type { Property, Rental, Transaction, Customer, Project } from '@/types';
import styles from './page.module.css';

function extractList<T>(res: T[] | { data?: T[] } | null | undefined): T[] {
  if (Array.isArray(res)) return res;
  return res?.data || [];
}

type Tab = 'system' | 'account' | 'preferences' | 'data';

export default function SettingsPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const { lang, toggleLanguage } = useLanguage();
  const isAr = lang === 'ar';
  const [activeTab, setActiveTab] = useState<Tab>('system');

  // Storage Info
  const { data: storageInfo, isLoading: storageLoading } = useApi<{
    properties?: number;
    projects?: number;
    customers?: number;
    documents?: number;
    contracts?: number;
    rentals?: number;
  }>('/storage/info', []);

  // Password State
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oldPassword || !newPassword || !confirmPassword) {
      toast({
        type: 'error',
        message: isAr ? 'يرجى ملء جميع حقول كلمة المرور' : 'Please fill all password fields',
      });
      return;
    }
    if (newPassword.length < 8) {
      toast({
        type: 'error',
        message: isAr ? 'كلمة المرور يجب أن لا تقل عن 8 أحرف' : 'Password must be at least 8 characters',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({
        type: 'error',
        message: isAr ? 'كلمات المرور غير متطابقة' : 'Passwords do not match',
      });
      return;
    }

    setPasswordLoading(true);
    try {
      await api.post('/auth/change-password', {
        old_password: oldPassword,
        new_password: newPassword,
      });
      toast({
        type: 'success',
        message: isAr ? 'تم تغيير كلمة المرور بنجاح' : 'Password changed successfully',
      });
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : (isAr ? 'فشل تغيير كلمة المرور' : 'Failed to change password');
      toast({ type: 'error', message });
    } finally {
      setPasswordLoading(false);
    }
  };

  const [exporting, setExporting] = useState<string | null>(null);

  const handleExportData = async (type: 'Properties' | 'Rentals' | 'Transactions' | 'FullDatabase') => {
    setExporting(type);
    toast({
      type: 'info',
      message: isAr ? `جاري تصدير بيانات (${type})...` : `Exporting ${type} to Excel...`,
    });

    try {
      if (type === 'Properties') {
        const items = await api.get<Property[] | { data?: Property[] }>('/properties');
        const list = extractList(items);
        exportToExcel<Property>({
          fileName: `Telal_Properties_Backup_${new Date().toISOString().split('T')[0]}`,
          sheetName: isAr ? 'العقارات' : 'Properties',
          columns: [
            { header: 'Code', key: 'code' },
            { header: 'Name', key: 'name' },
            { header: 'Type', key: 'type' },
            { header: 'Listing', key: 'listingType' },
            { header: 'Status', key: 'status' },
            { header: 'Price (OMR)', render: (p) => Number(p.price || 0).toFixed(3) },
            { header: 'Area (sqm)', key: 'areaSqm' },
            { header: 'Bedrooms', key: 'bedrooms' },
            { header: 'Bathrooms', key: 'bathrooms' },
            { header: 'Floor', key: 'floor' },
            { header: 'Unit Number', key: 'unitNumber' },
            { header: 'Project', key: 'projectName' },
          ],
          data: list,
        });
      } else if (type === 'Rentals') {
        const items = await api.get<Rental[] | { data?: Rental[] }>('/rentals');
        const list = extractList(items);
        exportToExcel<Rental>({
          fileName: `Telal_Rentals_Backup_${new Date().toISOString().split('T')[0]}`,
          sheetName: isAr ? 'عقود الإيجار' : 'Rentals',
          columns: [
            { header: 'Code', key: 'code' },
            { header: 'Property', key: 'propertyName' },
            { header: 'Unit', key: 'unitNumber' },
            { header: 'Tenant', key: 'customerName' },
            { header: 'Phone', key: 'customerPhone' },
            { header: 'Monthly Rent (OMR)', render: (r) => Number(r.monthlyRent || 0).toFixed(3) },
            { header: 'Deposit (OMR)', render: (r) => Number(r.deposit || 0).toFixed(3) },
            { header: 'Start Date', key: 'leaseStart' },
            { header: 'End Date', key: 'leaseEnd' },
            { header: 'Status', key: 'status' },
          ],
          data: list,
        });
      } else if (type === 'Transactions') {
        const items = await api.get<Transaction[] | { data?: Transaction[] }>('/transactions');
        const list = extractList(items);
        exportToExcel<Transaction>({
          fileName: `Telal_Transactions_Backup_${new Date().toISOString().split('T')[0]}`,
          sheetName: isAr ? 'المعاملات المالية' : 'Transactions',
          columns: [
            { header: 'Transaction No', key: 'transactionNo' },
            { header: 'Date', key: 'date' },
            { header: 'Category', key: 'category' },
            { header: 'Type', key: 'type' },
            { header: 'Amount (OMR)', render: (t) => Number(t.amount || 0).toFixed(3) },
            { header: 'Party', key: 'paidBy' },
            { header: 'Method', key: 'paymentMethod' },
            { header: 'Reference', key: 'reference' },
            { header: 'Status', key: 'status' },
          ],
          data: list,
        });
      } else if (type === 'FullDatabase') {
        const [propsRes, rentsRes, txnsRes, custsRes, projsRes] = await Promise.all([
          api.get<Property[] | { data?: Property[] }>('/properties').catch(() => [] as Property[]),
          api.get<Rental[] | { data?: Rental[] }>('/rentals').catch(() => [] as Rental[]),
          api.get<Transaction[] | { data?: Transaction[] }>('/transactions').catch(() => [] as Transaction[]),
          api.get<Customer[] | { data?: Customer[] }>('/customers').catch(() => [] as Customer[]),
          api.get<Project[] | { data?: Project[] }>('/projects').catch(() => [] as Project[]),
        ]);

        const props = extractList(propsRes);
        const rents = extractList(rentsRes);
        const txns = extractList(txnsRes);
        const custs = extractList(custsRes);
        const projs = extractList(projsRes);

        exportMultiSheetExcel({
          fileName: `Telal_Complete_Database_${new Date().toISOString().split('T')[0]}`,
          sheets: [
            {
              sheetName: isAr ? 'العقارات' : 'Properties',
              columns: [
                { header: 'Code', key: 'code' },
                { header: 'Name', key: 'name' },
                { header: 'Type', key: 'type' },
                { header: 'Status', key: 'status' },
                { header: 'Price (OMR)', render: (p) => Number((p as Property).price || 0).toFixed(3) },
                { header: 'Area (sqm)', key: 'areaSqm' },
                { header: 'Project', key: 'projectName' },
              ],
              data: props,
            },
            {
              sheetName: isAr ? 'المشاريع' : 'Projects',
              columns: [
                { header: 'Code', key: 'code' },
                { header: 'Name', key: 'name' },
                { header: 'Status', key: 'status' },
                { header: 'Budget (OMR)', render: (p) => Number((p as Project).budget || 0).toFixed(3) },
                { header: 'Total Units', key: 'totalUnits' },
              ],
              data: projs,
            },
            {
              sheetName: isAr ? 'العملاء والمستأجرين' : 'Customers',
              columns: [
                { header: 'Code', key: 'code' },
                { header: 'Full Name', key: 'fullName' },
                { header: 'Phone', key: 'phone' },
                { header: 'Email', key: 'email' },
                { header: 'Category', key: 'stakeholderCategory' },
              ],
              data: custs,
            },
            {
              sheetName: isAr ? 'عقود الإيجار' : 'Rentals',
              columns: [
                { header: 'Code', key: 'code' },
                { header: 'Property', key: 'propertyName' },
                { header: 'Tenant', key: 'customerName' },
                { header: 'Monthly Rent (OMR)', render: (r) => Number((r as Rental).monthlyRent || 0).toFixed(3) },
                { header: 'Start Date', key: 'leaseStart' },
                { header: 'End Date', key: 'leaseEnd' },
              ],
              data: rents,
            },
            {
              sheetName: isAr ? 'المعاملات المالية' : 'Transactions',
              columns: [
                { header: 'Transaction No', key: 'transactionNo' },
                { header: 'Date', key: 'date' },
                { header: 'Category', key: 'category' },
                { header: 'Type', key: 'type' },
                { header: 'Amount (OMR)', render: (t) => Number((t as Transaction).amount || 0).toFixed(3) },
                { header: 'Party', key: 'paidBy' },
                { header: 'Status', key: 'status' },
              ],
              data: txns,
            },
          ],
        });
      }
      toast({ type: 'success', message: isAr ? 'تم تصدير ملف Excel بنجاح' : 'Excel file exported successfully' });
    } catch {
      toast({ type: 'error', message: isAr ? 'فشل تصدير البيانات' : 'Failed to export data' });
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className={styles.page}>
      {/* Header */}
      <div className={styles.header}>
        <h1 className="text-display">{isAr ? 'إعدادات النظام والحساب' : 'Settings & Preferences'}</h1>
        <p className={styles.subtitle}>
          {isAr
            ? 'إدارة تفضيلات الواجهة، بيانات الأمان، ومراقبة حالة الخادم وقاعدة البيانات'
            : 'Manage system preferences, account credentials, and platform diagnostics'}
        </p>
      </div>

      {/* Horizontal Tabs Navigation */}
      <div className={styles.tabsNav}>
        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'system' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('system')}
        >
          <Server size={18} />
          <span>{isAr ? 'معلومات النظام' : 'System Info'}</span>
        </button>

        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'account' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('account')}
        >
          <User size={18} />
          <span>{isAr ? 'الحساب والأمان' : 'Account & Security'}</span>
        </button>

        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'preferences' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('preferences')}
        >
          <Globe size={18} />
          <span>{isAr ? 'تفضيلات اللغة' : 'Language & Display'}</span>
        </button>

        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'data' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('data')}
        >
          <Database size={18} />
          <span>{isAr ? 'إدارة البيانات' : 'Data & Backup'}</span>
        </button>
      </div>

      {/* Content Area */}
      <div className={styles.contentWrap}>
        {/* TAB 1: SYSTEM INFO */}
        {activeTab === 'system' && (
          <>
            {/* System Overview Banner Card */}
            <div className={styles.systemOverviewCard}>
              <div className={styles.systemOverviewLeft}>
                <div className={styles.systemIconWrap}>
                  <Server size={26} />
                </div>
                <div>
                  <h2 className={styles.systemTitle}>
                    {isAr ? 'منظومة تلال البداية لإدارة العقارات' : 'Telal Al-Bidaya Enterprise Suite'}
                  </h2>
                  <p className={styles.systemSubtitle}>
                    {isAr
                      ? 'الإصدار 2.4.0 • محرك FastAPI + PostgreSQL السحابي'
                      : 'Version 2.4.0 • FastAPI Core + Cloud PostgreSQL Engine'}
                  </p>
                </div>
              </div>

              <div className={styles.statusBadgeOnline}>
                <span className={styles.statusDot} />
                <span>{isAr ? 'النظام يعمل بكفاءة' : 'Online & Operational'}</span>
              </div>
            </div>

            {/* KPI Counts Grid */}
            <div className={styles.kpiGrid}>
              <div className={styles.kpiCard}>
                <div className={styles.kpiIcon}>
                  <Building2 size={22} />
                </div>
                <div className={styles.kpiInfo}>
                  <span className={styles.kpiLabel}>{isAr ? 'العقارات والوحدات' : 'Properties & Units'}</span>
                  <span className={styles.kpiVal}>{storageLoading ? '—' : storageInfo?.properties ?? 0}</span>
                </div>
              </div>

              <div className={styles.kpiCard}>
                <div className={styles.kpiIcon}>
                  <FolderKanban size={22} />
                </div>
                <div className={styles.kpiInfo}>
                  <span className={styles.kpiLabel}>{isAr ? 'المشاريع العقارية' : 'Real Estate Projects'}</span>
                  <span className={styles.kpiVal}>{storageLoading ? '—' : storageInfo?.projects ?? 0}</span>
                </div>
              </div>

              <div className={styles.kpiCard}>
                <div className={styles.kpiIcon}>
                  <Users size={22} />
                </div>
                <div className={styles.kpiInfo}>
                  <span className={styles.kpiLabel}>{isAr ? 'العملاء والمستأجرين' : 'Clients & Tenants'}</span>
                  <span className={styles.kpiVal}>{storageLoading ? '—' : storageInfo?.customers ?? 0}</span>
                </div>
              </div>

              <div className={styles.kpiCard}>
                <div className={styles.kpiIcon}>
                  <KeyRound size={22} />
                </div>
                <div className={styles.kpiInfo}>
                  <span className={styles.kpiLabel}>{isAr ? 'عقود الإيجار النشطة' : 'Active Leases'}</span>
                  <span className={styles.kpiVal}>{storageLoading ? '—' : storageInfo?.rentals ?? 0}</span>
                </div>
              </div>

              <div className={styles.kpiCard}>
                <div className={styles.kpiIcon}>
                  <ScrollText size={22} />
                </div>
                <div className={styles.kpiInfo}>
                  <span className={styles.kpiLabel}>{isAr ? 'العقود الموثقة' : 'Legal Contracts'}</span>
                  <span className={styles.kpiVal}>{storageLoading ? '—' : storageInfo?.contracts ?? 0}</span>
                </div>
              </div>

              <div className={styles.kpiCard}>
                <div className={styles.kpiIcon}>
                  <Files size={22} />
                </div>
                <div className={styles.kpiInfo}>
                  <span className={styles.kpiLabel}>{isAr ? 'مستندات الخزينة' : 'Vault Documents'}</span>
                  <span className={styles.kpiVal}>{storageLoading ? '—' : storageInfo?.documents ?? 0}</span>
                </div>
              </div>
            </div>
          </>
        )}

        {/* TAB 2: ACCOUNT & SECURITY */}
        {activeTab === 'account' && (
          <>
            {/* User Profile Card */}
            <div className={styles.profileCard}>
              <div className={styles.profileLeft}>
                <div className={styles.profileAvatar}>
                  {getInitials(user?.name || 'Telal Admin')}
                </div>
                <div>
                  <h2 className={styles.profileName}>{user?.name || 'Administrator'}</h2>
                  <p className={styles.profileEmail}>{user?.email || 'admin@telal.com'}</p>
                </div>
              </div>

              <div className={styles.roleBadge}>
                <ShieldCheck size={15} />
                <span>{isAr ? 'مدير النظام (Admin)' : 'System Administrator'}</span>
              </div>
            </div>

            {/* Change Password Card */}
            <div className={styles.cardSection}>
              <div className={styles.cardSectionHeader}>
                <h3 className={styles.cardTitle}>{isAr ? 'تحديث كلمة المرور' : 'Change Account Password'}</h3>
                <span style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
                  {isAr ? 'يجب أن لا تقل عن 8 خانات' : 'Minimum 8 characters'}
                </span>
              </div>

              <form onSubmit={handleChangePassword}>
                <div className={styles.passwordForm}>
                  <Input
                    label={isAr ? 'كلمة المرور الحالية *' : 'Current Password *'}
                    type="password"
                    placeholder="••••••••"
                    value={oldPassword}
                    onChange={setOldPassword}
                    required
                  />
                  <Input
                    label={isAr ? 'كلمة المرور الجديدة *' : 'New Password *'}
                    type="password"
                    placeholder="••••••••"
                    value={newPassword}
                    onChange={setNewPassword}
                    required
                  />
                  <Input
                    label={isAr ? 'تأكيد كلمة المرور الجديدة *' : 'Confirm New Password *'}
                    type="password"
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={setConfirmPassword}
                    required
                  />
                </div>

                <div className={styles.formSubmitRow}>
                  <Button type="submit" loading={passwordLoading} className="gap-2">
                    <Lock size={15} />
                    {isAr ? 'حفظ كلمة المرور الجديدة' : 'Update Password'}
                  </Button>
                </div>
              </form>
            </div>
          </>
        )}

        {/* TAB 3: LANGUAGE & PREFERENCES */}
        {activeTab === 'preferences' && (
          <>
            <div className={styles.cardSection}>
              <div className={styles.cardSectionHeader}>
                <h3 className={styles.cardTitle}>{isAr ? 'لغة الواجهة واتجاه العرض' : 'Interface Language & Layout'}</h3>
                <span style={{ fontSize: 13, color: 'var(--color-primary)' }}>
                  {isAr ? 'التبديل الفوري' : 'Instant Switching'}
                </span>
              </div>

              <div className={styles.languageGrid}>
                {/* English Option */}
                <div
                  className={`${styles.langCard} ${!isAr ? styles.langCardActive : ''}`}
                  onClick={() => {
                    if (isAr) {
                      toggleLanguage();
                      toast({ type: 'success', message: 'Language switched to English' });
                    }
                  }}
                >
                  <div className={styles.langCardLeft}>
                    <span className={styles.langFlag}>🇬🇧</span>
                    <div>
                      <h4 className={styles.langName}>English</h4>
                      <p className={styles.langDir}>Left-to-Right layout (LTR)</p>
                    </div>
                  </div>
                  <div className={`${styles.langRadio} ${!isAr ? styles.langRadioActive : ''}`}>
                    {!isAr && <div className={styles.langRadioInner} />}
                  </div>
                </div>

                {/* Arabic Option */}
                <div
                  className={`${styles.langCard} ${isAr ? styles.langCardActive : ''}`}
                  onClick={() => {
                    if (!isAr) {
                      toggleLanguage();
                      toast({ type: 'success', message: 'تم تحويل اللغة إلى العربية بنجاح' });
                    }
                  }}
                >
                  <div className={styles.langCardLeft}>
                    <span className={styles.langFlag}>🇴🇲</span>
                    <div>
                      <h4 className={styles.langName}>العربية</h4>
                      <p className={styles.langDir}>تنسيق كامل من اليمين إلى اليسار (RTL)</p>
                    </div>
                  </div>
                  <div className={`${styles.langRadio} ${isAr ? styles.langRadioActive : ''}`}>
                    {isAr && <div className={styles.langRadioInner} />}
                  </div>
                </div>
              </div>
            </div>

            {/* Regional & Financial Defaults */}
            <div className={styles.cardSection}>
              <div className={styles.cardSectionHeader}>
                <h3 className={styles.cardTitle}>{isAr ? 'الإعدادات الإقليمية والمالية' : 'Regional & Financial Defaults'}</h3>
              </div>

              <div className={styles.specList}>
                <div className={styles.specItem}>
                  <span className={styles.specLabel}>{isAr ? 'العملة الافتراضية' : 'Default Currency'}</span>
                  <span className={styles.specValue}>{isAr ? 'ريال عماني (ر.ع) — 3 خانات عشرية' : 'OMR (Omani Rial) — 3 Decimals'}</span>
                </div>

                <div className={styles.specItem}>
                  <span className={styles.specLabel}>{isAr ? 'المنطقة الزمنية' : 'Timezone'}</span>
                  <span className={styles.specValue}>Asia/Muscat (GMT+4)</span>
                </div>

                <div className={styles.specItem}>
                  <span className={styles.specLabel}>{isAr ? 'تنسيق التاريخ' : 'Date Format'}</span>
                  <span className={styles.specValue}>DD/MM/YYYY</span>
                </div>

                <div className={styles.specItem}>
                  <span className={styles.specLabel}>{isAr ? 'اتجاه الصفحة' : 'Page Flow'}</span>
                  <span className={styles.specValue}>{isAr ? 'من اليمين لليسار (RTL)' : 'Left-to-Right (LTR)'}</span>
                </div>
              </div>
            </div>
          </>
        )}

        {/* TAB 4: DATA MANAGEMENT & BACKUP */}
        {activeTab === 'data' && (
          <>
            <div className={styles.cardSection}>
              <div className={styles.cardSectionHeader}>
                <h3 className={styles.cardTitle}>{isAr ? 'تصدير البيانات والنسخ الاحتياطي' : 'Data Export & Excel Backups'}</h3>
                <span style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
                  {isAr ? 'جداول بيانات مايكروسوفت إكسل (.xlsx)' : 'Microsoft Excel (.xlsx) Format'}
                </span>
              </div>

              <div className={styles.exportGrid}>
                {/* Full Database Multi-Sheet */}
                <div className={styles.exportCard} style={{ gridColumn: '1 / -1', border: '1px solid var(--color-gold, #cea26e)', background: 'rgba(206, 162, 110, 0.05)' }}>
                  <div>
                    <h4 className={styles.exportTitle} style={{ color: 'var(--color-gold, #cea26e)', fontSize: 16 }}>
                      {isAr ? '📦 تصدير قاعدة البيانات الكاملة (مصنف إكسل متعدد الأوراق)' : '📦 Export Complete Database (Multi-Sheet Excel Workbook)'}
                    </h4>
                    <p className={styles.exportDesc}>
                      {isAr
                        ? 'تنزيل مصنف إكسل احترافي واحد يحتوي على أوراق مستقلة لكل من (العقارات، المشاريع، العملاء، عقود الإيجار، والمعاملات المالية).'
                        : 'Download a complete multi-tab Excel workbook containing dedicated sheets for Properties, Projects, Customers, Rentals, and Transactions.'}
                    </p>
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    loading={exporting === 'FullDatabase'}
                    onClick={() => handleExportData('FullDatabase')}
                    className="gap-2"
                  >
                    <FileSpreadsheet size={15} />
                    {isAr ? 'تصدير كامل البيانات (Excel)' : 'Export Full Database (Excel)'}
                  </Button>
                </div>

                <div className={styles.exportCard}>
                  <div>
                    <h4 className={styles.exportTitle}>{isAr ? 'سجل العقارات والوحدات' : 'Properties & Units'}</h4>
                    <p className={styles.exportDesc}>
                      {isAr
                        ? 'تصدير شامل لجميع بيانات الوحدات والمباني والأسعار وحالات الإشغال.'
                        : 'Export complete list of properties, buildings, rental rates, and occupancy status.'}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    loading={exporting === 'Properties'}
                    onClick={() => handleExportData('Properties')}
                    className="gap-2"
                  >
                    <FileSpreadsheet size={15} />
                    {isAr ? 'تصدير العقارات (Excel)' : 'Export Properties (Excel)'}
                  </Button>
                </div>

                <div className={styles.exportCard}>
                  <div>
                    <h4 className={styles.exportTitle}>{isAr ? 'سجل عقود الإيجار' : 'Rental Agreements'}</h4>
                    <p className={styles.exportDesc}>
                      {isAr
                        ? 'تصدير جميع عقود الإيجار والمدفوعات ومواعيد الاستحقاق وأرقام المستأجرين.'
                        : 'Export active and past lease agreements, payment due dates, and tenant contacts.'}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    loading={exporting === 'Rentals'}
                    onClick={() => handleExportData('Rentals')}
                    className="gap-2"
                  >
                    <FileSpreadsheet size={15} />
                    {isAr ? 'تصدير الإيجارات (Excel)' : 'Export Rentals (Excel)'}
                  </Button>
                </div>

                <div className={styles.exportCard}>
                  <div>
                    <h4 className={styles.exportTitle}>{isAr ? 'دفتر المعاملات المالية' : 'Financial Ledger'}</h4>
                    <p className={styles.exportDesc}>
                      {isAr
                        ? 'تصدير سجل سندات القبض والصرف، تسويات الملاك، وفواتير ضريبة القيمة المضافة.'
                        : 'Export all income vouchers, expense receipts, landlord payouts, and VAT invoices.'}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    loading={exporting === 'Transactions'}
                    onClick={() => handleExportData('Transactions')}
                    className="gap-2"
                  >
                    <FileSpreadsheet size={15} />
                    {isAr ? 'تصدير السجل المالي (Excel)' : 'Export Ledger (Excel)'}
                  </Button>
                </div>
              </div>
            </div>

            {/* Danger Zone */}
            <div className={styles.dangerCard}>
              <div className={styles.dangerHeader}>
                <AlertTriangle size={20} />
                <h3 className={styles.dangerTitle}>{isAr ? 'منطقة العمليات الحساسة (الخطر)' : 'Restricted Danger Zone'}</h3>
              </div>

              <p className={styles.dangerDesc}>
                {isAr
                  ? 'إعادة ضبط قاعدة البيانات سيؤدي إلى مسح جميع السجلات العقارية والمالية وسندات القبض نهائياً. هذه العملية مقفلة ومحمية افتراضياً.'
                  : 'Database purge and factory reset will permanently erase all properties, transactions, and tenant records. This action is restricted.'}
              </p>

              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <Button variant="outline" disabled style={{ color: '#ef4444', borderColor: 'rgba(239, 68, 68, 0.4)' }}>
                  {isAr ? 'إعادة ضبط المصنع (معطل للأمان)' : 'Factory Reset (Protected)'}
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
