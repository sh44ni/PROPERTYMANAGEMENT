// ─── Domain Types ───────────────────────────────────────────────────────────

export interface User {
  id: number;
  email: string;
  name: string;
  role?: string;
  isDemo?: boolean;
  isActive: boolean;
  createdAt: string;
}

export interface City {
  id: number;
  name: string;
  areaCount?: number;
}

export interface Area {
  id: number;
  name: string;
  cityId: number;
  cityName?: string;
}

export interface Owner {
  id: number;
  code: string;
  fullName: string;
  phone: string;
  email?: string;
  idType1?: string;
  idNumber1?: string;
  idFront1?: string;
  idBack1?: string;
  idType2?: string;
  idNumber2?: string;
  idFront2?: string;
  idBack2?: string;
  address?: string;
  nationality?: string;
  nationalityCustom?: string;
  createdAt: string;
  updatedAt: string;
  // Joined:
  propertyCount?: number;
}

export type StakeholderCategory = 'lead' | 'paid_tenant' | 'unpaid_tenant' | 'overdue_tenant' | 'buyer' | 'seller';

export interface CustomerPurchasedContract {
  id: number;
  contractNumber: string;
  saleContractSubtype?: string;
  totalPrice?: number;
  propertyWilaya?: string;
  propertyLocation?: string;
  propertyLandNumber?: string;
  status?: string;
  createdAt?: string;
}

export interface CustomerSoldContract {
  id: number;
  contractNumber: string;
  saleContractSubtype?: string;
  totalPrice?: number;
  propertyWilaya?: string;
  buyerName?: string;
  status?: string;
  createdAt?: string;
}

export interface Customer {
  id: number;
  code: string;
  fullName: string;
  phone: string;
  email?: string;
  idType1?: string;
  idNumber1?: string;
  idFront1?: string;
  idBack1?: string;
  idType2?: string;
  idNumber2?: string;
  idFront2?: string;
  idBack2?: string;
  address?: string;
  nationality?: string;
  nationalityCustom?: string;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
  // Dynamic Stakeholder Status:
  stakeholderCategory?: StakeholderCategory;
  activeRentalsCount?: number;
  activePropertyName?: string;
  activeUnitNumber?: string;
  monthlyRent?: number;
  paidUntil?: string;
  daysOverdue?: number;
  totalPaidVolume?: number;
  // Real Estate Purchase & Sale:
  purchasedPropertiesCount?: number;
  soldPropertiesCount?: number;
  totalPurchasedValue?: number;
  totalSoldValue?: number;
  customerRoles?: string[];
  purchasedContracts?: CustomerPurchasedContract[];
  soldContracts?: CustomerSoldContract[];
  // Joined:
  rentalCount?: number;
  transactionCount?: number;
}

export type PropertyType = 'Villa' | 'Apartment' | 'Shop' | 'Office' | 'Land';
export type ListingType = 'Rent' | 'Sale';
export type PropertyStatus = 'Available' | 'Rented' | 'Sold';

export interface Property {
  id: number;
  code: string;
  name: string;
  type: PropertyType;
  listingType: ListingType;
  status: PropertyStatus;
  price: number;
  areaSqm: number;
  bedrooms?: number;
  bathrooms?: number;
  balconies?: number;
  floor?: number;
  electricityMeter?: string;
  maintenance?: string;
  areaId?: number;
  unitNumber?: string;
  location?: string;
  projectId?: number;
  ownerId?: number;
  images: string[];
  createdAt: string;
  updatedAt: string;
  // Joined:
  activeRental?: Rental;
  areaName?: string;
  projectName?: string;
  ownerName?: string;
}

export type RentalStatus = 'active' | 'paid' | 'pending' | 'overdue' | 'payment_completed' | 'completed' | 'terminated';

export interface Rental {
  id: number;
  code: string;
  propertyId: number;
  customerId: number;
  monthlyRent: number;
  deposit?: number;
  depositAmount?: number;
  leaseStart: string;
  leaseEnd: string;
  paymentDueDay?: number;
  paidUntil?: string;
  status: RentalStatus;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
  // Joined:
  propertyName?: string;
  propertyCode?: string;
  propertyType?: PropertyType;
  unitNumber?: string;
  customerName?: string;
  customerCode?: string;
  customerPhone?: string;
  customerEmail?: string;
  propertyImage?: string;
}

export type TransactionCategory = 'income' | 'expense' | 'owner_payout';
export type PaymentMethod = 'cash' | 'card' | 'bank_transfer' | 'cheque' | 'Cash' | 'Card' | 'Bank Transfer' | 'Cheque';

export interface MiscItem {
  label: string;
  amount: number;
}

export interface Transaction {
  id: number;
  transactionNo: string;
  code?: string;
  category: string;
  type: string;
  amount: number;
  paidBy?: string;
  customerId?: number;
  propertyId?: number;
  rentalId?: number;
  ownerId?: number;
  projectId?: number;
  paymentMethod: string;
  reference?: string;
  description?: string;
  receiptImage?: string;
  miscItems?: MiscItem[];
  commissionRate?: number;
  commissionAmount?: number;
  netAmount?: number;
  hasTaxInvoice?: boolean;
  taxInvoiceNo?: string;
  taxRate?: number;
  vatAmount?: number;
  netBeforeTax?: number;
  netAfterTax?: number;
  ownerTaxNo?: string;
  tenantTaxNo?: string;
  status: 'active' | 'cancelled';
  isCancelled?: boolean;
  cancelledAt?: string;
  cancelReason?: string;
  date: string;
  createdAt?: string;
  updatedAt?: string;
  // Joined:
  customerName?: string;
  propertyName?: string;
  unitNumber?: string;
  ownerName?: string;
  projectName?: string;
  taxInvoice?: TaxInvoice;
}

export interface TaxInvoice {
  id: number;
  transactionId?: number;
  taxInvoiceNo?: string;
  paymentMethod?: string;
  ownerTaxNumber?: string;
  tenantTaxNumber?: string;
  baseAmount?: number;
  discount?: number;
  netBeforeTax?: number;
  taxRate?: number;
  vatAmount?: number;
  netAfterTax?: number;
  createdAt?: string;
  updatedAt?: string;
}

export type ProjectStatus = 'Planning' | 'In Progress' | 'Completed';

export interface ProjectProgressUpdate {
  id: number;
  projectId: number;
  percent: number;
  comment?: string;
  images?: string[];
  createdAt: string;
}

export interface ProjectDocument {
  id: number;
  projectId: number;
  name: string;
  docType: string;
  filePath: string;
  fileSize?: number;
  mimeType?: string;
  createdAt: string;
}

export interface Project {
  id: number;
  code: string;
  name: string;
  description?: string;
  coverImage?: string;
  status: ProjectStatus;
  progressPercent: number;
  startDate?: string;
  endDate?: string;
  totalUnits?: number;
  budget?: number;
  ownerId?: number;
  propertyNo?: string;
  buildingName?: string;
  propertyType?: string;
  mobile?: string;
  district?: string;
  floors?: number;
  facadeLength?: number;
  transactionType?: string;
  propertyArea?: number;
  cityLocation?: string;
  laneNumber?: string;
  block?: string;
  complexNumber?: string;
  streetNumber?: string;
  usage?: string;
  createdAt: string;
  updatedAt: string;
  // Joined:
  ownerName?: string;
  propertyCount?: number;
  progressUpdates?: ProjectProgressUpdate[];
  documents?: ProjectDocument[];
}

export type ContractStatus = 'Draft' | 'Signed' | 'Terminated' | 'draft' | 'signed' | 'terminated' | 'completed';
export type ContractFrequency = 'Monthly' | 'Quarterly' | 'Yearly' | 'monthly' | 'quarterly' | 'yearly';
export type ContractTiming = 'Advance' | 'Deferred' | 'advance' | 'deferred';

export interface RentalContract {
  id: number;
  contractNumber: string;
  code?: string;
  contractType?: 'rental';
  status: string;
  // Landlord
  landlordName: string;
  landlordCR?: string;
  landlordPOBox?: string;
  landlordPostalCode?: string;
  landlordAddress?: string;
  landlordPhone?: string;
  landlordCivilId?: string;
  // Tenant
  tenantId?: number;
  tenantName: string;
  tenantIdPassport: string;
  tenantLabourCard?: string;
  tenantPhone: string;
  tenantEmail?: string;
  tenantSponsor?: string;
  tenantCR?: string;
  tenantAddress?: string;
  // Property
  propertyId?: number;
  propertyLandNumber?: string;
  propertyArea?: string;
  propertyBuiltUpArea?: string;
  propertyDistrictNumber?: string;
  propertyStreetNumber?: string;
  propertyLocation?: string;
  propertyMapNumber?: string;
  propertyBuildingName?: string;
  propertyApartmentNumber?: string;
  propertyFloorNumber?: string;
  // Terms
  validFrom: string;
  validTo: string;
  agreementPeriod?: string;
  agreementPeriodUnit?: string;
  monthlyRent: number;
  paymentFrequency: string;
  paymentTiming?: string;
  paymentMonths?: number;
  notes?: string;
  // Signatures
  landlordSignature?: string;
  landlordSignDate?: string;
  tenantSignature?: string;
  tenantSignDate?: string;
  createdAt: string;
  updatedAt?: string;
}

export type SaleContractSubType =
  | 'Residential House'
  | 'Apartment'
  | 'Commercial Shop'
  | 'Residential-Commercial Building'
  | 'residential_house'
  | 'apartment'
  | 'commercial_shop'
  | 'residential_commercial_building';

export interface SaleContractInstallment {
  id?: number;
  label?: string;
  amount: number;
  amountWords?: string;
  dueDate?: string;
  order: number;
}

export interface SaleContractAttachment {
  id: number;
  contractId?: number;
  name: string;
  filePath: string;
  mimeType?: string;
  fileSize?: number;
  uploadedAt?: string;
}

export interface SaleContract {
  id: number;
  contractNumber: string;
  code?: string;
  contractType?: 'sale';
  saleContractSubtype?: string;
  subType?: string;
  status: string;
  projectId?: number;
  projectName?: string;
  sellerId?: number;
  sellerName: string;
  sellerNationalId?: string;
  sellerCR?: string;
  sellerNationality?: string;
  sellerAddress?: string;
  sellerPhone?: string;
  buyerId?: number;
  buyerName: string;
  buyerNationalId?: string;
  buyerCR?: string;
  buyerNationality?: string;
  buyerAddress?: string;
  buyerPhone?: string;
  buyerEmail?: string;
  propertyWilaya: string;
  propertyGovernorate?: string;
  propertyPhase?: string;
  propertyLandNumber?: string;
  propertyArea?: string;
  propertyBuiltUpArea?: string;
  propertyDistrictNumber?: string;
  propertyStreetNumber?: string;
  propertyLocation?: string;
  propertyMapNumber?: string;
  totalPrice: number;
  totalPriceWords?: string;
  depositAmount?: number;
  depositAmountWords?: string;
  depositDate?: string;
  remainingAmount?: number;
  remainingAmountWords?: string;
  remainingDueDate?: string;
  finalPaymentAmount?: number;
  finalPaymentWords?: string;
  constructionStartDate?: string;
  constructionEndDate?: string;
  contractNotes?: string;
  notes?: string;
  sellerSignature?: string;
  buyerSignature?: string;
  installments?: SaleContractInstallment[];
  attachments?: SaleContractAttachment[];
  createdAt: string;
  updatedAt?: string;
}

export type DocumentCategory =
  | 'Legal'
  | 'Rental Agreement'
  | 'Sale Contract'
  | 'Invoice'
  | 'Receipt'
  | 'ID Document'
  | 'Property Deed'
  | 'Insurance'
  | 'Tax'
  | 'Correspondence'
  | 'Other';

export interface Document {
  id: number;
  name: string;
  filePath: string;
  category: DocumentCategory | string;
  docType?: string;
  projectId?: number;
  projectName?: string;
  fileSize?: number;
  mimeType?: string;
  uploadedBy?: number;
  createdAt: string;
  updatedAt?: string;
}

export interface DashboardStats {
  totalProperties: number;
  occupancyRate: number;
  totalExpensesThisMonth: number;
  cashFlowThisMonth: number;
  propertiesTrend?: number;
  occupancyTrend?: number;
  expensesTrend?: number;
  cashFlowTrend?: number;
}

export interface RentCollectionSummary {
  totalRentals: number;
  collectedCount: number;
  pendingCount: number;
  overdueCount: number;
  collectedAmount: number;
  pendingAmount: number;
  overdueAmount: number;
  totalAmount: number;
}

export interface RevenueDataPoint {
  month: string;
  revenue: number;
  expenses: number;
}
