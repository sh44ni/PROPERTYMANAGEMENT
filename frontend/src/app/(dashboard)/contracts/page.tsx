'use client';

import { useState, useMemo } from 'react';
import {
  FileText, Plus, Trash2,
  Edit, Printer, LayoutGrid, List, KeyRound,
  Building, Mail
} from 'lucide-react';
import { useApi } from '@/hooks/useApi';
import { useDebounce } from '@/hooks/useDebounce';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/useToast';
import { api } from '@/lib/apiFetch';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { EmptyState } from '@/components/ui/EmptyState';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ContractKPIs } from '@/components/contracts/ContractKPIs';
import { RentalContractDialog } from '@/components/contracts/RentalContractDialog';
import { SaleContractDialog } from '@/components/contracts/SaleContractDialog';
import { PrintableContractModal } from '@/components/contracts/PrintableContractModal';
import { SendContractEmailDialog } from '@/components/contracts/SendContractEmailDialog';
import { ContractTableView } from '@/components/contracts/ContractTableView';
import { ExportActions } from '@/components/ui/ExportActions';
import type { ExportPeriodRange } from '@/components/ui/ExportPeriodModal';
import { exportToExcel, exportToPdfTable } from '@/lib/exportUtils';
import { formatCurrency, formatDate } from '@/lib/formatters';
import type { RentalContract, SaleContract, Customer, Project, Property } from '@/types';
import styles from './page.module.css';

interface ContractsResponse {
  contracts: (RentalContract | SaleContract)[];
  rental: RentalContract[];
  sale: SaleContract[];
  total: number;
}

export default function ContractsPage() {
  const { toast } = useToast();
  const { lang } = useLanguage();
  const isAr = lang === 'ar';

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [filterType, setFilterType] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  // Dialog States
  const [rentalDialogOpen, setRentalDialogOpen] = useState(false);
  const [saleDialogOpen, setSaleDialogOpen] = useState(false);
  const [editRental, setEditRental] = useState<RentalContract | null>(null);
  const [editSale, setEditSale] = useState<SaleContract | null>(null);
  const [printableContract, setPrintableContract] = useState<RentalContract | SaleContract | null>(null);
  const [emailContract, setEmailContract] = useState<RentalContract | SaleContract | null>(null);
  const [deleteContract, setDeleteContract] = useState<RentalContract | SaleContract | null>(null);

  // APIs
  const {
    data: contractsData,
    refetch,
  } = useApi<ContractsResponse>('/contracts');

  const compact = process.env.NEXT_PUBLIC_TELAL_SERVERLESS === 'true' ? '?compact=contract' : '';
  const { data: customers } = useApi<Customer[]>(rentalDialogOpen || saleDialogOpen ? '/customers' + compact : null);
  const { data: projects } = useApi<Project[]>(saleDialogOpen ? '/projects' : null);
  const { data: properties } = useApi<Property[]>(rentalDialogOpen ? '/properties' : null);

  const rentalList = useMemo(() => contractsData?.rental ?? [], [contractsData]);
  const saleList = useMemo(() => contractsData?.sale ?? [], [contractsData]);
  const allContracts = useMemo(() => contractsData?.contracts ?? [], [contractsData]);

  const isRentalContract = (c: RentalContract | SaleContract): c is RentalContract => {
    return 'monthlyRent' in c || (c.contractNumber || '').startsWith('RNT');
  };

  // Filtered List
  const filteredContracts = useMemo(() => {
    return allContracts.filter((c) => {
      const isRental = isRentalContract(c);

      // Type filter
      if (filterType === 'rental' && !isRental) return false;
      if (filterType === 'sale' && isRental) return false;
      if (filterType === 'signed' && c.status !== 'signed' && c.status !== 'completed') return false;
      if (filterType === 'draft' && c.status !== 'draft') return false;

      // Search filter
      if (debouncedSearch.trim()) {
        const s = debouncedSearch.toLowerCase().trim();
        const no = (c.contractNumber || '').toLowerCase();
        const partyName = isRental
          ? ((c as RentalContract).tenantName || '').toLowerCase()
          : ((c as SaleContract).buyerName || '').toLowerCase();
        const sellerName = isRental
          ? ((c as RentalContract).landlordName || '').toLowerCase()
          : ((c as SaleContract).sellerName || '').toLowerCase();
        const loc = isRental
          ? ((c as RentalContract).propertyBuildingName || (c as RentalContract).propertyLocation || '').toLowerCase()
          : ((c as SaleContract).propertyWilaya || '').toLowerCase();

        return no.includes(s) || partyName.includes(s) || sellerName.includes(s) || loc.includes(s);
      }

      return true;
    });
  }, [allContracts, filterType, debouncedSearch]);

  // Handle Edit Action
  const handleEdit = (contract: RentalContract | SaleContract) => {
    const isRental = isRentalContract(contract);
    if (isRental) {
      setEditRental(contract as RentalContract);
      setRentalDialogOpen(true);
    } else {
      setEditSale(contract as SaleContract);
      setSaleDialogOpen(true);
    }
  };

  // Handle Delete Action
  const handleDeleteConfirm = async () => {
    if (!deleteContract) return;
    const isRental = isRentalContract(deleteContract);
    const type = isRental ? 'rental' : 'sale';

    try {
      await api.delete(`/contracts/${type}/${deleteContract.id}`);
      toast({ type: 'success', message: 'Contract deleted successfully' });
      setDeleteContract(null);
      refetch();
    } catch {
      toast({ type: 'error', message: 'Failed to delete contract' });
    }
  };

  // Export to Excel & PDF
  const handleExportExcel = (itemsToExport: (RentalContract | SaleContract)[] = filteredContracts, period?: ExportPeriodRange) => {
    if (!itemsToExport.length) {
      toast({ type: 'info', message: isAr ? 'لا توجد عقود للتصدير' : 'No contracts to export' });
      return;
    }

    const pLabel = period?.periodLabel || (isAr ? 'جميع الفترات' : 'All Time');

    exportToExcel({
      fileName: `Telal_Contracts_${new Date().toISOString().split('T')[0]}`,
      sheetName: isAr ? 'العقود' : 'Contracts',
      periodLabel: pLabel,
      columns: [
        { header: isAr ? 'رقم العقد' : 'Contract No', key: 'contractNumber' },
        {
          header: isAr ? 'نوع العقد' : 'Type',
          render: (c) => (isRentalContract(c) ? (isAr ? 'إيجار' : 'Rental') : (isAr ? 'بيع وبناء' : 'Sale & Build')),
        },
        { header: isAr ? 'الحالة' : 'Status', key: 'status' },
        {
          header: isAr ? 'الطرف الثاني (المستأجر/المشتري)' : 'Second Party (Tenant/Buyer)',
          render: (c) => (isRentalContract(c) ? (c as RentalContract).tenantName : (c as SaleContract).buyerName),
        },
        {
          header: isAr ? 'الطرف الأول (المالك/البائع)' : 'First Party (Landlord/Seller)',
          render: (c) => (isRentalContract(c) ? (c as RentalContract).landlordName : (c as SaleContract).sellerName),
        },
        {
          header: isAr ? 'الموقع / المبنى' : 'Location / Building',
          render: (c) =>
            isRentalContract(c)
              ? (c as RentalContract).propertyBuildingName || ''
              : (c as SaleContract).propertyWilaya || '',
        },
        {
          header: isAr ? 'القيمة (ر.ع)' : 'Value (OMR)',
          render: (c) =>
            isRentalContract(c)
              ? Number((c as RentalContract).monthlyRent || 0).toFixed(3)
              : Number((c as SaleContract).totalPrice || 0).toFixed(3),
        },
        { header: isAr ? 'تاريخ الإنشاء' : 'Date', render: (c) => formatDate(c.createdAt) },
      ],
      data: itemsToExport,
    });
    toast({ type: 'success', message: isAr ? 'تم تصدير العقود إلى Excel بنجاح' : 'Contracts exported to Excel' });
  };

  const handleExportPdf = (itemsToExport: (RentalContract | SaleContract)[] = filteredContracts, period?: ExportPeriodRange) => {
    if (!itemsToExport.length) {
      toast({ type: 'info', message: isAr ? 'لا توجد عقود للتصدير' : 'No contracts to export' });
      return;
    }

    const pLabel = period?.periodLabel || (isAr ? 'جميع الفترات' : 'All Time');
    const totalValue = itemsToExport.reduce((acc, c) => {
      const val = isRentalContract(c) ? Number((c as RentalContract).monthlyRent || 0) : Number((c as SaleContract).totalPrice || 0);
      return acc + val;
    }, 0);

    exportToPdfTable({
      title: isAr ? 'كشف العقود والتوثيق القانوني' : 'Legal Contracts & Vault Ledger',
      subtitle: isAr ? `إجمالي العقود: ${itemsToExport.length}` : `Total Agreements: ${itemsToExport.length}`,
      periodLabel: pLabel,
      isArabic: isAr,
      kpis: [
        { label: isAr ? 'إجمالي العقود' : 'Total Contracts', value: itemsToExport.length },
        { label: isAr ? 'عقود الإيجار' : 'Rental Contracts', value: itemsToExport.filter(isRentalContract).length, color: '#22c55e' },
        { label: isAr ? 'عقود البيع' : 'Sale Contracts', value: itemsToExport.filter((c) => !isRentalContract(c)).length, color: '#3b82f6' },
        { label: isAr ? 'القيمة الإجمالية' : 'Total Value', value: `OMR ${totalValue.toFixed(3)}`, color: '#cea26e' },
      ],
      columns: [
        isAr ? 'رقم العقد' : 'Contract #',
        isAr ? 'النوع' : 'Type',
        isAr ? 'الحالة' : 'Status',
        isAr ? 'الطرف الثاني' : 'Second Party',
        isAr ? 'الطرف الأول' : 'First Party',
        isAr ? 'الموقع / المبنى' : 'Location',
        isAr ? 'القيمة (ر.ع)' : 'Value (OMR)',
        isAr ? 'التاريخ' : 'Date',
      ],
      rows: itemsToExport.map((c) => {
        const isRental = isRentalContract(c);
        return [
          c.contractNumber,
          isRental ? (isAr ? 'إيجار' : 'Rental') : (isAr ? 'بيع' : 'Sale'),
          c.status,
          isRental ? (c as RentalContract).tenantName : (c as SaleContract).buyerName,
          isRental ? (c as RentalContract).landlordName : (c as SaleContract).sellerName,
          isRental ? (c as RentalContract).propertyBuildingName || '—' : (c as SaleContract).propertyWilaya || '—',
          isRental
            ? Number((c as RentalContract).monthlyRent || 0).toFixed(3)
            : Number((c as SaleContract).totalPrice || 0).toFixed(3),
          formatDate(c.createdAt),
        ];
      }),
      fileName: `Legal_Contracts_${new Date().toISOString().split('T')[0]}`,
    });
  };

  return (
    <div className={styles.page}>
      {/* ── Page Header ── */}
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <h1 className="text-display">{isAr ? 'العقود والتوثيق القانوني' : 'Contracts & Legal Vault'}</h1>
          {contractsData && (
            <span className={styles.count}>{filteredContracts.length}</span>
          )}
        </div>

        <div className={styles.headerActions}>
          <ExportActions
            items={filteredContracts}
            dateExtractor={(c) => c.createdAt || (isRentalContract(c) ? c.validFrom : undefined)}
            onExportExcel={handleExportExcel}
            onExportPdf={handleExportPdf}
            modalTitle={isAr ? 'تحديد فترة تصدير العقود' : 'Select Contracts Export Time Period'}
          />

          <Button
            variant="outline"
            onClick={() => {
              setEditSale(null);
              setSaleDialogOpen(true);
            }}
            title={isAr ? 'إنشاء عقد بيع أو بناء جديد' : 'Create new off-plan sale or construction contract'}
          >
            <Building size={15} />
            <span>{isAr ? 'عقد بيع جديد' : 'New Sale Contract'}</span>
          </Button>

          <Button
            onClick={() => {
              setEditRental(null);
              setRentalDialogOpen(true);
            }}
          >
            <Plus size={16} />
            <span>{isAr ? 'عقد إيجار جديد' : 'New Rental Contract'}</span>
          </Button>
        </div>
      </div>

      {/* ── Executive 4-Card Ribbon ── */}
      <ContractKPIs
        rentalContracts={rentalList}
        saleContracts={saleList}
        selectedType={filterType}
        onSelectType={(t) => setFilterType(t || 'all')}
      />

      {/* ── Toolbar: Search, Filters & View Toggle ── */}
      <div className={styles.toolbar}>
        <div className={styles.toolbarTop}>
          <div className={styles.searchWrap}>
            <Input
              value={search}
              onChange={setSearch}
              placeholder={isAr ? 'ابحث برقم العقد، المستأجر، المشتري، العقار...' : 'Search by contract #, tenant, buyer, property...'}
            />
          </div>

          <div className={styles.filterChips}>
            {[
              { key: 'all', label: isAr ? 'جميع العقود' : 'All Agreements' },
              { key: 'rental', label: isAr ? '📑 عقود الإيجار' : '📑 Rental Contracts' },
              { key: 'sale', label: isAr ? '🏛️ عقود البيع' : '🏛️ Sale Contracts' },
              { key: 'signed', label: isAr ? '🟢 الموقعة' : '🟢 Signed' },
              { key: 'draft', label: isAr ? '📝 المسودات' : '📝 Drafts' },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                className={`${styles.chip} ${filterType === tab.key ? styles.chipActive : ''}`}
                onClick={() => setFilterType(tab.key)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className={styles.viewToggle}>
            <button
              type="button"
              className={`${styles.toggleBtn} ${viewMode === 'grid' ? styles.toggleBtnActive : ''}`}
              onClick={() => setViewMode('grid')}
              title={isAr ? 'عرض البطاقات' : 'Cards Grid'}
            >
              <LayoutGrid size={15} />
            </button>
            <button
              type="button"
              className={`${styles.toggleBtn} ${viewMode === 'table' ? styles.toggleBtnActive : ''}`}
              onClick={() => setViewMode('table')}
              title={isAr ? 'عرض الجدول' : 'Table Sheet'}
            >
              <List size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* ── Content View ── */}
      {filteredContracts.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={isAr ? 'لم يتم العثور على عقود' : 'No contracts found'}
          description={isAr ? 'أنشئ عقد إيجار أو عقد بيع عقاري جديد لبدء التوثيق والمتابعة القانونية.' : 'Create a new rental agreement or property sale contract to start tracking legal records.'}
          action={{
            label: isAr ? 'إنشاء عقد إيجار' : 'Create Rental Contract',
            onClick: () => {
              setEditRental(null);
              setRentalDialogOpen(true);
            },
          }}
        />
      ) : viewMode === 'table' ? (
        <ContractTableView
          contracts={filteredContracts}
          onPrint={setPrintableContract}
          onEmail={setEmailContract}
          onEdit={handleEdit}
          onDelete={setDeleteContract}
        />
      ) : (
        <div className={styles.cardsGrid}>
          {filteredContracts.map((c) => {
            const isRental = isRentalContract(c);
            const rental = isRental ? (c as RentalContract) : null;
            const sale = !isRental ? (c as SaleContract) : null;

            return (
              <div key={`${c.contractNumber}-${c.id}`} className={`${styles.card} glass-card`}>
                <div className={styles.cardHeader}>
                  <div className={styles.cardCode}>
                    {isRental ? <KeyRound size={15} style={{ color: 'var(--color-success)' }} /> : <Building size={15} style={{ color: 'var(--color-info)' }} />}
                    <span>{c.contractNumber}</span>
                  </div>

                  <div className={styles.cardBadges}>
                    <span
                      className={`${styles.typeBadge} ${
                        isRental ? styles.typeRental : styles.typeSale
                      }`}
                    >
                      {isRental ? (isAr ? 'إيجار' : 'Rental') : (isAr ? 'بيع وبناء' : 'Sale & Build')}
                    </span>
                    <span
                      className={`${
                        c.status === 'signed' ? styles.statusSigned : styles.statusDraft
                      }`}
                    >
                      {c.status === 'signed' ? (isAr ? 'موقع' : 'signed') : (isAr ? 'مسودة' : 'draft')}
                    </span>
                  </div>
                </div>

                {/* Primary Party (Tenant or Buyer) */}
                <div className={styles.partyBox}>
                  <div className={styles.avatar}>
                    {(isRental ? rental?.tenantName : sale?.buyerName)?.charAt(0) || 'C'}
                  </div>
                  <div className={styles.partyInfo}>
                    <span className={styles.partyName}>{isRental ? rental?.tenantName : sale?.buyerName}</span>
                    <span className={styles.partyPhone}>{isRental ? rental?.tenantPhone : sale?.buyerPhone || '—'}</span>
                  </div>
                </div>

                {/* Card Details & Installment Schedule */}
                <div className={styles.cardDetails}>
                  <div className={styles.detailItem}>
                    <span className={styles.detailLabel}>{isAr ? 'العقار / الولاية' : 'Property / Location'}</span>
                    <span className={styles.detailVal}>
                      {isRental
                        ? rental?.propertyBuildingName || rental?.propertyLocation || '—'
                        : `${sale?.propertyWilaya || '—'} (${sale?.propertyGovernorate || (isAr ? 'مسقط' : 'Muscat')})`}
                    </span>
                  </div>

                  <div className={styles.detailItem}>
                    <span className={styles.detailLabel}>{isAr ? 'الطرف الأول (المؤجر/البائع)' : 'First Party'}</span>
                    <span className={styles.detailVal}>
                      {isRental ? rental?.landlordName : sale?.sellerName}
                    </span>
                  </div>

                  {isRental ? (
                    <div className={styles.detailItem}>
                      <span className={styles.detailLabel}>{isAr ? 'فترة الإيجار' : 'Lease Term'}</span>
                      <span className={styles.detailVal}>
                        {rental?.validFrom || '—'} → {rental?.validTo || '—'}
                      </span>
                    </div>
                  ) : (
                    <div className={styles.detailItem}>
                      <span className={styles.detailLabel}>{isAr ? 'جدول الدفعات' : 'Installments'}</span>
                      <span className={styles.detailVal}>
                        {sale?.installments && sale.installments.length > 0
                          ? (isAr ? `${sale.installments.length} دفعات مرحلية` : `${sale.installments.length} Construction Stages`)
                          : (isAr ? 'دفعة كاملة' : 'Single Payment')}
                      </span>
                    </div>
                  )}

                  <div className={styles.detailItem}>
                    <span className={styles.detailLabel}>{isAr ? 'تاريخ التوثيق' : 'Attestation Date'}</span>
                    <span className={styles.detailVal}>{formatDate(c.createdAt)}</span>
                  </div>
                </div>

                {/* Footer Price & Quick Actions */}
                <div className={styles.cardFooter}>
                  <div>
                    <span style={{ fontSize: 10.5, color: 'var(--color-text-muted)', display: 'block', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      {isRental ? (isAr ? 'الإيجار الشهري' : 'MONTHLY RENT') : (isAr ? 'إجمالي قيمة العقد' : 'TOTAL CONTRACT VALUE')}
                    </span>
                    <span
                      className={styles.priceVal}
                      style={{ color: isRental ? '#22c55e' : 'var(--color-gold, #cea26e)' }}
                    >
                      {isRental
                        ? `${formatCurrency(rental?.monthlyRent || 0)}${isAr ? ' / شهر' : ' / mo'}`
                        : formatCurrency(sale?.totalPrice || 0)}
                    </span>
                  </div>

                  <div className={styles.cardActions}>
                    <button
                      type="button"
                      className={styles.actionBtn}
                      onClick={() => setPrintableContract(c)}
                      title={isAr ? 'عرض وطباعة العقد الرسمي' : 'View & Print Official Contract'}
                      style={{ background: 'none', border: 'none', color: 'var(--color-text-muted)', cursor: 'pointer', padding: 6 }}
                    >
                      <Printer size={16} />
                    </button>

                    <button
                      type="button"
                      className={styles.actionBtn}
                      onClick={() => setEmailContract(c)}
                      title={isAr ? 'إرسال العقد بالبريد الإلكتروني' : 'Send Contract by Email'}
                      style={{ background: 'none', border: 'none', color: 'var(--color-gold, #cea26e)', cursor: 'pointer', padding: 6 }}
                    >
                      <Mail size={16} />
                    </button>

                    <button
                      type="button"
                      className={styles.actionBtn}
                      onClick={() => handleEdit(c)}
                      title={isAr ? 'تعديل العقد' : 'Edit Contract'}
                      style={{ background: 'none', border: 'none', color: 'var(--color-text-muted)', cursor: 'pointer', padding: 6 }}
                    >
                      <Edit size={16} />
                    </button>

                    <button
                      type="button"
                      className={styles.actionBtn}
                      onClick={() => setDeleteContract(c)}
                      title={isAr ? 'حذف العقد' : 'Delete Contract'}
                      style={{ background: 'none', border: 'none', color: 'var(--color-danger)', cursor: 'pointer', padding: 6 }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Dialogs & Modals ── */}
      <RentalContractDialog
        open={rentalDialogOpen}
        onClose={() => {
          setRentalDialogOpen(false);
          setEditRental(null);
        }}
        onSaved={refetch}
        contract={editRental}
        customers={customers ?? []}
        properties={properties ?? []}
      />

      <SaleContractDialog
        open={saleDialogOpen}
        onClose={() => {
          setSaleDialogOpen(false);
          setEditSale(null);
        }}
        onSaved={refetch}
        contract={editSale}
        customers={customers ?? []}
        projects={projects ?? []}
      />

      <PrintableContractModal
        open={!!printableContract}
        onClose={() => setPrintableContract(null)}
        contract={printableContract}
      />

      <SendContractEmailDialog
        open={!!emailContract}
        onClose={() => setEmailContract(null)}
        contract={emailContract}
      />

      <ConfirmDialog
        open={!!deleteContract}
        onClose={() => setDeleteContract(null)}
        onConfirm={handleDeleteConfirm}
        title={isAr ? 'حذف العقد' : 'Delete Contract'}
        description={isAr ? 'هل أنت متأكد من رغبتك في حذف هذا العقد؟ لا يمكن التراجع عن هذا الإجراء.' : 'Are you sure you want to delete this contract? This action cannot be undone.'}
        itemName={deleteContract?.contractNumber}
      />
    </div>
  );
}
