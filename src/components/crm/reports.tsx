'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { StaggerContainer, StaggerItem, ScrollReveal } from './animations-stagger';
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { ScrollArea } from '@/components/ui/scroll-area';
import { crmToast, crmMessages } from '@/lib/crm-toast';
import { apiGet, apiPost, handleApiResponse, isAuthError, isPermissionError } from '@/lib/api-client';
import { useCRMStore } from '@/lib/store';
import {
  Download, Printer, Eye, Home, Users, FileText, ClipboardList, Phone, Zap,
  BarChart3, LayoutGrid, List, TrendingUp, DollarSign, Hash, Activity,
  PieChart as PieChartIcon, ArrowUpRight, ArrowDownRight, RefreshCw, Filter,
  Calendar, Target, Award, Gauge, CircleDot, Boxes, Landmark, Handshake,
  CircleDollarSign, CalendarCheck, PhoneCall, Sparkles, MapPin, Compass,
  Star, CheckCircle2, AlertCircle, CalendarClock, Link2, Wallet, Smartphone,
  ArrowLeftRight, GitCompare, FileBarChart, TrendingDown, Layers, Clock,
  ArrowUpDown, ChevronUp, ChevronDown, Search, X, FileSpreadsheet, RotateCcw,
  Building2, UsersRound, ScrollText, Banknote, ClipboardCheck, BarChartHorizontal,
  PieChartIcon as PieIcon
} from 'lucide-react';
import { JalaliDatePicker } from './jalali-date-picker';
import { useIsMobile } from '@/hooks/use-mobile';
import {
  ResponsiveContainer, PieChart, Pie, Cell, Tooltip as RechartsTooltip,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend,
  LineChart, Line, AreaChart, Area, RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  ComposedChart, Scatter
} from '@/lib/recharts';
import {
  PROPERTY_TYPE_MAP, RENTAL_STATUS_MAP, SALE_STATUS_MAP, CONTRACT_STATUS_MAP,
  CUSTOMER_SOURCE_MAP, CUSTOMER_ROLE_MAP, REQUIREMENT_TYPE_MAP, REQUIREMENT_STATUS_MAP,
  PAYMENT_METHOD_MAP, COOPERATION_STATUS_MAP, DIRECTION_MAP,
  toPersianDigits, formatDate, formatMoneyShort, formatPhone, getImportanceLabel,
  getUrgencyLabel, canExport, getUrgencyBadge, getMatchBadge
} from '@/lib/utils-crm';

/* ═══════════════════════════════════════════════════════════════
   ثابت‌ها و تنظیمات
   ═══════════════════════════════════════════════════════════════ */

const REPORT_TABS = [
  { id: 'overview', label: 'خلاصه مدیر', icon: Gauge },
  { id: 'properties', label: 'تحلیل املاک', icon: Building2 },
  { id: 'customers', label: 'تحلیل مشتریان', icon: UsersRound },
  { id: 'contracts', label: 'تحلیل قراردادها', icon: ScrollText },
  { id: 'financial', label: 'تحلیل مالی', icon: Banknote },
  { id: 'requirements', label: 'تحلیل درخواست‌ها', icon: ClipboardCheck },
  { id: 'comparative', label: 'مقایسه‌ای', icon: GitCompare },
];

const API_MAP: Record<string, string> = {
  overview: '/api/dashboard',
  properties: '/api/properties',
  customers: '/api/customers',
  contracts: '/api/contracts',
  requirements: '/api/requirements',
  financial: '/api/dashboard',
  comparative: '/api/dashboard',
};

const STATUS_FILTERS: Record<string, Record<string, string>> = {
  properties: { ALL: 'همه', ...RENTAL_STATUS_MAP, ...SALE_STATUS_MAP },
  customers: { ALL: 'همه', ...CUSTOMER_SOURCE_MAP },
  contracts: { ALL: 'همه', ...CONTRACT_STATUS_MAP },
  requirements: { ALL: 'همه', ...REQUIREMENT_STATUS_MAP },
};

const CHART_COLORS = [
  '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6',
  '#06b6d4', '#ec4899', '#f97316', '#6366f1', '#14b8a6',
  '#a855f7', '#0ea5e9', '#eab308', '#f43f5e', '#22d3ee',
];

const GRADIENT_COLORS = [
  ['#3b82f6', '#6366f1'],
  ['#10b981', '#06b6d4'],
  ['#f59e0b', '#f97316'],
  ['#ef4444', '#f43f5e'],
  ['#8b5cf6', '#a855f7'],
  ['#06b6d4', '#22d3ee'],
  ['#ec4899', '#f43f5e'],
];

const AXIS_TICK_STYLE = {
  fontFamily: 'Vazirmatn, system-ui, sans-serif',
  fontSize: 11,
  fill: 'var(--crm-text-muted, #6b7280)',
} as const;

function persianTickFormatter(v: unknown) { return typeof v === 'number' ? toPersianDigits(v) : String(v); }
function persianLegendFormatter(value: string, entry: Record<string, unknown>, index: number) {
  const map: Record<string, string> = {
    ...PROPERTY_TYPE_MAP, ...RENTAL_STATUS_MAP, ...SALE_STATUS_MAP, ...CONTRACT_STATUS_MAP,
    ...REQUIREMENT_STATUS_MAP, ...CUSTOMER_SOURCE_MAP, ...CUSTOMER_ROLE_MAP, ...REQUIREMENT_TYPE_MAP,
    ...PAYMENT_METHOD_MAP, ...DIRECTION_MAP, ...COOPERATION_STATUS_MAP,
  };
  return map[value] || value;
}

/* ── Custom Tooltip ── */
function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="px-3 py-2.5 rounded-xl text-xs bg-crm-surface2/95 text-crm-text border border-crm-border/60 shadow-xl min-w-[170px] backdrop-blur-md">
      {label && <p className="font-semibold mb-1.5 leading-5 text-crm-primary">{label}</p>}
      {payload.map((item: any, i: number) => (
        <p key={i} className="leading-5 flex items-center gap-1.5" style={{ color: item.color }}>
          <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: item.color }} />
          {item.name ? `${persianLegendFormatter(item.name, item, i)}: ` : ''}
          {typeof item.value === 'number' ? toPersianDigits(item.value) : item.value}
        </p>
      ))}
    </div>
  );
}

/* ── KPI Card ── */
function KPICard({ icon: Icon, label, value, color, bgColor, suffix, trend, trendLabel }: {
  icon: React.ComponentType<any>; label: string; value: number | string; color: string; bgColor: string;
  suffix?: string; trend?: 'up' | 'down' | 'neutral'; trendLabel?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.4, type: 'spring', stiffness: 300, damping: 22 }}
      className="relative overflow-hidden rounded-xl border border-crm-border/30 bg-crm-surface/70 backdrop-blur-md hover:shadow-lg hover:shadow-crm-primary/5 transition-all duration-300"
    >
      <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent pointer-events-none" />
      <div className="relative p-4">
        <div className="flex items-center gap-3">
          <div className={`w-11 h-11 rounded-xl ${bgColor} flex items-center justify-center shrink-0 shadow-sm`}>
            <Icon className={`w-5 h-5 ${color}`} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs text-crm-text-muted truncate mb-0.5">{label}</p>
            <div className="flex items-baseline gap-1.5">
              <p className={`text-xl font-bold ${color} leading-tight`}>
                {typeof value === 'number' ? toPersianDigits(value) : value}
              </p>
              {suffix && <span className="text-xs font-normal text-crm-text-muted">{suffix}</span>}
            </div>
          </div>
          {trend && (
            <div className={`flex items-center gap-0.5 text-xs px-1.5 py-0.5 rounded-md ${
              trend === 'up' ? 'bg-crm-success/15 text-crm-success' :
              trend === 'down' ? 'bg-crm-danger/15 text-crm-danger' :
              'bg-crm-warning/15 text-crm-warning'
            }`}>
              {trend === 'up' ? <ArrowUpRight className="w-3 h-3" /> : trend === 'down' ? <ArrowDownRight className="w-3 h-3" /> : <Activity className="w-3 h-3" />}
              {trendLabel && <span>{trendLabel}</span>}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}

/* ── Chart Card ── */
function ChartCard({ title, icon: Icon, children, className = '', delay = 0, actions }: {
  title: string; icon: React.ComponentType<any>; children: React.ReactNode; className?: string;
  delay?: number; actions?: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className={`rounded-xl border border-crm-border/30 bg-crm-surface/60 backdrop-blur-md overflow-hidden hover:shadow-[0_4px_20px_var(--crm-shadow-primary)] transition-shadow duration-300 ${className}`}
    >
      <div className="px-4 py-3 border-b border-crm-border/20 flex items-center justify-between bg-gradient-to-l from-crm-surface/40 to-transparent">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-crm-primary/10 flex items-center justify-center">
            <Icon className="w-3.5 h-3.5 text-crm-primary" />
          </div>
          <h3 className="text-sm font-semibold text-crm-text">{title}</h3>
        </div>
        {actions && <div className="flex items-center gap-1">{actions}</div>}
      </div>
      <div className="p-4">{children}</div>
    </motion.div>
  );
}

/* ── Progress Bar ── */
function ProgressBar({ value, max, color = '#3b82f6', label }: { value: number; max: number; color?: string; label?: string }) {
  const percent = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="flex items-center gap-3">
      {label && <span className="text-xs text-crm-text-muted w-28 shrink-0 truncate">{label}</span>}
      <div className="flex-1 h-2.5 bg-crm-surface2/60 rounded-full overflow-hidden">
        <motion.div className="h-full rounded-full" style={{ backgroundColor: color }}
          initial={{ width: 0 }} animate={{ width: `${percent}%` }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} />
      </div>
      <span className="text-xs text-crm-text-muted w-12 text-left shrink-0 font-medium">{toPersianDigits(percent)}٪</span>
    </div>
  );
}

/* ── Render Persian Pie Label ── */
function renderPersianPieLabel({ cx, cy, midAngle, innerRadius, outerRadius, percent, name }: any) {
  if (percent < 0.05) return null;
  const RADIAN = Math.PI / 180;
  const radius = (innerRadius as number) + (outerRadius - innerRadius) * 0.5;
  const x = (cx as number) + radius * Math.cos(-midAngle * RADIAN);
  const y = (cy as number) + radius * Math.sin(-midAngle * RADIAN);
  return (
    <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central" fontSize={11} fontFamily="Vazirmatn" fontWeight={600}>
      {toPersianDigits(Math.round((percent as number) * 100))}٪
    </text>
  );
}

/* ── Empty State ── */
function EmptyState({ icon: Icon, title, description }: { icon: React.ComponentType<any>; title: string; description?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-crm-surface2/60 to-crm-surface2/30 flex items-center justify-center mb-4 shadow-sm">
        <Icon className="w-7 h-7 text-crm-text-muted" />
      </div>
      <p className="text-sm font-medium text-crm-text-muted mb-1">{title}</p>
      {description && <p className="text-xs text-crm-text-muted/70 max-w-xs">{description}</p>}
    </div>
  );
}

/* ── Loading Skeleton Grid ── */
function SkeletonGrid({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-xl border border-crm-border/30 bg-crm-surface/60 p-4 space-y-3">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-8 w-28" />
        </div>
      ))}
    </div>
  );
}

function SkeletonCharts({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-xl border border-crm-border/30 bg-crm-surface/60 p-4 space-y-3">
          <Skeleton className="h-5 w-32 mb-4" />
          <Skeleton className="h-[260px] w-full rounded-lg" />
        </div>
      ))}
    </div>
  );
}

/* ── Sortable Table Header ── */
function SortableTH({ label, sortKey, currentSort, onSort }: {
  label: string; sortKey: string; currentSort: { key: string; dir: 'asc' | 'desc' }; onSort: (key: string) => void;
}) {
  const isActive = currentSort.key === sortKey;
  return (
    <TableHead
      className="text-xs font-semibold text-crm-text-muted cursor-pointer select-none hover:text-crm-primary transition-colors"
      onClick={() => onSort(sortKey)}
    >
      <div className="flex items-center gap-1">
        <span>{label}</span>
        {isActive ? (
          currentSort.dir === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />
        ) : (
          <ArrowUpDown className="w-3 h-3 opacity-30" />
        )}
      </div>
    </TableHead>
  );
}

/* ── Print Function ── */
function printReport(sectionId: string, title: string) {
  const content = document.getElementById(sectionId);
  if (!content) return;
  const dateStr = formatDate(new Date());
  const win = window.open('', '_blank');
  if (!win) return;
  win.document.write(`<!DOCTYPE html><html dir="rtl" lang="fa"><head><meta charset="UTF-8">
    <title>گزارش ${title}</title>
    <style>
      @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700&display=swap');
      *{margin:0;padding:0;box-sizing:border-box;}
      body{font-family:Vazirmatn,sans-serif;direction:rtl;padding:24px;background:#fff;color:#1e293b;line-height:1.8;}
      .print-header{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #3b82f6;padding-bottom:14px;margin-bottom:24px;}
      .print-header h1{font-size:20px;font-weight:700;color:#1e3a5f;}
      .print-header .date{font-size:12px;color:#64748b;margin-top:2px;}
      .print-header .logo{font-size:14px;color:#3b82f6;font-weight:600;}
      .kpi-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:20px;}
      .kpi-card{border:1px solid #e5e7eb;border-radius:10px;padding:14px;text-align:center;background:#f8fafc;}
      .kpi-card .label{font-size:11px;color:#64748b;}
      .kpi-card .value{font-size:22px;font-weight:700;color:#1e3a5f;}
      table{width:100%;border-collapse:collapse;margin-top:16px;font-size:11px;}
      th{background:#f0f4f8;font-weight:600;padding:8px 10px;border:1px solid #d1d5db;text-align:right;white-space:nowrap;}
      td{padding:6px 10px;border:1px solid #e5e7eb;text-align:right;}
      tr:nth-child(even){background:#f9fafb;}
      .badge{display:inline-block;padding:2px 8px;border-radius:6px;font-size:10px;font-weight:500;}
      .badge-green{background:#dcfce7;color:#166534;}
      .badge-yellow{background:#fef9c3;color:#854d0e;}
      .badge-red{background:#fee2e2;color:#991b1b;}
      .badge-blue{background:#dbeafe;color:#1e40af;}
      .badge-gray{background:#f1f5f9;color:#475569;}
      .chart-placeholder{display:none;}
      .progress-bar{height:8px;background:#e5e7eb;border-radius:4px;overflow:hidden;margin-top:4px;}
      .progress-bar .fill{height:100%;border-radius:4px;}
      .section-title{font-size:15px;font-weight:600;color:#1e3a5f;margin:20px 0 10px;padding-bottom:6px;border-bottom:1px solid #e5e7eb;}
      .no-print{display:none!important;}
      @media print{body{padding:12px;}.no-print{display:none!important;}}
    </style></head><body>
    <div class="print-header">
      <div><h1>گزارش ${title}</h1><div class="date">تاریخ چاپ: ${dateStr}</div></div>
      <div class="logo">سیستم مدیریت املاک</div>
    </div>
    ${content.innerHTML}
    <script>setTimeout(()=>{window.print();},600);</script>
    </body></html>`);
  win.document.close();
  crmToast.success(crmMessages.printOpened);
}

/* ── Excel Export ── */
async function handleExcelExport(module: string) {
  try {
    const res = await apiGet(`/api/excel?module=${module}&pageSize=5000`);
    if (!res.ok) { crmToast.error(crmMessages.exportFailed); return; }
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `report-${module}-${Date.now()}.xlsx`;
    a.click(); window.URL.revokeObjectURL(url);
    crmToast.success('خروجی اکسل با موفقیت ایجاد شد');
  } catch { crmToast.error(crmMessages.exportFailed); }
}

/* ═══════════════════════════════════════════════════════════════════════════
   MAIN REPORTS MODULE
   ═══════════════════════════════════════════════════════════════════════════ */
export function Reports() {
  const { currentUser } = useCRMStore();
  const isMobile = useIsMobile();
  const [activeTab, setActiveTab] = useState('overview');
  const [data, setData] = useState<Record<string, unknown>[]>([]);
  const [dashboardData, setDashboardData] = useState<Record<string, unknown> | null>(null);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [propertyTypeFilter, setPropertyTypeFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortConfig, setSortConfig] = useState<{ key: string; dir: 'asc' | 'desc' }>({ key: '', dir: 'asc' });

  /* ── Data Fetching ── */
  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      if (activeTab === 'overview' || activeTab === 'financial' || activeTab === 'comparative') {
        const result = await handleApiResponse(await apiGet('/api/dashboard'));
        setDashboardData(result);
        setData([]);
      } else {
        const api = API_MAP[activeTab];
        if (!api) return;
        const params = new URLSearchParams({ pageSize: '500', page: '1' });
        if (statusFilter && statusFilter !== 'ALL') params.set('status', statusFilter);
        if (activeTab === 'properties') params.set('listingType', 'all');
        if (propertyTypeFilter && propertyTypeFilter !== 'ALL' && activeTab === 'properties') params.set('propertyType', propertyTypeFilter);
        const result = await handleApiResponse(await apiGet(`${api}?${params.toString()}`));
        setData((result.data || result.items || []));
        setTotal(result.total || (result.data || result.items || []).length);
      }
    } catch (e) {
      console.error(e);
      crmToast.error(crmMessages.fetchFailed);
    } finally {
      setLoading(false);
    }
  }, [activeTab, statusFilter, propertyTypeFilter]);

  useEffect(() => { fetchData(); }, [fetchData]);

  /* ── Sort Handler ── */
  const handleSort = useCallback((key: string) => {
    setSortConfig(prev => ({
      key,
      dir: prev.key === key && prev.dir === 'asc' ? 'desc' : 'asc',
    }));
  }, []);

  /* ── Sorted Data ── */
  const sortedData = useMemo(() => {
    if (!sortConfig.key || !data.length) return data;
    return [...data].sort((a, b) => {
      const aVal = a[sortConfig.key];
      const bVal = b[sortConfig.key];
      if (aVal == null && bVal == null) return 0;
      if (aVal == null) return 1;
      if (bVal == null) return -1;
      const cmp = typeof aVal === 'number' && typeof bVal === 'number'
        ? aVal - bVal
        : String(aVal).localeCompare(String(bVal), 'fa');
      return sortConfig.dir === 'asc' ? cmp : -cmp;
    });
  }, [data, sortConfig]);

  /* ── Computed Analytics ── */
  const analytics = useMemo(() => {
    if (activeTab === 'overview' || activeTab === 'financial' || activeTab === 'comparative') {
      if (!dashboardData) return null;
      const stats = (dashboardData as any).stats || dashboardData;
      const financial = stats.financial || {};
      const conversion = stats.conversion || {};
      const performance = stats.performance || {};
      const overview = stats.overview || {};
      return {
        // API doesn't expose totalProperties — derive it from rental + sale counts
        totalProperties: overview.totalProperties || stats.totalProperties || ((stats.totalRental || 0) + (stats.totalSale || 0)),
        totalCustomers: overview.totalCustomers || stats.totalCustomers || 0,
        totalContracts: overview.totalContracts || stats.totalContracts || 0,
        totalRequirements: overview.totalRequirements || stats.totalRequirements || 0,
        activeContracts: overview.activeContracts || stats.activeContracts || 0,
        nearEndContracts: overview.nearEndContracts || stats.nearEndContracts || 0,
        totalMortgageValue: financial.totalMortgageValue || 0,
        totalRentValue: financial.totalRentValue || 0,
        totalSaleValue: financial.totalSaleValue || 0,
        avgMortgage: financial.avgMortgage || 0,
        avgRent: financial.avgRent || 0,
        conversionRate: conversion.conversionRate || 0,
        matchRate: conversion.matchRate || stats.matchSuccessRate || 0,
        performanceIndex: performance.index || 0,
        performanceBreakdown: performance.breakdown || {},
        monthlyTrend: stats.monthlyTrend || [],
        propertyTypeBreakdown: stats.propertyTypeBreakdown || [],
        regionalBreakdown: stats.regionalBreakdown || [],
        customerSourceBreakdown: stats.customerSourceBreakdown || [],
        contractStatusBreakdown: stats.contractStatusBreakdown || [],
        financial: stats.financial || {},
        conversion: stats.conversion || {},
        performance: stats.performance || {},
      };
    }

    if (!data.length) return null;
    const result: Record<string, any> = { total: data.length };

    switch (activeTab) {
      case 'properties': {
        const byType: Record<string, number> = {};
        const byStatus: Record<string, number> = {};
        const byRegion: Record<string, number> = {};
        const byDirection: Record<string, number> = {};
        const byBedrooms: Record<string, number> = {};
        const byPriceRange: Record<string, number> = {};
        const byAreaRange: Record<string, number> = {};
        const byAgeRange: Record<string, number> = {};
        let totalArea = 0;
        let rentalCount = 0;
        let saleCount = 0;
        let totalMortgage = 0;
        let totalRent = 0;
        let totalSalePrice = 0;

        data.forEach((p: any) => {
          const pt = p.propertyType || 'UNKNOWN';
          byType[(pt as string)] = (byType[pt] || 0) + 1;
          const st = (p.rentalInfo)?.fileStatus || (p.saleInfo)?.fileStatus || p.status || 'UNKNOWN';
          byStatus[st] = (byStatus[st] || 0) + 1;
          if ((p.region)?.name) byRegion[p.region.name] = (byRegion[p.region.name] || 0) + 1;
          if (p.direction) byDirection[(p.direction as string)] = (byDirection[p.direction] || 0) + 1;
          const beds = p.bedrooms ? String(p.bedrooms) : 'نامشخص';
          byBedrooms[beds] = (byBedrooms[beds] || 0) + 1;
          if (p.area) totalArea += Number(p.area);

          // Price range analysis
          const price = (p.rentalInfo)?.mortgage || (p.saleInfo)?.price || 0;
          const priceNum = Number(price);
          if (priceNum > 0) {
            let range = 'نامشخص';
            if (priceNum < 100e6) range = 'کمتر از ۱۰۰ میلیون';
            else if (priceNum < 500e6) range = '۱۰۰ تا ۵۰۰ میلیون';
            else if (priceNum < 1e9) range = '۵۰۰ میلیون تا ۱ میلیارد';
            else if (priceNum < 5e9) range = '۱ تا ۵ میلیارد';
            else if (priceNum < 10e9) range = '۵ تا ۱۰ میلیارد';
            else range = 'بیش از ۱۰ میلیارد';
            byPriceRange[range] = (byPriceRange[range] || 0) + 1;
          }

          // Area range analysis
          const area = Number(p.area) || 0;
          if (area > 0) {
            let areaRange = 'نامشخص';
            if (area < 50) areaRange = 'کمتر از ۵۰ متر';
            else if (area < 80) areaRange = '۵۰ تا ۸۰ متر';
            else if (area < 120) areaRange = '۸۰ تا ۱۲۰ متر';
            else if (area < 200) areaRange = '۱۲۰ تا ۲۰۰ متر';
            else if (area < 500) areaRange = '۲۰۰ تا ۵۰۰ متر';
            else areaRange = 'بیش از ۵۰۰ متر';
            byAreaRange[areaRange] = (byAreaRange[areaRange] || 0) + 1;
          }

          // Age analysis
          const yearBuilt = Number(p.yearBuilt) || 0;
          if (yearBuilt > 0) {
            const age = new Date().getFullYear() - yearBuilt;
            let ageRange = 'نامشخص';
            if (age <= 5) ageRange = 'صفر تا ۵ سال';
            else if (age <= 10) ageRange = '۵ تا ۱۰ سال';
            else if (age <= 20) ageRange = '۱۰ تا ۲۰ سال';
            else if (age <= 30) ageRange = '۲۰ تا ۳۰ سال';
            else ageRange = 'بیش از ۳۰ سال';
            byAgeRange[ageRange] = (byAgeRange[ageRange] || 0) + 1;
          }

          if (p.listingType === 'rental' || p.rentalInfo) {
            rentalCount++;
            if ((p.rentalInfo)?.mortgage) totalMortgage += Number(p.rentalInfo.mortgage);
            if ((p.rentalInfo)?.rent) totalRent += Number(p.rentalInfo.rent);
          }
          if (p.listingType === 'sale' || p.saleInfo) {
            saleCount++;
            if ((p.saleInfo)?.price) totalSalePrice += Number(p.saleInfo.price);
          }
        });

        result.byType = byType;
        result.byStatus = byStatus;
        result.byRegion = byRegion;
        result.byDirection = byDirection;
        result.byBedrooms = byBedrooms;
        result.byPriceRange = byPriceRange;
        result.byAreaRange = byAreaRange;
        result.byAgeRange = byAgeRange;
        result.rentalCount = rentalCount;
        result.saleCount = saleCount;
        result.avgArea = totalArea / data.length;
        result.avgMortgage = rentalCount > 0 ? totalMortgage / rentalCount : 0;
        result.avgRent = rentalCount > 0 ? totalRent / rentalCount : 0;
        result.avgSalePrice = saleCount > 0 ? totalSalePrice / saleCount : 0;
        result.totalMortgage = totalMortgage;
        result.totalRent = totalRent;
        result.totalSalePrice = totalSalePrice;
        break;
      }
      case 'customers': {
        const bySource: Record<string, number> = {};
        const byRole: Record<string, number> = {};
        const byImportance: Record<string, number> = {};
        const byRegion: Record<string, number> = {};
        const byCooperation: Record<string, number> = {};
        let divarCount = 0;
        let contactedCount = 0;
        let vipCount = 0;

        data.forEach((c: any) => {
          const src = c.sourceRecords?.[0]?.source || c.source || 'UNKNOWN';
          bySource[src] = (bySource[src] || 0) + 1;
          if ((c.roles as unknown[])?.length) {
            (c.roles as unknown[]).forEach((r: any) => { const role = r.roleType || r.role || 'UNKNOWN'; byRole[role] = (byRole[role] || 0) + 1; });
          } else byRole['UNKNOWN'] = (byRole['UNKNOWN'] || 0) + 1;
          const imp = c.importance || 'NORMAL';
          byImportance[(imp as string)] = (byImportance[imp] || 0) + 1;
          if ((c.region)?.name) byRegion[c.region.name] = (byRegion[c.region.name] || 0) + 1;
          const coop = c.cooperationStatus || 'PENDING';
          byCooperation[(coop as string)] = (byCooperation[coop] || 0) + 1;
          if (src === 'DIVAR') divarCount++;
          if ((c.divarInfo)?.contacted || c.internalInfo) contactedCount++;
          if (imp === 'VIP' || imp >= 3) vipCount++;
        });

        result.bySource = bySource;
        result.byRole = byRole;
        result.byImportance = byImportance;
        result.byRegion = byRegion;
        result.byCooperation = byCooperation;
        result.divarCount = divarCount;
        result.contactedCount = contactedCount;
        result.vipCount = vipCount;
        result.contactRate = data.length > 0 ? Math.round((contactedCount / data.length) * 100) : 0;
        break;
      }
      case 'contracts': {
        const byStatus: Record<string, number> = {};
        const byPayment: Record<string, number> = {};
        const byRegion: Record<string, number> = {};
        const byDuration: Record<string, number> = {};
        let totalMortgage = 0;
        let totalRent = 0;
        let activeCount = 0;
        let nearEndCount = 0;
        let expiredCount = 0;
        let extendedCount = 0;
        let renewalRate = 0;

        data.forEach((c: any) => {
          const st = c.status || 'UNKNOWN';
          byStatus[(st as string)] = (byStatus[st] || 0) + 1;
          const pm = c.paymentMethod || 'UNKNOWN';
          byPayment[(pm as string)] = (byPayment[pm] || 0) + 1;
          if ((c.property)?.region?.name) byRegion[c.property.region.name] = (byRegion[c.property.region.name] || 0) + 1;
          if (c.mortgage) totalMortgage += Number(c.mortgage);
          if (c.rent) totalRent += Number(c.rent);
          if (st === 'ACTIVE') activeCount++;
          if (st === 'NEAR_END') nearEndCount++;
          if (st === 'EXPIRED') expiredCount++;
          if (st === 'EXTENDED') extendedCount++;

          // Duration analysis
          const dur = c.duration || c.contractDuration || 0;
          if (dur > 0) {
            let durRange = 'نامشخص';
            if (dur <= 6) durRange = 'کمتر از ۶ ماه';
            else if (dur <= 12) durRange = '۶ تا ۱۲ ماه';
            else if (dur <= 24) durRange = '۱ تا ۲ سال';
            else if (dur <= 36) durRange = '۲ تا ۳ سال';
            else durRange = 'بیش از ۳ سال';
            byDuration[durRange] = (byDuration[durRange] || 0) + 1;
          }
        });

        const totalCompleted = extendedCount + expiredCount;
        renewalRate = totalCompleted > 0 ? Math.round((extendedCount / totalCompleted) * 100) : 0;

        result.byStatus = byStatus;
        result.byPayment = byPayment;
        result.byRegion = byRegion;
        result.byDuration = byDuration;
        result.totalMortgage = totalMortgage;
        result.totalRent = totalRent;
        result.avgMortgage = data.length > 0 ? totalMortgage / data.length : 0;
        result.avgRent = data.length > 0 ? totalRent / data.length : 0;
        result.activeCount = activeCount;
        result.nearEndCount = nearEndCount;
        result.expiredCount = expiredCount;
        result.extendedCount = extendedCount;
        result.renewalRate = renewalRate;
        break;
      }
      case 'requirements': {
        const byType: Record<string, number> = {};
        const byStatus: Record<string, number> = {};
        const byPropertyType: Record<string, number> = {};
        const byRegion: Record<string, number> = {};
        const byUrgency: Record<string, number> = {};
        const byMatchScore: Record<string, number> = {};
        let totalBudget = 0;
        let matchedCount = 0;
        let dealDoneCount = 0;
        let cancelledCount = 0;

        data.forEach((r: any) => {
          const rt = r.type || 'UNKNOWN';
          byType[(rt as string)] = (byType[rt] || 0) + 1;
          const st = r.status || 'UNKNOWN';
          byStatus[(st as string)] = (byStatus[st] || 0) + 1;
          const pt = r.propertyType || 'UNKNOWN';
          byPropertyType[(pt as string)] = (byPropertyType[pt] || 0) + 1;
          if ((r.regions as unknown[])?.length) {
            (r.regions as unknown[]).forEach((reg: any) => { const name = (reg.region)?.name || reg.name || 'UNKNOWN'; byRegion[name] = (byRegion[name] || 0) + 1; });
          }
          const urg = r.urgency || 1;
          const urgLabel = urg >= 3 ? 'فوری' : urg >= 2 ? 'مهم' : 'عادی';
          byUrgency[urgLabel] = (byUrgency[urgLabel] || 0) + 1;
          if (r.budget) totalBudget += Number(r.budget);
          if ((r.matches as unknown[])?.length || st === 'MATCH_FOUND' || st === 'OPTION_PROPOSED') matchedCount++;
          if (st === 'DEAL_DONE') dealDoneCount++;
          if (st === 'CANCELLED') cancelledCount++;

          // Match score analysis
          if ((r.matches as unknown[])?.length) {
            (r.matches as unknown[]).forEach((m: any) => {
              const score = m.score || m.matchScore || 0;
              let scoreRange = 'نامشخص';
              if (score >= 80) scoreRange = '۸۰ تا ۱۰۰';
              else if (score >= 60) scoreRange = '۶۰ تا ۸۰';
              else if (score >= 40) scoreRange = '۴۰ تا ۶۰';
              else if (score >= 20) scoreRange = '۲۰ تا ۴۰';
              else scoreRange = 'کمتر از ۲۰';
              byMatchScore[scoreRange] = (byMatchScore[scoreRange] || 0) + 1;
            });
          }
        });

        result.byType = byType;
        result.byStatus = byStatus;
        result.byPropertyType = byPropertyType;
        result.byRegion = byRegion;
        result.byUrgency = byUrgency;
        result.byMatchScore = byMatchScore;
        result.totalBudget = totalBudget;
        result.avgBudget = data.length > 0 ? totalBudget / data.length : 0;
        result.matchedCount = matchedCount;
        result.dealDoneCount = dealDoneCount;
        result.cancelledCount = cancelledCount;
        result.matchRate = data.length > 0 ? Math.round((matchedCount / data.length) * 100) : 0;
        result.conversionRate = data.length > 0 ? Math.round((dealDoneCount / data.length) * 100) : 0;
        break;
      }
    }
    return result;
  }, [data, activeTab, dashboardData]);

  /* ── Prepare chart data from analytics ── */
  const chartData = useMemo(() => {
    if (!analytics) return {};
    const prepare = (obj: Record<string, number>, map?: Record<string, string>) =>
      Object.entries(obj).map(([k, v], i) => ({ name: map?.[k] || k, value: v, color: CHART_COLORS[i % CHART_COLORS.length] })).sort((a, b) => b.value - a.value);

    switch (activeTab) {
      case 'overview': return {
        // API returns these breakdowns as objects ({ KEY: count }) — prepare() converts to chart-ready [{name, value, color}]
        propertyTypeBreakdown: prepare(analytics.propertyTypeBreakdown || {}, PROPERTY_TYPE_MAP),
        regionalBreakdown: prepare(analytics.regionalBreakdown || {}),
        customerSourceBreakdown: prepare(analytics.customerSourceBreakdown || {}, CUSTOMER_SOURCE_MAP),
        contractStatusBreakdown: prepare(analytics.contractStatusBreakdown || {}),
        monthlyTrend: analytics.monthlyTrend || [],
        performanceBreakdown: analytics.performanceBreakdown ? Object.entries(analytics.performanceBreakdown).map(([k, v]: [string, unknown], i: number) => ({
          name: k, value: v, color: CHART_COLORS[i % CHART_COLORS.length]
        })) : [],
      };
      case 'properties': return {
        byType: prepare(analytics.byType, PROPERTY_TYPE_MAP),
        byStatus: prepare(analytics.byStatus, { ...RENTAL_STATUS_MAP, ...SALE_STATUS_MAP }),
        byRegion: prepare(analytics.byRegion),
        byDirection: prepare(analytics.byDirection, DIRECTION_MAP),
        byBedrooms: prepare(analytics.byBedrooms),
        byPriceRange: prepare(analytics.byPriceRange),
        byAreaRange: prepare(analytics.byAreaRange),
        byAgeRange: prepare(analytics.byAgeRange),
        rentalVsSale: [
          { name: 'اجاره', value: analytics.rentalCount, color: '#3b82f6' },
          { name: 'فروش', value: analytics.saleCount, color: '#10b981' },
        ],
      };
      case 'customers': return {
        bySource: prepare(analytics.bySource, CUSTOMER_SOURCE_MAP),
        byRole: prepare(analytics.byRole, CUSTOMER_ROLE_MAP),
        byImportance: prepare(analytics.byImportance, { VIP: 'VIP', IMPORTANT: 'مهم', NORMAL: 'عادی', LOW: 'کم اهمیت' }),
        byRegion: prepare(analytics.byRegion),
        byCooperation: prepare(analytics.byCooperation, COOPERATION_STATUS_MAP),
        acquisitionFunnel: [
          { name: 'کل مشتریان', value: analytics.total, color: '#3b82f6' },
          { name: 'تماس خورده', value: analytics.contactedCount, color: '#8b5cf6' },
          { name: 'VIP', value: analytics.vipCount, color: '#f59e0b' },
        ],
      };
      case 'contracts': return {
        byStatus: prepare(analytics.byStatus, CONTRACT_STATUS_MAP),
        byPayment: prepare(analytics.byPayment, PAYMENT_METHOD_MAP),
        byRegion: prepare(analytics.byRegion),
        byDuration: prepare(analytics.byDuration),
        renewalData: [
          { name: 'تمدید شده', value: analytics.extendedCount, color: '#10b981' },
          { name: 'منقضی', value: analytics.expiredCount, color: '#ef4444' },
          { name: 'فعال', value: analytics.activeCount, color: '#3b82f6' },
          { name: 'نزدیک پایان', value: analytics.nearEndCount, color: '#f59e0b' },
        ],
      };
      case 'requirements': return {
        byType: prepare(analytics.byType, REQUIREMENT_TYPE_MAP),
        byStatus: prepare(analytics.byStatus, REQUIREMENT_STATUS_MAP),
        byPropertyType: prepare(analytics.byPropertyType, PROPERTY_TYPE_MAP),
        byRegion: prepare(analytics.byRegion),
        byUrgency: prepare(analytics.byUrgency),
        byMatchScore: prepare(analytics.byMatchScore),
        conversionFunnel: [
          { name: 'کل درخواست‌ها', value: analytics.total, color: '#3b82f6' },
          { name: 'تطابق یافته', value: analytics.matchedCount, color: '#8b5cf6' },
          { name: 'معامله انجام شد', value: analytics.dealDoneCount, color: '#10b981' },
        ],
      };
      case 'financial': return {
        financialSummary: [
          { name: 'ارزش رهن', value: analytics.totalMortgageValue || 0, color: '#3b82f6' },
          { name: 'ارزش اجاره', value: analytics.totalRentValue || 0, color: '#10b981' },
          { name: 'ارزش فروش', value: analytics.totalSaleValue || 0, color: '#8b5cf6' },
        ],
        performanceBreakdown: analytics.performanceBreakdown ? Object.entries(analytics.performanceBreakdown).map(([k, v]: [string, unknown], i: number) => ({
          name: k, value: v, color: CHART_COLORS[i % CHART_COLORS.length]
        })) : [],
        monthlyTrend: analytics.monthlyTrend || [],
      };
      case 'comparative': return {
        // API returns these breakdowns as objects ({ KEY: count }) — prepare() converts to chart-ready [{name, value, color}]
        propertyTypeBreakdown: prepare(analytics.propertyTypeBreakdown || {}, PROPERTY_TYPE_MAP),
        regionalBreakdown: prepare(analytics.regionalBreakdown || {}),
        monthlyTrend: analytics.monthlyTrend || [],
        customerSourceBreakdown: prepare(analytics.customerSourceBreakdown || {}, CUSTOMER_SOURCE_MAP),
      };
      default: return {};
    }
  }, [analytics, activeTab]);

  /* ── Table Column Definitions ── */
  const tableColumns: Record<string, Array<{ key: string; label: string; render?: (v: any, row: any) => React.ReactNode }>> = useMemo(() => ({
    properties: [
      { key: 'title', label: 'عنوان', render: (v: any) => v || '-' },
      { key: 'propertyType', label: 'نوع', render: (v: any) => PROPERTY_TYPE_MAP[(v as string)] || v || '-' },
      { key: 'area', label: 'متراژ', render: (v: any) => v ? toPersianDigits(v) : '-' },
      { key: 'bedrooms', label: 'اتاق', render: (v: any) => v ? toPersianDigits(v) : '-' },
      { key: 'region', label: 'منطقه', render: (v: any) => v?.name || '-' },
      { key: 'status', label: 'وضعیت', render: (v: any, row: any) => {
        const st = row.rentalInfo?.fileStatus || row.saleInfo?.fileStatus || v;
        return <Badge variant="outline" className="text-[10px]">{RENTAL_STATUS_MAP[st] || SALE_STATUS_MAP[st] || st || '-'}</Badge>;
      }},
      { key: 'createdAt', label: 'تاریخ', render: (v: any) => formatDate(v) },
    ],
    customers: [
      { key: 'name', label: 'نام', render: (v: any) => v || '-' },
      { key: 'phone', label: 'تلفن', render: (v: any) => formatPhone(v) },
      { key: 'source', label: 'منبع', render: (v: any, row: any) => CUSTOMER_SOURCE_MAP[row.sourceRecords?.[0]?.source || v] || v || '-' },
      { key: 'importance', label: 'اهمیت', render: (v: any) => getImportanceLabel(v) },
      { key: 'region', label: 'منطقه', render: (v: any) => v?.name || '-' },
      { key: 'createdAt', label: 'تاریخ', render: (v: any) => formatDate(v) },
    ],
    contracts: [
      { key: 'contractNumber', label: 'شماره', render: (v: any) => v ? toPersianDigits(v) : '-' },
      { key: 'mortgage', label: 'رهن', render: (v: any) => formatMoneyShort(v) },
      { key: 'rent', label: 'اجاره', render: (v: any) => formatMoneyShort(v) },
      { key: 'status', label: 'وضعیت', render: (v: any) => <Badge variant="outline" className="text-[10px]">{CONTRACT_STATUS_MAP[(v as string)] || v || '-'}</Badge> },
      { key: 'paymentMethod', label: 'پرداخت', render: (v: any) => PAYMENT_METHOD_MAP[(v as string)] || v || '-' },
      { key: 'startDate', label: 'شروع', render: (v: any) => formatDate(v) },
      { key: 'endDate', label: 'پایان', render: (v: any) => formatDate(v) },
    ],
    requirements: [
      { key: 'type', label: 'نوع', render: (v: any) => REQUIREMENT_TYPE_MAP[(v as string)] || v || '-' },
      { key: 'propertyType', label: 'نوع ملک', render: (v: any) => PROPERTY_TYPE_MAP[(v as string)] || v || '-' },
      { key: 'budget', label: 'بودجه', render: (v: any) => formatMoneyShort(v) },
      { key: 'urgency', label: 'فوریت', render: (v: any) => getUrgencyLabel(v) },
      { key: 'status', label: 'وضعیت', render: (v: any) => <Badge variant="outline" className="text-[10px]">{REQUIREMENT_STATUS_MAP[(v as string)] || v || '-'}</Badge> },
      { key: 'createdAt', label: 'تاریخ', render: (v: any) => formatDate(v) },
    ],
  }), []);

  /* ── Active Tab Label ── */
  const activeTabLabel = REPORT_TABS.find(t => t.id === activeTab)?.label || '';

  /* ── Render Section ── */
  const renderContent = () => {
    if (loading) {
      return (
        <div className="space-y-6">
          <SkeletonGrid count={4} />
          <SkeletonCharts count={4} />
        </div>
      );
    }

    if (!analytics && (activeTab !== 'overview' && activeTab !== 'financial' && activeTab !== 'comparative')) {
      return <EmptyState icon={BarChart3} title="داده‌ای برای نمایش وجود ندارد" description="با تغییر فیلترها یا ثبت داده جدید، نمودارها نمایش داده خواهند شد" />;
    }

    if (!dashboardData && (activeTab === 'overview' || activeTab === 'financial' || activeTab === 'comparative')) {
      return <EmptyState icon={BarChart3} title="داده‌ای برای نمایش وجود ندارد" description="داده‌های داشبورد در دسترس نیست" />;
    }

    return (
      <StaggerContainer stagger={0.06} className="space-y-6">
        {/* ═══════════════════════════════════════════
            TAB 1: خلاصه مدیر (Executive Summary)
            ═══════════════════════════════════════════ */}
        {activeTab === 'overview' && (
          <>
            {/* KPIs */}
            <StaggerItem>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <KPICard icon={Home} label="کل املاک" value={analytics?.totalProperties || 0} color="text-crm-primary" bgColor="bg-crm-primary/10" trend="up" trendLabel="٪" />
                <KPICard icon={Users} label="کل مشتریان" value={analytics?.totalCustomers || 0} color="text-crm-success" bgColor="bg-crm-success/10" />
                <KPICard icon={FileText} label="قراردادهای فعال" value={analytics?.activeContracts || 0} color="text-crm-brand" bgColor="bg-crm-brand/10" />
                <KPICard icon={CircleDollarSign} label="ارزش رهن کل" value={formatMoneyShort(analytics?.totalMortgageValue || 0)} color="text-crm-warning" bgColor="bg-crm-warning/10" />
              </div>
            </StaggerItem>

            {/* Secondary KPIs */}
            <StaggerItem>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <KPICard icon={ClipboardList} label="کل درخواست‌ها" value={analytics?.totalRequirements || 0} color="text-crm-primary" bgColor="bg-crm-primary/10" />
                <KPICard icon={CalendarClock} label="نزدیک سررسید" value={analytics?.nearEndContracts || 0} color="text-crm-danger" bgColor="bg-crm-danger/10" />
                <KPICard icon={Target} label="نرخ تطابق" value={toPersianDigits(analytics?.matchRate || 0) + '٪'} color="text-crm-success" bgColor="bg-crm-success/10" />
                <KPICard icon={Gauge} label="شاخص عملکرد" value={toPersianDigits(analytics?.performanceIndex || 0)} color="text-crm-warning" bgColor="bg-crm-warning/10" suffix="از ۱۰۰" />
              </div>
            </StaggerItem>

            {/* Monthly Trend Chart */}
            <StaggerItem>
              <ChartCard title="روند ماهانه" icon={TrendingUp} delay={0.1}>
                {(chartData.monthlyTrend?.length ?? 0) > 0 ? (
                  <ResponsiveContainer width="100%" height={320}>
                    <ComposedChart data={chartData.monthlyTrend} margin={{ top: 10, right: 30, left: 10, bottom: 5 }}>
                      <defs>
                        <linearGradient id="overviewGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.3} />
                          <stop offset="100%" stopColor="#3b82f6" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--crm-border)" opacity={0.2} />
                      <XAxis dataKey="name" tick={AXIS_TICK_STYLE} />
                      <YAxis tick={AXIS_TICK_STYLE} tickFormatter={persianTickFormatter} />
                      <RechartsTooltip content={<CustomTooltip />} />
                      <Legend formatter={persianLegendFormatter} iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, fontFamily: 'Vazirmatn' }} />
                      <Area type="monotone" dataKey="properties" name="املاک" fill="url(#overviewGradient)" stroke="#3b82f6" strokeWidth={2} />
                      <Bar dataKey="contracts" name="قراردادها" fill="#10b981" radius={[4, 4, 0, 0]} opacity={0.7} />
                      <Line type="monotone" dataKey="customers" name="مشتریان" stroke="#f59e0b" strokeWidth={2} dot={{ r: 3 }} />
                    </ComposedChart>
                  </ResponsiveContainer>
                ) : (
                  <EmptyState icon={TrendingUp} title="داده روند ماهانه موجود نیست" />
                )}
              </ChartCard>
            </StaggerItem>

            {/* Property Type + Contract Status */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <StaggerItem>
                <ChartCard title="توزیع انواع ملک" icon={PieChartIcon} delay={0.15}>
                  {(chartData.propertyTypeBreakdown?.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={280}>
                      <PieChart>
                        <Pie data={chartData.propertyTypeBreakdown} cx="50%" cy="50%" outerRadius={95} innerRadius={50} dataKey="value" nameKey="name" label={renderPersianPieLabel} labelLine={false} animationBegin={0} animationDuration={800}>
                          {(chartData.propertyTypeBreakdown ?? []).map((entry: any, i: number) => <Cell key={i} fill={entry.color} stroke="transparent" />)}
                        </Pie>
                        <RechartsTooltip content={<CustomTooltip />} />
                        <Legend formatter={persianLegendFormatter} iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, fontFamily: 'Vazirmatn' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState icon={PieChartIcon} title="داده‌ای موجود نیست" />
                  )}
                </ChartCard>
              </StaggerItem>

              <StaggerItem>
                <ChartCard title="وضعیت قراردادها" icon={FileText} delay={0.2}>
                  {(chartData.contractStatusBreakdown?.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={280}>
                      <BarChart data={chartData.contractStatusBreakdown} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--crm-border)" opacity={0.2} />
                        <XAxis type="number" tickFormatter={persianTickFormatter} tick={AXIS_TICK_STYLE} />
                        <YAxis type="category" dataKey="name" tick={AXIS_TICK_STYLE} width={90} />
                        <RechartsTooltip content={<CustomTooltip />} />
                        <Bar dataKey="value" name="count" radius={[0, 6, 6, 0]} animationDuration={800}>
                          {(chartData.contractStatusBreakdown ?? []).map((entry: any, i: number) => <Cell key={i} fill={entry.color} />)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState icon={FileText} title="داده‌ای موجود نیست" />
                  )}
                </ChartCard>
              </StaggerItem>
            </div>

            {/* Regional + Customer Source */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <StaggerItem>
                <ChartCard title="توزیع مناطق" icon={MapPin} delay={0.25}>
                  {(chartData.regionalBreakdown?.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={280}>
                      <BarChart data={(chartData.regionalBreakdown ?? []).slice(0, 10)} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--crm-border)" opacity={0.2} />
                        <XAxis dataKey="name" tick={AXIS_TICK_STYLE} />
                        <YAxis tick={AXIS_TICK_STYLE} tickFormatter={persianTickFormatter} />
                        <RechartsTooltip content={<CustomTooltip />} />
                        <Bar dataKey="value" name="count" radius={[6, 6, 0, 0]} animationDuration={800}>
                          {(chartData.regionalBreakdown ?? []).slice(0, 10).map((entry: any, i: number) => <Cell key={i} fill={entry.color} />)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState icon={MapPin} title="داده‌ای موجود نیست" />
                  )}
                </ChartCard>
              </StaggerItem>

              <StaggerItem>
                <ChartCard title="منابع مشتریان" icon={Users} delay={0.3}>
                  {(chartData.customerSourceBreakdown?.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={280}>
                      <PieChart>
                        <Pie data={chartData.customerSourceBreakdown} cx="50%" cy="50%" outerRadius={95} innerRadius={50} dataKey="value" nameKey="name" label={renderPersianPieLabel} labelLine={false} animationBegin={0} animationDuration={800}>
                          {(chartData.customerSourceBreakdown ?? []).map((entry: any, i: number) => <Cell key={i} fill={entry.color} stroke="transparent" />)}
                        </Pie>
                        <RechartsTooltip content={<CustomTooltip />} />
                        <Legend formatter={persianLegendFormatter} iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, fontFamily: 'Vazirmatn' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState icon={Users} title="داده‌ای موجود نیست" />
                  )}
                </ChartCard>
              </StaggerItem>
            </div>

            {/* Performance Radar */}
            <StaggerItem>
              <ChartCard title="شاخص عملکرد" icon={Gauge} delay={0.35}>
                {(chartData.performanceBreakdown?.length ?? 0) > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <ResponsiveContainer width="100%" height={300}>
                      <RadarChart data={chartData.performanceBreakdown}>
                        <PolarGrid stroke="var(--crm-border)" opacity={0.3} />
                        <PolarAngleAxis dataKey="name" tick={AXIS_TICK_STYLE} />
                        <PolarRadiusAxis angle={90} domain={[0, 100]} tickFormatter={persianTickFormatter} tick={AXIS_TICK_STYLE} />
                        <Radar name="عملکرد" dataKey="value" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.2} strokeWidth={2} />
                        <RechartsTooltip content={<CustomTooltip />} />
                      </RadarChart>
                    </ResponsiveContainer>
                    <div className="space-y-3">
                      {(chartData.performanceBreakdown ?? []).map((item: any) => (
                        <div key={item.name}>
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-sm text-crm-text">{item.name}</span>
                            <span className="text-sm font-bold" style={{ color: item.color }}>{toPersianDigits((item.value as string | number))}٪</span>
                          </div>
                          <div className="h-2.5 bg-crm-surface2/60 rounded-full overflow-hidden">
                            <motion.div className="h-full rounded-full" style={{ backgroundColor: item.color }}
                              initial={{ width: 0 }} animate={{ width: `${Math.min((item.value, 100 as number))}%` }}
                              transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <EmptyState icon={Gauge} title="داده عملکرد موجود نیست" />
                )}
              </ChartCard>
            </StaggerItem>
          </>
        )}

        {/* ═══════════════════════════════════════════
            TAB 2: تحلیل املاک (Property Analysis)
            ═══════════════════════════════════════════ */}
        {activeTab === 'properties' && analytics && (
          <>
            {/* KPIs */}
            <StaggerItem>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <KPICard icon={Home} label="کل املاک" value={analytics.total} color="text-crm-primary" bgColor="bg-crm-primary/10" />
                <KPICard icon={Building2} label="اجاره‌ای" value={analytics.rentalCount} color="text-crm-success" bgColor="bg-crm-success/10" />
                <KPICard icon={Landmark} label="فروشی" value={analytics.saleCount} color="text-crm-brand" bgColor="bg-crm-brand/10" />
                <KPICard icon={Gauge} label="میانگین متراژ" value={Math.round(analytics.avgArea)} color="text-crm-warning" bgColor="bg-crm-warning/10" suffix="م‌م" />
              </div>
            </StaggerItem>

            {/* Property Type + Rental vs Sale */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <StaggerItem>
                <ChartCard title="توزیع انواع ملک" icon={PieChartIcon} delay={0.1}>
                  {(chartData.byType?.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <PieChart>
                        <Pie data={chartData.byType} cx="50%" cy="50%" outerRadius={100} innerRadius={50} dataKey="value" nameKey="name" label={renderPersianPieLabel} labelLine={false} animationBegin={0} animationDuration={800}>
                          {(chartData.byType ?? []).map((entry: any, i: number) => <Cell key={i} fill={entry.color} stroke="transparent" />)}
                        </Pie>
                        <RechartsTooltip content={<CustomTooltip />} />
                        <Legend formatter={persianLegendFormatter} iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, fontFamily: 'Vazirmatn' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState icon={PieChartIcon} title="داده‌ای موجود نیست" />
                  )}
                </ChartCard>
              </StaggerItem>

              <StaggerItem>
                <ChartCard title="اجاره‌ای در برابر فروشی" icon={ArrowLeftRight} delay={0.15}>
                  {(chartData.rentalVsSale?.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <PieChart>
                        <Pie data={chartData.rentalVsSale} cx="50%" cy="50%" outerRadius={100} innerRadius={50} dataKey="value" nameKey="name" label={renderPersianPieLabel} labelLine={false} animationBegin={0} animationDuration={800}>
                          {(chartData.rentalVsSale ?? []).map((entry: any, i: number) => <Cell key={i} fill={entry.color} stroke="transparent" />)}
                        </Pie>
                        <RechartsTooltip content={<CustomTooltip />} />
                        <Legend formatter={persianLegendFormatter} iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, fontFamily: 'Vazirmatn' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState icon={ArrowLeftRight} title="داده‌ای موجود نیست" />
                  )}
                </ChartCard>
              </StaggerItem>
            </div>

            {/* Region + Status */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <StaggerItem>
                <ChartCard title="املاک بر اساس منطقه" icon={MapPin} delay={0.2}>
                  {(chartData.byRegion?.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={(chartData.byRegion ?? []).slice(0, 10)} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--crm-border)" opacity={0.2} />
                        <XAxis dataKey="name" tick={AXIS_TICK_STYLE} />
                        <YAxis tick={AXIS_TICK_STYLE} tickFormatter={persianTickFormatter} />
                        <RechartsTooltip content={<CustomTooltip />} />
                        <Bar dataKey="value" name="count" radius={[6, 6, 0, 0]} animationDuration={800}>
                          {(chartData.byRegion ?? []).slice(0, 10).map((entry: any, i: number) => <Cell key={i} fill={entry.color} />)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState icon={MapPin} title="داده‌ای موجود نیست" />
                  )}
                </ChartCard>
              </StaggerItem>

              <StaggerItem>
                <ChartCard title="توزیع وضعیت" icon={BarChart3} delay={0.25}>
                  {(chartData.byStatus?.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={chartData.byStatus} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--crm-border)" opacity={0.2} />
                        <XAxis type="number" tickFormatter={persianTickFormatter} tick={AXIS_TICK_STYLE} />
                        <YAxis type="category" dataKey="name" tick={AXIS_TICK_STYLE} width={90} />
                        <RechartsTooltip content={<CustomTooltip />} />
                        <Bar dataKey="value" name="count" radius={[0, 6, 6, 0]} animationDuration={800}>
                          {(chartData.byStatus ?? []).map((entry: any, i: number) => <Cell key={i} fill={entry.color} />)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState icon={BarChart3} title="داده‌ای موجود نیست" />
                  )}
                </ChartCard>
              </StaggerItem>
            </div>

            {/* Area Range + Price Range */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <StaggerItem>
                <ChartCard title="تحلیل متراژ" icon={Layers} delay={0.3}>
                  {(chartData.byAreaRange?.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={280}>
                      <BarChart data={chartData.byAreaRange} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--crm-border)" opacity={0.2} />
                        <XAxis dataKey="name" tick={AXIS_TICK_STYLE} />
                        <YAxis tick={AXIS_TICK_STYLE} tickFormatter={persianTickFormatter} />
                        <RechartsTooltip content={<CustomTooltip />} />
                        <Bar dataKey="value" name="count" fill="#06b6d4" radius={[6, 6, 0, 0]} animationDuration={800} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState icon={Layers} title="داده متراژ موجود نیست" />
                  )}
                </ChartCard>
              </StaggerItem>

              <StaggerItem>
                <ChartCard title="تحلیل محدوده قیمت" icon={CircleDollarSign} delay={0.35}>
                  {(chartData.byPriceRange?.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={280}>
                      <BarChart data={chartData.byPriceRange} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--crm-border)" opacity={0.2} />
                        <XAxis dataKey="name" tick={AXIS_TICK_STYLE} />
                        <YAxis tick={AXIS_TICK_STYLE} tickFormatter={persianTickFormatter} />
                        <RechartsTooltip content={<CustomTooltip />} />
                        <Bar dataKey="value" name="count" fill="#8b5cf6" radius={[6, 6, 0, 0]} animationDuration={800} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState icon={CircleDollarSign} title="داده قیمت موجود نیست" />
                  )}
                </ChartCard>
              </StaggerItem>
            </div>

            {/* Age Analysis + Direction */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <StaggerItem>
                <ChartCard title="تحلیل عمر ملک" icon={Clock} delay={0.4}>
                  {(chartData.byAgeRange?.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={280}>
                      <BarChart data={chartData.byAgeRange} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--crm-border)" opacity={0.2} />
                        <XAxis dataKey="name" tick={AXIS_TICK_STYLE} />
                        <YAxis tick={AXIS_TICK_STYLE} tickFormatter={persianTickFormatter} />
                        <RechartsTooltip content={<CustomTooltip />} />
                        <Bar dataKey="value" name="count" fill="#f59e0b" radius={[6, 6, 0, 0]} animationDuration={800} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState icon={Clock} title="داده عمر ملک موجود نیست" />
                  )}
                </ChartCard>
              </StaggerItem>

              <StaggerItem>
                <ChartCard title="جهت ملک" icon={Compass} delay={0.45}>
                  {(chartData.byDirection?.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={280}>
                      <PieChart>
                        <Pie data={chartData.byDirection} cx="50%" cy="50%" outerRadius={90} innerRadius={45} dataKey="value" nameKey="name" label={renderPersianPieLabel} labelLine={false} animationBegin={0} animationDuration={800}>
                          {(chartData.byDirection ?? []).map((entry: any, i: number) => <Cell key={i} fill={entry.color} stroke="transparent" />)}
                        </Pie>
                        <RechartsTooltip content={<CustomTooltip />} />
                        <Legend formatter={persianLegendFormatter} iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, fontFamily: 'Vazirmatn' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState icon={Compass} title="داده جهت ملک موجود نیست" />
                  )}
                </ChartCard>
              </StaggerItem>
            </div>

            {/* Financial Summary */}
            {analytics.totalMortgage > 0 && (
              <StaggerItem>
                <ChartCard title="خلاصه مالی" icon={CircleDollarSign} delay={0.5}>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="p-4 rounded-xl bg-gradient-to-br from-crm-primary/10 to-crm-primary/5 border border-crm-primary/20">
                      <p className="text-xs text-crm-text-muted mb-1">جمع رهن</p>
                      <p className="text-lg font-bold text-crm-primary">{formatMoneyShort(analytics.totalMortgage)}</p>
                      <p className="text-xs text-crm-text-muted mt-1">میانگین: {formatMoneyShort(analytics.avgMortgage)}</p>
                    </div>
                    <div className="p-4 rounded-xl bg-gradient-to-br from-crm-success/10 to-crm-success/5 border border-crm-success/20">
                      <p className="text-xs text-crm-text-muted mb-1">جمع اجاره</p>
                      <p className="text-lg font-bold text-crm-success">{formatMoneyShort(analytics.totalRent)}</p>
                      <p className="text-xs text-crm-text-muted mt-1">میانگین: {formatMoneyShort(analytics.avgRent)}</p>
                    </div>
                    <div className="p-4 rounded-xl bg-gradient-to-br from-crm-brand/10 to-crm-brand/5 border border-crm-brand/20">
                      <p className="text-xs text-crm-text-muted mb-1">جمع قیمت فروش</p>
                      <p className="text-lg font-bold text-crm-brand">{formatMoneyShort(analytics.totalSalePrice)}</p>
                      <p className="text-xs text-crm-text-muted mt-1">میانگین: {formatMoneyShort(analytics.avgSalePrice)}</p>
                    </div>
                  </div>
                </ChartCard>
              </StaggerItem>
            )}

            {/* Detailed Comparison */}
            <StaggerItem>
              <ChartCard title="مقایسه تفصیلی" icon={Boxes} delay={0.55}>
                <div className="space-y-3">
                  {chartData.byType?.slice(0, 8).map((item: any) => (
                    <ProgressBar key={item.name} value={item.value} max={analytics.total} color={item.color} label={item.name} />
                  ))}
                </div>
              </ChartCard>
            </StaggerItem>

            {/* Data Table */}
            <StaggerItem>
              <ChartCard title="جدول داده‌ها" icon={List} delay={0.6}>
                <div className="max-h-96 overflow-y-auto custom-scrollbar">
                  <Table>
                    <TableHeader>
                      <TableRow className="border-b border-crm-border/30 hover:bg-transparent">
                        {tableColumns.properties?.map(col => (
                          <SortableTH key={col.key} label={col.label} sortKey={col.key} currentSort={sortConfig} onSort={handleSort} />
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {sortedData.slice(0, 100).map((row: any, i: number) => (
                        <TableRow key={row.id || i} className="border-b border-crm-border/20 hover:bg-crm-primary/5 transition-colors">
                          {tableColumns.properties?.map(col => (
                            <TableCell key={col.key} className="text-sm py-2">
                              {col.render ? col.render(row[col.key], row) : (row[col.key] ?? '-')}
                            </TableCell>
                          ))}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                {data.length > 100 && (
                  <p className="text-xs text-crm-text-muted mt-2 text-center">
                    نمایش {toPersianDigits(100)} رکورد از {toPersianDigits(data.length)} رکورد
                  </p>
                )}
              </ChartCard>
            </StaggerItem>
          </>
        )}

        {/* ═══════════════════════════════════════════
            TAB 3: تحلیل مشتریان (Customer Analysis)
            ═══════════════════════════════════════════ */}
        {activeTab === 'customers' && analytics && (
          <>
            {/* KPIs */}
            <StaggerItem>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <KPICard icon={Users} label="کل مشتریان" value={analytics.total} color="text-crm-primary" bgColor="bg-crm-primary/10" />
                <KPICard icon={Smartphone} label="مشتریان دیوار" value={analytics.divarCount} color="text-crm-success" bgColor="bg-crm-success/10" />
                <KPICard icon={PhoneCall} label="تماس خورده" value={analytics.contactedCount} color="text-crm-brand" bgColor="bg-crm-brand/10" />
                <KPICard icon={Target} label="نرخ تماس" value={toPersianDigits(analytics.contactRate) + '٪'} color="text-crm-warning" bgColor="bg-crm-warning/10" />
              </div>
            </StaggerItem>

            {/* Source + Role */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <StaggerItem>
                <ChartCard title="منابع مشتریان" icon={Users} delay={0.1}>
                  {(chartData.bySource?.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <PieChart>
                        <Pie data={chartData.bySource} cx="50%" cy="50%" outerRadius={100} innerRadius={50} dataKey="value" nameKey="name" label={renderPersianPieLabel} labelLine={false} animationBegin={0} animationDuration={800}>
                          {(chartData.bySource ?? []).map((entry: any, i: number) => <Cell key={i} fill={entry.color} stroke="transparent" />)}
                        </Pie>
                        <RechartsTooltip content={<CustomTooltip />} />
                        <Legend formatter={persianLegendFormatter} iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, fontFamily: 'Vazirmatn' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState icon={Users} title="داده‌ای موجود نیست" />
                  )}
                </ChartCard>
              </StaggerItem>

              <StaggerItem>
                <ChartCard title="نقش مشتریان" icon={Award} delay={0.15}>
                  {(chartData.byRole?.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={chartData.byRole} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--crm-border)" opacity={0.2} />
                        <XAxis type="number" tickFormatter={persianTickFormatter} tick={AXIS_TICK_STYLE} />
                        <YAxis type="category" dataKey="name" tick={AXIS_TICK_STYLE} width={90} />
                        <RechartsTooltip content={<CustomTooltip />} />
                        <Bar dataKey="value" name="count" radius={[0, 6, 6, 0]} animationDuration={800}>
                          {(chartData.byRole ?? []).map((entry: any, i: number) => <Cell key={i} fill={entry.color} />)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState icon={Award} title="داده‌ای موجود نیست" />
                  )}
                </ChartCard>
              </StaggerItem>
            </div>

            {/* Acquisition Funnel + Importance */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <StaggerItem>
                <ChartCard title="قیف جذب مشتری" icon={Filter} delay={0.2}>
                  {(chartData.acquisitionFunnel?.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={chartData.acquisitionFunnel} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--crm-border)" opacity={0.2} />
                        <XAxis type="number" tickFormatter={persianTickFormatter} tick={AXIS_TICK_STYLE} />
                        <YAxis type="category" dataKey="name" tick={AXIS_TICK_STYLE} width={110} />
                        <RechartsTooltip content={<CustomTooltip />} />
                        <Bar dataKey="value" name="count" radius={[0, 8, 8, 0]} animationDuration={800}>
                          {(chartData.acquisitionFunnel ?? []).map((entry: any, i: number) => <Cell key={i} fill={entry.color} />)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState icon={Filter} title="داده‌ای موجود نیست" />
                  )}
                </ChartCard>
              </StaggerItem>

              <StaggerItem>
                <ChartCard title="سطح اهمیت" icon={Star} delay={0.25}>
                  {(chartData.byImportance?.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <PieChart>
                        <Pie data={chartData.byImportance} cx="50%" cy="50%" outerRadius={100} innerRadius={50} dataKey="value" nameKey="name" label={renderPersianPieLabel} labelLine={false} animationBegin={0} animationDuration={800}>
                          {(chartData.byImportance ?? []).map((entry: any, i: number) => <Cell key={i} fill={entry.color} stroke="transparent" />)}
                        </Pie>
                        <RechartsTooltip content={<CustomTooltip />} />
                        <Legend formatter={persianLegendFormatter} iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, fontFamily: 'Vazirmatn' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState icon={Star} title="داده‌ای موجود نیست" />
                  )}
                </ChartCard>
              </StaggerItem>
            </div>

            {/* Region + Cooperation */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <StaggerItem>
                <ChartCard title="توزیع مناطق" icon={MapPin} delay={0.3}>
                  {(chartData.byRegion?.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={280}>
                      <BarChart data={(chartData.byRegion ?? []).slice(0, 10)} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--crm-border)" opacity={0.2} />
                        <XAxis dataKey="name" tick={AXIS_TICK_STYLE} />
                        <YAxis tick={AXIS_TICK_STYLE} tickFormatter={persianTickFormatter} />
                        <RechartsTooltip content={<CustomTooltip />} />
                        <Bar dataKey="value" name="count" radius={[6, 6, 0, 0]} animationDuration={800}>
                          {(chartData.byRegion ?? []).slice(0, 10).map((entry: any, i: number) => <Cell key={i} fill={entry.color} />)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState icon={MapPin} title="داده‌ای موجود نیست" />
                  )}
                </ChartCard>
              </StaggerItem>

              <StaggerItem>
                <ChartCard title="وضعیت همکاری" icon={Handshake} delay={0.35}>
                  {(chartData.byCooperation?.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={280}>
                      <PieChart>
                        <Pie data={chartData.byCooperation} cx="50%" cy="50%" outerRadius={90} innerRadius={45} dataKey="value" nameKey="name" label={renderPersianPieLabel} labelLine={false} animationBegin={0} animationDuration={800}>
                          {(chartData.byCooperation ?? []).map((entry: any, i: number) => <Cell key={i} fill={entry.color} stroke="transparent" />)}
                        </Pie>
                        <RechartsTooltip content={<CustomTooltip />} />
                        <Legend formatter={persianLegendFormatter} iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, fontFamily: 'Vazirmatn' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState icon={Handshake} title="داده‌ای موجود نیست" />
                  )}
                </ChartCard>
              </StaggerItem>
            </div>

            {/* Data Table */}
            <StaggerItem>
              <ChartCard title="جدول مشتریان" icon={List} delay={0.4}>
                <div className="max-h-96 overflow-y-auto custom-scrollbar">
                  <Table>
                    <TableHeader>
                      <TableRow className="border-b border-crm-border/30 hover:bg-transparent">
                        {tableColumns.customers?.map(col => (
                          <SortableTH key={col.key} label={col.label} sortKey={col.key} currentSort={sortConfig} onSort={handleSort} />
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {sortedData.slice(0, 100).map((row: any, i: number) => (
                        <TableRow key={row.id || i} className="border-b border-crm-border/20 hover:bg-crm-primary/5 transition-colors">
                          {tableColumns.customers?.map(col => (
                            <TableCell key={col.key} className="text-sm py-2">
                              {col.render ? col.render(row[col.key], row) : (row[col.key] ?? '-')}
                            </TableCell>
                          ))}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </ChartCard>
            </StaggerItem>
          </>
        )}

        {/* ═══════════════════════════════════════════
            TAB 4: تحلیل قراردادها (Contract Analysis)
            ═══════════════════════════════════════════ */}
        {activeTab === 'contracts' && analytics && (
          <>
            {/* KPIs */}
            <StaggerItem>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <KPICard icon={FileText} label="کل قراردادها" value={analytics.total} color="text-crm-primary" bgColor="bg-crm-primary/10" />
                <KPICard icon={CheckCircle2} label="فعال" value={analytics.activeCount} color="text-crm-success" bgColor="bg-crm-success/10" />
                <KPICard icon={CalendarClock} label="نزدیک سررسید" value={analytics.nearEndCount} color="text-crm-warning" bgColor="bg-crm-warning/10" />
                <KPICard icon={CircleDollarSign} label="میانگین رهن" value={formatMoneyShort(analytics.avgMortgage)} color="text-crm-brand" bgColor="bg-crm-brand/10" />
              </div>
            </StaggerItem>

            {/* Secondary KPIs */}
            <StaggerItem>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <KPICard icon={CircleDollarSign} label="میانگین اجاره" value={formatMoneyShort(analytics.avgRent)} color="text-crm-success" bgColor="bg-crm-success/10" />
                <KPICard icon={Sparkles} label="تمدید شده" value={analytics.extendedCount} color="text-crm-primary" bgColor="bg-crm-primary/10" />
                <KPICard icon={AlertCircle} label="منقضی" value={analytics.expiredCount} color="text-crm-danger" bgColor="bg-crm-danger/10" />
                <KPICard icon={TrendingUp} label="نرخ تمدید" value={toPersianDigits(analytics.renewalRate) + '٪'} color="text-crm-warning" bgColor="bg-crm-warning/10" />
              </div>
            </StaggerItem>

            {/* Status + Renewal */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <StaggerItem>
                <ChartCard title="توزیع وضعیت قراردادها" icon={BarChart3} delay={0.1}>
                  {(chartData.byStatus?.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={chartData.byStatus} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--crm-border)" opacity={0.2} />
                        <XAxis type="number" tickFormatter={persianTickFormatter} tick={AXIS_TICK_STYLE} />
                        <YAxis type="category" dataKey="name" tick={AXIS_TICK_STYLE} width={90} />
                        <RechartsTooltip content={<CustomTooltip />} />
                        <Bar dataKey="value" name="count" radius={[0, 6, 6, 0]} animationDuration={800}>
                          {(chartData.byStatus ?? []).map((entry: any, i: number) => <Cell key={i} fill={entry.color} />)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState icon={BarChart3} title="داده‌ای موجود نیست" />
                  )}
                </ChartCard>
              </StaggerItem>

              <StaggerItem>
                <ChartCard title="نرخ تمدید" icon={Sparkles} delay={0.15}>
                  {(chartData.renewalData?.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <PieChart>
                        <Pie data={chartData.renewalData} cx="50%" cy="50%" outerRadius={100} innerRadius={50} dataKey="value" nameKey="name" label={renderPersianPieLabel} labelLine={false} animationBegin={0} animationDuration={800}>
                          {(chartData.renewalData ?? []).map((entry: any, i: number) => <Cell key={i} fill={entry.color} stroke="transparent" />)}
                        </Pie>
                        <RechartsTooltip content={<CustomTooltip />} />
                        <Legend formatter={persianLegendFormatter} iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, fontFamily: 'Vazirmatn' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState icon={Sparkles} title="داده‌ای موجود نیست" />
                  )}
                </ChartCard>
              </StaggerItem>
            </div>

            {/* Payment Method + Duration */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <StaggerItem>
                <ChartCard title="روش‌های پرداخت" icon={CircleDollarSign} delay={0.2}>
                  {(chartData.byPayment?.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <PieChart>
                        <Pie data={chartData.byPayment} cx="50%" cy="50%" outerRadius={100} innerRadius={50} dataKey="value" nameKey="name" label={renderPersianPieLabel} labelLine={false} animationBegin={0} animationDuration={800}>
                          {(chartData.byPayment ?? []).map((entry: any, i: number) => <Cell key={i} fill={entry.color} stroke="transparent" />)}
                        </Pie>
                        <RechartsTooltip content={<CustomTooltip />} />
                        <Legend formatter={persianLegendFormatter} iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, fontFamily: 'Vazirmatn' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState icon={CircleDollarSign} title="داده‌ای موجود نیست" />
                  )}
                </ChartCard>
              </StaggerItem>

              <StaggerItem>
                <ChartCard title="تحلیل مدت قرارداد" icon={Clock} delay={0.25}>
                  {(chartData.byDuration?.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={chartData.byDuration} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--crm-border)" opacity={0.2} />
                        <XAxis dataKey="name" tick={AXIS_TICK_STYLE} />
                        <YAxis tick={AXIS_TICK_STYLE} tickFormatter={persianTickFormatter} />
                        <RechartsTooltip content={<CustomTooltip />} />
                        <Bar dataKey="value" name="count" fill="#06b6d4" radius={[6, 6, 0, 0]} animationDuration={800} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState icon={Clock} title="داده مدت قرارداد موجود نیست" />
                  )}
                </ChartCard>
              </StaggerItem>
            </div>

            {/* Region + Financial Summary */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <StaggerItem>
                <ChartCard title="توزیع مناطق" icon={MapPin} delay={0.3}>
                  {(chartData.byRegion?.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={280}>
                      <BarChart data={(chartData.byRegion ?? []).slice(0, 10)} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--crm-border)" opacity={0.2} />
                        <XAxis dataKey="name" tick={AXIS_TICK_STYLE} />
                        <YAxis tick={AXIS_TICK_STYLE} tickFormatter={persianTickFormatter} />
                        <RechartsTooltip content={<CustomTooltip />} />
                        <Bar dataKey="value" name="count" radius={[6, 6, 0, 0]} animationDuration={800}>
                          {(chartData.byRegion ?? []).slice(0, 10).map((entry: any, i: number) => <Cell key={i} fill={entry.color} />)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState icon={MapPin} title="داده‌ای موجود نیست" />
                  )}
                </ChartCard>
              </StaggerItem>

              <StaggerItem>
                <ChartCard title="خلاصه مالی قراردادها" icon={CircleDollarSign} delay={0.35}>
                  <div className="grid grid-cols-1 gap-4">
                    <div className="p-4 rounded-xl bg-gradient-to-br from-crm-primary/10 to-crm-primary/5 border border-crm-primary/20">
                      <p className="text-xs text-crm-text-muted mb-1">جمع رهن</p>
                      <p className="text-lg font-bold text-crm-primary">{formatMoneyShort(analytics.totalMortgage)}</p>
                      <p className="text-xs text-crm-text-muted mt-1">میانگین: {formatMoneyShort(analytics.avgMortgage)}</p>
                    </div>
                    <div className="p-4 rounded-xl bg-gradient-to-br from-crm-success/10 to-crm-success/5 border border-crm-success/20">
                      <p className="text-xs text-crm-text-muted mb-1">جمع اجاره</p>
                      <p className="text-lg font-bold text-crm-success">{formatMoneyShort(analytics.totalRent)}</p>
                      <p className="text-xs text-crm-text-muted mt-1">میانگین: {formatMoneyShort(analytics.avgRent)}</p>
                    </div>
                  </div>
                </ChartCard>
              </StaggerItem>
            </div>

            {/* Data Table */}
            <StaggerItem>
              <ChartCard title="جدول قراردادها" icon={List} delay={0.4}>
                <div className="max-h-96 overflow-y-auto custom-scrollbar">
                  <Table>
                    <TableHeader>
                      <TableRow className="border-b border-crm-border/30 hover:bg-transparent">
                        {tableColumns.contracts?.map(col => (
                          <SortableTH key={col.key} label={col.label} sortKey={col.key} currentSort={sortConfig} onSort={handleSort} />
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {sortedData.slice(0, 100).map((row: any, i: number) => (
                        <TableRow key={row.id || i} className="border-b border-crm-border/20 hover:bg-crm-primary/5 transition-colors">
                          {tableColumns.contracts?.map(col => (
                            <TableCell key={col.key} className="text-sm py-2">
                              {col.render ? col.render(row[col.key], row) : (row[col.key] ?? '-')}
                            </TableCell>
                          ))}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </ChartCard>
            </StaggerItem>
          </>
        )}

        {/* ═══════════════════════════════════════════
            TAB 5: تحلیل مالی (Financial Analysis)
            ═══════════════════════════════════════════ */}
        {activeTab === 'financial' && (
          <>
            {/* KPIs */}
            <StaggerItem>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <KPICard icon={Wallet} label="ارزش رهن کل" value={formatMoneyShort(analytics?.totalMortgageValue || 0)} color="text-crm-primary" bgColor="bg-crm-primary/10" />
                <KPICard icon={CircleDollarSign} label="ارزش اجاره کل" value={formatMoneyShort(analytics?.totalRentValue || 0)} color="text-crm-success" bgColor="bg-crm-success/10" />
                <KPICard icon={Landmark} label="ارزش فروش کل" value={formatMoneyShort(analytics?.totalSaleValue || 0)} color="text-crm-brand" bgColor="bg-crm-brand/10" />
                <KPICard icon={Gauge} label="شاخص عملکرد" value={toPersianDigits(analytics?.performanceIndex || 0)} color="text-crm-warning" bgColor="bg-crm-warning/10" suffix="از ۱۰۰" />
              </div>
            </StaggerItem>

            {/* Financial Summary */}
            <StaggerItem>
              <ChartCard title="خلاصه مالی سیستم" icon={CircleDollarSign} delay={0.1}>
                {chartData.financialSummary?.some((d: any) => d.value > 0) ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={chartData.financialSummary} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--crm-border)" opacity={0.2} />
                        <XAxis dataKey="name" tick={AXIS_TICK_STYLE} />
                        <YAxis tick={AXIS_TICK_STYLE} tickFormatter={(v: number) => formatMoneyShort(v)} width={100} />
                        <RechartsTooltip content={<CustomTooltip />} formatter={(value: number) => formatMoneyShort(value)} />
                        <Bar dataKey="value" name="مبلغ" radius={[6, 6, 0, 0]} animationDuration={800}>
                          {(chartData.financialSummary ?? []).map((entry: any, i: number) => <Cell key={i} fill={entry.color} />)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                    <div className="space-y-4">
                      {(chartData.financialSummary ?? []).map((item: any) => (
                        <div key={item.name} className="p-4 rounded-xl border border-crm-border/20 hover:border-crm-primary/30 transition-colors bg-gradient-to-l from-crm-surface/40 to-transparent" style={{ borderRightWidth: '3px', borderRightColor: item.color }}>
                          <p className="text-xs text-crm-text-muted mb-1">{item.name}</p>
                          <p className="text-lg font-bold text-crm-text">{formatMoneyShort((item.value as string | null))}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <EmptyState icon={CircleDollarSign} title="داده مالی موجود نیست" />
                )}
              </ChartCard>
            </StaggerItem>

            {/* Monthly Revenue Trend */}
            <StaggerItem>
              <ChartCard title="روند درآمد ماهانه" icon={TrendingUp} delay={0.15}>
                {(chartData.monthlyTrend?.length ?? 0) > 0 ? (
                  <ResponsiveContainer width="100%" height={320}>
                    <ComposedChart data={chartData.monthlyTrend} margin={{ top: 10, right: 30, left: 10, bottom: 5 }}>
                      <defs>
                        <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#10b981" stopOpacity={0.3} />
                          <stop offset="100%" stopColor="#10b981" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--crm-border)" opacity={0.2} />
                      <XAxis dataKey="name" tick={AXIS_TICK_STYLE} />
                      <YAxis tick={AXIS_TICK_STYLE} tickFormatter={(v: number) => formatMoneyShort(v)} width={100} />
                      <RechartsTooltip content={<CustomTooltip />} />
                      <Legend formatter={persianLegendFormatter} iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, fontFamily: 'Vazirmatn' }} />
                      <Area type="monotone" dataKey="revenue" name="درآمد" fill="url(#revenueGradient)" stroke="#10b981" strokeWidth={2} />
                      <Bar dataKey="mortgage" name="رهن" fill="#3b82f6" radius={[4, 4, 0, 0]} opacity={0.6} />
                      <Line type="monotone" dataKey="rent" name="اجاره" stroke="#f59e0b" strokeWidth={2} dot={{ r: 3 }} />
                    </ComposedChart>
                  </ResponsiveContainer>
                ) : (
                  <EmptyState icon={TrendingUp} title="داده روند ماهانه موجود نیست" />
                )}
              </ChartCard>
            </StaggerItem>

            {/* Performance Radar + Breakdown */}
            <StaggerItem>
              <ChartCard title="تحلیل شاخص عملکرد" icon={Gauge} delay={0.2}>
                {(chartData.performanceBreakdown?.length ?? 0) > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <ResponsiveContainer width="100%" height={300}>
                      <RadarChart data={chartData.performanceBreakdown}>
                        <PolarGrid stroke="var(--crm-border)" opacity={0.3} />
                        <PolarAngleAxis dataKey="name" tick={AXIS_TICK_STYLE} />
                        <PolarRadiusAxis angle={90} domain={[0, 100]} tickFormatter={persianTickFormatter} tick={AXIS_TICK_STYLE} />
                        <Radar name="عملکرد" dataKey="value" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.2} strokeWidth={2} />
                        <RechartsTooltip content={<CustomTooltip />} />
                      </RadarChart>
                    </ResponsiveContainer>
                    <div className="space-y-3">
                      {(chartData.performanceBreakdown ?? []).map((item: any) => (
                        <div key={item.name}>
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-sm text-crm-text">{item.name}</span>
                            <span className="text-sm font-bold" style={{ color: item.color }}>{toPersianDigits((item.value as string | number))}٪</span>
                          </div>
                          <div className="h-2.5 bg-crm-surface2/60 rounded-full overflow-hidden">
                            <motion.div className="h-full rounded-full" style={{ backgroundColor: item.color }}
                              initial={{ width: 0 }} animate={{ width: `${Math.min((item.value, 100 as number))}%` }}
                              transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <EmptyState icon={Gauge} title="داده عملکرد موجود نیست" />
                )}
              </ChartCard>
            </StaggerItem>

            {/* Mortgage & Rental Analysis */}
            <StaggerItem>
              <ChartCard title="تحلیل رهن و اجاره" icon={Banknote} delay={0.25}>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-gradient-to-br from-crm-primary/10 to-crm-primary/5 border border-crm-primary/20">
                    <p className="text-xs text-crm-text-muted mb-1">میانگین رهن</p>
                    <p className="text-lg font-bold text-crm-primary">{formatMoneyShort(analytics?.avgMortgage || 0)}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-gradient-to-br from-crm-success/10 to-crm-success/5 border border-crm-success/20">
                    <p className="text-xs text-crm-text-muted mb-1">میانگین اجاره</p>
                    <p className="text-lg font-bold text-crm-success">{formatMoneyShort(analytics?.avgRent || 0)}</p>
                  </div>
                </div>
              </ChartCard>
            </StaggerItem>
          </>
        )}

        {/* ═══════════════════════════════════════════
            TAB 6: تحلیل درخواست‌ها (Requirement Analysis)
            ═══════════════════════════════════════════ */}
        {activeTab === 'requirements' && analytics && (
          <>
            {/* KPIs */}
            <StaggerItem>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <KPICard icon={ClipboardList} label="کل درخواست‌ها" value={analytics.total} color="text-crm-primary" bgColor="bg-crm-primary/10" />
                <KPICard icon={Link2} label="تطابق یافته" value={analytics.matchedCount} color="text-crm-success" bgColor="bg-crm-success/10" />
                <KPICard icon={Target} label="نرخ تطابق" value={toPersianDigits(analytics.matchRate) + '٪'} color="text-crm-brand" bgColor="bg-crm-brand/10" />
                <KPICard icon={CircleDollarSign} label="میانگین بودجه" value={formatMoneyShort(analytics.avgBudget)} color="text-crm-warning" bgColor="bg-crm-warning/10" />
              </div>
            </StaggerItem>

            {/* Conversion Funnel + Status Radar */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <StaggerItem>
                <ChartCard title="قیف تبدیل" icon={Filter} delay={0.1}>
                  {(chartData.conversionFunnel?.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={chartData.conversionFunnel} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--crm-border)" opacity={0.2} />
                        <XAxis type="number" tickFormatter={persianTickFormatter} tick={AXIS_TICK_STYLE} />
                        <YAxis type="category" dataKey="name" tick={AXIS_TICK_STYLE} width={120} />
                        <RechartsTooltip content={<CustomTooltip />} />
                        <Bar dataKey="value" name="count" radius={[0, 8, 8, 0]} animationDuration={800}>
                          {(chartData.conversionFunnel ?? []).map((entry: any, i: number) => <Cell key={i} fill={entry.color} />)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState icon={Filter} title="داده‌ای موجود نیست" />
                  )}
                </ChartCard>
              </StaggerItem>

              <StaggerItem>
                <ChartCard title="توزیع وضعیت درخواست‌ها" icon={CircleDot} delay={0.15}>
                  {(chartData.byStatus?.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <RadarChart data={(chartData.byStatus ?? []).slice(0, 8)}>
                        <PolarGrid stroke="var(--crm-border)" opacity={0.3} />
                        <PolarAngleAxis dataKey="name" tick={AXIS_TICK_STYLE} />
                        <PolarRadiusAxis tickFormatter={persianTickFormatter} tick={AXIS_TICK_STYLE} />
                        <Radar name="درخواست‌ها" dataKey="value" stroke="#8b5cf6" fill="#8b5cf6" fillOpacity={0.2} strokeWidth={2} />
                        <RechartsTooltip content={<CustomTooltip />} />
                      </RadarChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState icon={CircleDot} title="داده‌ای موجود نیست" />
                  )}
                </ChartCard>
              </StaggerItem>
            </div>

            {/* Type + Property Type */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <StaggerItem>
                <ChartCard title="نوع درخواست" icon={ClipboardList} delay={0.2}>
                  {(chartData.byType?.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={280}>
                      <PieChart>
                        <Pie data={chartData.byType} cx="50%" cy="50%" outerRadius={95} innerRadius={48} dataKey="value" nameKey="name" label={renderPersianPieLabel} labelLine={false} animationBegin={0} animationDuration={800}>
                          {(chartData.byType ?? []).map((entry: any, i: number) => <Cell key={i} fill={entry.color} stroke="transparent" />)}
                        </Pie>
                        <RechartsTooltip content={<CustomTooltip />} />
                        <Legend formatter={persianLegendFormatter} iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, fontFamily: 'Vazirmatn' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState icon={ClipboardList} title="داده‌ای موجود نیست" />
                  )}
                </ChartCard>
              </StaggerItem>

              <StaggerItem>
                <ChartCard title="نوع ملک درخواستی" icon={Home} delay={0.25}>
                  {(chartData.byPropertyType?.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={280}>
                      <PieChart>
                        <Pie data={chartData.byPropertyType} cx="50%" cy="50%" outerRadius={95} innerRadius={48} dataKey="value" nameKey="name" label={renderPersianPieLabel} labelLine={false} animationBegin={0} animationDuration={800}>
                          {(chartData.byPropertyType ?? []).map((entry: any, i: number) => <Cell key={i} fill={entry.color} stroke="transparent" />)}
                        </Pie>
                        <RechartsTooltip content={<CustomTooltip />} />
                        <Legend formatter={persianLegendFormatter} iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, fontFamily: 'Vazirmatn' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState icon={Home} title="داده‌ای موجود نیست" />
                  )}
                </ChartCard>
              </StaggerItem>
            </div>

            {/* Urgency + Match Score */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <StaggerItem>
                <ChartCard title="سطح فوریت" icon={Zap} delay={0.3}>
                  {(chartData.byUrgency?.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={280}>
                      <BarChart data={chartData.byUrgency} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--crm-border)" opacity={0.2} />
                        <XAxis dataKey="name" tick={AXIS_TICK_STYLE} />
                        <YAxis tick={AXIS_TICK_STYLE} tickFormatter={persianTickFormatter} />
                        <RechartsTooltip content={<CustomTooltip />} />
                        <Bar dataKey="value" name="count" radius={[6, 6, 0, 0]} animationDuration={800}>
                          {(chartData.byUrgency ?? []).map((entry: any, i: number) => <Cell key={i} fill={entry.color} />)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState icon={Zap} title="داده‌ای موجود نیست" />
                  )}
                </ChartCard>
              </StaggerItem>

              <StaggerItem>
                <ChartCard title="توزیع امتیاز تطابق" icon={Target} delay={0.35}>
                  {(chartData.byMatchScore?.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={280}>
                      <BarChart data={chartData.byMatchScore} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--crm-border)" opacity={0.2} />
                        <XAxis dataKey="name" tick={AXIS_TICK_STYLE} />
                        <YAxis tick={AXIS_TICK_STYLE} tickFormatter={persianTickFormatter} />
                        <RechartsTooltip content={<CustomTooltip />} />
                        <Bar dataKey="value" name="count" fill="#8b5cf6" radius={[6, 6, 0, 0]} animationDuration={800} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState icon={Target} title="داده امتیاز تطابق موجود نیست" />
                  )}
                </ChartCard>
              </StaggerItem>
            </div>

            {/* Region + Conversion Rate */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <StaggerItem>
                <ChartCard title="توزیع مناطق" icon={MapPin} delay={0.4}>
                  {(chartData.byRegion?.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={280}>
                      <BarChart data={(chartData.byRegion ?? []).slice(0, 10)} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--crm-border)" opacity={0.2} />
                        <XAxis dataKey="name" tick={AXIS_TICK_STYLE} />
                        <YAxis tick={AXIS_TICK_STYLE} tickFormatter={persianTickFormatter} />
                        <RechartsTooltip content={<CustomTooltip />} />
                        <Bar dataKey="value" name="count" radius={[6, 6, 0, 0]} animationDuration={800}>
                          {(chartData.byRegion ?? []).slice(0, 10).map((entry: any, i: number) => <Cell key={i} fill={entry.color} />)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState icon={MapPin} title="داده‌ای موجود نیست" />
                  )}
                </ChartCard>
              </StaggerItem>

              <StaggerItem>
                <ChartCard title="نرخ تبدیل" icon={TrendingUp} delay={0.45}>
                  <div className="space-y-4">
                    <div className="p-4 rounded-xl bg-gradient-to-br from-crm-primary/10 to-crm-primary/5 border border-crm-primary/20">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm text-crm-text">نرخ تطابق</span>
                        <span className="text-lg font-bold text-crm-primary">{toPersianDigits(analytics.matchRate)}٪</span>
                      </div>
                      <div className="h-3 bg-crm-surface2/60 rounded-full overflow-hidden">
                        <motion.div className="h-full rounded-full bg-crm-primary" initial={{ width: 0 }} animate={{ width: `${analytics.matchRate}%` }} transition={{ duration: 0.8 }} />
                      </div>
                    </div>
                    <div className="p-4 rounded-xl bg-gradient-to-br from-crm-success/10 to-crm-success/5 border border-crm-success/20">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm text-crm-text">نرخ تبدیل به معامله</span>
                        <span className="text-lg font-bold text-crm-success">{toPersianDigits(analytics.conversionRate)}٪</span>
                      </div>
                      <div className="h-3 bg-crm-surface2/60 rounded-full overflow-hidden">
                        <motion.div className="h-full rounded-full bg-crm-success" initial={{ width: 0 }} animate={{ width: `${analytics.conversionRate}%` }} transition={{ duration: 0.8 }} />
                      </div>
                    </div>
                    <div className="p-4 rounded-xl bg-gradient-to-br from-crm-danger/10 to-crm-danger/5 border border-crm-danger/20">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm text-crm-text">نرخ لغو</span>
                        <span className="text-lg font-bold text-crm-danger">{toPersianDigits(analytics.total > 0 ? Math.round((analytics.cancelledCount / analytics.total) * 100) : 0)}٪</span>
                      </div>
                    </div>
                  </div>
                </ChartCard>
              </StaggerItem>
            </div>

            {/* Data Table */}
            <StaggerItem>
              <ChartCard title="جدول درخواست‌ها" icon={List} delay={0.5}>
                <div className="max-h-96 overflow-y-auto custom-scrollbar">
                  <Table>
                    <TableHeader>
                      <TableRow className="border-b border-crm-border/30 hover:bg-transparent">
                        {tableColumns.requirements?.map(col => (
                          <SortableTH key={col.key} label={col.label} sortKey={col.key} currentSort={sortConfig} onSort={handleSort} />
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {sortedData.slice(0, 100).map((row: any, i: number) => (
                        <TableRow key={row.id || i} className="border-b border-crm-border/20 hover:bg-crm-primary/5 transition-colors">
                          {tableColumns.requirements?.map(col => (
                            <TableCell key={col.key} className="text-sm py-2">
                              {col.render ? col.render(row[col.key], row) : (row[col.key] ?? '-')}
                            </TableCell>
                          ))}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </ChartCard>
            </StaggerItem>
          </>
        )}

        {/* ═══════════════════════════════════════════
            TAB 7: مقایسه‌ای (Comparative)
            ═══════════════════════════════════════════ */}
        {activeTab === 'comparative' && (
          <>
            {/* Monthly Trend Comparison */}
            <StaggerItem>
              <ChartCard title="مقایسه ماهانه" icon={TrendingUp} delay={0.1}>
                {(chartData.monthlyTrend?.length ?? 0) > 0 ? (
                  <ResponsiveContainer width="100%" height={340}>
                    <ComposedChart data={chartData.monthlyTrend} margin={{ top: 10, right: 30, left: 10, bottom: 5 }}>
                      <defs>
                        <linearGradient id="compGradient1" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.2} />
                          <stop offset="100%" stopColor="#3b82f6" stopOpacity={0.02} />
                        </linearGradient>
                        <linearGradient id="compGradient2" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#10b981" stopOpacity={0.2} />
                          <stop offset="100%" stopColor="#10b981" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--crm-border)" opacity={0.2} />
                      <XAxis dataKey="name" tick={AXIS_TICK_STYLE} />
                      <YAxis tick={AXIS_TICK_STYLE} tickFormatter={persianTickFormatter} />
                      <RechartsTooltip content={<CustomTooltip />} />
                      <Legend formatter={persianLegendFormatter} iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, fontFamily: 'Vazirmatn' }} />
                      <Area type="monotone" dataKey="properties" name="املاک" fill="url(#compGradient1)" stroke="#3b82f6" strokeWidth={2} />
                      <Area type="monotone" dataKey="customers" name="مشتریان" fill="url(#compGradient2)" stroke="#10b981" strokeWidth={2} />
                      <Bar dataKey="contracts" name="قراردادها" fill="#f59e0b" radius={[4, 4, 0, 0]} opacity={0.6} />
                      <Line type="monotone" dataKey="requirements" name="درخواست‌ها" stroke="#8b5cf6" strokeWidth={2} dot={{ r: 3 }} />
                    </ComposedChart>
                  </ResponsiveContainer>
                ) : (
                  <EmptyState icon={TrendingUp} title="داده مقایسه ماهانه موجود نیست" />
                )}
              </ChartCard>
            </StaggerItem>

            {/* Property Type Comparison */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <StaggerItem>
                <ChartCard title="مقایسه انواع ملک" icon={Building2} delay={0.15}>
                  {(chartData.propertyTypeBreakdown?.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={chartData.propertyTypeBreakdown} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--crm-border)" opacity={0.2} />
                        <XAxis type="number" tickFormatter={persianTickFormatter} tick={AXIS_TICK_STYLE} />
                        <YAxis type="category" dataKey="name" tick={AXIS_TICK_STYLE} width={90} />
                        <RechartsTooltip content={<CustomTooltip />} />
                        <Bar dataKey="value" name="count" radius={[0, 6, 6, 0]} animationDuration={800}>
                          {(chartData.propertyTypeBreakdown ?? []).map((entry: any, i: number) => <Cell key={i} fill={entry.color} />)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState icon={Building2} title="داده‌ای موجود نیست" />
                  )}
                </ChartCard>
              </StaggerItem>

              <StaggerItem>
                <ChartCard title="مقایسه مناطق" icon={MapPin} delay={0.2}>
                  {(chartData.regionalBreakdown?.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={(chartData.regionalBreakdown ?? []).slice(0, 10)} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--crm-border)" opacity={0.2} />
                        <XAxis type="number" tickFormatter={persianTickFormatter} tick={AXIS_TICK_STYLE} />
                        <YAxis type="category" dataKey="name" tick={AXIS_TICK_STYLE} width={90} />
                        <RechartsTooltip content={<CustomTooltip />} />
                        <Bar dataKey="value" name="count" radius={[0, 6, 6, 0]} animationDuration={800}>
                          {(chartData.regionalBreakdown ?? []).slice(0, 10).map((entry: any, i: number) => <Cell key={i} fill={entry.color} />)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <EmptyState icon={MapPin} title="داده‌ای موجود نیست" />
                  )}
                </ChartCard>
              </StaggerItem>
            </div>

            {/* Customer Source Comparison */}
            <StaggerItem>
              <ChartCard title="مقایسه منابع مشتریان" icon={Users} delay={0.25}>
                {(chartData.customerSourceBreakdown?.length ?? 0) > 0 ? (
                  <ResponsiveContainer width="100%" height={320}>
                    <BarChart data={chartData.customerSourceBreakdown} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--crm-border)" opacity={0.2} />
                      <XAxis dataKey="name" tick={AXIS_TICK_STYLE} />
                      <YAxis tick={AXIS_TICK_STYLE} tickFormatter={persianTickFormatter} />
                      <RechartsTooltip content={<CustomTooltip />} />
                      <Bar dataKey="value" name="count" radius={[6, 6, 0, 0]} animationDuration={800}>
                        {(chartData.customerSourceBreakdown ?? []).map((entry: any, i: number) => <Cell key={i} fill={entry.color} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <EmptyState icon={Users} title="داده‌ای موجود نیست" />
                )}
              </ChartCard>
            </StaggerItem>

            {/* Summary Comparison Cards */}
            <StaggerItem>
              <ChartCard title="مقایسه کلی شاخص‌ها" icon={GitCompare} delay={0.3}>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="p-4 rounded-xl bg-gradient-to-br from-crm-primary/10 to-crm-primary/5 border border-crm-primary/20 text-center">
                    <p className="text-xs text-crm-text-muted mb-1">املاک</p>
                    <p className="text-2xl font-bold text-crm-primary">{toPersianDigits(analytics?.totalProperties || 0)}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-gradient-to-br from-crm-success/10 to-crm-success/5 border border-crm-success/20 text-center">
                    <p className="text-xs text-crm-text-muted mb-1">مشتریان</p>
                    <p className="text-2xl font-bold text-crm-success">{toPersianDigits(analytics?.totalCustomers || 0)}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-gradient-to-br from-crm-brand/10 to-crm-brand/5 border border-crm-brand/20 text-center">
                    <p className="text-xs text-crm-text-muted mb-1">قراردادها</p>
                    <p className="text-2xl font-bold text-crm-brand">{toPersianDigits(analytics?.totalContracts || 0)}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-gradient-to-br from-crm-warning/10 to-crm-warning/5 border border-crm-warning/20 text-center">
                    <p className="text-xs text-crm-text-muted mb-1">درخواست‌ها</p>
                    <p className="text-2xl font-bold text-crm-warning">{toPersianDigits(analytics?.totalRequirements || 0)}</p>
                  </div>
                </div>
              </ChartCard>
            </StaggerItem>
          </>
        )}
      </StaggerContainer>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      className="h-full flex flex-col" dir="rtl"
    >
      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4 px-1">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-crm-primary/20 to-crm-brand/20 flex items-center justify-center">
            <BarChart3 className="w-5 h-5 text-crm-primary" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-crm-text">گزارش‌ها و تحلیل‌ها</h2>
            <p className="text-xs text-crm-text-muted">تحلیل جامع داده‌های CRM</p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Date Filters */}
          <div className="flex items-center gap-2">
            <JalaliDatePicker value={dateFrom} onChange={setDateFrom} placeholder="از تاریخ" className="w-36" />
            <span className="text-crm-text-muted text-xs">تا</span>
            <JalaliDatePicker value={dateTo} onChange={setDateTo} placeholder="تا تاریخ" className="w-36" />
          </div>

          {/* Refresh */}
          <Button variant="outline" size="sm" onClick={fetchData} className="gap-1.5" disabled={loading}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">بازنشانی</span>
          </Button>

          {/* Export */}
          {canExport(currentUser?.role || '') && (
            <Button variant="outline" size="sm" onClick={() => handleExcelExport(activeTab)} className="gap-1.5">
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">خروجی اکسل</span>
            </Button>
          )}

          {/* Print */}
          <Button variant="outline" size="sm" onClick={() => printReport('report-content', activeTabLabel)} className="gap-1.5">
            <Printer className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">چاپ</span>
          </Button>
        </div>
      </div>

      {/* ── Tabs ── */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col min-h-0">
        <TabsList className="w-full flex flex-wrap justify-start gap-1 bg-crm-surface/60 backdrop-blur-sm border border-crm-border/30 rounded-xl p-1.5 mb-4 h-auto">
          {REPORT_TABS.map(tab => {
            const Icon = tab.icon;
            return (
              <TabsTrigger
                key={tab.id}
                value={tab.id}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs data-[state=active]:bg-crm-primary/15 data-[state=active]:text-crm-primary data-[state=active]:shadow-sm transition-all"
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{tab.label}</span>
              </TabsTrigger>
            );
          })}
        </TabsList>

        {/* ── Filters Bar ── */}
        {(activeTab !== 'overview' && activeTab !== 'financial' && activeTab !== 'comparative') && STATUS_FILTERS[activeTab] && (
          <div className="flex items-center gap-3 mb-4 px-1 flex-wrap">
            <div className="flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-crm-text-muted" />
              <span className="text-xs text-crm-text-muted">فیلتر:</span>
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-40 h-8 text-xs">
                <SelectValue placeholder="وضعیت" />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(STATUS_FILTERS[activeTab] || {}).map(([key, label]) => (
                  <SelectItem key={key} value={key} className="text-xs">{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            {activeTab === 'properties' && (
              <Select value={propertyTypeFilter} onValueChange={setPropertyTypeFilter}>
                <SelectTrigger className="w-40 h-8 text-xs">
                  <SelectValue placeholder="نوع ملک" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL" className="text-xs">همه انواع</SelectItem>
                  {Object.entries(PROPERTY_TYPE_MAP).map(([key, label]) => (
                    <SelectItem key={key} value={key} className="text-xs">{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {(statusFilter !== 'ALL' || propertyTypeFilter !== 'ALL') && (
              <Button variant="ghost" size="sm" className="h-7 text-xs gap-1" onClick={() => { setStatusFilter('ALL'); setPropertyTypeFilter('ALL'); }}>
                <RotateCcw className="w-3 h-3" />
                پاک کردن فیلتر
              </Button>
            )}
          </div>
        )}

        {/* ── Content Area ── */}
        <div id="report-content" className="flex-1 overflow-y-auto custom-scrollbar pb-4">
          {renderContent()}
        </div>
      </Tabs>
    </motion.div>
  );
}

/* ── Backward-compatible alias ── */
export const ReportsModule = Reports;
