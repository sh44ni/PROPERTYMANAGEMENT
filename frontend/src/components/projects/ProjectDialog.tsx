'use client';

import { useState, useEffect, useRef } from 'react';
import { Upload, X, Image as ImageIcon, FileText, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { DatePicker } from '@/components/ui/DatePicker';
import { Dialog } from '@/components/ui/Dialog';
import { SearchableDropdown, type DropdownOption } from '@/components/ui/SearchableDropdown';
import { api, apiUpload } from '@/lib/apiFetch';
import { useToast } from '@/hooks/useToast';
import { formatFileSize } from '@/lib/formatters';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Project, Owner, ProjectDocument } from '@/types';
import styles from './ProjectDialog.module.css';

interface ProjectDialogProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  project?: Project | null;
  owners: Owner[];
}

interface DocumentSlotDef {
  key: string;
  label: string;
  labelAr: string;
  isMultiple: boolean;
}

const DOCUMENT_SLOTS: DocumentSlotDef[] = [
  { key: 'Property Ownership', label: 'Property Ownership', labelAr: 'سند ملكية العقار', isMultiple: false },
  { key: 'Site Sketch (Croquis)', label: 'Site Sketch (Croquis)', labelAr: 'الرسم المساحي (الكروكي)', isMultiple: false },
  { key: 'Building Permit', label: 'Building Permit', labelAr: 'إباحة / ترخيص البناء', isMultiple: false },
  { key: 'Plans / Drawings', label: 'Plans / Drawings', labelAr: 'المخططات والرسومات الهندسية', isMultiple: true },
  { key: 'Owner\'s ID Card', label: 'Owner\'s ID Card', labelAr: 'بطاقة هوية المالك', isMultiple: false },
  { key: 'Certificate of Completion', label: 'Certificate of Completion', labelAr: 'شهادة إتمام البناء', isMultiple: false },
  { key: 'Municipality Approval', label: 'Municipality Approval', labelAr: 'موافقة البلدية', isMultiple: false },
];

export function ProjectDialog(props: ProjectDialogProps) {
  if (!props.open) return null;
  return <ProjectDialogContent key={props.project?.id ?? 'new'} {...props} />;
}

function ProjectDialogContent({ open, onClose, onSaved, project, owners }: ProjectDialogProps) {
  const { toast } = useToast();
  const { lang } = useLanguage();
  const isAr = lang === 'ar';

  const statusOptions = [
    { value: 'Planning', label: isAr ? 'قيد التخطيط' : 'Planning' },
    { value: 'In Progress', label: isAr ? 'قيد التنفيذ' : 'In Progress' },
    { value: 'Completed', label: isAr ? 'مكتمل' : 'Completed' },
  ];

  const propertyTypeOptions = [
    { value: '', label: isAr ? 'اختر…' : 'Select…' },
    { value: 'Residential House', label: isAr ? 'منزل سكني' : 'Residential House' },
    { value: 'Apartment', label: isAr ? 'شقة' : 'Apartment' },
    { value: 'Commercial Shop', label: isAr ? 'محل تجاري' : 'Commercial Shop' },
    { value: 'Residential-Commercial Building', label: isAr ? 'مبنى سكني تجاري' : 'Residential-Commercial Building' },
    { value: 'Villa', label: isAr ? 'فيلا' : 'Villa' },
    { value: 'Land', label: isAr ? 'أرض' : 'Land' },
  ];

  const transactionTypeOptions = [
    { value: '', label: isAr ? 'اختر…' : 'Select…' },
    { value: 'Sale', label: isAr ? 'بيع' : 'Sale' },
    { value: 'Rent', label: isAr ? 'إيجار' : 'Rent' },
    { value: 'Development', label: isAr ? 'تطوير' : 'Development' },
  ];

  const isEdit = !!project;

  const [loading, setLoading] = useState(false);
  const [extraOwners, setExtraOwners] = useState<Owner[]>([]);
  const ownerList = [
    ...(owners || []),
    ...extraOwners.filter((e) => !(owners || []).some((o) => o.id === e.id)),
  ];

  // Cover Image
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverUrl, setCoverUrl] = useState<string>(project?.coverImage ?? '');
  const coverInputRef = useRef<HTMLInputElement>(null);

  // Core & Real Estate Fields
  const [name, setName] = useState(project?.name ?? '');
  const [ownerId, setOwnerId] = useState<string | number | null>(
    project?.ownerId ? String(project.ownerId) : ''
  );
  const [status, setStatus] = useState<string>(project?.status ?? 'Planning');
  const [cityLocation, setCityLocation] = useState(project?.cityLocation ?? '');
  const [description, setDescription] = useState(project?.description ?? '');
  const [propertyNo, setPropertyNo] = useState(project?.propertyNo ?? '');
  const [propertyType, setPropertyType] = useState(project?.propertyType ?? '');
  const [mobile, setMobile] = useState(project?.mobile ?? '');
  const [buildingName, setBuildingName] = useState(project?.buildingName ?? '');
  const [district, setDistrict] = useState(project?.district ?? '');
  const [budget, setBudget] = useState(project?.budget != null ? String(project.budget) : '');
  const [totalUnits, setTotalUnits] = useState(project?.totalUnits != null ? String(project.totalUnits) : '');
  const [floors, setFloors] = useState(project?.floors != null ? String(project.floors) : '');
  const [facadeLength, setFacadeLength] = useState(
    project?.facadeLength != null ? String(project.facadeLength) : ''
  );
  const [transactionType, setTransactionType] = useState(project?.transactionType ?? '');
  const [propertyArea, setPropertyArea] = useState(
    project?.propertyArea != null ? String(project.propertyArea) : ''
  );
  const [startDate, setStartDate] = useState(project?.startDate?.split('T')[0] ?? '');
  const [endDate, setEndDate] = useState(project?.endDate?.split('T')[0] ?? '');

  // Staged Files for Project Documents (Matching Screenshot 1)
  const [stagedFiles, setStagedFiles] = useState<Record<string, File[]>>({});
  // Existing Documents (when editing)
  const [existingDocs, setExistingDocs] = useState<Record<string, ProjectDocument[]>>({});

  // Errors
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Document file input refs
  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    if (!project) return;
    let cancelled = false;

    api.get<ProjectDocument[]>(`/projects/${project.id}/documents`)
      .then((docs) => {
        if (cancelled) return;
        const grouped: Record<string, ProjectDocument[]> = {};
        for (const d of (docs ?? [])) {
          const type = d.docType || 'General Document';
          if (!grouped[type]) grouped[type] = [];
          grouped[type].push(d);
        }
        setExistingDocs(grouped);
      })
      .catch(() => {
        if (!cancelled) setExistingDocs({});
      });

    return () => {
      cancelled = true;
    };
  }, [project]);

  // Owner options for SearchableDropdown
  const ownerOptions: DropdownOption[] = ownerList.map((o) => ({
    value: String(o.id),
    label: `${o.fullName} (${o.code})`,
  }));

  // Handle inline owner creation
  const handleCreateOwner = async (newOwnerName: string) => {
    try {
      const res = await api.post<Owner>('/owners', {
        fullName: newOwnerName.trim(),
      });
      const newOwner = ((res as { data?: Owner }).data ?? res) as Owner;
      setExtraOwners((prev) => [...prev, newOwner]);
      setOwnerId(String(newOwner.id));
      toast({
        type: 'success',
        message: `Owner "${newOwnerName}" created and assigned!`,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to create owner';
      toast({ type: 'error', message });
    }
  };

  // Handle Cover File Selection
  const handleCoverSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setCoverFile(file);
      setCoverUrl(URL.createObjectURL(file));
    }
  };

  // Handle Document File Selection
  const handleDocFileSelect = (slotKey: string, isMultiple: boolean, e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    if (!files.length) return;

    setStagedFiles((prev) => {
      const current = prev[slotKey] || [];
      return {
        ...prev,
        [slotKey]: isMultiple ? [...current, ...files] : [files[0]],
      };
    });

    // Reset the input value so the same file can be chosen again if needed
    e.target.value = '';
  };

  const removeStagedFile = (slotKey: string, index: number) => {
    setStagedFiles((prev) => {
      const current = prev[slotKey] || [];
      const updated = current.filter((_, i) => i !== index);
      return { ...prev, [slotKey]: updated };
    });
  };

  const handleDeleteExistingDoc = async (slotKey: string, docId: number) => {
    if (!project) return;
    try {
      await api.delete(`/projects/${project.id}/documents/${docId}`);
      setExistingDocs((prev) => {
        const current = prev[slotKey] || [];
        return { ...prev, [slotKey]: current.filter((d) => d.id !== docId) };
      });
      toast({ type: 'success', message: 'Document deleted' });
    } catch {
      toast({ type: 'error', message: 'Failed to delete document' });
    }
  };

  const validate = () => {
    const e: Record<string, string> = {};
    if (!name.trim()) e.name = 'Project name is required';
    if (!budget.trim()) e.budget = 'Property value / budget is required';
    if (!totalUnits.trim()) e.totalUnits = 'Number of apartments/shops is required';
    if (!startDate) e.startDate = 'Agreement date is required';
    if (!endDate) e.endDate = 'End date is required';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    setLoading(true);

    try {
      const finalCoverUrl = coverUrl;

      const payload = {
        name: name.trim(),
        ownerId: ownerId ? Number(ownerId) : null,
        status,
        cityLocation: cityLocation.trim() || null,
        description: description.trim() || null,
        propertyNo: propertyNo.trim() || null,
        propertyType: propertyType || null,
        mobile: mobile.trim() || null,
        buildingName: buildingName.trim() || null,
        district: district.trim() || null,
        budget: budget ? Number(budget) : null,
        totalUnits: totalUnits ? Number(totalUnits) : null,
        floors: floors ? Number(floors) : null,
        facadeLength: facadeLength ? Number(facadeLength) : null,
        transactionType: transactionType || null,
        propertyArea: propertyArea ? Number(propertyArea) : null,
        startDate: startDate || null,
        endDate: endDate || null,
        coverImage: finalCoverUrl || null,
      };

      let activeProjectId = project?.id;
      let activeProjectCode = project?.code;

      if (isEdit) {
        await api.put(`/projects/${project!.id}`, payload);
      } else {
        const res = await api.post<{ id: number; code: string }>('/projects', payload);
        activeProjectId = res.id;
        activeProjectCode = res.code;
      }

      // If a new cover image file was chosen, upload it with custom project naming ({PROJECT_CODE}_{PROJECT_ID}_cover)
      if (coverFile && activeProjectId) {
        const coverFd = new FormData();
        coverFd.append('file', coverFile);
        coverFd.append('entity', 'projects');
        coverFd.append('entityId', String(activeProjectId));
        const prefix = activeProjectCode ? `${activeProjectCode}_${activeProjectId}` : `PRJ_${activeProjectId}`;
        coverFd.append('customPrefix', `${prefix}_cover`);
        const coverRes = await apiUpload<{ url: string }>('/storage/upload', coverFd);
        if (coverRes?.url) {
          await api.put(`/projects/${activeProjectId}`, { coverImage: coverRes.url });
        }
      }

      // Upload all staged project documents (renamed automatically to {PROJECT}{ID}{FILENAME})
      if (activeProjectId) {
        for (const [slotKey, files] of Object.entries(stagedFiles)) {
          for (const file of files) {
            const docFd = new FormData();
            docFd.append('file', file);
            docFd.append('docType', slotKey);
            await apiUpload(`/projects/${activeProjectId}/documents`, docFd);
          }
        }
      }

      toast({
        type: 'success',
        message: isEdit ? 'Project updated successfully' : 'Project created successfully',
      });

      onSaved();
      onClose();
    } catch (err) {
      toast({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to save project',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isEdit ? (isAr ? 'تعديل المشروع' : 'Edit Project') : (isAr ? 'إنشاء مشروع جديد' : 'Create Project')}
      size="lg"
      id="project-dialog"
      footer={
        <div className={styles.footer}>
          <Button variant="ghost" onClick={onClose} disabled={loading}>
            {isAr ? 'إلغاء' : 'Cancel'}
          </Button>
          <Button onClick={handleSubmit} loading={loading}>
            {isEdit ? (isAr ? 'حفظ التعديلات' : 'Save Changes') : (isAr ? 'إنشاء المشروع' : 'Create Project')}
          </Button>
        </div>
      }
    >
      <div className={styles.form}>
        {/* ── 1. Cover Image Area (Top) ── */}
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionTitle}>{isAr ? 'صورة الغلاف' : 'Cover Image'}</span>
            <span className={styles.sectionSubtitle}>{isAr ? 'النسبة الموصى بها 16:9' : 'Recommended ratio 16:9'}</span>
          </div>

          <input
            type="file"
            ref={coverInputRef}
            onChange={handleCoverSelect}
            accept="image/png,image/jpeg,image/jpg,image/webp,image/heic,image/heif"
            style={{ display: 'none' }}
          />

          {coverUrl ? (
            <div className={styles.coverPreview}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={coverUrl} alt="Cover preview" className={styles.coverImg} />
              <button
                type="button"
                className={styles.removeCoverBtn}
                onClick={() => { setCoverFile(null); setCoverUrl(''); }}
                title={isAr ? 'حذف صورة الغلاف' : 'Remove cover image'}
              >
                <X size={16} />
              </button>
            </div>
          ) : (
            <div
              className={styles.coverDropzone}
              onClick={() => coverInputRef.current?.click()}
            >
              <ImageIcon size={32} style={{ color: 'var(--color-primary)', marginBottom: 8 }} />
              <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--color-text-1)', marginBottom: 4 }}>
                {isAr ? 'انقر لرفع صورة الغلاف' : 'Click to upload cover image'}
              </p>
              <p style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                PNG, JPG, WEBP, HEIC up to 10MB
              </p>
            </div>
          )}
        </div>

        {/* ── 2. Project Name, Status, City ── */}
        <div className={styles.section}>
          <div className={styles.cols2}>
            <Input
              id="proj-name"
              label={isAr ? 'اسم المشروع *' : 'Project Name *'}
              value={name}
              onChange={setName}
              error={errors.name}
              required
              placeholder={isAr ? 'مثال: مجمع الريان التجاري' : 'e.g. Al-Rayyan Commercial Complex'}
            />
            <Select
              id="proj-status"
              label={isAr ? 'الحالة' : 'Status'}
              value={status}
              onChange={setStatus}
              options={statusOptions}
            />
          </div>

          <div className={styles.cols2}>
            <Input
              id="proj-city"
              label={isAr ? 'المدينة / الموقع' : 'City / Location'}
              value={cityLocation}
              onChange={setCityLocation}
              placeholder={isAr ? 'مسقط' : 'e.g. Muscat'}
            />
            <div className={styles.field}>
              <SearchableDropdown
                label={isAr ? 'مالك المشروع / المؤجر' : 'Project Owner / Landlord'}
                options={ownerOptions}
                value={ownerId}
                onChange={setOwnerId}
                onCreate={handleCreateOwner}
                createLabel={isAr ? 'إنشاء مالك جديد' : 'Create New Owner'}
                placeholder={isAr ? 'اختر أو اكتب اسم المالك...' : 'Select or type owner name...'}
              />
            </div>
          </div>
        </div>

        {/* ── 3. General Information & Real Estate Fields (Matching Screenshot 2) ── */}
        <div className={styles.section}>
          <div className={styles.row}>
            <label className={styles.textareaLabel}>{isAr ? 'الوصف' : 'Description'}</label>
            <textarea
              className={styles.textarea}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={isAr ? 'نبذة مختصرة عن المشروع' : 'Brief description of the project'}
              rows={3}
            />
          </div>

          <div className={styles.cols2}>
            <Input
              id="proj-propno"
              label={isAr ? 'رقم العقار' : 'Property Number'}
              value={propertyNo}
              onChange={setPropertyNo}
              placeholder="1024"
            />
            <Select
              id="proj-proptype"
              label={isAr ? 'نوع العقار' : 'Property Type'}
              value={propertyType}
              onChange={setPropertyType}
              options={propertyTypeOptions}
            />
          </div>

          <div className={styles.row}>
            <Input
              id="proj-mobile"
              label={isAr ? 'رقم الجوال' : 'Mobile Number'}
              type="tel"
              value={mobile}
              onChange={setMobile}
              placeholder="+968 9123 4567"
            />
          </div>

          <div className={styles.cols2}>
            <Input
              id="proj-building"
              label={isAr ? 'اسم المبنى / العمارة' : 'Building Name'}
              value={buildingName}
              onChange={setBuildingName}
              placeholder="Tower B"
            />
            <Input
              id="proj-district"
              label={isAr ? 'اسم الحي / المنطقة' : 'District / Area Name'}
              value={district}
              onChange={setDistrict}
              placeholder={isAr ? 'الخوير' : 'Al Khuwair'}
            />
          </div>

          <div className={styles.cols2}>
            <Input
              id="proj-budget"
              label={isAr ? 'قيمة العقار / الميزانية (ر.ع) *' : 'Property Value - Budget (OMR) *'}
              type="number"
              value={budget}
              onChange={setBudget}
              error={errors.budget}
              required
              placeholder="2500000"
            />
            <Input
              id="proj-units"
              label={isAr ? 'عدد الشقق / المحلات *' : 'Number of Apartments / Shops *'}
              type="number"
              value={totalUnits}
              onChange={setTotalUnits}
              error={errors.totalUnits}
              required
              placeholder="20"
            />
          </div>

          <div className={styles.cols2}>
            <Input
              id="proj-floors"
              label={isAr ? 'عدد الطوابق' : 'Number of Floors'}
              type="number"
              value={floors}
              onChange={setFloors}
              placeholder="5"
            />
            <Input
              id="proj-facade"
              label={isAr ? 'طول الواجهة (م)' : 'Facade Length (m)'}
              type="number"
              value={facadeLength}
              onChange={setFacadeLength}
              placeholder="35"
            />
          </div>

          <div className={styles.cols2}>
            <Select
              id="proj-txtype"
              label={isAr ? 'نوع التعامل' : 'Transaction Type'}
              value={transactionType}
              onChange={setTransactionType}
              options={transactionTypeOptions}
            />
            <Input
              id="proj-proparea"
              label={isAr ? 'مساحة العقار (م²)' : 'Property Area (sqm)'}
              type="number"
              value={propertyArea}
              onChange={setPropertyArea}
              placeholder="1200"
            />
          </div>

          <div className={styles.cols2}>
            <DatePicker
              id="proj-start"
              label={isAr ? 'تاريخ الاتفاق / البدء *' : 'Agreement / Start Date *'}
              value={startDate}
              onChange={setStartDate}
              error={errors.startDate}
              required
            />
            <DatePicker
              id="proj-end"
              label={isAr ? 'تاريخ الانتهاء *' : 'End Date *'}
              value={endDate}
              onChange={setEndDate}
              error={errors.endDate}
              required
            />
          </div>
        </div>

        {/* ── 4. Project Documents (Matching Screenshot 1) ── */}
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <div>
              <div className={styles.sectionTitle}>{isAr ? 'وثائق ومستندات المشروع' : 'Project Documents'}</div>
              <div className={styles.sectionSubtitle}>
                {isAr ? 'اختياري — يمكن الرفع الآن أو لاحقاً' : 'Optional — upload now or later inside the project'}
              </div>
            </div>
            <span className={styles.formatsBadge}>
              {isAr ? 'الصيغ المدعومة: PDF, JPG, PNG, WEBP, HEIC' : 'Supported: PDF, JPG, PNG, WEBP, HEIC'}
            </span>
          </div>

          <div className={styles.docList}>
            {DOCUMENT_SLOTS.map((slot) => {
              const staged = stagedFiles[slot.key] || [];
              const existing = existingDocs[slot.key] || [];
              const hasFiles = staged.length > 0 || existing.length > 0;

              return (
                <div key={slot.key} className={styles.docSlot}>
                  <input
                    type="file"
                    ref={(el) => { fileInputRefs.current[slot.key] = el; }}
                    onChange={(e) => handleDocFileSelect(slot.key, slot.isMultiple, e)}
                    multiple={slot.isMultiple}
                    accept=".pdf,.jpg,.jpeg,.png,.webp,.heic,.heif,application/pdf,image/*"
                    style={{ display: 'none' }}
                  />

                  <div className={styles.docSlotLeft}>
                    <div className={styles.docSlotTitleRow}>
                      <span className={styles.docSlotTitle}>{isAr ? slot.labelAr : slot.label}</span>
                      <span className={styles.docSlotTypeBadge}>
                        {slot.isMultiple ? (isAr ? 'ملفات متعددة' : 'Multiple files') : (isAr ? 'ملف فردي' : 'Single file')}
                      </span>
                    </div>

                    {!hasFiles ? (
                      <span className={styles.docSlotEmpty}>{isAr ? 'لم يتم اختيار ملفات بعد.' : 'No files selected.'}</span>
                    ) : (
                      <div className={styles.docSlotFiles}>
                        {/* Existing files */}
                        {existing.map((doc) => (
                          <div key={`exist-${doc.id}`} className={styles.fileChip}>
                            <CheckCircle2 size={13} style={{ color: 'var(--color-success)' }} />
                            <span className={styles.fileName} title={doc.name}>
                              {doc.name}
                            </span>
                            {doc.fileSize && (
                              <span className={styles.fileSize}>({formatFileSize(doc.fileSize)})</span>
                            )}
                            <button
                              type="button"
                              className={styles.fileRemoveBtn}
                              onClick={() => handleDeleteExistingDoc(slot.key, doc.id)}
                              title={isAr ? 'حذف الملف' : 'Delete file'}
                            >
                              <X size={12} />
                            </button>
                          </div>
                        ))}

                        {/* Staged new files */}
                        {staged.map((f, idx) => (
                          <div key={`staged-${idx}`} className={styles.fileChip}>
                            <FileText size={13} />
                            <span className={styles.fileName} title={f.name}>
                              {f.name}
                            </span>
                            <span className={styles.fileSize}>({formatFileSize(f.size)})</span>
                            <button
                              type="button"
                              className={styles.fileRemoveBtn}
                              onClick={() => removeStagedFile(slot.key, idx)}
                              title={isAr ? 'إلغاء' : 'Remove'}
                            >
                              <X size={12} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    className={styles.uploadSlotBtn}
                    onClick={() => fileInputRefs.current[slot.key]?.click()}
                  >
                    <Upload size={14} />
                    {isAr ? 'رفع ملف' : 'Upload'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </Dialog>
  );
}
