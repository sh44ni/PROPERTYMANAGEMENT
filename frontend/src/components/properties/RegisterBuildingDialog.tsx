'use client';

import { useState, useMemo } from 'react';
import { Building2, Layers, Sparkles, DollarSign } from 'lucide-react';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { SearchableDropdown, type DropdownOption } from '@/components/ui/SearchableDropdown';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/useToast';
import { api } from '@/lib/apiFetch';
import type { Project, Owner, PropertyType, ListingType } from '@/types';
import styles from './RegisterBuildingDialog.module.css';

interface RegisterBuildingDialogProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  projects: Project[];
  owners: Owner[];
}

export function RegisterBuildingDialog(props: RegisterBuildingDialogProps) {
  if (!props.open) return null;
  return <RegisterBuildingDialogContent {...props} />;
}

function RegisterBuildingDialogContent({
  open,
  onClose,
  onSaved,
  projects,
  owners,
}: RegisterBuildingDialogProps) {
  const { toast } = useToast();
  const { lang } = useLanguage();
  const isAr = lang === 'ar';

  const projectList = projects;
  const [extraOwners, setExtraOwners] = useState<Owner[]>([]);
  const ownerList = [
    ...owners,
    ...extraOwners.filter((e) => !owners.some((o) => o.id === e.id)),
  ];

  // Section 1: Building Details (11 requested items)
  const [selectedProjectId, setSelectedProjectId] = useState<string | number | null>('');
  const [buildingName, setBuildingName] = useState('');
  const [buildingLocation, setBuildingLocation] = useState('Muscat, Bawshar');
  const [buildingNumber, setBuildingNumber] = useState('');
  const [alleyNumber, setAlleyNumber] = useState('');
  const [blockNumber, setBlockNumber] = useState('');
  const [complexNumber, setComplexNumber] = useState('');
  const [streetNumber, setStreetNumber] = useState('');
  const [usage, setUsage] = useState('Residential');
  const [totalUnits, setTotalUnits] = useState('8');
  const [floors, setFloors] = useState('4');
  const [apartmentNumbers, setApartmentNumbers] = useState('101, 102, 201, 202, 301, 302, 401, 402');

  // Section 2: Unit Pricing & Defaults
  const [type, setType] = useState<PropertyType>('Apartment');
  const [listingType, setListingType] = useState<ListingType>('Rent');
  const [basePrice, setBasePrice] = useState('350');
  const [areaSqm, setAreaSqm] = useState('120');
  const [bedrooms, setBedrooms] = useState('2');
  const [bathrooms, setBathrooms] = useState('2');
  const [ownerId, setOwnerId] = useState<string | number | null>('');

  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // When an existing project is selected from dropdown, populate its fields
  const handleSelectExistingProject = (val: string | number | null) => {
    setSelectedProjectId(val);
    if (val) {
      const proj = projectList.find((p) => String(p.id) === String(val));
      if (proj) {
        setBuildingName(proj.name || proj.buildingName || '');
        if (proj.cityLocation) setBuildingLocation(proj.cityLocation);
        if (proj.propertyNo) setBuildingNumber(proj.propertyNo);
        if (proj.laneNumber) setAlleyNumber(proj.laneNumber);
        if (proj.block) setBlockNumber(proj.block);
        if (proj.complexNumber) setComplexNumber(proj.complexNumber);
        if (proj.streetNumber) setStreetNumber(proj.streetNumber);
        if (proj.usage) setUsage(proj.usage);
        if (proj.floors) setFloors(String(proj.floors));
        if (proj.totalUnits) setTotalUnits(String(proj.totalUnits));
        if (proj.ownerId) setOwnerId(String(proj.ownerId));
      }
    }
  };

  // Auto Unit Number Generator Helper
  const handleGenerateUnitNumbers = () => {
    const numFloors = parseInt(floors) || 1;
    const numUnits = parseInt(totalUnits) || 0;

    if (numUnits <= 0) {
      toast({ type: 'info', message: isAr ? 'يرجى إدخال عدد الوحدات أولاً' : 'Please specify total units first' });
      return;
    }

    const unitsPerFloor = Math.ceil(numUnits / Math.max(1, numFloors));
    const generated: string[] = [];
    let count = 0;

    for (let f = 1; f <= numFloors && count < numUnits; f++) {
      for (let u = 1; u <= unitsPerFloor && count < numUnits; u++) {
        const unitCode = `${f}${u < 10 ? '0' : ''}${u}`;
        generated.push(unitCode);
        count++;
      }
    }

    setApartmentNumbers(generated.join(', '));
    toast({
      type: 'success',
      message: isAr ? `تم توليد ${generated.length} رقم شقة بنجاح!` : `Generated ${generated.length} apartment numbers!`,
    });
  };

  // Count units entered
  const parsedUnits = useMemo(() => {
    return apartmentNumbers
      .replace(/\n/g, ',')
      .split(',')
      .map((u) => u.trim())
      .filter(Boolean);
  }, [apartmentNumbers]);

  // Project options
  const projectOptions: DropdownOption[] = projectList.map((p) => ({
    value: String(p.id),
    label: `${p.name} (${p.code})`,
  }));

  // Owner options
  const ownerOptions: DropdownOption[] = ownerList.map((o) => ({
    value: String(o.id),
    label: `${o.fullName} (${o.code})`,
  }));

  // Inline owner creation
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
        message: isAr ? `تم إنشاء المالك "${newOwnerName}"` : `Owner "${newOwnerName}" created!`,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to create owner';
      toast({ type: 'error', message });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    if (!buildingName.trim()) newErrors.buildingName = isAr ? 'اسم المبنى مطلوب' : 'Building name is required';
    if (!parsedUnits.length) newErrors.apartmentNumbers = isAr ? 'يرجى إدخال رقم شقة واحد على الأقل' : 'Please enter at least one apartment number';
    if (!basePrice || Number(basePrice) <= 0) newErrors.basePrice = isAr ? 'قيمة الإيجار مطلوبة' : 'Valid rent price is required';
    if (!areaSqm || Number(areaSqm) <= 0) newErrors.areaSqm = isAr ? 'المساحة مطلوبة' : 'Valid area in m² is required';

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setLoading(true);
    try {
      const payload = {
        building_name: buildingName.trim(),
        building_location: buildingLocation.trim() || null,
        building_number: buildingNumber.trim() || null,
        alley_number: alleyNumber.trim() || null,
        block_number: blockNumber.trim() || null,
        complex_number: complexNumber.trim() || null,
        street_number: streetNumber.trim() || null,
        usage: usage.trim() || 'Residential',
        total_units: parsedUnits.length || (totalUnits ? Number(totalUnits) : null),
        floors: floors ? Number(floors) : null,
        apartment_numbers: apartmentNumbers.trim(),

        project_id: selectedProjectId ? Number(selectedProjectId) : null,
        unit_numbers: apartmentNumbers.trim(),
        type,
        listing_type: listingType,
        base_price: Number(basePrice),
        area_sqm: Number(areaSqm),
        bedrooms: bedrooms ? Number(bedrooms) : null,
        bathrooms: bathrooms ? Number(bathrooms) : null,
        owner_id: ownerId ? Number(ownerId) : null,
      };

      const res = await api.post<{ totalCreated: number; project?: { id: number; name: string } }>(
        '/properties/register-building',
        payload
      );

      toast({
        type: 'success',
        message: isAr
          ? `تم بنجاح تسجيل مبنى "${buildingName}" وإنشاء ${res.totalCreated} وحدة للإيجار!`
          : `Successfully registered building "${buildingName}" with ${res.totalCreated} units for rent!`,
      });

      onSaved();
      onClose();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to register building for rent';
      toast({ type: 'error', message });
    } finally {
      setLoading(false);
    }
  };

  const usageOptions = [
    { value: 'Residential', label: isAr ? 'سكني (Residential)' : 'Residential' },
    { value: 'Commercial', label: isAr ? 'تجاري (Commercial)' : 'Commercial' },
    { value: 'Residential/Commercial', label: isAr ? 'سكني / تجاري (Residential & Commercial)' : 'Residential / Commercial' },
    { value: 'Offices', label: isAr ? 'مكاتب وشركات (Offices)' : 'Offices' },
    { value: 'Industrial', label: isAr ? 'صناعي / مستودعات (Industrial)' : 'Industrial' },
  ];

  const propertyTypes = [
    { value: 'Apartment', label: isAr ? 'شقة سكنية' : 'Apartment' },
    { value: 'Shop', label: isAr ? 'محل تجاري' : 'Commercial Shop' },
    { value: 'Office', label: isAr ? 'مكتب' : 'Office' },
    { value: 'Villa', label: isAr ? 'فيلا / تاون هاوس' : 'Townhouse / Villa' },
  ];

  const listingTypes = [
    { value: 'Rent', label: isAr ? 'للإيجار' : 'For Rent' },
    { value: 'Sale', label: isAr ? 'للبيع' : 'For Sale' },
  ];

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isAr ? 'إضافة عمارة للإيجار وتوليد الوحدات' : 'Add Building for Rent & Unit Generator'}
      size="lg"
    >
      <form onSubmit={handleSubmit} className={styles.form}>
        {/* Banner Notice */}
        <div className={styles.notice}>
          <div className={styles.noticeHeader}>
            <Building2 size={16} />
            <span>{isAr ? 'تسجيل بيانات المبنى ووحدات الإيجار' : 'Building Registration & Rental Units Generator'}</span>
          </div>
          <div className={styles.noticeText}>
            {isAr
              ? 'أدخل بيانات المبنى والعمارة التفصيلية وسيتم إنشاء المبنى وتوليد جميع وحدات وشقق الإيجار برموز تسلسلية (PRP-XXXX) وربطها تلقائياً بالمالك والمشروع.'
              : 'Enter building location, numbers, usage, and floors. All rental apartment units will be sequentially generated and linked to the building and owner.'}
          </div>
        </div>

        {/* ── 1. Building Identification & Location ── */}
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionTitleGroup}>
              <Building2 size={16} style={{ color: 'var(--color-gold, #cea26e)' }} />
              <span className={styles.sectionTitle}>
                {isAr ? '1. بيانات وهوية المبنى (Building Details)' : '1. Building Identification & Location'}
              </span>
            </div>
            {projectList.length > 0 && (
              <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                {isAr ? 'أو اختر مشروعاً مسجلاً للربط والتعبئة' : 'Or link an existing building project'}
              </span>
            )}
          </div>

          {projectList.length > 0 && (
            <div className={styles.field}>
              <label className={styles.label}>
                {isAr ? 'ربط بمبنى / مشروع قائم (اختياري)' : 'Link to Existing Building / Project (Optional)'}
              </label>
              <SearchableDropdown
                options={projectOptions}
                value={selectedProjectId}
                onChange={handleSelectExistingProject}
                placeholder={isAr ? 'اختر مشروعاً للربط أو اترك فارغاً لإنشاء جديد...' : 'Select building or leave empty to create new...'}
              />
            </div>
          )}

          {/* Building Name & Building Location */}
          <div className={`${styles.row} ${styles.row2}`}>
            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'اسم المبنى / العمارة *' : 'Building Name *'}</label>
              <Input
                value={buildingName}
                onChange={setBuildingName}
                placeholder={isAr ? 'مثال: بناية الأمل السكنية' : 'e.g. Al-Amal Residential Building'}
                error={errors.buildingName}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'موقع المبنى (المنطقة / الولاية)' : 'Building Location'}</label>
              <Input
                value={buildingLocation}
                onChange={setBuildingLocation}
                placeholder={isAr ? 'مثال: مسقط - بوشر' : 'e.g. Bawshar, Muscat'}
              />
            </div>
          </div>

          {/* Building Number, Alley/Road, Block/Plot */}
          <div className={`${styles.row} ${styles.row3}`}>
            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'رقم المبنى' : 'Building Number'}</label>
              <Input
                value={buildingNumber}
                onChange={setBuildingNumber}
                placeholder="e.g. 45"
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'رقم السكة / الطريق' : 'Alley / Road Number'}</label>
              <Input
                value={alleyNumber}
                onChange={setAlleyNumber}
                placeholder="e.g. 1024"
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'رقم المربع / القطعة' : 'Block / Plot Number'}</label>
              <Input
                value={blockNumber}
                onChange={setBlockNumber}
                placeholder="e.g. Block 18 / Plot 502"
              />
            </div>
          </div>

          {/* Complex Number & Street Number */}
          <div className={`${styles.row} ${styles.row2}`}>
            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'رقم المجمع' : 'Complex Number'}</label>
              <Input
                value={complexNumber}
                onChange={setComplexNumber}
                placeholder="e.g. Complex 3"
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'رقم الشارع' : 'Street Number'}</label>
              <Input
                value={streetNumber}
                onChange={setStreetNumber}
                placeholder="e.g. Street 40"
              />
            </div>
          </div>
        </div>

        {/* ── 2. Building Purpose, Floors & Apartments ── */}
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionTitleGroup}>
              <Layers size={16} style={{ color: 'var(--color-gold, #cea26e)' }} />
              <span className={styles.sectionTitle}>
                {isAr ? '2. الاستخدام والطوابق وتوليد الشقق' : '2. Usage, Floors & Apartments Generator'}
              </span>
            </div>
          </div>

          <div className={`${styles.row} ${styles.row3}`}>
            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'الاستخدام / الغرض' : 'Usage / Purpose'}</label>
              <Select
                value={usage}
                onChange={setUsage}
                options={usageOptions}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'عدد الطوابق' : 'Number of Floors'}</label>
              <Input
                type="number"
                value={floors}
                onChange={setFloors}
                placeholder="4"
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'إجمالي عدد الوحدات' : 'Number of Units'}</label>
              <Input
                type="number"
                value={totalUnits}
                onChange={setTotalUnits}
                placeholder="8"
              />
            </div>
          </div>

          {/* Apartment Numbers & Auto Generator */}
          <div className={styles.field}>
            <div className={styles.label}>
              <span>
                {isAr
                  ? `أرقام الشقق والوحدات (تم احتساب ${parsedUnits.length} وحدة) *`
                  : `Apartment Numbers (${parsedUnits.length} units detected) *`}
              </span>
              <button
                type="button"
                className={styles.genBadge}
                onClick={handleGenerateUnitNumbers}
                title="Auto generate numbers based on units & floors"
              >
                <Sparkles size={12} />
                {isAr ? '⚡ توليد أرقام الشقق تلقائياً' : '⚡ Auto-Generate Numbers'}
              </button>
            </div>
            <textarea
              value={apartmentNumbers}
              onChange={(e) => setApartmentNumbers(e.target.value)}
              className={styles.textarea}
              placeholder="101, 102, 201, 202, 301, 302, 401, 402"
            />
            {errors.apartmentNumbers && <span className={styles.error}>{errors.apartmentNumbers}</span>}
          </div>
        </div>

        {/* ── 3. Rental Defaults & Owner Assignment ── */}
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionTitleGroup}>
              <DollarSign size={16} style={{ color: 'var(--color-gold, #cea26e)' }} />
              <span className={styles.sectionTitle}>
                {isAr ? '3. مواصفات وقيمة إيجار الوحدات والمالك' : '3. Rental Unit Defaults & Owner'}
              </span>
            </div>
          </div>

          <div className={`${styles.row} ${styles.row2}`}>
            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'نوع الوحدات العقارية' : 'Property Unit Type'}</label>
              <Select
                value={type}
                onChange={(val) => setType(val as PropertyType)}
                options={propertyTypes}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'نوع المعاملة' : 'Listing Type'}</label>
              <Select
                value={listingType}
                onChange={(val) => setListingType(val as ListingType)}
                options={listingTypes}
              />
            </div>
          </div>

          <div className={`${styles.row} ${styles.row4}`}>
            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'الإيجار الشهري (ر.ع) *' : 'Monthly Rent (OMR) *'}</label>
              <Input
                type="number"
                value={basePrice}
                onChange={setBasePrice}
                placeholder="350"
                error={errors.basePrice}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'المساحة (م²) *' : 'Area (m²) *'}</label>
              <Input
                type="number"
                value={areaSqm}
                onChange={setAreaSqm}
                placeholder="120"
                error={errors.areaSqm}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'غرف النوم' : 'Bedrooms'}</label>
              <Input
                type="number"
                value={bedrooms}
                onChange={setBedrooms}
                placeholder="2"
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>{isAr ? 'دورات المياه' : 'Bathrooms'}</label>
              <Input
                type="number"
                value={bathrooms}
                onChange={setBathrooms}
                placeholder="2"
              />
            </div>
          </div>

          {/* Owner Assignment */}
          <div className={styles.field}>
            <label className={styles.label}>{isAr ? 'تعيين مالك المبنى' : 'Building Owner Assignment'}</label>
            <SearchableDropdown
              options={ownerOptions}
              value={ownerId}
              onChange={setOwnerId}
              onCreate={handleCreateOwner}
              createLabel={isAr ? 'إنشاء مالك جديد' : 'Create New Owner'}
              placeholder={isAr ? 'اختر المالك أو اكتب لإنشاء مالك جديد...' : 'Select owner or type to create new...'}
            />
          </div>
        </div>

        {/* Footer Actions */}
        <div className={styles.footer}>
          <Button variant="ghost" type="button" onClick={onClose} disabled={loading}>
            {isAr ? 'إلغاء' : 'Cancel'}
          </Button>
          <Button type="submit" loading={loading}>
            <Building2 size={16} />
            {isAr
              ? `تسجيل المبنى وإنشاء ${parsedUnits.length || 0} شقة للإيجار`
              : `Register Building & Create ${parsedUnits.length || 0} Rental Units`}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
