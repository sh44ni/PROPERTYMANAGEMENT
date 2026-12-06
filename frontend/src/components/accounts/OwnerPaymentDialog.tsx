'use client';

import { useState, useMemo } from 'react';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { DatePicker } from '@/components/ui/DatePicker';
import { SearchableDropdown, type DropdownOption } from '@/components/ui/SearchableDropdown';
import { formatCurrency } from '@/lib/formatters';
import { validatePositiveAmount } from '@/lib/validators';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/useToast';
import { api } from '@/lib/apiFetch';
import type { Owner, Property, Project } from '@/types';
import styles from './OwnerPaymentDialog.module.css';

interface OwnerPaymentDialogProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  owners: Owner[];
  properties: Property[];
  projects: Project[];
}

export function OwnerPaymentDialog({
  open,
  onClose,
  onSaved,
  owners,
  properties,
  projects,
}: OwnerPaymentDialogProps) {
  if (!open) return null;

  return (
    <OwnerPaymentDialogContent
      onClose={onClose}
      onSaved={onSaved}
      owners={owners}
      properties={properties}
      projects={projects}
    />
  );
}

function OwnerPaymentDialogContent({
  onClose,
  onSaved,
  owners,
  properties,
  projects,
}: Omit<OwnerPaymentDialogProps, 'open'>) {
  const { toast } = useToast();

  const [extraOwners, setExtraOwners] = useState<Owner[]>([]);
  const [extraProperties, setExtraProperties] = useState<Property[]>([]);
  const [extraProjects, setExtraProjects] = useState<Project[]>([]);
  const ownerList = [
    ...owners,
    ...extraOwners.filter((eo) => !owners.some((o) => String(o.id) === String(eo.id))),
  ];
  const propertyList = [
    ...properties,
    ...extraProperties.filter((ep) => !properties.some((p) => String(p.id) === String(ep.id))),
  ];
  const projectList = [
    ...projects,
    ...extraProjects.filter((ep) => !projects.some((p) => String(p.id) === String(ep.id))),
  ];

  const [ownerId, setOwnerId] = useState<string | number | null>('');
  const [propertyId, setPropertyId] = useState<string | number | null>('');
  const [projectId, setProjectId] = useState<string | number | null>('');
  const [amount, setAmount] = useState('');
  const [commissionRate, setCommissionRate] = useState('5');
  const [paymentMethod, setPaymentMethod] = useState('bank_transfer');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);

  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Live Commission & Net Payout Calculation
  const calc = useMemo(() => {
    const gross = parseFloat(amount) || 0;
    const rate = parseFloat(commissionRate) || 0;
    const commission = gross * (rate / 100);
    const net = Math.max(0, gross - commission);
    return { gross, rate, commission, net };
  }, [amount, commissionRate]);

  // Options
  const ownerOptions: DropdownOption[] = ownerList.map((o) => ({
    value: String(o.id),
    label: `${o.fullName} (${o.code})`,
  }));

  const propertyOptions: DropdownOption[] = propertyList
    .filter((p) => !ownerId || String(p.ownerId) === String(ownerId))
    .map((p) => ({
      value: String(p.id),
      label: `${p.name}${p.unitNumber ? ` (Unit ${p.unitNumber})` : ''} - ${p.code}`,
    }));

  const projectOptions: DropdownOption[] = projectList.map((p) => ({
    value: String(p.id),
    label: `${p.code} - ${p.name}`,
  }));

  // Inline Owner creation
  const handleCreateOwner = async (name: string) => {
    try {
      const res = await api.post<Owner>('/owners', { fullName: name.trim() });
      const newOwner = ((res as { data?: Owner }).data ?? res) as Owner;
      setExtraOwners((prev) => [...prev, newOwner]);
      setOwnerId(String(newOwner.id));
      toast({ type: 'success', message: `Owner "${name}" created!` });
    } catch {
      toast({ type: 'error', message: 'Failed to create owner' });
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

  // Inline Property creation
  const handleCreateProperty = async (name: string) => {
    try {
      const res = await api.post<Property>('/properties', {
        name: name.trim(),
        ownerId: ownerId ? Number(ownerId) : undefined,
        projectId: projectId ? Number(projectId) : undefined,
      });
      const newProp = ((res as { data?: Property }).data ?? res) as Property;
      setExtraProperties((prev) => [...prev, newProp]);
      setPropertyId(String(newProp.id));
      toast({ type: 'success', message: `Property "${name}" created!` });
    } catch {
      toast({ type: 'error', message: 'Failed to create property' });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    if (!ownerId) newErrors.ownerId = 'Please select an owner / landlord';

    const amountErr = validatePositiveAmount(amount, true, 'Gross settlement amount');
    if (amountErr) newErrors.amount = amountErr;

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      const firstError = Object.values(newErrors)[0];
      toast({ type: 'error', message: firstError || 'Please check the required fields' });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ownerId: Number(ownerId),
        propertyId: propertyId ? Number(propertyId) : null,
        projectId: projectId ? Number(projectId) : null,
        amount: Number(amount),
        commissionRate: parseFloat(commissionRate) || 0,
        paymentMethod,
        description: description.trim() || null,
        date: date ? new Date(date) : new Date(),
      };

      await api.post('/transactions/owner-payment', payload);
      toast({ type: 'success', message: 'Owner payment settlement recorded!' });
      onSaved();
      onClose();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to process owner payout';
      toast({ type: 'error', message });
    } finally {
      setSaving(false);
    }
  };

  const { lang } = useLanguage();
  const isAr = lang === 'ar';

  const paymentMethods = [
    { value: 'bank_transfer', label: isAr ? 'تحويل بنكي' : 'Bank Transfer' },
    { value: 'cheque', label: isAr ? 'شيك' : 'Cheque' },
    { value: 'cash', label: isAr ? 'نقداً' : 'Cash' },
  ];

  return (
    <Dialog
      open
      onClose={onClose}
      title={isAr ? 'صرف مستحقات المالك' : 'Landlord Payout Settlement'}
      size="md"
    >
      <form onSubmit={handleSubmit} className={styles.form}>
        {/* Owner Selection */}
        <div className={styles.field}>
          <label className={styles.label}>{isAr ? 'مالك العقار / المؤجر *' : 'Property Owner / Landlord *'}</label>
          <SearchableDropdown
            options={ownerOptions}
            value={ownerId}
            onChange={setOwnerId}
            onCreate={handleCreateOwner}
            createLabel={isAr ? 'إنشاء مالك جديد' : 'Create New Owner'}
            placeholder={isAr ? 'اختر المالك...' : 'Select landlord...'}
            error={errors.ownerId}
          />
        </div>

        {/* Property & Project */}
        <div className={`${styles.row} ${styles.row2}`}>
          <div className={styles.field}>
            <label className={styles.label}>{isAr ? 'الوحدة العقارية' : 'Property Unit'}</label>
            <SearchableDropdown
              options={propertyOptions}
              value={propertyId}
              onChange={setPropertyId}
              onCreate={handleCreateProperty}
              createLabel={isAr ? 'إنشاء عقار جديد' : 'Create New Property'}
              placeholder={isAr ? 'اختر العقار...' : 'Select property...'}
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label}>{isAr ? 'المشروع / المبنى' : 'Project / Building'}</label>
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

        {/* Gross Amount & Commission Rate */}
        <div className={`${styles.row} ${styles.row2}`}>
          <div className={styles.field}>
            <label className={styles.label}>{isAr ? 'إجمالي الإيجار المحصل (ر.ع) *' : 'Gross Rent Collected (OMR) *'}</label>
            <Input
              type="number"
              value={amount}
              onChange={setAmount}
              placeholder="1050.000"
              error={errors.amount}
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label}>{isAr ? 'نسبة عمولة الإدارة (%)' : 'Management Commission (%)'}</label>
            <Input
              type="number"
              value={commissionRate}
              onChange={setCommissionRate}
              placeholder="5"
            />
          </div>
        </div>

        {/* Live Calculation Settlement Card */}
        <div className={styles.calculationCard}>
          <div className={styles.calcRow}>
            <span>{isAr ? 'إجمالي الإيجار المحصل:' : 'Gross Rent Collected:'}</span>
            <span style={{ fontWeight: 600 }}>{formatCurrency(calc.gross)}</span>
          </div>

          <div className={styles.calcRow}>
            <span>{isAr ? `عمولة الإدارة (${calc.rate}%):` : `Management Commission (${calc.rate}%):`}</span>
            <span style={{ fontWeight: 600, color: 'var(--color-danger)' }}>
              - {formatCurrency(calc.commission)}
            </span>
          </div>

          <div className={styles.calcTotalRow}>
            <span>{isAr ? 'صافي المستحق للمالك:' : 'Net Payout to Landlord:'}</span>
            <span style={{ color: 'var(--color-primary)', fontSize: 16 }}>
              {formatCurrency(calc.net)}
            </span>
          </div>
        </div>

        {/* Payment Method & Date */}
        <div className={`${styles.row} ${styles.row2}`}>
          <div className={styles.field}>
            <label className={styles.label}>{isAr ? 'طريقة الصرف' : 'Payout Method'}</label>
            <Select
              value={paymentMethod}
              onChange={setPaymentMethod}
              options={paymentMethods}
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label}>{isAr ? 'تاريخ الصرف' : 'Payment Date'}</label>
            <DatePicker
              value={date}
              onChange={setDate}
              placeholder={isAr ? 'اختر التاريخ' : 'Select date'}
            />
          </div>
        </div>

        {/* Description */}
        <div className={styles.field}>
          <label className={styles.label}>{isAr ? 'ملاحظات التسوية' : 'Settlement Remarks'}</label>
          <Input
            value={description}
            onChange={setDescription}
            placeholder={isAr ? 'مثال: تسوية إيجار الربع الثالث لشقة 101 بعد خصم عمولة 5%' : 'e.g. Q3 Rental payout for Flat 101 after deducting 5% commission'}
          />
        </div>

        {/* Footer */}
        <div className={styles.footer}>
          <Button variant="ghost" type="button" onClick={onClose} disabled={saving}>
            {isAr ? 'إلغاء' : 'Cancel'}
          </Button>
          <Button type="submit" loading={saving}>
            {isAr ? 'اعتماد وصرف المستحقات' : 'Process Landlord Payout'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
