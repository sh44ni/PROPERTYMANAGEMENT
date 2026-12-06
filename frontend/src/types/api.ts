// ─── API Response Types ──────────────────────────────────────────────────────

export interface ApiResponse<T> {
  data: T;
  message?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ApiError {
  detail: string;
  status?: number;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  user: {
    id: number;
    email: string;
    name: string;
  };
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  token: string;
  password: string;
  confirmPassword: string;
}

export interface PropertyFilters {
  search?: string;
  type?: string;
  status?: string;
  listingType?: string;
  areaId?: number;
  projectId?: number;
}

export interface RentalFilters {
  search?: string;
  status?: string;
}

export interface TransactionFilters {
  search?: string;
  type?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
}

export interface StatementFilters {
  startDate?: string;
  endDate?: string;
}

export interface UploadResponse {
  url: string;
  filename: string;
  size: number;
}

export interface LedgerOverview {
  totalIncome: number;
  totalExpenses: number;
  totalPayouts: number;
  netBalance: number;
  counts: { all: number; income: number; expense: number; payout: number; invoices: number; cancelled: number };
}

export interface LedgerPage {
  items: import('./index').Transaction[];
  total: number;
  overview: LedgerOverview;
}

export interface DirectoryPage<T, Overview> {
  items: T[];
  total: number;
  overview: Overview;
}

export interface CustomerCounts {
  all: number; buyers: number; sellers: number; paid: number; unpaid: number; overdue: number; lead: number;
}

export interface PropertyCounts {
  all: number; available: number; rented: number; sold: number; rentPotential: number;
  rentalUnits: number; apartments: number; villas: number; shops: number;
}
