// ==================== CRM v1.1 Type Definitions ====================
// TypeScript interfaces for Lead, Deal, Activity, Task modules
// All `id` fields are `string` because BigInt is serialized as string from API
// All date fields are `string` (ISO 8601 format from JSON serialization)
// No `any` types — strict typing throughout
// Hash and encrypted fields are excluded (server-side only)

// ── Enum Types ──

// LeadStatus — aligned with Prisma enum (source of truth)
// Prisma: NEW, CONTACTED, QUALIFIED, VISIT_SCHEDULED, NEGOTIATION, WON, LOST, ARCHIVED
export type LeadStatus =
  | 'NEW'
  | 'CONTACTED'
  | 'QUALIFIED'
  | 'VISIT_SCHEDULED'
  | 'NEGOTIATION'
  | 'WON'
  | 'LOST'
  | 'ARCHIVED';

// LeadSource — aligned with Prisma enum (source of truth)
// Prisma: WEBSITE, REFERRAL, DIVAR, SOCIAL_MEDIA, DIRECT_CALL, IN_PERSON, COLD_CALL, EMAIL, ADVERTISEMENT, OTHER
export type LeadSource =
  | 'WEBSITE'
  | 'REFERRAL'
  | 'DIVAR'
  | 'SOCIAL_MEDIA'
  | 'DIRECT_CALL'
  | 'IN_PERSON'
  | 'COLD_CALL'
  | 'EMAIL'
  | 'ADVERTISEMENT'
  | 'OTHER';

// DealStage — aligned with Prisma enum (source of truth)
// Prisma: QUALIFICATION, PROPOSAL, NEGOTIATION, CLOSING, WON, LOST
// API validates against these values; DEAL_STAGE_TRANSITIONS uses these
export type DealStage =
  | 'QUALIFICATION'
  | 'PROPOSAL'
  | 'NEGOTIATION'
  | 'CLOSING'
  | 'WON'
  | 'LOST';

// ActivityType — aligned with Prisma enum (source of truth)
// Prisma: CALL, SMS, EMAIL, VISIT, MEETING, NOTE, FOLLOWUP, TASK_COMPLETED, DEAL_UPDATED, LEAD_UPDATED, OTHER
export type ActivityType =
  | 'CALL'
  | 'SMS'
  | 'EMAIL'
  | 'VISIT'
  | 'MEETING'
  | 'NOTE'
  | 'FOLLOWUP'
  | 'TASK_COMPLETED'
  | 'DEAL_UPDATED'
  | 'LEAD_UPDATED'
  | 'OTHER';

// TaskStatus — aligned with Prisma enum (source of truth)
// Prisma: TODO, IN_PROGRESS, DONE, CANCELLED
export type TaskStatus =
  | 'TODO'
  | 'IN_PROGRESS'
  | 'DONE'
  | 'CANCELLED';

export type TaskPriority =
  | 'LOW'
  | 'MEDIUM'
  | 'HIGH'
  | 'URGENT';

// ── Lead Interfaces ──

export interface LeadTag {
  id: string;
  name: string;
  color?: string;
  leadId: string;
  createdAt: string;
}

export interface LeadScoreHistory {
  id: string;
  leadId: string;
  oldScore: number;
  newScore: number;
  change: number;
  reason: string;
  factor: string;
  createdBy: string;
  createdAt: string;
}

export interface Lead {
  id: string;
  code: string;
  firstName: string;
  lastName: string;
  fullName: string;
  phonePrimary: string;
  phoneSecondary?: string;
  email?: string;
  company?: string;
  source: LeadSource;
  status: LeadStatus;
  score: number;
  estimatedValue?: number;
  notes?: string;
  regionId?: string;
  assignedUserId?: string;
  customerId?: string;
  tags: LeadTag[];
  scoreHistory: LeadScoreHistory[];
  deals: Deal[];
  activities: Activity[];
  tasks: Task[];
  assignedUser?: UserSummary;
  customer?: CustomerSummary;
  region?: RegionSummary;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

// ── Deal Interfaces ──

export interface DealStageHistory {
  id: string;
  dealId: string;
  fromStage: DealStage;
  toStage: DealStage;
  changedBy: string;
  note?: string;
  createdAt: string;
}

export interface Deal {
  id: string;
  code: string;
  title: string;
  stage: DealStage;
  value: number;
  probability: number;
  leadId?: string;
  customerId?: string;
  propertyId?: string;
  assignedUserId?: string;
  expectedCloseDate?: string;
  closedAt?: string;
  notes?: string;
  stageHistory: DealStageHistory[];
  activities: Activity[];
  tasks: Task[];
  lead?: LeadSummary;
  customer?: CustomerSummary;
  property?: PropertySummary;
  assignedUser?: UserSummary;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

// ── Activity Interface ──

export interface Activity {
  id: string;
  type: ActivityType;
  subject: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  duration?: number;
  location?: string;
  isCompleted: boolean;
  userId: string;
  leadId?: string;
  dealId?: string;
  customerId?: string;
  propertyId?: string;
  user?: UserSummary;
  lead?: LeadSummary;
  deal?: DealSummary;
  customer?: CustomerSummary;
  property?: PropertySummary;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

// ── Task Interface ──

export interface Task {
  id: string;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate?: string;
  completedAt?: string;
  assignedUserId?: string;
  createdById: string;
  leadId?: string;
  dealId?: string;
  customerId?: string;
  propertyId?: string;
  assignedUser?: UserSummary;
  createdByUser?: UserSummary;
  lead?: LeadSummary;
  deal?: DealSummary;
  customer?: CustomerSummary;
  property?: PropertySummary;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

// ── Pipeline Types ──
// NOTE: PipelineData and PipelineColumn are defined in src/features/pipeline/types/pipeline-ui.ts
// which is the actual source of truth used by the pipeline feature.
// RentalContract is defined in crm-core.ts with full field coverage.

// ── Summary/Relation Types (lightweight references) ──

export interface UserSummary {
  id: string;
  name: string;
  role: string;
}

export interface LeadSummary {
  id: string;
  code: string;
  fullName: string;
  status: LeadStatus;
  score: number;
}

export interface DealSummary {
  id: string;
  code: string;
  title: string;
  stage: DealStage;
  value: number;
}

export interface CustomerSummary {
  id: string;
  code: string;
  fullName: string;
  firstName?: string;
  lastName?: string;
  phonePrimary?: string;
  phoneSecondary?: string;
}

export interface PropertySummary {
  id: string;
  code: string;
  title?: string;
}

export interface RegionSummary {
  id: string;
  name: string;
}

// ── API Response Types ──

export interface ApiResponse<T> {
  data: T;
  message?: string;
  error?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// ── Deal Stats ──

export interface DealStats {
  totalDeals: number;
  activeDeals: number;
  totalValue: number;
  weightedValue: number;
  wonDeals: number;
  wonValue: number;
  lostDeals: number;
  averageDealSize: number;
  averageCloseTime: number;
  stageDistribution: Record<DealStage, number>;
}

// ── Lead Form Data ──

export interface LeadFormData {
  firstName: string;
  lastName: string;
  phonePrimary: string;
  phoneSecondary?: string;
  email?: string;
  company?: string;
  source: LeadSource;
  estimatedValue?: number;
  notes?: string;
  regionId?: string;
  assignedUserId?: string;
}

// ── Deal Form Data ──

export interface DealFormData {
  title: string;
  stage: DealStage;
  value: number;
  probability: number;
  leadId?: string;
  customerId?: string;
  propertyId?: string;
  assignedUserId?: string;
  expectedCloseDate?: string;
  notes?: string;
}

// ── Activity Form Data ──

export interface ActivityFormData {
  type: ActivityType;
  subject: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  duration?: number;
  location?: string;
  leadId?: string;
  dealId?: string;
  customerId?: string;
  propertyId?: string;
}

// ── Task Form Data ──

export interface TaskFormData {
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate?: string;
  assignedUserId?: string;
  leadId?: string;
  dealId?: string;
  customerId?: string;
  propertyId?: string;
}

// ── Permission Keys (matching server-side PERMISSIONS in auth.ts) ──

export type V11PermissionKey =
  // Customer
  | 'CUSTOMER_CREATE'
  | 'CUSTOMER_READ'
  | 'CUSTOMER_UPDATE'
  | 'CUSTOMER_DELETE'
  // Property
  | 'PROPERTY_CREATE'
  | 'PROPERTY_READ'
  | 'PROPERTY_UPDATE'
  | 'PROPERTY_DELETE'
  // Requirement
  | 'REQUIREMENT_CREATE'
  | 'REQUIREMENT_READ'
  | 'REQUIREMENT_UPDATE'
  | 'REQUIREMENT_DELETE'
  // Contract
  | 'CONTRACT_CREATE'
  | 'CONTRACT_READ'
  | 'CONTRACT_UPDATE'
  | 'CONTRACT_DELETE'
  // Follow-up
  | 'FOLLOWUP_CREATE'
  | 'FOLLOWUP_READ'
  | 'FOLLOWUP_UPDATE'
  | 'FOLLOWUP_DELETE'
  // Contact log
  | 'CONTACT_LOG_CREATE'
  | 'CONTACT_LOG_READ'
  | 'CONTACT_LOG_UPDATE'
  | 'CONTACT_LOG_DELETE'
  // User
  | 'USER_CREATE'
  | 'USER_READ'
  | 'USER_UPDATE'
  | 'USER_DELETE'
  // Region
  | 'REGION_CREATE'
  | 'REGION_UPDATE'
  | 'REGION_DELETE'
  // Dashboard / Search / Export / Settings / Audit
  | 'DASHBOARD_READ'
  | 'SEARCH_USE'
  | 'EXPORT_DATA'
  | 'SETTINGS_READ'
  | 'SETTINGS_UPDATE'
  | 'AUDIT_LOG_READ'
  // Notification
  | 'NOTIFICATION_READ'
  | 'NOTIFICATION_UPDATE'
  // Match
  | 'MATCH_APPROVE'
  | 'MATCH_REJECT'
  | 'MATCH_INTRODUCE'
  // Lead
  | 'LEAD_CREATE'
  | 'LEAD_READ'
  | 'LEAD_UPDATE'
  | 'LEAD_DELETE'
  | 'LEAD_CONVERT'
  // Deal
  | 'DEAL_CREATE'
  | 'DEAL_READ'
  | 'DEAL_UPDATE'
  | 'DEAL_DELETE'
  | 'DEAL_STAGE_CHANGE'
  | 'DEAL_REPORT'
  // Activity
  | 'ACTIVITY_CREATE'
  | 'ACTIVITY_READ'
  | 'ACTIVITY_UPDATE'
  | 'ACTIVITY_DELETE'
  // Task
  | 'TASK_CREATE'
  | 'TASK_READ'
  | 'TASK_UPDATE'
  | 'TASK_DELETE'
  | 'TASK_ASSIGN';
