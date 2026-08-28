// UI-specific types for Sales Dashboard
// Strict typing throughout — no `any` types
// All BigInt values are serialized as strings from API

// ── Date Range Filter ──

export type DashboardPeriod = 'today' | 'week' | 'month' | 'quarter' | 'year' | 'custom';

export interface DashboardDateRange {
  from: string; // ISO 8601
  to: string;   // ISO 8601
}

export interface DashboardFilter {
  period: DashboardPeriod;
  from?: string; // Only for custom range
  to?: string;   // Only for custom range
}

// ── KPI Data ──

export interface DashboardKPI {
  newLeads: number;
  newLeadsChange: number;       // Percentage change vs previous period
  activeDeals: number;
  pipelineValue: string;         // BigInt as string
  pipelineValueChange: number;   // Percentage change vs previous period
  wonDeals: number;
  wonDealsChange: number;        // Percentage change vs previous period
  wonValue: string;              // BigInt as string
  winRate: number;               // 0-100
  winRateChange: number;         // Percentage change vs previous period
  avgDealValue: string;          // BigInt as string
  conversionRate: number;        // 0-100
}

// ── Sales Funnel ──

export interface SalesFunnelData {
  new: number;
  contacted: number;
  qualified: number;
  visitScheduled: number;
  negotiation: number;
  won: number;
  lost: number;
}

export interface FunnelStage {
  key: string;
  label: string;
  count: number;
  rate: number; // Conversion rate from previous stage
  color: string;
}

// ── Stage Distribution ──

export interface StageDistributionItem {
  count: number;
  value: string; // BigInt as string
}

export type StageDistributionMap = Record<string, StageDistributionItem>;

// ── Lead Source Data ──

export type LeadSourceMap = Record<string, number>;

export interface LeadSourceEntry {
  source: string;
  label: string;
  count: number;
  percentage: number;
  color: string;
}

// ── Consultant Performance ──

export interface ConsultantPerformanceData {
  userId: string;
  userName: string;
  leadCount: number;
  dealCount: number;
  wonDeals: number;
  totalDealValue: string; // BigInt as string
  winRate: number;        // 0-100
}

// ── Full Sales Dashboard Response ──

export interface SalesDashboardResponse {
  kpi: DashboardKPI;
  funnel: SalesFunnelData;
  stageDistribution: StageDistributionMap;
  leadSources: LeadSourceMap;
  consultantPerformance: ConsultantPerformanceData[];
  period: {
    from: string;
    to: string;
    type: string;
  };
}

// ── Dashboard State ──

export interface SalesDashboardState {
  data: SalesDashboardResponse | null;
  loading: boolean;
  error: string | null;
  filter: DashboardFilter;
}

// ── Lead Stats Response (from /api/leads/stats) ──

export interface LeadStatsResponse {
  totalLeads: number;
  newLeads: number;
  contactedLeads: number;
  qualifiedLeads: number;
  visitScheduledLeads: number;
  negotiationLeads: number;
  wonLeads: number;
  lostLeads: number;
  archivedLeads: number;
  conversionRate: number;
  totalEstimatedValue: string;  // BigInt as string
  avgEstimatedValue: number;
  leadsBySource: Record<string, number>;
  leadsByStatus: Record<string, number>;
}

// ── Display Constants ──

export const PERIOD_OPTIONS: Array<{ value: DashboardPeriod; label: string }> = [
  { value: 'today', label: 'امروز' },
  { value: 'week', label: 'این هفته' },
  { value: 'month', label: 'این ماه' },
  { value: 'quarter', label: 'این فصل' },
  { value: 'year', label: 'امسال' },
  { value: 'custom', label: 'بازه دلخواه' },
];

// Funnel stage labels (Persian)
export const FUNNEL_STAGE_CONFIG: Array<{
  key: keyof SalesFunnelData;
  label: string;
  color: string;
}> = [
  { key: 'new', label: 'جدید', color: '#6366f1' },
  { key: 'contacted', label: 'تماس‌گرفته', color: '#8b5cf6' },
  { key: 'qualified', label: 'واجد شرایط', color: '#3b82f6' },
  { key: 'visitScheduled', label: 'بازدید برنامه‌ریزی شده', color: '#06b6d4' },
  { key: 'negotiation', label: 'مذاکره', color: '#f59e0b' },
  { key: 'won', label: 'تبدیل شده', color: '#10b981' },
  { key: 'lost', label: 'از دست رفته', color: '#ef4444' },
];

// Lead source labels (Persian)
export const LEAD_SOURCE_LABELS: Record<string, string> = {
  WEBSITE: 'وب‌سایت',
  REFERRAL: 'معرفی',
  DIVAR: 'دیوار',
  SOCIAL_MEDIA: 'شبکه اجتماعی',
  DIRECT_CALL: 'تماس مستقیم',
  IN_PERSON: 'حضوری',
  COLD_CALL: 'تماس سرد',
  EMAIL: 'ایمیل',
  ADVERTISEMENT: 'تبلیغات',
  OTHER: 'سایر',
};

// Chart colors
export const CHART_COLORS = [
  '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6',
  '#06b6d4', '#ec4899', '#f97316', '#6366f1', '#14b8a6',
];
