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
