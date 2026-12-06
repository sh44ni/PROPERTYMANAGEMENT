'use client';

import { useState } from 'react';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { DatePicker } from '@/components/ui/DatePicker';
import { SearchableDropdown, type DropdownOption } from '@/components/ui/SearchableDropdown';
import { validateAmount, validatePositiveAmount } from '@/lib/validators';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/useToast';
import { api } from '@/lib/apiFetch';
import type { Rental, Property, Customer } from '@/types';
import styles from './RentalDialog.module.css';

interface RentalDialogProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  rental?: Rental | null;
  properties: Property[];
  customers: Customer[];
}

function getDefaultDates(): { start: string; end: string } {
  const now = new Date();
  const nextYear = new Date(now.getFullYear() + 1, now.getMonth(), now.getDate());
  return {
    start: now.toISOString().split('T')[0],
    end: nextYear.toISOString().split('T')[0],
  };
}

export function RentalDialog(props: RentalDialogProps) {
  if (!props.open) return null;
  return <RentalDialogContent key={props.rental?.id ?? 'new'} {...props} />;
}

function RentalDialogContent({
  open,
  onClose,
  onSaved,
  rental,
  properties,
  customers,
}: RentalDialogProps) {
  const { toast } = useToast();
  const { lang } = useLanguage();
  const isAr = lang === 'ar';

  const [extraProperties, setExtraProperties] = useState<Property[]>([]);
  const [extraCustomers, setExtraCustomers] = useState<Customer[]>([]);
  const propertyList = [
    ...properties,
    ...extraProperties.filter((e) => !properties.some((p) => p.id === e.id)),
  ];
  const customerList = [
    ...customers,
    ...extraCustomers.filter((e) => !customers.some((c) => c.id === e.id)),
  ];

  // Form State
  const [propertyId, setPropertyId] = useState<string | number | null>(
    rental ? String(rental.propertyId) : ''
  );
  const [customerId, setCustomerId] = useState<string | number | null>(
    rental ? String(rental.customerId) : ''
  );
  const [monthlyRent, setMonthlyRent] = useState(rental ? String(rental.monthlyRent) : '');
  const [deposit, setDeposit] = useState(rental?.deposit ? String(rental.deposit) : '');
  const [leaseStart, setLeaseStart] = useState(
    () => rental?.leaseStart || getDefaultDates().start
  );
  const [leaseEnd, setLeaseEnd] = useState(
    () => rental?.leaseEnd || getDefaultDates().end
  );
  const [paymentDueDay, setPaymentDueDay] = useState(
    rental ? String(rental.paymentDueDay || 1) : '1'
  );
  const [notes, setNotes] = useState(rental?.notes || '');
  const [firstMonthPaid, setFirstMonthPaid] = useState(Boolean(rental?.paidUntil));

  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // When a property is selected, auto-fill monthly rent from property price
  const handlePropertyChange = (val: string | number | null) => {
    setPropertyId(val);
    if (val) {
      const selectedProp = propertyList.find((p) => String(p.id) === String(val));
      if (selectedProp && selectedProp.price) {
        setMonthlyRent(String(selectedProp.price));
      }
    }
  };

  // Property options: Available properties or currently assigned property
  const propertyOptions: DropdownOption[] = propertyList
    .filter((p) => p.status === 'Available' || (rental && p.id === rental.propertyId))
    .map((p) => ({
      value: String(p.id),
      label: `${p.name}${p.unitNumber ? ` (Unit ${p.unitNumber})` : ''} - ${p.code}`,
    }));

  // Customer options
  const customerOptions: DropdownOption[] = customerList.map((c) => ({
    value: String(c.id),
    label: `${c.fullName} (${c.code})`,
  }));

  // Inline property creation
  const handleCreateProperty = async (newPropertyName: string) => {
    try {
      const res = await api.post<Property>('/properties', {
        name: newPropertyName.trim(),
        status: 'Available',
        listingType: 'Rent',
        price: monthlyRent ? Number(monthlyRent) : 350,
      });
      const newProp = ((res as { data?: Property }).data ?? res) as Property;
      setExtraProperties((prev) => [...prev, newProp]);
      setPropertyId(String(newProp.id));
      toast({
        type: 'success',
        message: `Property "${newPropertyName}" created and selected!`,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to create property';
      toast({ type: 'error', message });
    }
  };

  // Inline customer creation
  const handleCreateCustomer = async (newCustomerName: string) => {
    try {
      const res = await api.post<Customer>('/customers', {
        fullName: newCustomerName.trim(),
      });
      const newCust = ((res as { data?: Customer }).data ?? res) as Customer;
      setExtraCustomers((prev) => [...prev, newCust]);
      setCustomerId(String(newCust.id));
      toast({
        type: 'success',
        message: `Customer "${newCustomerName}" created and assigned!`,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to create customer';
      toast({ type: 'error', message });
    }
  };

  // Submit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    if (!propertyId) newErrors.propertyId = 'Please select a property';
    if (!customerId) newErrors.customerId = 'Please select a customer';

    const rentErr = validatePositiveAmount(monthlyRent, true, 'Monthly rent');
    if (rentErr) newErrors.monthlyRent = rentErr;

    const depositErr = validateAmount(deposit, false, 'Deposit', 0);
    if (depositErr) newErrors.deposit = depositErr;

    if (!leaseStart) newErrors.leaseStart = 'Lease start date is required';
    if (!leaseEnd) newErrors.leaseEnd = 'Lease end date is required';

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      const firstError = Object.values(newErrors)[0];
      toast({ type: 'error', message: firstError || 'Please check the required fields' });
      return;
    }

    setSaving(true);
    try {
      // Calculate paid_until if first month is paid
      let paidUntilValue: string | null = null;
      if (firstMonthPaid && leaseStart) {
        const start = new Date(leaseStart);
        const nextMonth = new Date(start.getFullYear(), start.getMonth() + 1, start.getDate());
        paidUntilValue = nextMonth.toISOString().split('T')[0];
      }

      const payload = {
        propertyId: Number(propertyId),
        customerId: Number(customerId),
        monthlyRent: Number(monthlyRent),
        deposit: deposit ? Number(deposit) : 0,
        leaseStart,
        leaseEnd,
        paymentDueDay: Number(paymentDueDay) || 1,
        paidUntil: paidUntilValue,
        notes: notes.trim() || null,
      };

      if (rental) {
        await api.put(`/rentals/${rental.id}`, payload);
        toast({ type: 'success', message: 'Rental agreement updated successfully' });
      } else {
        await api.post('/rentals', payload);
        toast({ type: 'success', message: 'Rental agreement created successfully' });
      }

      onSaved();
      onClose();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to save rental agreement';
      toast({ type: 'error', message });
    } finally {
      setSaving(false);
    }
  };

  const dueDayOptions = Array.from({ length: 30 }, (_, i) => ({
    value: String(i + 1),
    label: isAr ? `يوم ${i + 1}` : `Day ${i + 1}`,
  }));

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={rental ? (isAr ? 'تعديل عقد الإيجار' : 'Edit Rental Agreement') : (isAr ? 'إضافة إيجار جديد' : 'Add New Rental')}
      description={isAr ? 'إدارة عقود الإيجار' : 'Manage rental agreements'}
      size="md"
    >
      <form onSubmit={handleSubmit} className={styles.form}>
        {/* Property Selection */}
        <div className={styles.field}>
          <label className={styles.label}>{isAr ? 'الوحدة العقارية *' : 'Property *'}</label>
          <SearchableDropdown
            options={propertyOptions}
            value={propertyId}
            onChange={handlePropertyChange}
            onCreate={handleCreateProperty}
            createLabel={isAr ? 'إنشاء عقار جديد' : 'Create New Property'}
            placeholder={isAr ? 'اختر العقار...' : 'Select property...'}
            error={errors.propertyId}
          />
        </div>

        {/* Customer Selection */}
        <div className={styles.field}>
          <label className={styles.label}>{isAr ? 'العميل / المستأجر *' : 'Customer *'}</label>
          <SearchableDropdown
            options={customerOptions}
            value={customerId}
            onChange={(val) => setCustomerId(val)}
            onCreate={handleCreateCustomer}
            createLabel={isAr ? 'إنشاء عميل جديد' : 'Create New Customer'}
            placeholder={isAr ? 'اختر العميل...' : 'Select customer...'}
            error={errors.customerId}
          />
        </div>

        {/* Monthly Rent & Deposit */}
        <div className={`${styles.row} ${styles.row2}`}>
          <div className={styles.field}>
            <label className={styles.label}>{isAr ? 'الإيجار الشهري (ر.ع) *' : 'Monthly Rent (OMR) *'}</label>
            <Input
              type="number"
              value={monthlyRent}
              onChange={setMonthlyRent}
              placeholder="350"
              error={errors.monthlyRent}
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label}>{isAr ? 'مبلغ التأمين (ر.ع)' : 'Deposit (OMR)'}</label>
            <Input
              type="number"
              value={deposit}
              onChange={setDeposit}
              placeholder="700"
              error={errors.deposit}
            />
          </div>
        </div>

        {/* Lease Dates */}
        <div className={`${styles.row} ${styles.row2}`}>
          <div className={styles.field}>
            <label className={styles.label}>{isAr ? 'تاريخ بداية العقد *' : 'Lease Start *'}</label>
            <DatePicker
              value={leaseStart}
              onChange={setLeaseStart}
              placeholder={isAr ? 'اختر التاريخ' : 'mm/dd/yyyy'}
            />
            {errors.leaseStart && <span className={styles.error}>{errors.leaseStart}</span>}
          </div>

          <div className={styles.field}>
            <label className={styles.label}>{isAr ? 'تاريخ نهاية العقد *' : 'Lease End *'}</label>
            <DatePicker
              value={leaseEnd}
              onChange={setLeaseEnd}
              placeholder={isAr ? 'اختر التاريخ' : 'mm/dd/yyyy'}
            />
            {errors.leaseEnd && <span className={styles.error}>{errors.leaseEnd}</span>}
          </div>
        </div>

        {/* Due Day */}
        <div className={styles.field}>
          <label className={styles.label}>{isAr ? 'يوم استحقاق الإيجار (من كل شهر)' : 'Due Day (of month)'}</label>
          <Select
            value={paymentDueDay}
            onChange={setPaymentDueDay}
            options={dueDayOptions}
          />
        </div>

        {/* Notes */}
        <div className={styles.field}>
          <label className={styles.label}>{isAr ? 'ملاحظات' : 'Notes'}</label>
          <Input
            value={notes}
            onChange={setNotes}
            placeholder={isAr ? 'ملاحظات إضافية اختياري...' : 'Optional notes...'}
          />
        </div>

        {/* First Month Paid Checkbox */}
        <label className={styles.checkboxWrap}>
          <input
            type="checkbox"
            checked={firstMonthPaid}
            onChange={(e) => setFirstMonthPaid(e.target.checked)}
            className={styles.checkboxInput}
          />
          <span className={styles.checkboxLabel}>{isAr ? 'تم سداد الشهر الأول' : 'First Month Paid'}</span>
          <span className={styles.checkboxHint}>
            {isAr ? '(يحدد تاريخ المدفوع حتى شهر بعد تاريخ البداية)' : '(Sets Paid Until to 1 month from Lease Start)'}
          </span>
        </label>

        {/* Footer */}
        <div className={styles.footer}>
          <Button variant="ghost" type="button" onClick={onClose} disabled={saving}>
            {isAr ? 'إلغاء' : 'Cancel'}
          </Button>
          <Button type="submit" loading={saving}>
            {rental ? (isAr ? 'حفظ التعديلات' : 'Save Changes') : (isAr ? 'إنشاء الإيجار' : 'Create Rental')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
