'use client';

import { Printer, Edit, Trash2, KeyRound, Building, CheckCircle2, FileEdit, Mail } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { formatCurrency, formatDate } from '@/lib/formatters';
import type { RentalContract, SaleContract } from '@/types';
import styles from './ContractTableView.module.css';

interface ContractTableViewProps {
  contracts: (RentalContract | SaleContract)[];
  onPrint: (contract: RentalContract | SaleContract) => void;
  onEmail: (contract: RentalContract | SaleContract) => void;
  onEdit: (contract: RentalContract | SaleContract) => void;
  onDelete: (contract: RentalContract | SaleContract) => void;
}

export function ContractTableView({
  contracts,
  onPrint,
  onEmail,
  onEdit,
  onDelete,
}: ContractTableViewProps) {
  const { lang } = useLanguage();
  const isAr = lang === 'ar';

  return (
    <div className={styles.tableWrapper}>
      <div className={styles.tableScroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th className={styles.th}>{isAr ? 'رقم العقد' : 'Contract #'}</th>
              <th className={styles.th}>{isAr ? 'النوع' : 'Type'}</th>
              <th className={styles.th}>{isAr ? 'الحالة' : 'Status'}</th>
              <th className={styles.th}>{isAr ? 'الطرف الثاني (المستأجر / المشتري)' : 'Second Party (Tenant / Buyer)'}</th>
              <th className={styles.th}>{isAr ? 'العقار / الموقع' : 'Property / Location'}</th>
              <th className={styles.th}>{isAr ? 'القيمة / الإيجار' : 'Value / Rent'}</th>
              <th className={styles.th}>{isAr ? 'التاريخ' : 'Date'}</th>
              <th className={styles.th} style={{ textAlign: isAr ? 'left' : 'right' }}>{isAr ? 'الإجراءات' : 'Actions'}</th>
            </tr>
          </thead>
          <tbody>
            {contracts.map((c) => {
              const isRental = 'monthlyRent' in c || (c.contractNumber || '').startsWith('RNT');
              const rental = isRental ? (c as RentalContract) : null;
              const sale = !isRental ? (c as SaleContract) : null;

              return (
                <tr key={`${c.contractNumber}-${c.id}`} className={styles.tr}>
                  <td className={styles.td}>
                    <div className={styles.contractCode}>
                      {isRental ? <KeyRound size={14} style={{ color: 'var(--color-success)' }} /> : <Building size={14} style={{ color: 'var(--color-info)' }} />}
                      <span>{c.contractNumber}</span>
                    </div>
                  </td>

                  <td className={styles.td}>
                    <span
                      className={`${styles.typeBadge} ${
                        isRental ? styles.typeRental : styles.typeSale
                      }`}
                    >
                      {isRental
                        ? (isAr ? 'إيجار' : 'Rental')
                        : sale?.saleContractSubtype === 'apartment'
                        ? (isAr ? 'بيع شقة' : 'Apartment')
                        : sale?.saleContractSubtype === 'commercial_shop'
                        ? (isAr ? 'بيع محل' : 'Shop')
                        : sale?.saleContractSubtype === 'residential_commercial_building'
                        ? (isAr ? 'بيع مبنى' : 'Building')
                        : (isAr ? 'بيع منزل' : 'House')}
                    </span>
                  </td>

                  <td className={styles.td}>
                    <span
                      className={`${styles.statusBadge} ${
                        c.status === 'signed' ? styles.statusSigned : styles.statusDraft
                      }`}
                    >
                      {c.status === 'signed' ? <CheckCircle2 size={12} /> : <FileEdit size={12} />}
                      {c.status === 'signed' ? (isAr ? 'موقع' : 'signed') : (isAr ? 'مسودة' : 'draft')}
                    </span>
                  </td>

                  <td className={styles.td}>
                    <div>
                      <div style={{ fontWeight: 600 }}>{isRental ? rental?.tenantName : sale?.buyerName}</div>
                      <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                        {isRental ? rental?.tenantPhone : sale?.buyerPhone || '—'}
                      </div>
                    </div>
                  </td>

                  <td className={styles.td}>
                    <div style={{ fontSize: 12 }}>
                      {isRental
                        ? rental?.propertyBuildingName || rental?.propertyLocation || '—'
                        : `${sale?.propertyWilaya || ''} ${sale?.propertyPhase ? `(${sale.propertyPhase})` : ''}`}
                    </div>
                  </td>

                  <td className={styles.td}>
                    <span style={{ fontWeight: 700, color: isRental ? 'var(--color-success)' : 'var(--color-info)' }}>
                      {isRental
                        ? `${formatCurrency(rental?.monthlyRent || 0)}${isAr ? '/شهر' : '/mo'}`
                        : formatCurrency(sale?.totalPrice || 0)}
                    </span>
                  </td>

                  <td className={styles.td}>
                    <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                      {formatDate(c.createdAt)}
                    </div>
                  </td>

                  <td className={styles.td} style={{ textAlign: isAr ? 'left' : 'right' }}>
                    <div className={styles.actions} style={{ justifyContent: isAr ? 'flex-start' : 'flex-end' }}>
                      <button
                        type="button"
                        className={styles.actionBtn}
                        onClick={() => onPrint(c)}
                        title={isAr ? 'عرض وطباعة العقد' : 'View & Print Contract'}
                      >
                        <Printer size={15} />
                      </button>

                      <button
                        type="button"
                        className={styles.actionBtn}
                        onClick={() => onEmail(c)}
                        title={isAr ? 'إرسال العقد بالبريد الإلكتروني' : 'Send Contract by Email'}
                        style={{ color: 'var(--color-gold, #cea26e)' }}
                      >
                        <Mail size={15} />
                      </button>

                      <button
                        type="button"
                        className={styles.actionBtn}
                        onClick={() => onEdit(c)}
                        title={isAr ? 'تعديل العقد' : 'Edit Contract'}
                      >
                        <Edit size={15} />
                      </button>

                      <button
                        type="button"
                        className={`${styles.actionBtn} ${styles.actionBtnDelete}`}
                        onClick={() => onDelete(c)}
                        title={isAr ? 'حذف العقد' : 'Delete Contract'}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
