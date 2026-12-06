'use client';

import { useState, useRef } from 'react';
import { TrendingUp, TrendingDown, Upload, X, Plus, Trash2, Loader2 } from 'lucide-react';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { DatePicker } from '@/components/ui/DatePicker';
import { SearchableDropdown, type DropdownOption } from '@/components/ui/SearchableDropdown';
import { useToast } from '@/hooks/useToast';
import { api, apiUpload } from '@/lib/apiFetch';
import { buildImageUrl } from '@/lib/utils';
import { validatePositiveAmount } from '@/lib/validators';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Project, Property, Customer } from '@/types';
import styles from './TransactionDialog.module.css';

interface TransactionDialogProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  projects: Project[];
  properties: Property[];
  customers: Customer[];
  initialCategory?: 'income' | 'expense';
}

export function TransactionDialog({
  open,
  onClose,
  onSaved,
  projects,
  properties,
  customers,
  initialCategory = 'income',
}: TransactionDialogProps) {
  if (!open) return null;

  return (
    <TransactionDialogContent
      key={initialCategory}
      onClose={onClose}
      onSaved={onSaved}
      projects={projects}
      properties={properties}
      customers={customers}
      initialCategory={initialCategory}
    />
  );
}

function TransactionDialogContent({
  onClose,
  onSaved,
  projects,
  properties,
  customers,
  initialCategory = 'income',
}: Omit<TransactionDialogProps, 'open'>) {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [extraProjects, setExtraProjects] = useState<Project[]>([]);
  const [extraProperties, setExtraProperties] = useState<Property[]>([]);
  const [extraCustomers, setExtraCustomers] = useState<Customer[]>([]);
  const projectList = [
    ...projects,
    ...extraProjects.filter((ep) => !projects.some((p) => String(p.id) === String(ep.id))),
  ];
  const propertyList = [
    ...properties,
    ...extraProperties.filter((ep) => !properties.some((p) => String(p.id) === String(ep.id))),
  ];
  const customerList = [
    ...customers,
    ...extraCustomers.filter((ec) => !customers.some((c) => String(c.id) === String(ec.id))),
  ];

  // Form State
  const [category, setCategory] = useState<'income' | 'expense'>(initialCategory);
  const [type, setType] = useState(
    initialCategory === 'income' ? 'rent_payment' : 'maintenance'
  );
  const [amount, setAmount] = useState('');
  const [paidBy, setPaidBy] = useState('');
  const [projectId, setProjectId] = useState<string | number | null>('');
  const [propertyId, setPropertyId] = useState<string | number | null>('');
  const [customerId, setCustomerId] = useState<string | number | null>('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [reference, setReference] = useState('');
  const [description, setDescription] = useState('');
  const [receiptImage, setReceiptImage] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);

  // Misc Line Items
  const [miscItems, setMiscItems] = useState<{ label: string; amount: string }[]>([
    { label: '', amount: '' },
  ]);

  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Handle Misc item total updates
  const handleAddMiscRow = () => {
    setMiscItems((prev) => [...prev, { label: '', amount: '' }]);
  };

  const handleRemoveMiscRow = (idx: number) => {
    setMiscItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleUpdateMiscRow = (idx: number, field: 'label' | 'amount', val: string) => {
    setMiscItems((prev) => {
      const updated = [...prev];
      updated[idx] = { ...updated[idx], [field]: val };
      // Sum up amounts
      const sum = updated.reduce((s, r) => s + (parseFloat(r.amount) || 0), 0);
      if (sum > 0) setAmount(String(sum));
      return updated;
    });
  };

  // Dropdown options
  const projectOptions: DropdownOption[] = projectList.map((p) => ({
    value: String(p.id),
    label: `${p.code} - ${p.name}`,
  }));

  const propertyOptions: DropdownOption[] = propertyList
    .filter((p) => !projectId || String(p.projectId) === String(projectId))
    .map((p) => ({
      value: String(p.id),
      label: `${p.name}${p.unitNumber ? ` (Unit ${p.unitNumber})` : ''} - ${p.code}`,
    }));

  const customerOptions: DropdownOption[] = customerList.map((c) => ({
    value: String(c.id),
    label: `${c.fullName} (${c.code})`,
  }));

  // Inline project creation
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

  // Inline property creation
  const handleCreateProperty = async (name: string) => {
    try {
      const res = await api.post<Property>('/properties', {
        name: name.trim(),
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

  // Inline customer creation
  const handleCreateCustomer = async (name: string) => {
    try {
      const res = await api.post<Customer>('/customers', { fullName: name.trim() });
      const newCust = ((res as { data?: Customer }).data ?? res) as Customer;
      setExtraCustomers((prev) => [...prev, newCust]);
      setCustomerId(String(newCust.id));
      toast({ type: 'success', message: `Customer "${name}" created!` });
    } catch {
      toast({ type: 'error', message: 'Failed to create customer' });
    }
  };

  // Upload receipt
  const handleUploadReceipt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingReceipt(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('entity', 'transactions');
      formData.append('customPrefix', `TXN_RCP_${Date.now()}`);

      const res = await apiUpload<{ url: string; path: string }>('/storage/upload', formData);
      const uploadedPath = res.url ?? res.path;
      if (uploadedPath) {
        setReceiptImage(uploadedPath);
        toast({ type: 'success', message: 'Receipt attached successfully' });
      }
    } catch {
      toast({ type: 'error', message: 'Failed to upload receipt' });
    } finally {
      setUploadingReceipt(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Submit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    const amountErr = validatePositiveAmount(amount, true, 'Amount');
    if (amountErr) newErrors.amount = amountErr;

    if (!date) newErrors.date = 'Date is required';

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      const firstError = Object.values(newErrors)[0];
      toast({ type: 'error', message: firstError || 'Please check the required fields' });
      return;
    }

    setSaving(true);
    try {
      const parsedMisc =
        type === 'miscellaneous'
          ? miscItems
              .filter((r) => r.label.trim() && parseFloat(r.amount) > 0)
              .map((r) => ({ label: r.label.trim(), amount: parseFloat(r.amount) }))
          : null;

      const payload = {
        category,
        type,
        amount: Number(amount),
        paidBy: paidBy.trim() || null,
        projectId: projectId ? Number(projectId) : null,
        propertyId: propertyId ? Number(propertyId) : null,
        customerId: customerId ? Number(customerId) : null,
        paymentMethod,
        reference: reference.trim() || null,
        description: description.trim() || null,
        receiptImage: receiptImage || null,
        miscItems: parsedMisc,
        date: date ? new Date(date) : new Date(),
      };

      await api.post('/transactions', payload);
      toast({
        type: 'success',
        message: category === 'income' ? 'Income transaction recorded!' : 'Expense transaction recorded!',
      });

      onSaved();
      onClose();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to record transaction';
      toast({ type: 'error', message });
    } finally {
      setSaving(false);
    }
  };

  const { lang } = useLanguage();
  const isAr = lang === 'ar';

  const incomeTypes = [
    { value: 'rent_payment', label: isAr ? 'سداد إيجار' : 'Rent Payment' },
    { value: 'sale_payment', label: isAr ? 'دفعة بيع' : 'Sale Payment' },
    { value: 'deposit', label: isAr ? 'مبلغ تأمين' : 'Security Deposit' },
    { value: 'other_income', label: isAr ? 'إيراد آخر' : 'Other Income' },
  ];

  const expenseTypes = [
    { value: 'maintenance', label: isAr ? 'صيانة' : 'Maintenance' },
    { value: 'utilities', label: isAr ? 'فواتير وخدمات' : 'Utilities' },
    { value: 'land_purchase', label: isAr ? 'شراء أرض' : 'Land Purchase' },
    { value: 'commission', label: isAr ? 'عمولة وساطة' : 'Brokerage Commission' },
    { value: 'taxes', label: isAr ? 'رسوم وضرائب بلدية' : 'Taxes & Municipal Fees' },
    { value: 'legal_fees', label: isAr ? 'أتعاب قانونية' : 'Legal Fees' },
    { value: 'insurance', label: isAr ? 'تأمين' : 'Insurance' },
    { value: 'miscellaneous', label: isAr ? 'مصروفات نثرية متعددة' : 'Miscellaneous / Line Items' },
    { value: 'other_expense', label: isAr ? 'مصروف آخر' : 'Other Expense' },
  ];

  const paymentMethods = [
    { value: 'cash', label: isAr ? 'نقداً' : 'Cash' },
    { value: 'bank_transfer', label: isAr ? 'تحويل بنكي' : 'Bank Transfer' },
    { value: 'card', label: isAr ? 'بطاقة بنكية' : 'Credit/Debit Card' },
    { value: 'cheque', label: isAr ? 'شيك' : 'Cheque' },
  ];

  return (
    <Dialog
      open
      onClose={onClose}
      title={
        category === 'income'
          ? (isAr ? 'سند قبض إيراد' : 'Record Income')
          : (isAr ? 'سند صرف مصروف' : 'Record Expense')
      }
      size="md"
    >
      <form onSubmit={handleSubmit} className={styles.form}>
        {/* Category Toggle */}
        <div className={styles.categoryToggle}>
          <button
            type="button"
            className={`${styles.toggleBtn} ${
              category === 'income' ? styles.toggleBtnActiveIncome : ''
            }`}
            onClick={() => {
              setCategory('income');
              setType('rent_payment');
            }}
          >
            <TrendingUp size={16} />
            <span>{isAr ? 'إيراد' : 'Income'}</span>
          </button>

          <button
            type="button"
            className={`${styles.toggleBtn} ${
              category === 'expense' ? styles.toggleBtnActiveExpense : ''
            }`}
            onClick={() => {
              setCategory('expense');
              setType('maintenance');
            }}
          >
            <TrendingDown size={16} />
            <span>{isAr ? 'مصروف' : 'Expense'}</span>
          </button>
        </div>

        {/* Form Fields: EXPENSE MODE */}
        {category === 'expense' ? (
          <>
            {/* Row 1: Type * & Amount (OMR) * */}
            <div className={`${styles.row} ${styles.row2}`}>
              <div className={styles.field}>
                <label className={styles.label}>{isAr ? 'نوع المصروف *' : 'Type *'}</label>
                <Select
                  value={type}
                  onChange={setType}
                  options={expenseTypes}
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label}>{isAr ? 'المبلغ (ر.ع) *' : 'Amount (OMR) *'}</label>
                <Input
                  type="number"
                  value={amount}
                  onChange={setAmount}
                  placeholder={isAr ? 'مثال: 500' : 'e.g., 500'}
                  error={errors.amount}
                />
              </div>
            </div>

            {/* Multi-Item Line Table (If Miscellaneous Expense) */}
            {type === 'miscellaneous' && (
              <div className={styles.miscBox}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-primary)' }}>
                    {isAr ? 'تفاصيل المصروفات الفرعية' : 'Incidental Line Items'}
                  </span>
                  <Button type="button" variant="outline" size="sm" onClick={handleAddMiscRow}>
                    <Plus size={13} />
                    {isAr ? 'إضافة بند' : 'Add Item'}
                  </Button>
                </div>

                {miscItems.map((item, idx) => (
                  <div key={idx} className={styles.miscRow}>
                    <Input
                      value={item.label}
                      onChange={(val) => handleUpdateMiscRow(idx, 'label', val)}
                      placeholder={isAr ? `وصف البند ${idx + 1}` : `Item ${idx + 1} description`}
                      style={{ flex: 2 }}
                    />
                    <Input
                      type="number"
                      value={item.amount}
                      onChange={(val) => handleUpdateMiscRow(idx, 'amount', val)}
                      placeholder={isAr ? 'ر.ع' : 'OMR'}
                      style={{ width: 100 }}
                    />
                    {miscItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveMiscRow(idx)}
                        style={{ background: 'none', border: 'none', color: 'var(--color-danger)', cursor: 'pointer' }}
                        title={isAr ? 'حذف' : 'Delete'}
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                ))}

                <div className={styles.miscTotal}>
                  <span>{isAr ? 'الإجمالي المحسوب:' : 'Total Calculated:'}</span>
                  <span style={{ color: 'var(--color-primary)' }}>{amount || '0'} OMR</span>
                </div>
              </div>
            )}

            {/* Row 2: Project * (Full Width) */}
            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'المشروع *' : 'Project *'}</label>
              <SearchableDropdown
                options={projectOptions}
                value={projectId}
                onChange={setProjectId}
                onCreate={handleCreateProject}
                createLabel={isAr ? 'إنشاء مشروع جديد' : 'Create New Project'}
                placeholder={isAr ? 'اختر المشروع...' : 'Select project...'}
              />
            </div>

            {/* Row 3: Paid To * (Full Width) */}
            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'المدفوع له *' : 'Paid To *'}</label>
              <Input
                value={paidBy}
                onChange={setPaidBy}
                placeholder={isAr ? 'مثال: مقاول، مورد، كهربائي، الخ' : 'Contractor, Vendor, etc.'}
              />
            </div>

            {/* Row 4: Payment Method & Date * (2 columns) */}
            <div className={`${styles.row} ${styles.row2}`}>
              <div className={styles.field}>
                <label className={styles.label}>{isAr ? 'طريقة الدفع' : 'Payment Method'}</label>
                <Select
                  value={paymentMethod}
                  onChange={setPaymentMethod}
                  options={paymentMethods}
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label}>{isAr ? 'التاريخ *' : 'Date *'}</label>
                <DatePicker
                  value={date}
                  onChange={setDate}
                  placeholder={isAr ? 'اختر التاريخ' : 'Select date'}
                />
              </div>
            </div>

            {/* Row 5: Reference (Optional) (Full Width) */}
            <div className={styles.field}>
              <label className={styles.label}>
                {isAr ? 'رقم المعاملة / المرجع (اختياري)' : 'Reference'} <span className={styles.labelOptional}>({isAr ? 'اختياري' : 'Optional'})</span>
              </label>
              <Input
                value={reference}
                onChange={setReference}
                placeholder={isAr ? 'رقم المعاملة، رقم الشيك، الخ' : 'Transaction ID, Cheque No., etc.'}
              />
            </div>

            {/* Row 6: Receipt Image (Optional) (Full Width) */}
            <div className={styles.field}>
              <label className={styles.label}>
                {isAr ? 'صورة الإيصال (اختياري)' : 'Receipt Image'} <span className={styles.labelOptional}>({isAr ? 'اختياري' : 'Optional'})</span>
              </label>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleUploadReceipt}
                accept="image/*"
                style={{ display: 'none' }}
              />

              {receiptImage ? (
                <div className={styles.receiptUploadCard}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={buildImageUrl(receiptImage)}
                    alt="Receipt Attachment"
                    className={styles.previewImg}
                  />
                  <button
                    type="button"
                    className={styles.removeBtn}
                    onClick={() => setReceiptImage('')}
                    title={isAr ? 'حذف المرفق' : 'Remove attachment'}
                  >
                    <X size={13} />
                  </button>
                </div>
              ) : (
                <div
                  className={styles.receiptUploadCard}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {uploadingReceipt ? (
                    <Loader2 size={20} className="animate-spin text-primary" />
                  ) : (
                    <Upload size={20} style={{ color: 'var(--color-primary)' }} />
                  )}
                  <span style={{ fontSize: 13, fontWeight: 600 }}>
                    {isAr ? 'رفع صورة الإيصال' : 'Upload Receipt'}
                  </span>
                </div>
              )}
            </div>

            {/* Row 7: Description (Optional) (Full Width) */}
            <div className={styles.field}>
              <label className={styles.label}>
                {isAr ? 'البيان / الوصف (اختياري)' : 'Description'} <span className={styles.labelOptional}>({isAr ? 'اختياري' : 'Optional'})</span>
              </label>
              <Input
                value={description}
                onChange={setDescription}
                placeholder={isAr ? 'ملاحظات المعاملة...' : 'Transaction notes...'}
              />
            </div>
          </>
        ) : (
          /* Form Fields: INCOME MODE */
          <>
            {/* Row 1: Type * & Amount (OMR) * */}
            <div className={`${styles.row} ${styles.row2}`}>
              <div className={styles.field}>
                <label className={styles.label}>{isAr ? 'نوع الإيراد *' : 'Type *'}</label>
                <Select
                  value={type}
                  onChange={setType}
                  options={incomeTypes}
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label}>{isAr ? 'المبلغ (ر.ع) *' : 'Amount (OMR) *'}</label>
                <Input
                  type="number"
                  value={amount}
                  onChange={setAmount}
                  placeholder={isAr ? 'مثال: 500' : 'e.g., 500'}
                  error={errors.amount}
                />
              </div>
            </div>

            {/* Row 2: Received From * & Linked Customer */}
            <div className={`${styles.row} ${styles.row2}`}>
              <div className={styles.field}>
                <label className={styles.label}>{isAr ? 'المستلم منه *' : 'Received From *'}</label>
                <Input
                  value={paidBy}
                  onChange={setPaidBy}
                  placeholder={isAr ? 'مثال: أحمد البلوشي' : 'e.g. Ahmed Al-Balushi'}
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label}>
                  {isAr ? 'العميل / المستأجر' : 'Linked Customer'} <span className={styles.labelOptional}>({isAr ? 'اختياري' : 'Optional'})</span>
                </label>
                <SearchableDropdown
                  options={customerOptions}
                  value={customerId}
                  onChange={setCustomerId}
                  onCreate={handleCreateCustomer}
                  createLabel={isAr ? 'إنشاء عميل جديد' : 'Create New Customer'}
                  placeholder={isAr ? 'اختر العميل...' : 'Select customer...'}
                />
              </div>
            </div>

            {/* Row 3: Project & Property Unit */}
            <div className={`${styles.row} ${styles.row2}`}>
              <div className={styles.field}>
                <label className={styles.label}>
                  {isAr ? 'المشروع / المبنى' : 'Project / Building'} <span className={styles.labelOptional}>({isAr ? 'اختياري' : 'Optional'})</span>
                </label>
                <SearchableDropdown
                  options={projectOptions}
                  value={projectId}
                  onChange={setProjectId}
                  onCreate={handleCreateProject}
                  createLabel={isAr ? 'إنشاء مشروع جديد' : 'Create New Project'}
                  placeholder={isAr ? 'اختر المشروع...' : 'Select project...'}
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label}>
                  {isAr ? 'الوحدة العقارية' : 'Property Unit'} <span className={styles.labelOptional}>({isAr ? 'اختياري' : 'Optional'})</span>
                </label>
                <SearchableDropdown
                  options={propertyOptions}
                  value={propertyId}
                  onChange={setPropertyId}
                  onCreate={handleCreateProperty}
                  createLabel={isAr ? 'إنشاء عقار جديد' : 'Create New Property'}
                  placeholder={isAr ? 'اختر العقار...' : 'Select property...'}
                />
              </div>
            </div>

            {/* Row 4: Payment Method & Date */}
            <div className={`${styles.row} ${styles.row2}`}>
              <div className={styles.field}>
                <label className={styles.label}>{isAr ? 'طريقة الدفع' : 'Payment Method'}</label>
                <Select
                  value={paymentMethod}
                  onChange={setPaymentMethod}
                  options={paymentMethods}
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label}>{isAr ? 'التاريخ *' : 'Date *'}</label>
                <DatePicker
                  value={date}
                  onChange={setDate}
                  placeholder={isAr ? 'اختر التاريخ' : 'Select date'}
                />
              </div>
            </div>

            {/* Row 5: Reference (Optional) */}
            <div className={styles.field}>
              <label className={styles.label}>
                {isAr ? 'رقم المعاملة / المرجع (اختياري)' : 'Reference'} <span className={styles.labelOptional}>({isAr ? 'اختياري' : 'Optional'})</span>
              </label>
              <Input
                value={reference}
                onChange={setReference}
                placeholder={isAr ? 'رقم المعاملة، رقم الشيك، الخ' : 'Transaction ID, Cheque No., etc.'}
              />
            </div>

            {/* Row 6: Receipt Image (Optional) */}
            <div className={styles.field}>
              <label className={styles.label}>
                {isAr ? 'صورة الإيصال (اختياري)' : 'Receipt Image'} <span className={styles.labelOptional}>({isAr ? 'اختياري' : 'Optional'})</span>
              </label>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleUploadReceipt}
                accept="image/*"
                style={{ display: 'none' }}
              />

              {receiptImage ? (
                <div className={styles.receiptUploadCard}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={buildImageUrl(receiptImage)}
                    alt="Receipt Attachment"
                    className={styles.previewImg}
                  />
                  <button
                    type="button"
                    className={styles.removeBtn}
                    onClick={() => setReceiptImage('')}
                    title={isAr ? 'حذف المرفق' : 'Remove attachment'}
                  >
                    <X size={13} />
                  </button>
                </div>
              ) : (
                <div
                  className={styles.receiptUploadCard}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {uploadingReceipt ? (
                    <Loader2 size={20} className="animate-spin text-primary" />
                  ) : (
                    <Upload size={20} style={{ color: 'var(--color-primary)' }} />
                  )}
                  <span style={{ fontSize: 13, fontWeight: 600 }}>
                    {isAr ? 'رفع صورة الإيصال' : 'Upload Receipt'}
                  </span>
                </div>
              )}
            </div>

            {/* Row 7: Description (Optional) */}
            <div className={styles.field}>
              <label className={styles.label}>
                {isAr ? 'البيان / الوصف (اختياري)' : 'Description'} <span className={styles.labelOptional}>({isAr ? 'اختياري' : 'Optional'})</span>
              </label>
              <Input
                value={description}
                onChange={setDescription}
                placeholder={isAr ? 'ملاحظات المعاملة...' : 'Transaction notes...'}
              />
            </div>
          </>
        )}

        {/* Footer */}
        <div className={styles.footer}>
          <Button variant="ghost" type="button" onClick={onClose} disabled={saving}>
            {isAr ? 'إلغاء' : 'Cancel'}
          </Button>
          <Button type="submit" loading={saving}>
            {category === 'income'
              ? (isAr ? 'تسجيل الإيراد' : 'Record Income')
              : (isAr ? 'تسجيل المصروف' : 'Record Expense')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
