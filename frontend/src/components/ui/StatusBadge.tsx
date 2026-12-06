'use client';

import {
  CheckCircle,
  Clock,
  AlertCircle,
  Home,
  Tag,
  Activity,
  FileEdit,
  FileCheck,
  FileX,
  Calendar,
  Hammer,
  CheckCheck,
  Circle,
  ShoppingBag,
  Store,
  UserCheck,
} from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import styles from './StatusBadge.module.css';

type Status =
  | 'Available' | 'Rented' | 'Sold'
  | 'paid' | 'pending' | 'overdue' | 'active' | 'payment_completed' | 'completed' | 'terminated'
  | 'Draft' | 'Signed' | 'Terminated'
  | 'Planning' | 'In Progress' | 'Completed'
  | 'buyer' | 'seller' | 'tenant' | 'lead';

interface StatusBadgeProps {
  status: Status | string;
  size?: 'sm' | 'md';
}

interface StatusConfig {
  labelEn: string;
  labelAr: string;
  variant: string;
  icon: React.ElementType;
  dot?: boolean;
}

const STATUS_MAP: Record<string, StatusConfig> = {
  Available:          { labelEn: 'Available',          labelAr: 'متاح',            variant: 'success', icon: Circle },
  available:          { labelEn: 'Available',          labelAr: 'متاح',            variant: 'success', icon: Circle },
  Rented:             { labelEn: 'Rented',             labelAr: 'مؤجر',            variant: 'info',    icon: Home },
  rented:             { labelEn: 'Rented',             labelAr: 'مؤجر',            variant: 'info',    icon: Home },
  Sold:               { labelEn: 'Sold',               labelAr: 'مباع',            variant: 'gold',    icon: Tag },
  sold:               { labelEn: 'Sold',               labelAr: 'مباع',            variant: 'gold',    icon: Tag },
  paid:               { labelEn: 'Paid',               labelAr: 'مدفوع',           variant: 'success', icon: CheckCircle },
  payment_completed:  { labelEn: 'Payment Completed',  labelAr: 'مكتمل السداد',     variant: 'success', icon: CheckCheck },
  'Payment Completed':{ labelEn: 'Payment Completed',  labelAr: 'مكتمل السداد',     variant: 'success', icon: CheckCheck },
  completed:          { labelEn: 'Completed',          labelAr: 'مكتمل',           variant: 'success', icon: CheckCheck },
  pending:            { labelEn: 'Pending',            labelAr: 'معلق',            variant: 'warning', icon: Clock },
  overdue:            { labelEn: 'Overdue',            labelAr: 'متأخر',           variant: 'danger',  icon: AlertCircle, dot: true },
  active:             { labelEn: 'Active',             labelAr: 'نشط',             variant: 'success', icon: Activity },
  Draft:              { labelEn: 'Draft',              labelAr: 'مسودة',           variant: 'warning', icon: FileEdit },
  draft:              { labelEn: 'Draft',              labelAr: 'مسودة',           variant: 'warning', icon: FileEdit },
  Signed:             { labelEn: 'Signed',             labelAr: 'موقع',            variant: 'success', icon: FileCheck },
  signed:             { labelEn: 'Signed',             labelAr: 'موقع',            variant: 'success', icon: FileCheck },
  Terminated:         { labelEn: 'Terminated',         labelAr: 'ملغي',            variant: 'danger',  icon: FileX },
  terminated:         { labelEn: 'Terminated',         labelAr: 'ملغي',            variant: 'danger',  icon: FileX },
  Planning:           { labelEn: 'Planning',           labelAr: 'تخطيط',           variant: 'info',    icon: Calendar },
  'In Progress':      { labelEn: 'In Progress',        labelAr: 'قيد التنفيذ',      variant: 'gold',    icon: Hammer },
  Completed:          { labelEn: 'Completed',          labelAr: 'مكتمل',           variant: 'success', icon: CheckCheck },
  buyer:              { labelEn: 'Buyer',              labelAr: 'مشتري عقار',      variant: 'gold',    icon: ShoppingBag },
  seller:             { labelEn: 'Seller',             labelAr: 'بائع عقار',       variant: 'info',    icon: Store },
  tenant:             { labelEn: 'Tenant',             labelAr: 'مستأجر',          variant: 'success', icon: UserCheck },
  lead:               { labelEn: 'Lead',               labelAr: 'عميل محتمل',      variant: 'neutral', icon: Circle },
};

export function StatusBadge({ status, size = 'md' }: StatusBadgeProps) {
  const { lang } = useLanguage();
  const isAr = lang === 'ar';

  const config = STATUS_MAP[status] ?? {
    labelEn: status,
    labelAr: status,
    variant: 'neutral',
    icon: Circle,
  };
  const Icon = config.icon;
  const label = isAr ? config.labelAr : config.labelEn;

  return (
    <span
      className={[
        styles.badge,
        styles[`badge-${config.variant}`],
        styles[`badge-${size}`],
      ].join(' ')}
    >
      <Icon size={size === 'sm' ? 10 : 12} />
      {label}
      {config.dot && <span className={`${styles.dot} animate-blink`} />}
    </span>
  );
}
