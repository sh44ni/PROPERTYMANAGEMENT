// ─── Class Name Utility ──────────────────────────────────────────────────────

export function cn(...classes: (string | undefined | null | false)[]): string {
  return classes.filter(Boolean).join(' ');
}

// ─── Truncate Text ───────────────────────────────────────────────────────────

export function truncate(str: string, maxLength: number): string {
  if (str.length <= maxLength) return str;
  return str.slice(0, maxLength) + '…';
}

// ─── Get Initials ────────────────────────────────────────────────────────────

export function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0].toUpperCase())
    .join('');
}

// ─── Clamp Number ────────────────────────────────────────────────────────────

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

// ─── Generate ID ─────────────────────────────────────────────────────────────

export function generateId(): string {
  return Math.random().toString(36).slice(2, 9);
}

// ─── Sleep ───────────────────────────────────────────────────────────────────

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ─── Is Valid URL ─────────────────────────────────────────────────────────────

export function isImageUrl(url: string): boolean {
  return /\.(jpg|jpeg|png|gif|webp|svg|heic)$/i.test(url);
}

// ─── Get File Extension ───────────────────────────────────────────────────────

export function getFileExtension(filename: string): string {
  return filename.split('.').pop()?.toLowerCase() ?? '';
}

// ─── File Type Color ─────────────────────────────────────────────────────────

export function getFileTypeColor(mimeType: string | undefined, filename: string): string {
  const ext = getFileExtension(filename);
  const type = mimeType ?? '';

  if (type.includes('pdf') || ext === 'pdf') return '#ef4444';
  if (type.includes('image') || ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext))
    return '#3b82f6';
  if (
    type.includes('spreadsheet') ||
    type.includes('excel') ||
    ['xls', 'xlsx'].includes(ext)
  )
    return '#22c55e';
  if (type.includes('word') || ['doc', 'docx'].includes(ext)) return '#3b82f6';
  return '#a0a0a0';
}

// ─── Pluralize ───────────────────────────────────────────────────────────────

export function pluralize(count: number, singular: string, plural?: string): string {
  return count === 1 ? singular : (plural ?? `${singular}s`);
}

// ─── Build API URL Image ──────────────────────────────────────────────────────

const STORAGE_PREFIXES = [
  'owners/',
  'projects/',
  'contracts/',
  'documents/',
  'general/',
  'properties/',
  'customers/',
  'transactions/',
];

export function buildImageUrl(path: string | undefined | null): string {
  if (!path) return '';
  const trimmed = path.trim();
  if (!trimmed) return '';
  if (process.env.NEXT_PUBLIC_TELAL_SERVERLESS === 'true') {
    const legacy = /^https?:\/\/(?:v2\.)?telalalbidaya\.cloud\/(?:uploads\/|api\/v1\/storage\/)([^?#]+)/i.exec(trimmed);
    if (legacy) return '/api/v1/storage/' + legacy[1];
  }

  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('/api/')
  ) {
    return trimmed;
  }

  const normalized = trimmed.replace(/\\/g, '/');

  if (normalized.startsWith('/uploads/')) {
    return `/api/v1/storage/${normalized.slice('/uploads/'.length)}`;
  }
  if (normalized.startsWith('uploads/')) {
    return `/api/v1/storage/${normalized.slice('uploads/'.length)}`;
  }
  const uploadsIdx = normalized.indexOf('/uploads/');
  if (uploadsIdx !== -1) {
    return `/api/v1/storage/${normalized.slice(uploadsIdx + '/uploads/'.length)}`;
  }

  const cleanNoLeading = normalized.replace(/^\/+/, '');
  if (STORAGE_PREFIXES.some((prefix) => cleanNoLeading.startsWith(prefix))) {
    return `/api/v1/storage/${cleanNoLeading}`;
  }

  return normalized.startsWith('/') ? normalized : `/${normalized}`;
}
