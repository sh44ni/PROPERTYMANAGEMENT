'use client';

import { useState, useRef } from 'react';
import { Upload, X, Loader2, Tag, KeyRound } from 'lucide-react';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { SearchableDropdown, type DropdownOption } from '@/components/ui/SearchableDropdown';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/useToast';
import { api, apiUpload } from '@/lib/apiFetch';
import { buildImageUrl } from '@/lib/utils';
import type { Property, Project, Owner, PropertyType, ListingType, PropertyStatus } from '@/types';
import styles from './PropertyDialog.module.css';

interface PropertyDialogProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  property?: Property | null;
  projects: Project[];
  owners: Owner[];
}

export function PropertyDialog({
  open,
  onClose,
  onSaved,
  property,
  projects,
  owners,
}: PropertyDialogProps) {
  if (!open) return null;

  return (
    <PropertyDialogContent
      key={property?.id ?? 'new'}
      onClose={onClose}
      onSaved={onSaved}
      property={property}
      projects={projects}
      owners={owners}
    />
  );
}

function PropertyDialogContent({
  onClose,
  onSaved,
  property,
  projects,
  owners,
}: Omit<PropertyDialogProps, 'open'>) {
  const { lang } = useLanguage();
  const isAr = lang === 'ar';
  const { toast } = useToast();

  const propertyTypes = [
    { value: 'Villa', label: isAr ? 'فيلا' : 'Villa' },
    { value: 'Apartment', label: isAr ? 'شقة' : 'Apartment' },
    { value: 'Shop', label: isAr ? 'محل تجاري' : 'Commercial Shop' },
    { value: 'Office', label: isAr ? 'مكتب' : 'Office' },
    { value: 'Land', label: isAr ? 'أرض' : 'Land / Plot' },
    { value: 'Building', label: isAr ? 'مبنى كامل' : 'Entire Building' },
    { value: 'Warehouse', label: isAr ? 'مستودع / صناعي' : 'Warehouse / Industrial' },
    { value: 'Townhouse', label: isAr ? 'تاون هاوس' : 'Townhouse' },
    { value: 'Penthouse', label: isAr ? 'بنتهاوس' : 'Penthouse' },
    { value: 'Farm', label: isAr ? 'مزرعة' : 'Farm / Agricultural' },
  ];

  const statusOptions = [
    { value: 'Available', label: isAr ? 'متاح' : 'Available' },
    { value: 'Rented', label: isAr ? 'مؤجر' : 'Rented' },
    { value: 'Sold', label: isAr ? 'تم البيع' : 'Sold' },
  ];

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Local additions merged with parent props (allows dynamic addition of new entities created inline)
  const [extraProjects, setExtraProjects] = useState<Project[]>([]);
  const [extraOwners, setExtraOwners] = useState<Owner[]>([]);
  const projectList = [
    ...extraProjects.filter((ep) => !projects.some((p) => String(p.id) === String(ep.id))),
    ...projects,
  ];
  const ownerList = [
    ...extraOwners.filter((eo) => !owners.some((o) => String(o.id) === String(eo.id))),
    ...owners,
  ];

  // Form State
  const [projectId, setProjectId] = useState<string | number | null>(
    property?.projectId ? String(property.projectId) : ''
  );
  const [name, setName] = useState(property?.name || '');
  const [type, setType] = useState<PropertyType>(property?.type || 'Villa');
  const [listingType, setListingType] = useState<ListingType>(property?.listingType || 'Rent');
  const [status, setStatus] = useState<PropertyStatus>(property?.status || 'Available');
  const [price, setPrice] = useState(property?.price != null ? String(property.price) : '');
  const [areaSqm, setAreaSqm] = useState(property?.areaSqm != null ? String(property.areaSqm) : '');
  const [bedrooms, setBedrooms] = useState(property?.bedrooms != null ? String(property.bedrooms) : '');
  const [bathrooms, setBathrooms] = useState(property?.bathrooms != null ? String(property.bathrooms) : '');
  const [balconies, setBalconies] = useState(property?.balconies != null ? String(property.balconies) : '');
  const [floor, setFloor] = useState(property?.floor != null ? String(property.floor) : '');
  const [unitNumber, setUnitNumber] = useState(property?.unitNumber || '');
  const [electricityMeter, setElectricityMeter] = useState(property?.electricityMeter || '');
  const [maintenance, setMaintenance] = useState(property?.maintenance || '');
  const [location, setLocation] = useState(property?.location || '');
  const [ownerId, setOwnerId] = useState<string | number | null>(
    property?.ownerId ? String(property.ownerId) : ''
  );
  const [images, setImages] = useState<string[]>(property?.images || []);

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleCreateProject = async (newProjectName: string): Promise<void> => {
    try {
      const created = await api.post<Project>('/projects', {
        name: newProjectName.trim(),
        status: 'Planning',
      });
      setExtraProjects((prev) => [created, ...prev]);
      setProjectId(String(created.id));
      toast({ type: 'success', message: isAr ? `تم إنشاء المشروع "${created.name}"` : `Project "${created.name}" created` });
    } catch {
      toast({ type: 'error', message: isAr ? 'فشل إنشاء المشروع' : 'Failed to create project' });
    }
  };

  const handleCreateOwner = async (newOwnerName: string): Promise<void> => {
    try {
      const created = await api.post<Owner>('/owners', {
        fullName: newOwnerName.trim(),
      });
      setExtraOwners((prev) => [created, ...prev]);
      setOwnerId(String(created.id));
      toast({ type: 'success', message: isAr ? `تم إنشاء المالك "${created.fullName}"` : `Owner "${created.fullName}" created` });
    } catch {
      toast({ type: 'error', message: isAr ? 'فشل إنشاء المالك' : 'Failed to create owner' });
    }
  };

  const projectOptions: DropdownOption[] = projectList.map((p) => ({
    value: String(p.id),
    label: p.name,
    sublabel: p.cityLocation || undefined,
  }));

  const ownerOptions: DropdownOption[] = ownerList.map((o) => ({
    value: String(o.id),
    label: o.fullName,
    sublabel: o.phone || undefined,
  }));

  // Upload Images
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length) return;
    const files = Array.from(e.target.files);

    setUploading(true);
    try {
      const uploadPromises = files.map((file) => {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('entity', 'properties');
        return apiUpload<{ url: string; path: string }>('/storage/upload', formData);
      });

      const results = await Promise.all(uploadPromises);
      const newUrls = results.map((r) => r.url ?? r.path).filter(Boolean);
      setImages((prev) => [...prev, ...newUrls]);
      toast({ type: 'success', message: `${files.length} image(s) uploaded` });
    } catch {
      toast({ type: 'error', message: 'Failed to upload images' });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemoveImage = (index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
  };

  // Submit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const newErrors: Record<string, string> = {};
    if (!price || Number(price) <= 0) {
      newErrors.price = isAr ? 'السعر مطلوب ويجب أن يكون أكبر من 0' : 'Price is required and must be greater than 0';
    }
    if (!areaSqm || Number(areaSqm) <= 0) {
      newErrors.areaSqm = isAr ? 'المساحة مطلوبة وتجب أن تكون أكبر من 0' : 'Area (sqm) is required and must be greater than 0';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    const selectedProj = projectList.find((p) => String(p.id) === String(projectId));
    let propertyTitle = name.trim();
    if (!propertyTitle) {
      const projPrefix = selectedProj ? `${selectedProj.name} - ` : '';
      propertyTitle = `${projPrefix}${type} ${unitNumber ? '#' + unitNumber : ''}`.trim();
    }

    setSaving(true);
    try {
      const payload = {
        name: propertyTitle,
        type,
        listing_type: listingType,
        status,
        price: Number(price),
        area_sqm: Number(areaSqm),
        bedrooms: bedrooms ? Number(bedrooms) : null,
        bathrooms: bathrooms ? Number(bathrooms) : null,
        balconies: balconies ? Number(balconies) : null,
        floor: floor ? Number(floor) : null,
        unit_number: unitNumber.trim() || null,
        electricity_meter: electricityMeter.trim() || null,
        maintenance: maintenance.trim() || null,
        location: location.trim() || null,
        project_id: projectId ? Number(projectId) : null,
        owner_id: ownerId ? Number(ownerId) : null,
        images,
      };

      if (property) {
        await api.put(`/properties/${property.id}`, payload);
        toast({ type: 'success', message: isAr ? 'تم تحديث العقار بنجاح' : 'Property updated successfully' });
      } else {
        await api.post('/properties', payload);
        toast({ type: 'success', message: isAr ? 'تم إنشاء العقار بنجاح' : 'Property created successfully' });
      }

      onSaved();
      onClose();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : (isAr ? 'فشل حفظ العقار' : 'Failed to save property');
      toast({ type: 'error', message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={property ? (isAr ? 'تعديل العقار' : 'Edit Property') : (isAr ? 'إضافة عقار جديد' : 'Add New Property')}
      size="lg"
    >
      <form onSubmit={handleSubmit} className={styles.form}>
        {/* ── Section: Property Purpose (At the very top) ── */}
        <div className={styles.section}>
          <label className={styles.label}>{isAr ? 'الغرض من العقار' : 'Property Purpose'}</label>
          <div className={styles.purposeToggle}>
            <button
              type="button"
              className={`${styles.purposeBtn} ${
                listingType === 'Rent' ? styles.purposeBtnActive : ''
              }`}
              onClick={() => setListingType('Rent')}
            >
              <KeyRound size={16} />
              <span>{isAr ? 'للإيجار' : 'For Rent'}</span>
            </button>
            <button
              type="button"
              className={`${styles.purposeBtn} ${
                listingType === 'Sale' ? styles.purposeBtnActive : ''
              }`}
              onClick={() => setListingType('Sale')}
            >
              <Tag size={16} />
              <span>{isAr ? 'للبيع' : 'For Sale'}</span>
            </button>
          </div>
        </div>

        {/* ── Section: Project Searchable Selector & Inline Creator ── */}
        <div className={styles.section}>
          <span className={styles.sectionTitle}>{isAr ? 'المشروع / المبنى التابع له' : 'Project / Building Association'}</span>
          <div className={styles.field}>
            <label className={styles.label}>{isAr ? 'اختر أو أنشئ مشروعاً' : 'Select or Create Project'}</label>
            <SearchableDropdown
              options={projectOptions}
              value={projectId}
              onChange={(val) => setProjectId(val)}
              onCreate={handleCreateProject}
              createLabel={isAr ? 'إنشاء مشروع جديد' : 'Create New Project'}
              placeholder={isAr ? 'ابحث في المشاريع أو اكتب اسماً جديداً...' : 'Search existing project or type new project name...'}
            />
          </div>
        </div>

        {/* ── Section: Status & Type ── */}
        <div className={`${styles.row} ${styles.row2}`}>
          <div className={styles.field}>
            <label className={styles.label}>{isAr ? 'الحالة' : 'Status'}</label>
            <Select
              value={status}
              onChange={(val) => setStatus(val as PropertyStatus)}
              options={statusOptions}
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label}>{isAr ? 'النوع' : 'Type'}</label>
            <Select
              value={type}
              onChange={(val) => setType(val as PropertyType)}
              options={propertyTypes}
            />
          </div>
        </div>

        {/* ── Optional Title Field ── */}
        <div className={styles.field}>
          <label className={styles.label}>{isAr ? 'مسمى العقار (اختياري)' : 'Property Title / Label (Optional)'}</label>
          <Input
            value={name}
            onChange={setName}
            placeholder={isAr ? 'مثال: فيلا راقية 4 غرف مع حديقة' : 'e.g., Luxury 4BHK Villa with Garden'}
          />
        </div>

        {/* ── Section: Pricing & Area ── */}
        <div className={`${styles.row} ${styles.row2}`}>
          <div className={styles.field}>
            <label className={styles.label}>
              {listingType === 'Rent'
                ? (isAr ? 'قيمة الإيجار شهرياً (ر.ع) *' : 'Rental Price / Month (OMR) *')
                : (isAr ? 'سعر البيع (ر.ع) *' : 'Sale Price (OMR) *')}
            </label>
            <Input
              type="number"
              value={price}
              onChange={setPrice}
              placeholder={listingType === 'Rent' ? '650' : '85000'}
              error={errors.price}
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label}>{isAr ? 'رقم الوحدة (اختياري)' : 'Unit Number (Optional)'}</label>
            <Input
              value={unitNumber}
              onChange={setUnitNumber}
              placeholder="001"
            />
          </div>
        </div>

        {/* ── Area (m²) Full width ── */}
        <div className={styles.field}>
          <label className={styles.label}>{isAr ? 'المساحة (م²) *' : 'Area (m²) *'}</label>
          <Input
            type="number"
            value={areaSqm}
            onChange={setAreaSqm}
            placeholder="280"
            error={errors.areaSqm}
          />
        </div>

        {/* ── Bedrooms & Bathrooms ── */}
        <div className={`${styles.row} ${styles.row2}`}>
          <div className={styles.field}>
            <label className={styles.label}>{isAr ? 'غرف النوم' : 'Bedrooms'}</label>
            <Input
              type="number"
              value={bedrooms}
              onChange={setBedrooms}
              placeholder="4"
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label}>{isAr ? 'دورات المياه' : 'Bathrooms'}</label>
            <Input
              type="number"
              value={bathrooms}
              onChange={setBathrooms}
              placeholder="3"
            />
          </div>
        </div>

        {/* ── Balconies & Floor ── */}
        <div className={`${styles.row} ${styles.row2}`}>
          <div className={styles.field}>
            <label className={styles.label}>{isAr ? 'عدد الشرفات' : 'Number of Balconies'}</label>
            <Input
              type="number"
              value={balconies}
              onChange={setBalconies}
              placeholder="2"
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label}>{isAr ? 'الطابق' : 'Floor'}</label>
            <Input
              type="number"
              value={floor}
              onChange={setFloor}
              placeholder="5"
            />
          </div>
        </div>

        {/* ── Maintenance & Electricity Meter ── */}
        <div className={`${styles.row} ${styles.row2}`}>
          <div className={styles.field}>
            <label className={styles.label}>{isAr ? 'رسوم الصيانة' : 'Maintenance'}</label>
            <Input
              value={maintenance}
              onChange={setMaintenance}
              placeholder="50"
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label}>{isAr ? 'رقم عداد الكهرباء' : 'Electricity Meter Number'}</label>
            <Input
              value={electricityMeter}
              onChange={setElectricityMeter}
              placeholder="123456789"
            />
          </div>
        </div>

        {/* ── Location ── */}
        <div className={styles.field}>
          <label className={styles.label}>{isAr ? 'الموقع' : 'Location'}</label>
          <Input
            value={location}
            onChange={setLocation}
            placeholder={isAr ? 'الخوير، مسقط' : 'e.g., Al Khuwair, Muscat'}
          />
        </div>

        {/* ── Ownership ── */}
        <div className={styles.section}>
          <span className={styles.sectionTitle}>{isAr ? 'مالك العقار' : 'Property Owner'}</span>
          <div className={styles.field}>
            <label className={styles.label}>{isAr ? 'تعيين المالك (اختياري)' : 'Assign Owner (Optional)'}</label>
            <SearchableDropdown
              options={ownerOptions}
              value={ownerId}
              onChange={(val) => setOwnerId(val)}
              onCreate={handleCreateOwner}
              createLabel={isAr ? 'إنشاء مالك جديد' : 'Create New Owner'}
              placeholder={isAr ? 'ابحث عن المالك أو اكتب اسماً جديداً...' : 'Search existing owner or type new owner name...'}
            />
          </div>
        </div>

        {/* ── Photos & Gallery ── */}
        <div className={styles.section}>
          <span className={styles.sectionTitle}>{isAr ? `الصور والمعرض (${images.length})` : `Photos & Gallery (${images.length})`}</span>

          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            multiple
            accept="image/*"
            style={{ display: 'none' }}
          />

          <div
            className={styles.imageUploadArea}
            onClick={() => fileInputRef.current?.click()}
          >
            {uploading ? (
              <Loader2 size={24} className="animate-spin text-primary" />
            ) : (
              <Upload size={24} style={{ color: 'var(--color-primary)' }} />
            )}
            <span style={{ fontSize: 13, fontWeight: 600 }}>
              {uploading
                ? (isAr ? 'جاري رفع الصور...' : 'Uploading photos...')
                : (isAr ? 'انقر أو اسحب الصور للرفع' : 'Click or Drag Photos to Upload')}
            </span>
            <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
              {isAr ? 'يدعم JPG, PNG, WEBP (حتى 10 ميجابايت)' : 'Supports JPG, PNG, WEBP (Up to 10MB each)'}
            </span>
          </div>

          {images.length > 0 && (
            <div className={styles.imagePreviewGrid}>
              {images.map((img, idx) => (
                <div key={idx} className={styles.previewItem}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={buildImageUrl(img)}
                    alt={`Preview ${idx + 1}`}
                    className={styles.previewImg}
                  />
                  <button
                    type="button"
                    className={styles.removeImgBtn}
                    onClick={() => handleRemoveImage(idx)}
                    title={isAr ? 'حذف الصورة' : 'Remove photo'}
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className={styles.footer}>
          <Button variant="ghost" type="button" onClick={onClose} disabled={saving}>
            {isAr ? 'إلغاء' : 'Cancel'}
          </Button>
          <Button type="submit" loading={saving}>
            {property ? (isAr ? 'حفظ التعديلات' : 'Save Changes') : (isAr ? 'إنشاء العقار' : 'Create Property')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
