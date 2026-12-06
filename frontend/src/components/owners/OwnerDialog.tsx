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
import type { Owner } from '@/types';
import styles from './OwnerDialog.module.css';

interface OwnerDialogProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  owner?: Owner | null;
}

export function OwnerDialog({
  open,
  onClose,
  onSaved,
  owner,
}: OwnerDialogProps) {
  if (!open) return null;

  return (
    <OwnerDialogContent
      key={owner?.id ?? 'new'}
      onClose={onClose}
      onSaved={onSaved}
      owner={owner}
    />
  );
}

function OwnerDialogContent({
  onClose,
  onSaved,
  owner,
}: Omit<OwnerDialogProps, 'open'>) {
  const { toast } = useToast();

  const frontInputRef = useRef<HTMLInputElement>(null);
  const backInputRef = useRef<HTMLInputElement>(null);

  const [fullName, setFullName] = useState(owner?.fullName || '');
  const [phone, setPhone] = useState(owner?.phone || '');
  const [email, setEmail] = useState(owner?.email || '');
  const [nationality, setNationality] = useState(owner?.nationality || 'Omani');
  const [idType1, setIdType1] = useState(owner?.idType1 || 'Civil ID');
  const [idNumber1, setIdNumber1] = useState(owner?.idNumber1 || '');
  const [idFront1, setIdFront1] = useState(owner?.idFront1 || '');
  const [idBack1, setIdBack1] = useState(owner?.idBack1 || '');
  const [address, setAddress] = useState(owner?.address || '');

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
      formData.append('entity', 'owners');
      formData.append('customPrefix', `OWN_ID_FRONT_${Date.now()}`);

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
      formData.append('entity', 'owners');
      formData.append('customPrefix', `OWN_ID_BACK_${Date.now()}`);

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
      };

      if (owner) {
        await api.put(`/owners/${owner.id}`, payload);
        toast({ type: 'success', message: 'Owner updated successfully' });
      } else {
        await api.post('/owners', payload);
        toast({ type: 'success', message: 'Owner created successfully' });
      }

      onSaved();
      onClose();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to save owner';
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
    { value: 'British', label: isAr ? 'بريطاني' : 'British' },
    { value: 'Other', label: isAr ? 'أخرى' : 'Other' },
  ];

  return (
    <Dialog
      open
      onClose={onClose}
      title={
        owner
          ? (isAr ? 'تعديل بيانات المالك' : 'Edit Property Owner')
          : (isAr ? 'إضافة مالك عقار جديد' : 'Add New Property Owner')
      }
      size="md"
    >
      <form onSubmit={handleSubmit} className={styles.form}>
        {/* Basic Details */}
        <div className={styles.section}>
          <span className={styles.sectionTitle}>
            {isAr ? 'بيانات المالك' : 'Owner Details'}
          </span>
          <div className={styles.field}>
            <label className={styles.label}>{isAr ? 'الاسم بالكامل *' : 'Full Name *'}</label>
            <Input
              value={fullName}
              onChange={setFullName}
              placeholder={isAr ? 'مثال: الشيخ أحمد الحارثي' : 'e.g. Sheikh Ahmed Al-Harthy'}
              error={errors.fullName}
            />
          </div>

          <div className={`${styles.row} ${styles.row2}`}>
            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'رقم الهاتف' : 'Phone Number'}</label>
              <Input
                value={phone}
                onChange={setPhone}
                placeholder="+968 9988 7766"
                error={errors.phone}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'البريد الإلكتروني' : 'Email Address'}</label>
              <Input
                type="email"
                value={email}
                onChange={setEmail}
                placeholder="ahmed@example.com"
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
              <label className={styles.label}>{isAr ? 'العنوان' : 'Address'}</label>
              <Input
                value={address}
                onChange={setAddress}
                placeholder={isAr ? 'مثال: مدينة السلطان قابوس، مسقط' : 'e.g. Madinat Sultan Qaboos, Muscat'}
              />
            </div>
          </div>
        </div>

        {/* Identification Section */}
        <div className={styles.section}>
          <span className={styles.sectionTitle}>
            {isAr ? 'وثائق الهوية' : 'Identification Documents'}
          </span>

          <div className={`${styles.row} ${styles.row2}`}>
            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'نوع وثيقة الهوية' : 'ID Type'}</label>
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

          <div className={styles.idUploadGrid}>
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

        {/* Footer */}
        <div className={styles.footer}>
          <Button variant="ghost" type="button" onClick={onClose} disabled={saving}>
            {isAr ? 'إلغاء' : 'Cancel'}
          </Button>
          <Button type="submit" loading={saving}>
            {owner ? (isAr ? 'حفظ التعديلات' : 'Save Changes') : (isAr ? 'إنشاء المالك' : 'Create Owner')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
