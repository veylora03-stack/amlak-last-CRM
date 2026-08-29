// ==================== CRM Core Entity Types ====================
// TypeScript interfaces for all CRM entities used in frontend components.
// All `id` fields are `string` (cuid), BigInt → string, DateTime → string (ISO 8601)
// These types represent the shape of API responses after serialization.
// Re-exports from crm-v11.ts for convenience.

export type {
  LeadStatus, LeadSource, DealStage, ActivityType, TaskStatus, TaskPriority,
  LeadTag, LeadScoreHistory, Lead, DealStageHistory, Deal, Activity, Task,
  UserSummary, LeadSummary, DealSummary, CustomerSummary, PropertySummary, RegionSummary,
  ApiResponse, PaginatedResponse, DealStats,
  LeadFormData, DealFormData, ActivityFormData, TaskFormData,
  V11PermissionKey,
} from './crm-v11';

import type { UserSummary, CustomerSummary, PropertySummary, RegionSummary } from './crm-v11';

// ── Enum Types (matching Prisma) ──

export type UserRole = 'ADMIN' | 'MANAGER' | 'CONSULTANT' | 'VIEWER';

export type CustomerSource =
  | 'DIVAR' | 'IN_PERSON' | 'PREVIOUS_CUSTOMER' | 'DIRECT_CALL'
  | 'CUSTOMER_REFERRAL' | 'COLLEAGUE_REFERRAL' | 'SOCIAL_MEDIA' | 'WEBSITE' | 'OTHER';

export type CustomerRoleType =
  | 'LANDLORD' | 'TENANT' | 'SELLER' | 'BUYER'
  | 'BUY_REQUESTER' | 'RENT_REQUESTER' | 'OWNER' | 'REFERRER'
  // Custom (manual) roles entered by users are also allowed — stored as plain strings
  | (string & {});

export type PropertyType =
  | 'APARTMENT' | 'VILLA' | 'YARD_HOUSE' | 'SHOP' | 'COMMERCIAL'
  | 'OFFICE' | 'LAND' | 'GARDEN' | 'OLD_HOUSE' | 'OTHER'
  | 'STUDIO' | 'DUPLEX' | 'PENTHOUSE' | 'SUITE' | 'LOFT'
  | 'MANSION' | 'COTTAGE' | 'BUNGALOW' | 'TOWNHOUSE' | 'CONDOMINIUM'
  | 'PENTHOUSE_APARTMENT' | 'GARDEN_APARTMENT' | 'BASEMENT_APARTMENT'
  | 'ROOFTOP_APARTMENT' | 'TERRACED_HOUSE' | 'HALF_FLOOR' | 'FULL_FLOOR';

export type PropertyDirection = 'NORTH' | 'SOUTH' | 'EAST' | 'WEST' | 'NORTH_EAST' | 'NORTH_WEST' | 'SOUTH_EAST' | 'SOUTH_WEST';

export type ListingType = 'rental' | 'sale';

export type ContactType = 'PHONE' | 'SMS' | 'EMAIL' | 'IN_PERSON' | 'SOCIAL_MEDIA' | 'OTHER' | 'OUTBOUND_CALL' | 'INBOUND_CALL' | 'MESSENGER' | 'WHATSAPP' | 'TELEGRAM';

export type ContractStatus = 'ACTIVE' | 'NEAR_END' | 'EXPIRED' | 'EXTENDED' | 'NOT_EXTENDED' | 'DEFINITE_EVACUATION' | 'TERMINATED' | 'ARCHIVED';

export type RequirementStatus = 'NEW' | 'REVIEWED' | 'ACTIVE' | 'DEAL_DONE' | 'CANCELLED' | 'ARCHIVED';

export type RequirementType = 'RENT' | 'BUY';

export type OccupancyStatus = 'VACANT' | 'OCCUPIED_BY_OWNER' | 'OCCUPIED_BY_TENANT' | 'UNDER_RENOVATION' | 'EMPTY' | 'OWNER_OCCUPIED' | 'TENANT_OCCUPIED';

export type PaymentMethod = 'CASH' | 'CHEQUE' | 'CHECK' | 'TRANSFER' | 'BANK_TRANSFER' | 'INSTALLMENT' | 'CARD' | 'ONLINE';

export type RentalTransferType = 'MORTGAGE_AND_RENT' | 'RENT_ONLY' | 'MORTGAGE_ONLY' | 'FULL_MORTGAGE';

export type RentalFileStatus = 'AVAILABLE' | 'RENTED_BY_US' | 'RENTED_BY_OTHERS' | 'RESERVED' | 'NEGOTIATING' | 'EXPIRED' | 'OVERDUE';

export type SaleFileStatus = 'AVAILABLE' | 'SOLD' | 'RESERVED' | 'NEGOTIATING' | 'EXPIRED';

export type DeedType = 'SINGLE' | 'MULTI' | 'ORIGINAL' | 'WAITING';

export type NotificationType =
  | 'CONTRACT_NEAR_END' | 'FOLLOWUP_OVERDUE' | 'DIVAR_UNCONTACTED'
  | 'REQUEST_NEAR_DEADLINE' | 'TASK_DUE' | 'DEAL_STAGE_CHANGED' | 'LEAD_ASSIGNED' | 'OTHER';

// ── Region & Neighborhood ──

export interface Region {
  id: string;
  city: string;
  name: string;
  isActive: boolean;
  sortOrder: number;
  neighborhoods?: Neighborhood[];
  createdAt: string;
  updatedAt: string;
  [key: string]: any; // Allow flexible property access from API responses
}

export interface Neighborhood {
  id: string;
  regionId: string;
  name: string;
  subNeighborhood?: string;
  isActive: boolean;
  sortOrder: number;
  region?: RegionSummary;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
  [key: string]: any; // Allow flexible property access from API responses
}

// ── User ──

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  isActive: boolean;
  mustChangePassword: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
  [key: string]: any; // Allow flexible property access from API responses
}

// ── Customer ──

export interface DivarCustomerInfo {
  id: string;
  customerId: string;
  divarAdCode?: string;
  divarAdLink?: string;
  divarAdTitle?: string;
  divarViewDate?: string;
  entryDate?: string;
  contacted: boolean;
  smsSent: boolean;
  firstContactMethod?: string;
  cooperationOffered: boolean;
  cooperationResult?: string;
  cooperationType?: string;
  conversationResult?: string;
  nextFollowUpDate?: string;
  consultantId?: string;
  consultant?: UserSummary;
  createdAt: string;
  updatedAt: string;
  [key: string]: any; // Allow flexible property access from API responses
}

export interface InternalCustomerInfo {
  id: string;
  customerId: string;
  visitReason?: string;
  visitResult?: string;
  visitDate?: string;
  nextFollowUpDate?: string;
  consultantId?: string;
  consultant?: UserSummary;
  createdAt: string;
  updatedAt: string;
  [key: string]: any; // Allow flexible property access from API responses
}

export interface Customer {
  id: string;
  code: string;
  firstName: string;
  lastName: string;
  fullName: string;
  phonePrimary: string;
  phoneSecondary?: string;
  phoneFixed?: string;
  nationalId?: string;
  address?: string;
  regionId?: string;
  birthDate?: string;
  gender?: string;
  description?: string;
  isActive: boolean;
  importance: number;
  cooperationStatus?: string;
  lastContactDate?: string;
  nextFollowUpDate?: string;
  roles: CustomerRoleType[];
  tags: string[];
  source?: CustomerSource;
  divarInfo?: DivarCustomerInfo;
  internalInfo?: InternalCustomerInfo;
  region?: RegionSummary;
  createdBy?: UserSummary;
  createdById?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
  [key: string]: any; // Allow flexible property access from API responses
}

// ── ContactLog ──

export interface ContactLog {
  id: string;
  customerId: string;
  date: string;
  contactType: ContactType;
  answered: boolean;
  contactedPerson?: string;
  summary?: string;
  customerResponse?: string;
  result?: string;
  cooperationStatus?: string;
  nextAction?: string;
  nextFollowUpDate?: string;
  userId?: string;
  isActive: boolean;
  customer?: CustomerSummary;
  user?: UserSummary;
  attachments?: Attachment[];
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
  [key: string]: any; // Allow flexible property access from API responses
}

// ── FollowUp ──

export interface FollowUp {
  id: string;
  customerId?: string;
  contractId?: string;
  propertyId?: string;
  type: string;
  description?: string;
  dueDate: string;
  completed: boolean;
  completedAt?: string;
  userId?: string;
  contactedPerson?: string;
  wasAnswered: boolean;
  callResult?: string;
  callSummary?: string;
  nextFollowUpDate?: string;
  isActive: boolean;
  customer?: CustomerSummary;
  contract?: RentalContract;
  property?: PropertySummary;
  user?: UserSummary;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
  [key: string]: any; // Allow flexible property access from API responses
}

// ── RentalInfo / SaleInfo ──

export interface RentalInfo {
  id: string;
  propertyId: string;
  transferType: RentalTransferType;
  mortgageAmount: string; // BigInt serialized as string
  rentAmount: string;
  convertible: boolean;
  minMortgage?: string;
  maxRent?: string;
  paymentConditions?: string;
  paymentMethod?: PaymentMethod;
  onlyFamily: boolean;
  singlesAllowed: boolean;
  petAllowed: boolean;
  businessRestriction?: string;
  landlordConditions?: string;
  fileStatus: RentalFileStatus;
  createdAt: string;
  updatedAt: string;
  [key: string]: any; // Allow flexible property access from API responses
}

export interface SaleInfo {
  id: string;
  propertyId: string;
  totalPrice: string; // BigInt serialized as string
  pricePerSqm: string;
  manualPricePerSqm: boolean;
  hasLoan: boolean;
  loanAmount?: string;
  exchangeable: boolean;
  exchangeConditions?: string;
  deedType?: DeedType;
  evacuationDate?: string;
  occupancyStatus?: OccupancyStatus;
  fileStatus: SaleFileStatus;
  createdAt: string;
  updatedAt: string;
  [key: string]: any; // Allow flexible property access from API responses
}

// ── Property ──

export interface Property {
  id: string;
  code: string;
  title: string;
  propertyType: PropertyType;
  listingType: ListingType;
  regionId: string;
  neighborhoodId?: string;
  address?: string;
  direction?: PropertyDirection;
  yearBuilt?: number;
  buildingFacade?: string;
  buildingArea?: number;
  landArea?: number;
  receptionArea?: number;
  bedrooms?: number;
  floor?: number;
  totalFloors?: number;
  unitsPerFloor?: number;
  unitNumber?: string;
  passageWidth?: string;
  lengthBr?: string;
  landDimensions?: string;
  hasBasement: boolean;
  occupancyStatus?: OccupancyStatus;
  maxOccupants?: number;
  hasParking: boolean;
  parkingCount: number;
  hasElevator: boolean;
  hasStorage: boolean;
  storageArea?: number;
  hasBalcony: boolean;
  balconyArea?: number;
  hasPhone: boolean;
  utilities?: string;
  dishwasherPlace?: string;
  heatingType?: string;
  coolingType?: string;
  bathroomType?: string;
  hasIranianToilet: boolean;
  hasWesternToilet: boolean;
  kitchenType?: string;
  hasCabinet: boolean;
  hasFaucets: boolean;
  floorType?: string;
  hasCurtain: boolean;
  hasWallpaper: boolean;
  hasWallCloset: boolean;
  hasVideoIntercom: boolean;
  isRenovated: boolean;
  otherFeatures?: string;
  internalNotes?: string;
  publicDescription?: string;
  landlordId?: string;
  landlordPhonePrimary?: string;
  landlordPhoneSecondary?: string;
  source?: string;
  divarLink?: string;
  consultantId?: string;
  isActive: boolean;
  rentalInfo?: RentalInfo;
  saleInfo?: SaleInfo;
  region?: RegionSummary;
  neighborhood?: Neighborhood;
  landlord?: CustomerSummary;
  consultant?: UserSummary;
  createdBy?: UserSummary;
  createdById?: string;
  lastFollowUpAt?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
  [key: string]: any; // Allow flexible property access from API responses
}

// ── CustomerRequirement ──

export interface CustomerRequirement {
  id: string;
  code: string;
  customerId: string;
  requirementType: RequirementType;
  propertyType?: PropertyType;
  minArea?: number;
  maxArea?: number;
  preferredArea?: number;
  minBedrooms?: number;
  maxBedrooms?: number;
  preferredBedrooms?: number;
  allowedFloors?: string;
  disallowedFloors?: string;
  minYearBuilt?: number;
  maxYearBuilt?: number;
  preferredDirections?: string;
  bathroomType?: string;
  floorType?: string;
  renovatedRequired?: boolean;
  minStorageCount?: number;
  minStorageArea?: number;
  maxStorageArea?: number;
  minBalconyArea?: number;
  maxBalconyArea?: number;
  minBalconyCount?: number;
  totalUnits?: number;
  minPassageWidth?: number;
  maxPassageWidth?: number;
  minBuyBudget?: string; // BigInt → string
  maxBuyBudget?: string;
  minMortgage?: string;
  maxMortgage?: string;
  minRent?: string;
  maxRent?: string;
  convertible: boolean;
  parkingRequired: boolean;
  elevatorRequired: boolean;
  storageRequired: boolean;
  balconyRequired: boolean;
  requiredFeatures?: string;
  preferredFeatures?: string;
  unacceptableItems?: string;
  occupantCount?: number;
  familyOrSingle?: string;
  petAllowed: boolean;
  description?: string;
  urgency: number;
  deadline?: string;
  deadlineReason?: string;
  status: RequirementStatus;
  reviewedAt?: string;
  reviewerId?: string;
  consultantId?: string;
  isActive: boolean;
  customer?: CustomerSummary;
  reviewer?: UserSummary;
  consultant?: UserSummary;
  regions?: RequirementRegion[];
  neighborhoods?: RequirementNeighborhood[];
  requiredAmenities?: RequirementAmenity[];
  matches?: PropertyMatch[];
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
  [key: string]: any; // Allow flexible property access from API responses
}

export interface RequirementRegion {
  id: string;
  requirementId: string;
  regionId: string;
  region?: RegionSummary;
}

export interface RequirementNeighborhood {
  id: string;
  requirementId: string;
  neighborhoodId: string;
  neighborhood?: Neighborhood;
}

export interface RequirementAmenity {
  id: string;
  requirementId: string;
  amenity: string;
  isRequired: boolean;
}

// ── PropertyMatch ──

export interface PropertyMatch {
  id: string;
  requirementId: string;
  propertyId: string;
  matchScore: number;
  matchedCriteria?: string;
  unmatchedCriteria?: string;
  matchReason?: string;
  status: string;
  proposedAt: string;
  reviewedAt?: string;
  rejectedReason?: string;
  introducedResult?: string;
  requirement?: CustomerRequirement;
  property?: Property;
  [key: string]: any; // Allow flexible property access from API responses
}

// ── RentalContract ──

export interface RentalContract {
  id: string;
  code: string;
  propertyId: string;
  landlordId: string;
  tenantId: string;
  consultantId?: string;
  requirementId?: string;
  startDate: string;
  endDate: string;
  evacuationDate?: string;
  deliveryDate?: string;
  durationMonths: number;
  mortgageAmount: string; // BigInt → string
  rentAmount: string;
  paymentMethod?: PaymentMethod;
  conditions?: string;
  description?: string;
  status: ContractStatus;
  isExtended: boolean;
  replacementContractId?: string;
  replacementContract?: RentalContract;
  scanFile?: string;
  createdById?: string;
  property?: Property;
  landlord?: CustomerSummary;
  tenant?: CustomerSummary;
  consultant?: UserSummary;
  requirement?: CustomerRequirement;
  createdBy?: UserSummary;
  followUps?: Array<{ id: string; dueDate: string; completed: boolean; type: string; callResult?: string; wasAnswered?: boolean; callSummary?: string; contactedPerson?: string }>;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

// ── Notification ──

export interface Notification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedId?: string;
  isRead: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
  [key: string]: any; // Allow flexible property access from API responses
}

// ── Attachment ──

export interface Attachment {
  id: string;
  fileName: string;
  filePath: string;
  fileType: string;
  fileSize: number;
  description?: string;
  customerId?: string;
  propertyId?: string;
  contractId?: string;
  contactLogId?: string;
  createdAt: string;
  deletedAt?: string;
}

// ── AuditLog ──

export interface AuditLog {
  id: string;
  userId: string;
  action: string;
  entityType: string;
  entityId?: string;
  oldValue?: string;
  newValue?: string;
  ipAddress?: string;
  user?: UserSummary;
  createdAt: string;
  [key: string]: any; // Allow flexible property access from API responses
}

// ── PropertyStatusHistory ──

export interface PropertyStatusHistory {
  id: string;
  propertyId: string;
  oldStatus?: string;
  newStatus: string;
  changedAt: string;
  changedBy?: string;
  changedByUser?: UserSummary;
  [key: string]: any; // Allow flexible property access from API responses
}

// ── Search Chip (for smart-search) ──

export interface SearchChip {
  key: string;
  label: string;
  value: unknown;
}

// ── Filter Types ──
// Using Record<string, unknown> for flexible filter objects
// These are intentionally loose since filters vary by component

export type PropertyFilters = Record<string, any>;
export type CustomerFilters = Record<string, any>;
export type ContractFilters = Record<string, any>;
export type RequirementFilters = Record<string, any>;
export type FollowUpFilters = Record<string, any>;

// ── Dashboard Types ──

export interface DashboardStats {
  totalCustomers: number;
  activeCustomers: number;
  totalProperties: number;
  activeProperties: number;
  totalContracts: number;
  activeContracts: number;
  totalRequirements: number;
  activeRequirements: number;
  overdueFollowups: number;
  nearEndContracts: number;
  divarUncontacted: number;
  customerSourceBreakdown: Record<string, number>;
  propertyTypeBreakdown?: Record<string, number>;
  rentalStatusBreakdown?: Record<string, number>;
  propertiesByType?: Array<{ propertyType: string; count: number }>;
  customersBySource?: Array<{ source: string; count: number }>;
  monthlyCustomerTrend: Array<{ month: string; count: number }>;
  monthlyContractTrend: Array<{ month: string; count: number }>;
  [key: string]: any; // Allow additional dynamic properties from API
}

export interface DashboardLists {
  recentActivities: Array<Activity>;
  overdueFollowups: Array<FollowUp>;
  nearEndContracts: Array<RentalContract>;
  [key: string]: any; // Allow flexible property access from API responses
}

import type { Activity } from './crm-v11';

// ── Settings Form ──

export interface SettingsFormData {
  [key: string]: string;
}
