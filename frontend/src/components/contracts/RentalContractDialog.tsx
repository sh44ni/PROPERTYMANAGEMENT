'use client';

import { generateContractAttachment } from '@/lib/pdf/pdfClient';
import { useState } from 'react';
import {
  Building2, User, KeyRound,
  CreditCard, CheckCircle2, FileEdit, Printer, Mail
} from 'lucide-react';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { DatePicker } from '@/components/ui/DatePicker';
import { SearchableDropdown, type DropdownOption } from '@/components/ui/SearchableDropdown';
import { PrintableContractModal } from '@/components/contracts/PrintableContractModal';
import { SendContractEmailDialog } from '@/components/contracts/SendContractEmailDialog';
import { validateEmail, validatePhone, validatePositiveAmount } from '@/lib/validators';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/useToast';
import { api } from '@/lib/apiFetch';
import type { RentalContract, Customer, Property } from '@/types';
import styles from './RentalContractDialog.module.css';

interface RentalContractDialogProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  contract?: RentalContract | null;
  customers: Customer[];
  properties: Property[];
}

const getTodayIso = () => new Date().toISOString().split('T')[0];
const getNextYearIso = () => {
  const today = new Date();
  return new Date(today.getFullYear() + 1, today.getMonth(), today.getDate()).toISOString().split('T')[0];
};

export function RentalContractDialog({
  open,
  onClose,
  onSaved,
  contract,
  customers,
  properties,
}: RentalContractDialogProps) {
  if (!open) return null;

  return (
    <RentalContractDialogContent
      key={contract?.id ?? 'new'}
      onClose={onClose}
      onSaved={onSaved}
      contract={contract}
      customers={customers}
      properties={properties}
    />
  );
}

function RentalContractDialogContent({
  onClose,
  onSaved,
  contract,
  customers,
  properties,
}: Omit<RentalContractDialogProps, 'open'>) {
  const { toast } = useToast();

  const [extraCustomers, setExtraCustomers] = useState<Customer[]>([]);
  const [extraProperties, setExtraProperties] = useState<Property[]>([]);
  const customerList = [
    ...customers,
    ...extraCustomers.filter((ec) => !customers.some((c) => String(c.id) === String(ec.id))),
  ];
  const propertyList = [
    ...properties,
    ...extraProperties.filter((ep) => !properties.some((p) => String(p.id) === String(ep.id))),
  ];

  // Section 1: Landlord (First Party)
  const [landlordName, setLandlordName] = useState(contract?.landlordName || 'Telal Al-Bidaya LLC');
  const [landlordCR, setLandlordCR] = useState(contract?.landlordCR || '1489201');
  const [landlordPOBox, setLandlordPOBox] = useState(contract ? (contract.landlordPOBox || '') : '123');
  const [landlordPostalCode, setLandlordPostalCode] = useState(contract ? (contract.landlordPostalCode || '') : '130');
  const [landlordAddress, setLandlordAddress] = useState(contract ? (contract.landlordAddress || '') : 'Muscat, Sultanate of Oman');
  const [landlordPhone, setLandlordPhone] = useState(contract ? (contract.landlordPhone || '') : '+968 2450 0000');
  const [landlordCivilId, setLandlordCivilId] = useState(contract?.landlordCivilId || '');

  // Section 2: Tenant (Second Party)
  const [tenantId, setTenantId] = useState<string | number | null>(
    contract?.tenantId ? String(contract.tenantId) : ''
  );
  const [tenantName, setTenantName] = useState(contract?.tenantName || '');
  const [tenantIdPassport, setTenantIdPassport] = useState(contract?.tenantIdPassport || '');
  const [tenantLabourCard, setTenantLabourCard] = useState(contract?.tenantLabourCard || '');
  const [tenantPhone, setTenantPhone] = useState(contract?.tenantPhone || '');
  const [tenantEmail, setTenantEmail] = useState(contract?.tenantEmail || '');
  const [tenantSponsor, setTenantSponsor] = useState(contract?.tenantSponsor || '');
  const [tenantCR, setTenantCR] = useState(contract?.tenantCR || '');
  const [tenantAddress, setTenantAddress] = useState(contract?.tenantAddress || '');

  // Section 3: Property Details
  const [propertyId, setPropertyId] = useState<string | number | null>(
    contract?.propertyId ? String(contract.propertyId) : ''
  );
  const [propertyLandNumber, setPropertyLandNumber] = useState(contract?.propertyLandNumber || '');
  const [propertyArea, setPropertyArea] = useState(contract?.propertyArea || '');
  const [propertyBuiltUpArea] = useState(contract?.propertyBuiltUpArea || '');
  const [propertyDistrictNumber, setPropertyDistrictNumber] = useState(contract?.propertyDistrictNumber || '');
  const [propertyStreetNumber, setPropertyStreetNumber] = useState(contract?.propertyStreetNumber || '');
  const [propertyLocation, setPropertyLocation] = useState(contract?.propertyLocation || '');
  const [propertyMapNumber] = useState(contract?.propertyMapNumber || '');
  const [propertyBuildingName, setPropertyBuildingName] = useState(contract?.propertyBuildingName || '');
  const [propertyApartmentNumber, setPropertyApartmentNumber] = useState(contract?.propertyApartmentNumber || '');
  const [propertyFloorNumber, setPropertyFloorNumber] = useState(contract?.propertyFloorNumber || '');

  // Section 4: Terms
  const [validFrom, setValidFrom] = useState(() =>
    contract ? (contract.validFrom?.split('T')[0] || '') : getTodayIso()
  );
  const [validTo, setValidTo] = useState(() =>
    contract ? (contract.validTo?.split('T')[0] || '') : getNextYearIso()
  );
  const [agreementPeriod, setAgreementPeriod] = useState(contract?.agreementPeriod || '1');
  const [agreementPeriodUnit, setAgreementPeriodUnit] = useState(contract?.agreementPeriodUnit || 'years');
  const [monthlyRent, setMonthlyRent] = useState(contract?.monthlyRent ? String(contract.monthlyRent) : '');
  const [paymentFrequency, setPaymentFrequency] = useState(contract?.paymentFrequency || 'monthly');
  const [paymentTiming, setPaymentTiming] = useState(contract?.paymentTiming || 'advance');
  const [paymentMonths] = useState(contract?.paymentMonths ? String(contract.paymentMonths) : '12');
  const [notes, setNotes] = useState(contract?.notes || '');

  // Section 5: Signatures
  const [landlordSignature, setLandlordSignature] = useState(contract?.landlordSignature || 'Authorized Signatory');
  const [landlordSignDate] = useState(() =>
    contract ? (contract.landlordSignDate?.split('T')[0] || '') : getTodayIso()
  );
  const [tenantSignature, setTenantSignature] = useState(contract?.tenantSignature || '');
  const [tenantSignDate] = useState(() =>
    contract ? (contract.tenantSignDate?.split('T')[0] || '') : getTodayIso()
  );

  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sendEmailCopy, setSendEmailCopy] = useState(false);
  const [savedContractNo, setSavedContractNo] = useState<string | null>(null);
  const [savedContractData, setSavedContractData] = useState<RentalContract | null>(null);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [showEmailModal, setShowEmailModal] = useState(false);

  // Handle Tenant selection
  const handleSelectCustomer = (val: string | number | null) => {
    setTenantId(val);
    if (val) {
      const cust = customerList.find((c) => String(c.id) === String(val));
      if (cust) {
        setTenantName(cust.fullName);
        setTenantPhone(cust.phone || '');
        setTenantEmail(cust.email || '');
        setTenantIdPassport(cust.idNumber1 || cust.idNumber2 || '');
        setTenantAddress(cust.address || '');
      }
    }
  };

  // Handle Property selection
  const handleSelectProperty = (val: string | number | null) => {
    setPropertyId(val);
    if (val) {
      const prop = propertyList.find((p) => String(p.id) === String(val));
      if (prop) {
        setPropertyBuildingName(prop.name);
        setPropertyApartmentNumber(prop.unitNumber || '');
        setPropertyFloorNumber(prop.floor != null ? String(prop.floor) : '');
        setPropertyArea(prop.areaSqm != null ? String(prop.areaSqm) : '');
        setPropertyLocation(prop.location || '');
        if (prop.price) setMonthlyRent(String(prop.price));
      }
    }
  };

  // Options
  const customerOptions: DropdownOption[] = customerList.map((c) => ({
    value: String(c.id),
    label: `${c.fullName} (${c.code})`,
  }));

  const propertyOptions: DropdownOption[] = propertyList.map((p) => ({
    value: String(p.id),
    label: `${p.name}${p.unitNumber ? ` (Unit ${p.unitNumber})` : ''} - ${p.code}`,
  }));

  // Inline Customer creation
  const handleCreateCustomer = async (name: string) => {
    try {
      const res = await api.post<Customer>('/customers', { fullName: name.trim() });
      const newCust = ((res as { data?: Customer }).data ?? res) as Customer;
      setExtraCustomers((prev) => [...prev, newCust]);
      setTenantId(String(newCust.id));
      setTenantName(newCust.fullName);
      toast({ type: 'success', message: `Customer "${name}" created!` });
    } catch {
      toast({ type: 'error', message: 'Failed to create customer' });
    }
  };

  // Inline Property creation
  const handleCreateProperty = async (name: string) => {
    try {
      const res = await api.post<Property>('/properties', {
        name: name.trim(),
        price: monthlyRent ? Number(monthlyRent) : 350,
      });
      const newProp = ((res as { data?: Property }).data ?? res) as Property;
      setExtraProperties((prev) => [...prev, newProp]);
      setPropertyId(String(newProp.id));
      setPropertyBuildingName(newProp.name);
      toast({ type: 'success', message: `Property "${name}" created!` });
    } catch {
      toast({ type: 'error', message: 'Failed to create property' });
    }
  };

  const handleSave = async (statusToSet: 'draft' | 'signed') => {
    const newErrors: Record<string, string> = {};

    if (!tenantName.trim()) newErrors.tenantName = 'Tenant name is required';
    if (!tenantIdPassport.trim()) newErrors.tenantIdPassport = 'Civil ID / Passport is required';

    const tenantPhoneErr = validatePhone(tenantPhone, true, 'Tenant phone');
    if (tenantPhoneErr) newErrors.tenantPhone = tenantPhoneErr;

    const tenantEmailErr = validateEmail(tenantEmail, false, 'Tenant email');
    if (tenantEmailErr) newErrors.tenantEmail = tenantEmailErr;

    const landlordPhoneErr = validatePhone(landlordPhone, false, 'Landlord phone');
    if (landlordPhoneErr) newErrors.landlordPhone = landlordPhoneErr;

    const monthlyRentErr = validatePositiveAmount(monthlyRent, true, 'Monthly rent');
    if (monthlyRentErr) newErrors.monthlyRent = monthlyRentErr;

    if (!validFrom) newErrors.validFrom = 'Valid from date is required';
    if (!validTo) newErrors.validTo = 'Valid to date is required';

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      const firstError = Object.values(newErrors)[0];
      toast({ type: 'error', message: firstError || 'Please check the required fields' });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        status: statusToSet,
        landlordName: landlordName.trim() || 'Telal Al-Bidaya LLC',
        landlordCR: landlordCR.trim() || null,
        landlordPOBox: landlordPOBox.trim() || null,
        landlordPostalCode: landlordPostalCode.trim() || null,
        landlordAddress: landlordAddress.trim() || null,
        landlordPhone: landlordPhone.trim() || null,
        landlordCivilId: landlordCivilId.trim() || null,

        tenantId: tenantId ? Number(tenantId) : null,
        tenantName: tenantName.trim(),
        tenantIdPassport: tenantIdPassport.trim(),
        tenantLabourCard: tenantLabourCard.trim() || null,
        tenantPhone: tenantPhone.trim(),
        tenantEmail: tenantEmail.trim() || null,
        tenantSponsor: tenantSponsor.trim() || null,
        tenantCR: tenantCR.trim() || null,
        tenantAddress: tenantAddress.trim() || null,

        propertyId: propertyId ? Number(propertyId) : null,
        propertyLandNumber: propertyLandNumber.trim() || null,
        propertyArea: propertyArea.trim() || null,
        propertyBuiltUpArea: propertyBuiltUpArea.trim() || null,
        propertyDistrictNumber: propertyDistrictNumber.trim() || null,
        propertyStreetNumber: propertyStreetNumber.trim() || null,
        propertyLocation: propertyLocation.trim() || null,
        propertyMapNumber: propertyMapNumber.trim() || null,
        propertyBuildingName: propertyBuildingName.trim() || null,
        propertyApartmentNumber: propertyApartmentNumber.trim() || null,
        propertyFloorNumber: propertyFloorNumber.trim() || null,

        validFrom: new Date(validFrom),
        validTo: new Date(validTo),
        agreementPeriod: agreementPeriod.trim() || null,
        agreementPeriodUnit: agreementPeriodUnit || 'months',
        monthlyRent: Number(monthlyRent),
        paymentFrequency,
        paymentTiming,
        paymentMonths: paymentMonths ? Number(paymentMonths) : null,
        notes: notes.trim() || null,

        landlordSignature: landlordSignature.trim() || null,
        landlordSignDate: landlordSignDate ? new Date(landlordSignDate) : null,
        tenantSignature: tenantSignature.trim() || null,
        tenantSignDate: tenantSignDate ? new Date(tenantSignDate) : null,
      };

      if (contract) {
        await api.put(`/contracts/rental/${contract.id}`, payload);
        toast({ type: 'success', message: 'Rental contract updated!' });
        onSaved();
        onClose();
      } else {
        const result = await api.post<{ id: number; contractNumber: string }>('/contracts/rental', payload);
        const contractNo = (result as { contractNumber?: string })?.contractNumber ?? 'RNT-????';
        const savedId = (result as { id?: number })?.id ?? 0;

        // Build saved contract data object for print/email in success screen
        const builtContract: RentalContract = {
          id: savedId,
          contractNumber: contractNo,
          contractType: 'rental',
          status: statusToSet,
          landlordName: payload.landlordName,
          landlordCR: payload.landlordCR || undefined,
          landlordPOBox: payload.landlordPOBox || undefined,
          landlordPostalCode: payload.landlordPostalCode || undefined,
          landlordAddress: payload.landlordAddress || undefined,
          landlordPhone: payload.landlordPhone || undefined,
          landlordCivilId: payload.landlordCivilId || undefined,
          tenantId: payload.tenantId || undefined,
          tenantName: payload.tenantName,
          tenantIdPassport: payload.tenantIdPassport,
          tenantLabourCard: payload.tenantLabourCard || undefined,
          tenantPhone: payload.tenantPhone,
          tenantEmail: payload.tenantEmail || undefined,
          tenantSponsor: payload.tenantSponsor || undefined,
          tenantCR: payload.tenantCR || undefined,
          tenantAddress: payload.tenantAddress || undefined,
          propertyId: payload.propertyId || undefined,
          propertyLandNumber: payload.propertyLandNumber || undefined,
          propertyArea: payload.propertyArea || undefined,
          propertyBuiltUpArea: payload.propertyBuiltUpArea || undefined,
          propertyDistrictNumber: payload.propertyDistrictNumber || undefined,
          propertyStreetNumber: payload.propertyStreetNumber || undefined,
          propertyLocation: payload.propertyLocation || undefined,
          propertyMapNumber: payload.propertyMapNumber || undefined,
          propertyBuildingName: payload.propertyBuildingName || undefined,
          propertyApartmentNumber: payload.propertyApartmentNumber || undefined,
          propertyFloorNumber: payload.propertyFloorNumber || undefined,
          validFrom: validFrom,
          validTo: validTo,
          agreementPeriod: payload.agreementPeriod || undefined,
          agreementPeriodUnit: payload.agreementPeriodUnit || undefined,
          monthlyRent: Number(monthlyRent),
          paymentFrequency: paymentFrequency,
          paymentTiming: paymentTiming || undefined,
          paymentMonths: payload.paymentMonths || undefined,
          notes: payload.notes || undefined,
          landlordSignature: payload.landlordSignature || undefined,
          landlordSignDate: landlordSignDate || undefined,
          tenantSignature: payload.tenantSignature || undefined,
          tenantSignDate: tenantSignDate || undefined,
          createdAt: new Date().toISOString(),
        };

        // Optionally send email
        if (sendEmailCopy && tenantEmail.trim()) {
          try {
            const attachment = await generateContractAttachment('rental', builtContract);
            const emailResponse = await fetch('/api/send-contract-email', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  buyerEmail: tenantEmail.trim(),
                  buyerName: tenantName.trim(),
                  contractNumber: contractNo,
                  contractType: 'rental',
                  totalPrice: Number(monthlyRent) || 0,
                  ...attachment,
                }),
              });
            if (!emailResponse.ok) throw new Error('Contract email failed');
            toast({ type: 'success', message: `Contract email sent to ${tenantEmail}` });
          } catch {
            toast({ type: 'info', message: 'Contract saved but email failed to send.' });
          }
        }

        setSavedContractData(builtContract);
        setSavedContractNo(contractNo);
        onSaved();
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to save rental contract';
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

  const { lang } = useLanguage();
  const isAr = lang === 'ar';

  const paymentFrequencyOptions = [
    { value: 'monthly', label: isAr ? 'شهرياً' : 'Monthly' },
    { value: 'quarterly', label: isAr ? 'ربع سنوي' : 'Quarterly' },
    { value: 'yearly', label: isAr ? 'سنوياً' : 'Yearly' },
  ];

  const paymentTimingOptions = [
    { value: 'advance', label: isAr ? 'مقدم' : 'Advance' },
    { value: 'deferred', label: isAr ? 'مؤخر' : 'Deferred' },
  ];

  const periodUnitOptions = [
    { value: 'months', label: isAr ? 'أشهر' : 'Months' },
    { value: 'years', label: isAr ? 'سنوات' : 'Years' },
  ];

  // ── Success Banner shown after save ──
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
                <>تم <strong>تسجيل وتوقيع عقد الإيجار</strong> بنجاح.</>
              ) : (
                <>Rental contract has been <strong>signed and registered</strong> successfully.</>
              )}
            </div>
            {sendEmailCopy && tenantEmail && (
              <div style={{ fontSize: 12, color: 'var(--color-success)', marginTop: 8 }}>
                {isAr ? `✅ تم إرسال نسخة إلى ${tenantEmail}` : `✅ A copy was sent to ${tenantEmail}`}
              </div>
            )}
            {!sendEmailCopy && !tenantEmail && (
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
          ? (isAr ? `تعديل عقد الإيجار (${contract.contractNumber})` : `Edit Rental Contract (${contract.contractNumber})`)
          : (isAr ? 'عقد إيجار جديد' : 'New Rental Agreement')
      }
      size="lg"
    >
      <form onSubmit={(e) => { e.preventDefault(); handleSave('signed'); }} className={styles.form}>
        {/* ── 1. Landlord Information ── */}
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <Building2 size={16} style={{ color: 'var(--color-primary)' }} />
            <span className={styles.sectionTitle}>
              {isAr ? '1. بيانات المؤجر (الطرف الأول)' : '1. Landlord Details'}
            </span>
          </div>

          <div className={`${styles.row} ${styles.row2}`}>
            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'اسم المؤجر / الشركة *' : 'Landlord Company / Name *'}</label>
              <Input value={landlordName} onChange={setLandlordName} placeholder="Telal Al-Bidaya LLC" />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'السجل التجاري (CR)' : 'Commercial Registration (CR)'}</label>
              <Input value={landlordCR} onChange={setLandlordCR} placeholder="1489201" />
            </div>
          </div>

          <div className={`${styles.row} ${styles.row3}`}>
            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'رقم الهاتف' : 'Phone Number'}</label>
              <Input
                value={landlordPhone}
                onChange={setLandlordPhone}
                placeholder="+968 2450 0000"
                error={errors.landlordPhone}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'الرقم المدني' : 'Civil ID'}</label>
              <Input value={landlordCivilId} onChange={setLandlordCivilId} placeholder={isAr ? 'اختياري' : 'Optional'} />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'صندوق والرمز البريدي' : 'P.O. Box & Postal Code'}</label>
              <div style={{ display: 'flex', gap: 6 }}>
                <Input value={landlordPOBox} onChange={setLandlordPOBox} placeholder={isAr ? 'ص.ب' : 'P.O. Box'} style={{ flex: 1 }} />
                <Input value={landlordPostalCode} onChange={setLandlordPostalCode} placeholder={isAr ? 'ر.ب' : 'P.C.'} style={{ width: 80 }} />
              </div>
            </div>
          </div>

          <div className={styles.field}>
            <label className={styles.label}>{isAr ? 'العنوان الرسمي' : 'Official Address'}</label>
            <Input value={landlordAddress} onChange={setLandlordAddress} placeholder={isAr ? 'مسقط، سلطنة عمان' : 'Muscat, Sultanate of Oman'} />
          </div>
        </div>

        {/* ── 2. Tenant Information ── */}
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <User size={16} style={{ color: 'var(--color-primary)' }} />
            <span className={styles.sectionTitle}>
              {isAr ? '2. بيانات المستأجر (الطرف الثاني)' : '2. Tenant Details'}
            </span>
          </div>

          <div className={`${styles.row} ${styles.row2}`}>
            <div className={styles.field}>
              <label className={styles.label}>
                {isAr ? 'اختر المستأجر (أو اكتب للإنشاء)' : 'Select Registered Tenant (or type to create)'}
              </label>
              <SearchableDropdown
                options={customerOptions}
                value={tenantId}
                onChange={handleSelectCustomer}
                onCreate={handleCreateCustomer}
                createLabel={isAr ? 'إنشاء عميل جديد' : 'Create New Customer'}
                placeholder={isAr ? 'بحث عن مستأجر...' : 'Search tenant...'}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'اسم المستأجر بالكامل *' : 'Tenant Full Name *'}</label>
              <Input
                value={tenantName}
                onChange={setTenantName}
                placeholder={isAr ? 'مثال: محمد الحارثي' : 'e.g. Mohammed Al-Harthy'}
                error={errors.tenantName}
              />
            </div>
          </div>

          <div className={`${styles.row} ${styles.row3}`}>
            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'الرقم المدني / الجواز *' : 'Civil ID / Passport # *'}</label>
              <Input
                value={tenantIdPassport}
                onChange={setTenantIdPassport}
                placeholder="e.g. 10293847"
                error={errors.tenantIdPassport}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'رقم الهاتف *' : 'Phone Number *'}</label>
              <Input
                value={tenantPhone}
                onChange={setTenantPhone}
                placeholder="e.g. +968 9123 4567"
                error={errors.tenantPhone}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'البريد الإلكتروني' : 'Email Address'}</label>
              <Input
                value={tenantEmail}
                onChange={setTenantEmail}
                placeholder="tenant@example.com"
                error={errors.tenantEmail}
              />
            </div>
          </div>

          <div className={`${styles.row} ${styles.row3}`}>
            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'رقم بطاقة العمل' : 'Labour Card Number'}</label>
              <Input value={tenantLabourCard} onChange={setTenantLabourCard} placeholder={isAr ? 'اختياري' : 'Optional'} />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'الكفيل / جهة العمل' : 'Sponsor / Employer'}</label>
              <Input value={tenantSponsor} onChange={setTenantSponsor} placeholder={isAr ? 'اختياري' : 'Optional'} />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'السجل التجاري (للتجاري)' : 'Tenant CR (if commercial)'}</label>
              <Input value={tenantCR} onChange={setTenantCR} placeholder={isAr ? 'اختياري' : 'Optional'} />
            </div>
          </div>

          <div className={styles.field}>
            <label className={styles.label}>{isAr ? 'عنوان المستأجر' : 'Tenant Address'}</label>
            <Input value={tenantAddress} onChange={setTenantAddress} placeholder={isAr ? 'مثال: مسقط، السيب' : 'e.g. Muscat, Al-Seeb'} />
          </div>
        </div>

        {/* ── 3. Leased Property Details ── */}
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <KeyRound size={16} style={{ color: 'var(--color-primary)' }} />
            <span className={styles.sectionTitle}>
              {isAr ? '3. مواصفات العقار المؤجر' : '3. Leased Property Details'}
            </span>
          </div>

          <div className={`${styles.row} ${styles.row2}`}>
            <div className={styles.field}>
              <label className={styles.label}>
                {isAr ? 'اختر الوحدة العقارية (أو اكتب للإنشاء)' : 'Select Property Unit (or type to create)'}
              </label>
              <SearchableDropdown
                options={propertyOptions}
                value={propertyId}
                onChange={handleSelectProperty}
                onCreate={handleCreateProperty}
                createLabel={isAr ? 'إنشاء عقار جديد' : 'Create New Property'}
                placeholder={isAr ? 'بحث عن عقار...' : 'Search property...'}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'اسم المبنى / العمارة' : 'Building Name'}</label>
              <Input value={propertyBuildingName} onChange={setPropertyBuildingName} placeholder={isAr ? 'مثال: برج القصر الذكي' : 'e.g. Smart Palace Tower'} />
            </div>
          </div>

          <div className={`${styles.row} ${styles.row4}`}>
            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'رقم الشقة / الوحدة' : 'Flat / Unit #'}</label>
              <Input value={propertyApartmentNumber} onChange={setPropertyApartmentNumber} placeholder="101" />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'الطابق' : 'Floor #'}</label>
              <Input value={propertyFloorNumber} onChange={setPropertyFloorNumber} placeholder="1" />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'المساحة (م²)' : 'Area (m²)'}</label>
              <Input value={propertyArea} onChange={setPropertyArea} placeholder="120" />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'رقم القطعة' : 'Land #'}</label>
              <Input value={propertyLandNumber} onChange={setPropertyLandNumber} placeholder="450" />
            </div>
          </div>

          <div className={`${styles.row} ${styles.row3}`}>
            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'الحي / المنطقة' : 'District / Area #'}</label>
              <Input value={propertyDistrictNumber} onChange={setPropertyDistrictNumber} placeholder={isAr ? 'الخوير' : 'Al Khuwair'} />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'رقم / اسم الشارع' : 'Street Number / Name'}</label>
              <Input value={propertyStreetNumber} onChange={setPropertyStreetNumber} placeholder={isAr ? 'شارع 20' : 'Street 20'} />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'الموقع / الولاية' : 'Location / Wilaya'}</label>
              <Input value={propertyLocation} onChange={setPropertyLocation} placeholder={isAr ? 'بوشر' : 'Bawshar'} />
            </div>
          </div>
        </div>

        {/* ── 4. Financial Terms & Lease Period ── */}
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <CreditCard size={16} style={{ color: 'var(--color-primary)' }} />
            <span className={styles.sectionTitle}>
              {isAr ? '4. مدة الإيجار والبدل المالي' : '4. Lease Period & Financial Terms'}
            </span>
          </div>

          <div className={`${styles.row} ${styles.row3}`}>
            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'الإيجار الشهري (ر.ع) *' : 'Monthly Rent (OMR) *'}</label>
              <Input
                type="number"
                value={monthlyRent}
                onChange={setMonthlyRent}
                placeholder="350.000"
                error={errors.monthlyRent}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'تاريخ بدء الإيجار *' : 'Lease Start *'}</label>
              <DatePicker value={validFrom} onChange={setValidFrom} placeholder={isAr ? 'تاريخ البدء' : 'Start date'} />
              {errors.validFrom && <span style={{ fontSize: 11, color: 'var(--color-danger)' }}>{errors.validFrom}</span>}
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'تاريخ انتهاء الإيجار *' : 'Lease End *'}</label>
              <DatePicker value={validTo} onChange={setValidTo} placeholder={isAr ? 'تاريخ الانتهاء' : 'End date'} />
              {errors.validTo && <span style={{ fontSize: 11, color: 'var(--color-danger)' }}>{errors.validTo}</span>}
            </div>
          </div>

          <div className={`${styles.row} ${styles.row3}`}>
            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'طريقة السداد' : 'Payment Frequency'}</label>
              <Select value={paymentFrequency} onChange={setPaymentFrequency} options={paymentFrequencyOptions} />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'توقيت السداد' : 'Payment Timing'}</label>
              <Select value={paymentTiming} onChange={setPaymentTiming} options={paymentTimingOptions} />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'مدة العقد' : 'Agreement Period'}</label>
              <div style={{ display: 'flex', gap: 6 }}>
                <Input value={agreementPeriod} onChange={setAgreementPeriod} placeholder="1" style={{ width: 70 }} />
                <div style={{ flex: 1 }}>
                  <Select value={agreementPeriodUnit} onChange={setAgreementPeriodUnit} options={periodUnitOptions} />
                </div>
              </div>
            </div>
          </div>

          <div className={styles.field}>
            <label className={styles.label}>{isAr ? 'شروط وأحكام خاصة' : 'Special Terms & Conditions'}</label>
            <Input value={notes} onChange={setNotes} placeholder={isAr ? 'مثال: يشمل الإيجار الكهرباء والماء...' : 'e.g. Rent includes electricity and water...'} />
          </div>
        </div>

        {/* ── 5. Signatures ── */}
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <CheckCircle2 size={16} style={{ color: 'var(--color-primary)' }} />
            <span className={styles.sectionTitle}>
              {isAr ? '5. التوقيع والاعتماد' : '5. Signatures & Attestation'}
            </span>
          </div>

          <div className={`${styles.row} ${styles.row2}`}>
            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'المفوض بالتوقيع عن المؤجر' : 'Landlord Signatory'}</label>
              <Input value={landlordSignature} onChange={setLandlordSignature} placeholder={isAr ? 'اسم المفوض بالتوقيع' : 'Authorized Signatory'} />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'المفوض بالتوقيع عن المستأجر' : 'Tenant Signature'}</label>
              <Input value={tenantSignature} onChange={setTenantSignature} placeholder={isAr ? 'اسم المستأجر / المفوض' : 'Tenant Name / Signatory'} />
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
              📧 {isAr ? 'إرسال نسخة إلى بريد المستأجر بعد الحفظ' : 'Send copy to tenant email upon creation'}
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
