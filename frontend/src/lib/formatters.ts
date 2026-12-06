// ─── Currency Formatter ──────────────────────────────────────────────────────

export function formatCurrency(amount: number | undefined | null): string {
  if (amount === undefined || amount === null) return 'OMR 0';
  return `OMR ${new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  }).format(amount)}`;
}

// ─── Date Formatter ──────────────────────────────────────────────────────────

const EN_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const AR_MONTHS = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
];

export function formatDate(
  dateStr: string | undefined | null,
  lang: 'en' | 'ar' = 'en'
): string {
  if (!dateStr) return '—';
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return '—';

  const day = date.getDate();
  const month = lang === 'ar' ? AR_MONTHS[date.getMonth()] : EN_MONTHS[date.getMonth()];
  const year = date.getFullYear();

  return `${day} ${month} ${year}`;
}

export function formatDateInput(dateStr: string | undefined | null): string {
  if (!dateStr) return '';
  return dateStr.split('T')[0];
}

// ─── Number Formatters ───────────────────────────────────────────────────────

export function formatNumber(n: number | undefined | null, decimals = 0): string {
  if (n === undefined || n === null) return '0';
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(n);
}

export function formatPercent(n: number | undefined | null): string {
  if (n === undefined || n === null) return '0%';
  return `${Math.round(n)}%`;
}

export function formatFileSize(bytes: number | undefined | null): string {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// ─── Status Label ────────────────────────────────────────────────────────────

export function formatStatus(status: string): string {
  const map: Record<string, string> = {
    available: 'Available',
    rented: 'Rented',
    sold: 'Sold',
    active: 'Active',
    paid: 'Paid',
    pending: 'Pending',
    overdue: 'Overdue',
    draft: 'Draft',
    signed: 'Signed',
    terminated: 'Terminated',
    planning: 'Planning',
    'in progress': 'In Progress',
    completed: 'Completed',
  };
  return map[status?.toLowerCase()] ?? status;
}

// ─── Relative Time ───────────────────────────────────────────────────────────

export function formatRelativeTime(dateStr: string | undefined | null): string {
  if (!dateStr) return '—';
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 30) return `${diffDays}d ago`;
  if (diffDays < 365) return `${Math.floor(diffDays / 30)}mo ago`;
  return `${Math.floor(diffDays / 365)}y ago`;
}

// ─── Days Left / Overdue ─────────────────────────────────────────────────────

export function getDaysLeft(dateStr: string | undefined | null): number {
  if (!dateStr) return 0;
  const target = new Date(dateStr);
  const now = new Date();
  const diffMs = target.getTime() - now.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}
