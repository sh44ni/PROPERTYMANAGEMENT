'use client';

import { generateContractAttachment } from '@/lib/pdf/pdfClient';
import { useState } from 'react';
import {
  Building, User, DollarSign, Plus,
  Trash2, CheckCircle2, FileEdit, HardHat, Printer, Mail
} from 'lucide-react';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { DatePicker } from '@/components/ui/DatePicker';
import { SearchableDropdown, type DropdownOption } from '@/components/ui/SearchableDropdown';
import { numberToArabicWords } from '@/lib/arabicWords';
import { PrintableContractModal } from '@/components/contracts/PrintableContractModal';
import { SendContractEmailDialog } from '@/components/contracts/SendContractEmailDialog';
import { validateEmail, validatePhone, validatePositiveAmount, validateAmount } from '@/lib/validators';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/useToast';
import { api } from '@/lib/apiFetch';
import type { SaleContract, Customer, Project } from '@/types';
import styles from './SaleContractDialog.module.css';

interface SaleContractDialogProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  contract?: SaleContract | null;
  customers: Customer[];
  projects: Project[];
}

const getTodayIso = () => new Date().toISOString().split('T')[0];
const getNextYearIso = () => {
  const today = new Date();
  return new Date(today.getFullYear() + 1, today.getMonth(), today.getDate()).toISOString().split('T')[0];
};

export function SaleContractDialog({
  open,
  onClose,
  onSaved,
  contract,
  customers,
  projects,
}: SaleContractDialogProps) {
  if (!open) return null;

  return (
    <SaleContractDialogContent
      key={contract?.id ?? 'new'}
      onClose={onClose}
      onSaved={onSaved}
      contract={contract}
      customers={customers}
      projects={projects}
    />
  );
}

function SaleContractDialogContent({
  onClose,
  onSaved,
  contract,
  customers,
  projects,
}: Omit<SaleContractDialogProps, 'open'>) {
  const { toast } = useToast();
  const { lang } = useLanguage();
  const isAr = lang === 'ar';

  const [extraCustomers, setExtraCustomers] = useState<Customer[]>([]);
  const [extraProjects, setExtraProjects] = useState<Project[]>([]);
  const customerList = [
    ...customers,
    ...extraCustomers.filter((ec) => !customers.some((c) => String(c.id) === String(ec.id))),
  ];
  const projectList = [
    ...projects,
    ...extraProjects.filter((ep) => !projects.some((p) => String(p.id) === String(ep.id))),
  ];

  // Section 1: Subtype & Project
  const [saleContractSubtype, setSaleContractSubtype] = useState(
    contract?.saleContractSubtype || contract?.subType || 'residential_house'
  );
  const [projectId, setProjectId] = useState<string | number | null>(
    contract?.projectId ? String(contract.projectId) : ''
  );

  // Section 2: Seller (First Party)
  const [sellerName, setSellerName] = useState(contract?.sellerName || 'Telal Al-Bidaya Real Estate LLC');
  const [sellerNationalId] = useState(contract?.sellerNationalId || '');
  const [sellerCR, setSellerCR] = useState(contract?.sellerCR || '1489201');
  const [sellerNationality, setSellerNationality] = useState(contract?.sellerNationality || 'Omani');
  const [sellerAddress, setSellerAddress] = useState(contract?.sellerAddress || 'Muscat, Sultanate of Oman');
  const [sellerPhone, setSellerPhone] = useState(contract?.sellerPhone || '+968 2450 0000');

  // Section 3: Buyer (Second Party)
  const [buyerId, setBuyerId] = useState<string | number | null>(
    contract?.buyerId ? String(contract.buyerId) : ''
  );
  const [buyerName, setBuyerName] = useState(contract?.buyerName || '');
  const [buyerNationalId, setBuyerNationalId] = useState(contract?.buyerNationalId || '');
  const [buyerCR] = useState(contract?.buyerCR || '');
  const [buyerNationality, setBuyerNationality] = useState(contract?.buyerNationality || 'Omani');
  const [buyerAddress, setBuyerAddress] = useState(contract?.buyerAddress || '');
  const [buyerPhone, setBuyerPhone] = useState(contract?.buyerPhone || '');
  const [buyerEmail, setBuyerEmail] = useState(contract?.buyerEmail || '');

  // Section 4: Property Details
  const [propertyWilaya, setPropertyWilaya] = useState(contract?.propertyWilaya || 'Bawshar');
  const [propertyGovernorate, setPropertyGovernorate] = useState(
    contract ? (contract.propertyGovernorate || '') : 'Muscat'
  );
  const [propertyPhase, setPropertyPhase] = useState(contract?.propertyPhase || '');
  const [propertyLandNumber, setPropertyLandNumber] = useState(contract?.propertyLandNumber || '');
  const [propertyArea, setPropertyArea] = useState(contract?.propertyArea || '');
  const [propertyBuiltUpArea, setPropertyBuiltUpArea] = useState(contract?.propertyBuiltUpArea || '');
  const [propertyDistrictNumber, setPropertyDistrictNumber] = useState(contract?.propertyDistrictNumber || '');
  const [propertyStreetNumber, setPropertyStreetNumber] = useState(contract?.propertyStreetNumber || '');
  const [propertyLocation, setPropertyLocation] = useState(contract?.propertyLocation || '');
  const [propertyMapNumber, setPropertyMapNumber] = useState(contract?.propertyMapNumber || '');

  // Section 5: Financial Terms & Auto Arabic Words
  const [totalPrice, setTotalPrice] = useState(contract?.totalPrice ? String(contract.totalPrice) : '');
  const [totalPriceWords, setTotalPriceWords] = useState(contract?.totalPriceWords || '');
  const [depositAmount, setDepositAmount] = useState(contract?.depositAmount ? String(contract.depositAmount) : '');
  const [depositAmountWords, setDepositAmountWords] = useState(contract?.depositAmountWords || '');
  const [depositDate, setDepositDate] = useState(() =>
    contract ? (contract.depositDate?.split('T')[0] || '') : getTodayIso()
  );
  const [remainingAmount, setRemainingAmount] = useState(contract?.remainingAmount ? String(contract.remainingAmount) : '');
  const [remainingAmountWords, setRemainingAmountWords] = useState(contract?.remainingAmountWords || '');
  const [remainingDueDate] = useState(contract?.remainingDueDate?.split('T')[0] || '');
  const [finalPaymentAmount] = useState(contract?.finalPaymentAmount ? String(contract.finalPaymentAmount) : '');
  const [finalPaymentWords] = useState(contract?.finalPaymentWords || '');

  // Section 6: Dynamic Installments Schedule
  const [installments, setInstallments] = useState<
    { label: string; amount: string; amountWords: string; dueDate: string }[]
  >(() => {
    if (contract?.installments && contract.installments.length > 0) {
      return contract.installments.map((ins) => ({
        label: ins.label || '',
        amount: String(ins.amount || ''),
        amountWords: ins.amountWords || numberToArabicWords(ins.amount || 0),
        dueDate: ins.dueDate?.split('T')[0] || '',
      }));
    }
    return [
      { label: 'Deposit Upon Signing', amount: '', amountWords: '', dueDate: getTodayIso() },
      { label: 'Structure & Foundation', amount: '', amountWords: '', dueDate: '' },
      { label: 'Final Handover', amount: '', amountWords: '', dueDate: getNextYearIso() },
    ];
  });

  // Section 7: Construction & Conditions
  const [constructionStartDate, setConstructionStartDate] = useState(() =>
    contract ? (contract.constructionStartDate?.split('T')[0] || '') : getTodayIso()
  );
  const [constructionEndDate, setConstructionEndDate] = useState(() =>
    contract ? (contract.constructionEndDate?.split('T')[0] || '') : getNextYearIso()
  );
  const [notes] = useState(contract?.notes || '');
  const [contractNotes, setContractNotes] = useState(contract?.contractNotes || '');
  const [sellerSignature, setSellerSignature] = useState(contract?.sellerSignature || 'Authorized Signatory');
  const [buyerSignature, setBuyerSignature] = useState(contract?.buyerSignature || '');

  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sendEmailCopy, setSendEmailCopy] = useState(false);
  const [savedContractNo, setSavedContractNo] = useState<string | null>(null);
  const [savedContractData, setSavedContractData] = useState<SaleContract | null>(null);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [showEmailModal, setShowEmailModal] = useState(false);

  // Live Auto Arabic Words Handlers
  const handleTotalPriceChange = (val: string) => {
    setTotalPrice(val);
    const n = parseFloat(val);
    setTotalPriceWords(!isNaN(n) && n > 0 ? numberToArabicWords(n) : '');
  };

  const handleDepositChange = (val: string) => {
    setDepositAmount(val);
    const n = parseFloat(val);
    setDepositAmountWords(!isNaN(n) && n > 0 ? numberToArabicWords(n) : '');
  };

  const handleRemainingChange = (val: string) => {
    setRemainingAmount(val);
    const n = parseFloat(val);
    setRemainingAmountWords(!isNaN(n) && n > 0 ? numberToArabicWords(n) : '');
  };

  // Installments Management
  const handleAddInstallment = () => {
    setInstallments((prev) => [
      ...prev,
      { label: `Installment ${prev.length + 1}`, amount: '', amountWords: '', dueDate: '' },
    ]);
  };

  const handleRemoveInstallment = (idx: number) => {
    setInstallments((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleUpdateInstallment = (
    idx: number,
    field: 'label' | 'amount' | 'dueDate',
    val: string
  ) => {
    setInstallments((prev) => {
      const updated = [...prev];
      updated[idx] = { ...updated[idx], [field]: val };
      if (field === 'amount') {
        const n = parseFloat(val);
        updated[idx].amountWords = !isNaN(n) && n > 0 ? numberToArabicWords(n) : '';
      }
      return updated;
    });
  };

  // Handle Buyer Selection
  const handleSelectBuyer = (val: string | number | null) => {
    setBuyerId(val);
    if (val) {
      const cust = customerList.find((c) => String(c.id) === String(val));
      if (cust) {
        setBuyerName(cust.fullName);
        setBuyerPhone(cust.phone || '');
        setBuyerEmail(cust.email || '');
        setBuyerNationalId(cust.idNumber1 || cust.idNumber2 || '');
        setBuyerAddress(cust.address || '');
      }
    }
  };

  // Options
  const customerOptions: DropdownOption[] = customerList.map((c) => ({
    value: String(c.id),
    label: `${c.fullName} (${c.code})`,
  }));

  const projectOptions: DropdownOption[] = projectList.map((p) => ({
    value: String(p.id),
    label: `${p.code} - ${p.name}`,
  }));

  // Inline Customer creation
  const handleCreateCustomer = async (name: string) => {
    try {
      const res = await api.post<Customer>('/customers', { fullName: name.trim() });
      const newCust = ((res as { data?: Customer }).data ?? res) as Customer;
      setExtraCustomers((prev) => [...prev, newCust]);
      setBuyerId(String(newCust.id));
      setBuyerName(newCust.fullName);
      toast({ type: 'success', message: `Customer "${name}" created!` });
    } catch {
      toast({ type: 'error', message: 'Failed to create customer' });
    }
  };

  // Inline Project creation
  const handleCreateProject = async (name: string) => {
    try {
      const res = await api.post<Project>('/projects', { name: name.trim() });
      const newProj = ((res as { data?: Project }).data ?? res) as Project;
      setExtraProjects((prev) => [...prev, newProj]);
      setProjectId(String(newProj.id));
      toast({ type: 'success', message: `Project "${name}" created!` });
    } catch {
      toast({ type: 'error', message: 'Failed to create project' });
    }
  };

  const handleSave = async (statusToSet: 'draft' | 'signed') => {
    const newErrors: Record<string, string> = {};

    if (!buyerName.trim()) newErrors.buyerName = 'Buyer name is required';
    if (!propertyWilaya.trim()) newErrors.propertyWilaya = 'Wilaya is required';

    const totalPriceErr = validatePositiveAmount(totalPrice, true, 'Total selling price');
    if (totalPriceErr) newErrors.totalPrice = totalPriceErr;

    const buyerPhoneErr = validatePhone(buyerPhone, false, 'Buyer phone');
    if (buyerPhoneErr) newErrors.buyerPhone = buyerPhoneErr;

    const buyerEmailErr = validateEmail(buyerEmail, false, 'Buyer email');
    if (buyerEmailErr) newErrors.buyerEmail = buyerEmailErr;

    const sellerPhoneErr = validatePhone(sellerPhone, false, 'Seller phone');
    if (sellerPhoneErr) newErrors.sellerPhone = sellerPhoneErr;

    const depositErr = validateAmount(depositAmount, false, 'Deposit amount', 0);
    if (depositErr) newErrors.depositAmount = depositErr;

    const remainingErr = validateAmount(remainingAmount, false, 'Remaining amount', 0);
    if (remainingErr) newErrors.remainingAmount = remainingErr;

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      const firstError = Object.values(newErrors)[0];
      toast({ type: 'error', message: firstError || 'Please check the required fields' });
      return;
    }

    setSaving(true);
    try {
      const parsedInstallments = installments
        .filter((ins) => ins.label.trim() && parseFloat(ins.amount) > 0)
        .map((ins, idx) => ({
          label: ins.label.trim(),
          amount: parseFloat(ins.amount),
          amountWords: ins.amountWords || numberToArabicWords(parseFloat(ins.amount)),
          dueDate: ins.dueDate ? new Date(ins.dueDate) : null,
          order: idx,
        }));

      const payload = {
        status: statusToSet,
        saleContractSubtype,
        sellerName: sellerName.trim() || 'Telal Al-Bidaya Real Estate LLC',
        sellerNationalId: sellerNationalId.trim() || null,
        sellerCR: sellerCR.trim() || null,
        sellerNationality: sellerNationality.trim() || null,
        sellerAddress: sellerAddress.trim() || null,
        sellerPhone: sellerPhone.trim() || null,

        projectId: projectId ? Number(projectId) : null,

        buyerId: buyerId ? Number(buyerId) : null,
        buyerName: buyerName.trim(),
        buyerNationalId: buyerNationalId.trim() || null,
        buyerCR: buyerCR.trim() || null,
        buyerNationality: buyerNationality.trim() || null,
        buyerAddress: buyerAddress.trim() || null,
        buyerPhone: buyerPhone.trim() || null,
        buyerEmail: buyerEmail.trim() || null,

        propertyWilaya: propertyWilaya.trim(),
        propertyGovernorate: propertyGovernorate.trim() || null,
        propertyPhase: propertyPhase.trim() || null,
        propertyLandNumber: propertyLandNumber.trim() || null,
        propertyArea: propertyArea.trim() || null,
        propertyBuiltUpArea: propertyBuiltUpArea.trim() || null,
        propertyDistrictNumber: propertyDistrictNumber.trim() || null,
        propertyStreetNumber: propertyStreetNumber.trim() || null,
        propertyLocation: propertyLocation.trim() || null,
        propertyMapNumber: propertyMapNumber.trim() || null,

        totalPrice: Number(totalPrice),
        totalPriceWords: totalPriceWords || numberToArabicWords(Number(totalPrice)),
        depositAmount: depositAmount ? Number(depositAmount) : 0,
        depositAmountWords: depositAmountWords || null,
        depositDate: depositDate ? new Date(depositDate) : null,
        remainingAmount: remainingAmount ? Number(remainingAmount) : 0,
        remainingAmountWords: remainingAmountWords || null,
        remainingDueDate: remainingDueDate ? new Date(remainingDueDate) : null,
        finalPaymentAmount: finalPaymentAmount ? Number(finalPaymentAmount) : 0,
        finalPaymentWords: finalPaymentWords || null,

        constructionStartDate: constructionStartDate ? new Date(constructionStartDate) : null,
        constructionEndDate: constructionEndDate ? new Date(constructionEndDate) : null,
        notes: notes.trim() || null,
        contractNotes: contractNotes.trim() || null,
        sellerSignature: sellerSignature.trim() || null,
        buyerSignature: buyerSignature.trim() || null,

        installments: parsedInstallments.length > 0 ? parsedInstallments : null,
      };

      if (contract) {
        await api.put(`/contracts/sale/${contract.id}`, payload);
        toast({ type: 'success', message: 'Sale contract updated!' });
        onSaved();
        onClose();
      } else {
        const result = await api.post<{ id: number; contractNumber: string }>('/contracts/sale', payload);
        const contractNo = (result as { contractNumber?: string })?.contractNumber ?? 'SLE-????';
        const savedId = (result as { id?: number })?.id ?? 0;

        // Build saved contract object for print/email in success screen
        const builtContract: SaleContract = {
          id: savedId,
          contractNumber: contractNo,
          contractType: 'sale',
          saleContractSubtype,
          status: 'signed',
          sellerName: payload.sellerName,
          sellerNationalId: payload.sellerNationalId || undefined,
          sellerCR: payload.sellerCR || undefined,
          sellerNationality: payload.sellerNationality || undefined,
          sellerAddress: payload.sellerAddress || undefined,
          sellerPhone: payload.sellerPhone || undefined,
          buyerId: payload.buyerId || undefined,
          buyerName: payload.buyerName,
          buyerNationalId: payload.buyerNationalId || undefined,
          buyerNationality: payload.buyerNationality || undefined,
          buyerAddress: payload.buyerAddress || undefined,
          buyerPhone: payload.buyerPhone || undefined,
          buyerEmail: payload.buyerEmail || undefined,
          propertyWilaya: payload.propertyWilaya,
          propertyGovernorate: payload.propertyGovernorate || undefined,
          propertyPhase: payload.propertyPhase || undefined,
          propertyLandNumber: payload.propertyLandNumber || undefined,
          propertyArea: payload.propertyArea || undefined,
          propertyBuiltUpArea: payload.propertyBuiltUpArea || undefined,
          propertyDistrictNumber: payload.propertyDistrictNumber || undefined,
          propertyStreetNumber: payload.propertyStreetNumber || undefined,
          propertyLocation: payload.propertyLocation || undefined,
          propertyMapNumber: payload.propertyMapNumber || undefined,
          totalPrice: Number(totalPrice) || 0,
          totalPriceWords: payload.totalPriceWords || undefined,
          depositAmount: payload.depositAmount || undefined,
          depositAmountWords: payload.depositAmountWords || undefined,
          remainingAmount: payload.remainingAmount || undefined,
          remainingAmountWords: payload.remainingAmountWords || undefined,
          contractNotes: payload.contractNotes || undefined,
          sellerSignature: payload.sellerSignature || undefined,
          buyerSignature: payload.buyerSignature || undefined,
          installments: parsedInstallments.length > 0
            ? parsedInstallments.map((i) => ({
                ...i,
                dueDate: i.dueDate instanceof Date ? i.dueDate.toISOString() : (i.dueDate ?? undefined),
              }))
            : undefined,
          createdAt: new Date().toISOString(),
        };

        // Optionally send email
        if (sendEmailCopy && buyerEmail.trim()) {
          try {
            const attachment = await generateContractAttachment('sale', builtContract);
            const emailResponse = await fetch('/api/send-contract-email', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  buyerEmail: buyerEmail.trim(),
                  buyerName: buyerName.trim(),
                  contractNumber: contractNo,
                  contractType: 'sale',
                  saleContractSubtype,
                  totalPrice: Number(totalPrice) || 0,
                  ...attachment,
                }),
              });
            if (!emailResponse.ok) throw new Error('Contract email failed');
            toast({ type: 'success', message: `Contract email sent to ${buyerEmail}` });
          } catch {
            toast({ type: 'info', message: 'Contract saved but email failed to send.' });
          }
        }

        setSavedContractData(builtContract);
        setSavedContractNo(contractNo);
        onSaved();
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to save sale contract';
      toast({ type: 'error', message });
    } finally {
      setSaving(false);
    }
  };

  const handleCloseSuccess = () => {
    setSavedContractNo(null);
    setSavedContractData(null);
    setShowPrintModal(false);
    setShowEmailModal(false);
    onClose();
  };

  const subtypeOptions = [
    { value: 'residential_house', label: isAr ? 'عقد بيع منزل سكني (Residential House)' : 'Residential House Sale Contract' },
    { value: 'apartment', label: isAr ? 'عقد بيع شقة سكنية (Apartment)' : 'Apartment Sale Contract' },
    { value: 'commercial_shop', label: isAr ? 'عقد بيع محل تجاري (Commercial Shop)' : 'Commercial Shop Sale Contract' },
    { value: 'residential_commercial_building', label: isAr ? 'عقد بيع مبنى سكني / تجاري (Residential/Commercial Building)' : 'Residential/Commercial Building Sale Contract' },
  ];

  // ── Success Banner ──
  if (savedContractNo) {
    return (
      <>
        <Dialog
          open
          onClose={handleCloseSuccess}
          title={isAr ? 'تم تسجيل العقد بنجاح ✓' : 'Contract Registered ✓'}
          size="sm"
        >
          <div style={{ textAlign: 'center', padding: '24px 16px' }}>
            <div style={{ fontSize: 48, marginBottom: 12 }}>✅</div>
            <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--color-gold, #cea26e)', marginBottom: 8, letterSpacing: '0.04em' }}>
              {savedContractNo}
            </div>
            <div style={{ color: 'var(--color-text-2)', marginBottom: 4 }}>
              {isAr ? (
                <>تم <strong>تسجيل وتوقيع عقد البيع والبناء</strong> بنجاح.</>
              ) : (
                <>Sale &amp; construction contract has been <strong>signed and registered</strong> successfully.</>
              )}
            </div>
            {sendEmailCopy && buyerEmail && (
              <div style={{ fontSize: 12, color: 'var(--color-success)', marginTop: 8 }}>
                {isAr ? `✅ تم إرسال نسخة إلى ${buyerEmail}` : `✅ A copy was sent to ${buyerEmail}`}
              </div>
            )}
            {!sendEmailCopy && !buyerEmail && (
              <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 8 }}>
                {isAr ? 'لم يتم إرسال بريد إلكتروني. يمكنك الإرسال لاحقاً من الزر أدناه.' : 'No email was sent. Use the button below to send anytime.'}
              </div>
            )}
            <div style={{ marginTop: 20, display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              <Button variant="outline" onClick={() => setShowPrintModal(true)}>
                <Printer size={14} /> {isAr ? 'طباعة / PDF' : 'Print / PDF'}
              </Button>
              <Button variant="outline" onClick={() => setShowEmailModal(true)}>
                <Mail size={14} /> {isAr ? 'إرسال بالبريد' : 'Send by Email'}
              </Button>
              <Button onClick={handleCloseSuccess}>
                {isAr ? 'إغلاق' : 'Close'}
              </Button>
            </div>
          </div>
        </Dialog>
        <PrintableContractModal
          open={showPrintModal}
          onClose={() => setShowPrintModal(false)}
          contract={savedContractData}
        />
        <SendContractEmailDialog
          open={showEmailModal}
          onClose={() => setShowEmailModal(false)}
          contract={savedContractData}
        />
      </>
    );
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={
        contract
          ? (isAr ? `تعديل عقد البيع (${contract.contractNumber})` : `Edit Sale Contract (${contract.contractNumber})`)
          : (isAr ? 'عقد بيع وبناء جديد' : 'New Sale & Construction Contract')
      }
      size="lg"
    >
      <form onSubmit={(e) => { e.preventDefault(); handleSave('signed'); }} className={styles.form}>
        {/* ── 1. Contract Subtype & Project ── */}
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <Building size={16} style={{ color: 'var(--color-primary)' }} />
            <span className={styles.sectionTitle}>
              {isAr ? '1. نوع العقد والمشروع' : '1. Contract Type & Linked Project'}
            </span>
          </div>

          <div className={`${styles.row} ${styles.row2}`}>
            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'تصنيف الوحدة المبيعة *' : 'Contract Subtype *'}</label>
              <Select
                value={saleContractSubtype}
                onChange={setSaleContractSubtype}
                options={subtypeOptions}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'المشروع المرتبط' : 'Linked Project / Building'}</label>
              <SearchableDropdown
                options={projectOptions}
                value={projectId}
                onChange={setProjectId}
                onCreate={handleCreateProject}
                createLabel={isAr ? 'إنشاء مشروع جديد' : 'Create New Project'}
                placeholder={isAr ? 'اختر المشروع...' : 'Select project...'}
              />
            </div>
          </div>
        </div>

        {/* ── 2. Seller Details ── */}
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <User size={16} style={{ color: 'var(--color-primary)' }} />
            <span className={styles.sectionTitle}>
              {isAr ? '2. بيانات البائع (الطرف الأول)' : '2. First Party: Seller'}
            </span>
          </div>

          <div className={`${styles.row} ${styles.row2}`}>
            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'اسم الشركة البائعة *' : 'Seller Company / Name *'}</label>
              <Input value={sellerName} onChange={setSellerName} placeholder="Telal Al-Bidaya Real Estate LLC" />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'السجل التجاري (CR)' : 'Commercial Registration (CR)'}</label>
              <Input value={sellerCR} onChange={setSellerCR} placeholder="1489201" />
            </div>
          </div>

          <div className={`${styles.row} ${styles.row3}`}>
            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'رقم الهاتف' : 'Phone Number'}</label>
              <Input
                value={sellerPhone}
                onChange={setSellerPhone}
                placeholder="+968 2450 0000"
                error={errors.sellerPhone}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'الجنسية' : 'Nationality'}</label>
              <Input value={sellerNationality} onChange={setSellerNationality} placeholder={isAr ? 'عماني' : 'Omani'} />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'العنوان الرسمي' : 'Official Address'}</label>
              <Input value={sellerAddress} onChange={setSellerAddress} placeholder={isAr ? 'مسقط، سلطنة عمان' : 'Muscat, Sultanate of Oman'} />
            </div>
          </div>
        </div>

        {/* ── 3. Buyer Details ── */}
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <User size={16} style={{ color: 'var(--color-primary)' }} />
            <span className={styles.sectionTitle}>
              {isAr ? '3. بيانات المشتري (الطرف الثاني)' : '3. Second Party: Buyer'}
            </span>
          </div>

          <div className={`${styles.row} ${styles.row2}`}>
            <div className={styles.field}>
              <label className={styles.label}>
                {isAr ? 'اختر المشتري (أو اكتب للإنشاء)' : 'Select Registered Buyer (or type to create)'}
              </label>
              <SearchableDropdown
                options={customerOptions}
                value={buyerId}
                onChange={handleSelectBuyer}
                onCreate={handleCreateCustomer}
                createLabel={isAr ? 'إنشاء عميل جديد' : 'Create New Customer'}
                placeholder={isAr ? 'بحث عن مشتري...' : 'Search buyer...'}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'اسم المشتري بالكامل *' : 'Buyer Full Name *'}</label>
              <Input
                value={buyerName}
                onChange={setBuyerName}
                placeholder={isAr ? 'مثال: سالم المسكري' : 'e.g. Salim Al-Maskari'}
                error={errors.buyerName}
              />
            </div>
          </div>

          <div className={`${styles.row} ${styles.row3}`}>
            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'الرقم المدني / الجواز' : 'Civil ID / Passport #'}</label>
              <Input value={buyerNationalId} onChange={setBuyerNationalId} placeholder="10293847" />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'رقم الهاتف' : 'Phone Number'}</label>
              <Input
                value={buyerPhone}
                onChange={setBuyerPhone}
                placeholder="+968 9123 4567"
                error={errors.buyerPhone}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'البريد الإلكتروني' : 'Email Address'}</label>
              <Input
                value={buyerEmail}
                onChange={setBuyerEmail}
                placeholder="buyer@example.com"
                error={errors.buyerEmail}
              />
            </div>
          </div>

          <div className={`${styles.row} ${styles.row2}`}>
            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'الجنسية' : 'Nationality'}</label>
              <Input value={buyerNationality} onChange={setBuyerNationality} placeholder={isAr ? 'عماني' : 'Omani'} />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'عنوان المشتري' : 'Buyer Address'}</label>
              <Input value={buyerAddress} onChange={setBuyerAddress} placeholder={isAr ? 'مسقط، الخوير' : 'Muscat, Al Khuwair'} />
            </div>
          </div>
        </div>

        {/* ── 4. Property Specifications ── */}
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <Building size={16} style={{ color: 'var(--color-primary)' }} />
            <span className={styles.sectionTitle}>
              {isAr ? '4. مواصفات العقار المبيع' : '4. Property Location & Specifications'}
            </span>
          </div>

          <div className={`${styles.row} ${styles.row3}`}>
            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'الولاية *' : 'Wilaya *'}</label>
              <Input value={propertyWilaya} onChange={setPropertyWilaya} placeholder={isAr ? 'بوشر' : 'e.g. Bawshar'} error={errors.propertyWilaya} />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'المحافظة' : 'Governorate'}</label>
              <Input value={propertyGovernorate} onChange={setPropertyGovernorate} placeholder={isAr ? 'مسقط' : 'Muscat'} />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'المنطقة / الموقع' : 'Area / Location'}</label>
              <Input value={propertyLocation} onChange={setPropertyLocation} placeholder={isAr ? 'الموالح الجنوبية' : 'e.g. Al Mawaleh South'} />
            </div>
          </div>

          <div className={`${styles.row} ${styles.row4}`}>
            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'رقم الأرض / القطعة' : 'Land #'}</label>
              <Input value={propertyLandNumber} onChange={setPropertyLandNumber} placeholder="504" />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'مساحة الأرض (م²)' : 'Plot Area (m²)'}</label>
              <Input value={propertyArea} onChange={setPropertyArea} placeholder="600" />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'مساحة البناء (م²)' : 'Built-Up Area (m²)'}</label>
              <Input value={propertyBuiltUpArea} onChange={setPropertyBuiltUpArea} placeholder="380" />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'رقم الحي' : 'District #'}</label>
              <Input value={propertyDistrictNumber} onChange={setPropertyDistrictNumber} placeholder="321" />
            </div>
          </div>

          <div className={`${styles.row} ${styles.row3}`}>
            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'رقم السكة / الشارع' : 'Street / Way #'}</label>
              <Input value={propertyStreetNumber} onChange={setPropertyStreetNumber} placeholder="12" />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'رقم المخطط' : 'Plot / Plan #'}</label>
              <Input value={propertyMapNumber} onChange={setPropertyMapNumber} placeholder="104" />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'المرحلة' : 'Phase'}</label>
              <Input value={propertyPhase} onChange={setPropertyPhase} placeholder={isAr ? 'المرحلة 1' : 'Phase 1'} />
            </div>
          </div>
        </div>

        {/* ── 5. Financial Terms & Live Arabic Words ── */}
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <DollarSign size={16} style={{ color: 'var(--color-primary)' }} />
            <span className={styles.sectionTitle}>
              {isAr ? '5. الثمن وطريقة السداد' : '5. Price & Payment Schedule'}
            </span>
          </div>

          <div className={`${styles.row} ${styles.row2}`}>
            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'إجمالي الثمن (ر.ع) *' : 'Total Selling Price (OMR) *'}</label>
              <Input
                type="number"
                value={totalPrice}
                onChange={handleTotalPriceChange}
                placeholder="85000"
                error={errors.totalPrice}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>
                {isAr ? 'المبلغ كتابة بالريال العماني' : 'Total Price in Words (Arabic)'}
              </label>
              <div className={styles.wordsPreview}>
                {totalPriceWords || (isAr ? 'اكتب المبلغ أعلاه للتحويل التلقائي' : 'Enter amount above for auto-conversion')}
              </div>
            </div>
          </div>

          <div className={`${styles.row} ${styles.row3}`}>
            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'مبلغ العربون (ر.ع)' : 'Deposit Amount (OMR)'}</label>
              <Input
                type="number"
                value={depositAmount}
                onChange={handleDepositChange}
                placeholder="10000"
                error={errors.depositAmount}
              />
              {depositAmountWords && <span style={{ fontSize: 10, color: 'var(--color-primary)' }}>{depositAmountWords}</span>}
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'تاريخ العربون' : 'Deposit Date'}</label>
              <DatePicker value={depositDate} onChange={setDepositDate} placeholder={isAr ? 'تاريخ العربون' : 'Deposit date'} />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'المبلغ المتبقي (ر.ع)' : 'Remaining Amount (OMR)'}</label>
              <Input
                type="number"
                value={remainingAmount}
                onChange={handleRemainingChange}
                placeholder="75000"
                error={errors.remainingAmount}
              />
              {remainingAmountWords && <span style={{ fontSize: 10, color: 'var(--color-primary)' }}>{remainingAmountWords}</span>}
            </div>
          </div>

          {/* Dynamic Installments Table */}
          <div className={styles.installmentsBox}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-primary)' }}>
                {isAr ? 'جدول الدفعات المرحلية' : 'Milestone Installments Schedule'}
              </span>
              <Button type="button" variant="outline" size="sm" onClick={handleAddInstallment}>
                <Plus size={13} />
                {isAr ? 'إضافة دفعة' : 'Add Installment'}
              </Button>
            </div>

            {installments.map((ins, idx) => (
              <div key={idx} className={styles.installmentRow}>
                <Input
                  value={ins.label}
                  onChange={(val) => handleUpdateInstallment(idx, 'label', val)}
                  placeholder={isAr ? `مسمى المرحلة ${idx + 1}` : `Stage ${idx + 1} Label`}
                />
                <Input
                  type="number"
                  value={ins.amount}
                  onChange={(val) => handleUpdateInstallment(idx, 'amount', val)}
                  placeholder={isAr ? 'المبلغ (ر.ع)' : 'Amount (OMR)'}
                />
                <div className={styles.wordsPreview}>
                  {ins.amountWords || (isAr ? 'المبلغ كتابة' : 'Words')}
                </div>
                <DatePicker
                  value={ins.dueDate}
                  onChange={(val) => handleUpdateInstallment(idx, 'dueDate', val)}
                  placeholder={isAr ? 'تاريخ الاستحقاق' : 'Due date'}
                />
                {installments.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveInstallment(idx)}
                    style={{ background: 'none', border: 'none', color: 'var(--color-danger)', cursor: 'pointer' }}
                    title={isAr ? 'حذف' : 'Delete'}
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* ── 6. Construction Timeline & Conditions ── */}
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <HardHat size={16} style={{ color: 'var(--color-primary)' }} />
            <span className={styles.sectionTitle}>
              {isAr ? '6. مواعيد البناء والشروط' : '6. Construction Timeline & Conditions'}
            </span>
          </div>

          <div className={`${styles.row} ${styles.row2}`}>
            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'تاريخ بدء البناء' : 'Construction Start Date'}</label>
              <DatePicker value={constructionStartDate} onChange={setConstructionStartDate} placeholder={isAr ? 'تاريخ البدء' : 'Start date'} />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'تاريخ الانتهاء والتسليم' : 'Handover / Completion Date'}</label>
              <DatePicker value={constructionEndDate} onChange={setConstructionEndDate} placeholder={isAr ? 'تاريخ التسليم' : 'End date'} />
            </div>
          </div>

          <div className={styles.field}>
            <label className={styles.label}>{isAr ? 'الشروط والملاحظات التعاقدية' : 'Contractual Clauses & Notes'}</label>
            <Input value={contractNotes} onChange={setContractNotes} placeholder={isAr ? 'مثال: مواصفات البناء وفق الخرائط المعتمدة...' : 'e.g. Building specifications according to approved engineering drawings...'} />
          </div>
        </div>

        {/* ── 7. Signatures ── */}
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <CheckCircle2 size={16} style={{ color: 'var(--color-primary)' }} />
            <span className={styles.sectionTitle}>
              {isAr ? '7. التوقيع والاعتماد' : '7. Signatures & Attestation'}
            </span>
          </div>

          <div className={`${styles.row} ${styles.row2}`}>
            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'توقيع البائع' : 'Seller Signature'}</label>
              <Input value={sellerSignature} onChange={setSellerSignature} placeholder={isAr ? 'اسم المفوض بالتوقيع' : 'Authorized Signatory'} />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'توقيع المشتري' : 'Buyer Signature'}</label>
              <Input value={buyerSignature} onChange={setBuyerSignature} placeholder={isAr ? 'اسم المشتري' : 'Buyer Name'} />
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className={styles.footer}>
          {/* Email copy toggle */}
          {!contract && (
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--color-text-2)', cursor: 'pointer', marginRight: isAr ? 0 : 'auto', marginLeft: isAr ? 'auto' : 0 }}>
              <input
                type="checkbox"
                checked={sendEmailCopy}
                onChange={(e) => setSendEmailCopy(e.target.checked)}
                style={{ width: 15, height: 15, accentColor: 'var(--color-primary)', cursor: 'pointer' }}
              />
              📧 {isAr ? 'إرسال نسخة إلى بريد المشتري بعد الحفظ' : 'Send copy to buyer email upon creation'}
            </label>
          )}
          <Button variant="ghost" type="button" onClick={onClose} disabled={saving}>
            {isAr ? 'إلغاء' : 'Cancel'}
          </Button>
          <Button
            variant="outline"
            type="button"
            onClick={() => handleSave('draft')}
            disabled={saving}
          >
            <FileEdit size={14} />
            {isAr ? 'حفظ كمسودة' : 'Save as Draft'}
          </Button>
          <Button type="button" onClick={() => handleSave('signed')} loading={saving}>
            <CheckCircle2 size={14} />
            {contract ? (isAr ? 'حفظ التعديلات' : 'Save Changes') : (isAr ? 'تسجيل وتوقيع العقد' : 'Save & Sign Contract')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
