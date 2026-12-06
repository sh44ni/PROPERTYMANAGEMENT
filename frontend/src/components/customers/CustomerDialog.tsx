'use client';

import { useState, useRef } from 'react';
import { Upload, X, Loader2 } from 'lucide-react';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/hooks/useToast';
import { api, apiUpload } from '@/lib/apiFetch';
import { buildImageUrl } from '@/lib/utils';
import { validateEmail, validatePhone } from '@/lib/validators';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Customer } from '@/types';
import styles from './CustomerDialog.module.css';

interface CustomerDialogProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  customer?: Customer | null;
}

export function CustomerDialog({
  open,
  onClose,
  onSaved,
  customer,
}: CustomerDialogProps) {
  if (!open) return null;

  return (
    <CustomerDialogContent
      key={customer?.id ?? 'new'}
      onClose={onClose}
      onSaved={onSaved}
      customer={customer}
    />
  );
}

function CustomerDialogContent({
  onClose,
  onSaved,
  customer,
}: Omit<CustomerDialogProps, 'open'>) {
  const { toast } = useToast();

  const frontInputRef = useRef<HTMLInputElement>(null);
  const backInputRef = useRef<HTMLInputElement>(null);

  const [fullName, setFullName] = useState(customer?.fullName || '');
  const [phone, setPhone] = useState(customer?.phone || '');
  const [email, setEmail] = useState(customer?.email || '');
  const [nationality, setNationality] = useState(customer?.nationality || 'Omani');
  const [idType1, setIdType1] = useState(customer?.idType1 || 'Civil ID');
  const [idNumber1, setIdNumber1] = useState(customer?.idNumber1 || '');
  const [idFront1, setIdFront1] = useState(customer?.idFront1 || '');
  const [idBack1, setIdBack1] = useState(customer?.idBack1 || '');
  const [address, setAddress] = useState(customer?.address || '');
  const [notes, setNotes] = useState(customer?.notes || '');

  const [uploadingFront, setUploadingFront] = useState(false);
  const [uploadingBack, setUploadingBack] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Upload Front ID
  const handleUploadFront = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingFront(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('entity', 'customers');
      formData.append('customPrefix', `CUS_ID_FRONT_${Date.now()}`);

      const res = await apiUpload<{ url: string; path: string }>('/storage/upload', formData);
      const uploadedPath = res.url ?? res.path;
      if (uploadedPath) {
        setIdFront1(uploadedPath);
        toast({ type: 'success', message: 'ID Front uploaded successfully' });
      }
    } catch {
      toast({ type: 'error', message: 'Failed to upload ID front' });
    } finally {
      setUploadingFront(false);
      if (frontInputRef.current) frontInputRef.current.value = '';
    }
  };

  // Upload Back ID
  const handleUploadBack = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingBack(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('entity', 'customers');
      formData.append('customPrefix', `CUS_ID_BACK_${Date.now()}`);

      const res = await apiUpload<{ url: string; path: string }>('/storage/upload', formData);
      const uploadedPath = res.url ?? res.path;
      if (uploadedPath) {
        setIdBack1(uploadedPath);
        toast({ type: 'success', message: 'ID Back uploaded successfully' });
      }
    } catch {
      toast({ type: 'error', message: 'Failed to upload ID back' });
    } finally {
      setUploadingBack(false);
      if (backInputRef.current) backInputRef.current.value = '';
    }
  };

  // Submit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    if (!fullName.trim()) newErrors.fullName = 'Full name is required';

    const phoneErr = validatePhone(phone, false, 'Phone number');
    if (phoneErr) newErrors.phone = phoneErr;

    const emailErr = validateEmail(email, false, 'Email address');
    if (emailErr) newErrors.email = emailErr;

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      const firstError = Object.values(newErrors)[0];
      toast({ type: 'error', message: firstError || 'Please check the required fields' });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        fullName: fullName.trim(),
        phone: phone.trim() || null,
        email: email.trim() || null,
        nationality,
        idType1,
        idNumber1: idNumber1.trim() || null,
        idFront1: idFront1 || null,
        idBack1: idBack1 || null,
        address: address.trim() || null,
        notes: notes.trim() || null,
      };

      if (customer) {
        await api.put(`/customers/${customer.id}`, payload);
        toast({ type: 'success', message: 'Customer updated successfully' });
      } else {
        await api.post('/customers', payload);
        toast({ type: 'success', message: 'Customer created successfully' });
      }

      onSaved();
      onClose();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to save customer';
      toast({ type: 'error', message });
    } finally {
      setSaving(false);
    }
  };

  const { lang } = useLanguage();
  const isAr = lang === 'ar';

  const idTypeOptions = [
    { value: 'Civil ID', label: isAr ? 'البطاقة المدنية' : 'Civil ID' },
    { value: 'Passport', label: isAr ? 'جواز السفر' : 'Passport' },
    { value: 'Resident Card', label: isAr ? 'بطاقة مقيم' : 'Resident Card' },
  ];

  const nationalityOptions = [
    { value: 'Omani', label: isAr ? 'عماني' : 'Omani' },
    { value: 'Emirati', label: isAr ? 'إماراتي' : 'Emirati' },
    { value: 'Saudi', label: isAr ? 'سعودي' : 'Saudi' },
    { value: 'Egyptian', label: isAr ? 'مصري' : 'Egyptian' },
    { value: 'Indian', label: isAr ? 'هندي' : 'Indian' },
    { value: 'Pakistani', label: isAr ? 'باكستاني' : 'Pakistani' },
    { value: 'Filipino', label: isAr ? 'فلبيني' : 'Filipino' },
    { value: 'British', label: isAr ? 'بريطاني' : 'British' },
    { value: 'Other', label: isAr ? 'أخرى' : 'Other' },
  ];

  return (
    <Dialog
      open
      onClose={onClose}
      title={
        customer
          ? (isAr ? 'تعديل ملف العميل' : 'Edit Customer Profile')
          : (isAr ? 'إضافة عميل جديد' : 'Add New Customer / Tenant')
      }
      size="md"
    >
      <form onSubmit={handleSubmit} className={styles.form}>
        {/* Basic Details */}
        <div className={styles.section}>
          <span className={styles.sectionTitle}>
            {isAr ? 'البيانات الأساسية' : 'Basic Information'}
          </span>
          <div className={styles.field}>
            <label className={styles.label}>{isAr ? 'الاسم بالكامل *' : 'Full Name *'}</label>
            <Input
              value={fullName}
              onChange={setFullName}
              placeholder={isAr ? 'مثال: محمد البلوشي' : 'e.g. Mohammed Al-Balushi'}
              error={errors.fullName}
            />
          </div>

          <div className={`${styles.row} ${styles.row2}`}>
            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'رقم الهاتف' : 'Phone Number'}</label>
              <Input
                value={phone}
                onChange={setPhone}
                placeholder="+968 9123 4567"
                error={errors.phone}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'البريد الإلكتروني' : 'Email Address'}</label>
              <Input
                type="email"
                value={email}
                onChange={setEmail}
                placeholder="mohammed@example.com"
                error={errors.email}
              />
            </div>
          </div>

          <div className={`${styles.row} ${styles.row2}`}>
            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'الجنسية' : 'Nationality'}</label>
              <Select
                value={nationality}
                onChange={setNationality}
                options={nationalityOptions}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'عنوان السكن' : 'Residential Address'}</label>
              <Input
                value={address}
                onChange={setAddress}
                placeholder={isAr ? 'مثال: الخوض، السيب، مسقط' : 'e.g. Al Khoudh, Seeb, Muscat'}
              />
            </div>
          </div>
        </div>

        {/* Identification Section */}
        <div className={styles.section}>
          <span className={styles.sectionTitle}>
            {isAr ? 'وثائق الهوية وإثبات الشخصية' : 'Identification & KYC Documents'}
          </span>

          <div className={`${styles.row} ${styles.row2}`}>
            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'نوع وثيقة الهوية' : 'ID Document Type'}</label>
              <Select
                value={idType1}
                onChange={setIdType1}
                options={idTypeOptions}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'رقم الهوية / الجواز' : 'ID / Passport Number'}</label>
              <Input
                value={idNumber1}
                onChange={setIdNumber1}
                placeholder="12345678"
              />
            </div>
          </div>

          {/* Hidden File Inputs */}
          <input
            type="file"
            ref={frontInputRef}
            onChange={handleUploadFront}
            accept="image/*"
            style={{ display: 'none' }}
          />
          <input
            type="file"
            ref={backInputRef}
            onChange={handleUploadBack}
            accept="image/*"
            style={{ display: 'none' }}
          />

          {/* ID Cards Upload Grid */}
          <div className={styles.idUploadGrid}>
            {/* Front ID */}
            {idFront1 ? (
              <div className={styles.idUploadCard}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={buildImageUrl(idFront1)}
                  alt="ID Front"
                  className={styles.previewImg}
                />
                <button
                  type="button"
                  className={styles.removeBtn}
                  onClick={() => setIdFront1('')}
                  title={isAr ? 'حذف صورة الهوية' : 'Remove ID front'}
                >
                  <X size={13} />
                </button>
              </div>
            ) : (
              <div
                className={styles.idUploadCard}
                onClick={() => frontInputRef.current?.click()}
              >
                {uploadingFront ? (
                  <Loader2 size={20} className="animate-spin text-primary" />
                ) : (
                  <Upload size={20} style={{ color: 'var(--color-primary)' }} />
                )}
                <span style={{ fontSize: 12, fontWeight: 600 }}>
                  {isAr ? 'رفع بطاقة الهوية (الوجه الأمامي)' : 'Upload ID Card (Front)'}
                </span>
                <span style={{ fontSize: 10, color: 'var(--color-text-muted)' }}>
                  PNG, JPG up to 10MB
                </span>
              </div>
            )}

            {/* Back ID */}
            {idBack1 ? (
              <div className={styles.idUploadCard}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={buildImageUrl(idBack1)}
                  alt="ID Back"
                  className={styles.previewImg}
                />
                <button
                  type="button"
                  className={styles.removeBtn}
                  onClick={() => setIdBack1('')}
                  title={isAr ? 'حذف صورة الهوية' : 'Remove ID back'}
                >
                  <X size={13} />
                </button>
              </div>
            ) : (
              <div
                className={styles.idUploadCard}
                onClick={() => backInputRef.current?.click()}
              >
                {uploadingBack ? (
                  <Loader2 size={20} className="animate-spin text-primary" />
                ) : (
                  <Upload size={20} style={{ color: 'var(--color-primary)' }} />
                )}
                <span style={{ fontSize: 12, fontWeight: 600 }}>
                  {isAr ? 'رفع بطاقة الهوية (الوجه الخلفي)' : 'Upload ID Card (Back)'}
                </span>
                <span style={{ fontSize: 10, color: 'var(--color-text-muted)' }}>
                  PNG, JPG up to 10MB
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Notes / Remarks */}
        <div className={styles.field}>
          <label className={styles.label}>{isAr ? 'ملاحظات وتفاصيل إضافية' : 'Notes & Remarks'}</label>
          <Input
            value={notes}
            onChange={setNotes}
            placeholder={isAr ? 'متطلبات خاصة، سجل المستأجر، ملاحظات...' : 'Special requirements, tenant history, or notes...'}
          />
        </div>

        {/* Footer */}
        <div className={styles.footer}>
          <Button variant="ghost" type="button" onClick={onClose} disabled={saving}>
            {isAr ? 'إلغاء' : 'Cancel'}
          </Button>
          <Button type="submit" loading={saving}>
            {customer ? (isAr ? 'حفظ التعديلات' : 'Save Changes') : (isAr ? 'إنشاء العميل' : 'Create Customer')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
