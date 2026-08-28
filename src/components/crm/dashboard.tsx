'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import type { DashboardLists, DashboardStats } from '@/types/crm-core';

import { useCRMStore } from '@/lib/store';
import { apiGet, handleApiResponse } from '@/lib/api-client';

/* ── Recharts — direct import (dynamic lazy wrapper causes Pie sectors to not render) ── */
import {
  ResponsiveContainer, PieChart, Pie, Cell, Tooltip,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend,
  LineChart, Line, AreaChart, Area,
  ComposedChart, RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
} from '@/lib/recharts';
import {
  formatMoney, formatMoneyShort, formatDate, formatRemainingTime,
  formatPhone, toPersianDigits,
  PROPERTY_TYPE_MAP, RENTAL_STATUS_MAP, SALE_STATUS_MAP,
  CONTRACT_STATUS_MAP, REQUIREMENT_STATUS_MAP, REQUIREMENT_TYPE_MAP,
  CUSTOMER_SOURCE_MAP, CUSTOMER_ROLE_MAP, getStatusColor,
  getUrgencyLabel, getUrgencyColor, getRentalBadge, getSaleBadge,
  getContractBadge, getRemainingColor, getRemainingDays,
} from '@/lib/utils-crm';
import { crmToast, crmMessages } from '@/lib/crm-toast';
import {
  Home, Building2, Users, Smartphone, UserCheck, ClipboardList,
  AlertTriangle, Calendar, Phone, Clock, Activity,
  Plus, CheckCircle2, XCircle,
  Search, Link2, BarChart3, PieChart as PieChartIcon,
  Inbox, HousePlus,
  UsersRound, PhoneOutgoing, ClipboardCheck, AlertCircle,
  XSquare, TrendingUp, TrendingDown, ArrowUpRight, ArrowDownRight,
  DollarSign, Receipt, Target, Zap, Eye, FileText, MapPin,
  ChevronLeft, ArrowRight, ArrowLeft, RefreshCw, Sparkles,
  Wallet, ShieldCheck, Timer, Gauge, CircleDot, Boxes,
  LayoutGrid, ListChecks, FileCheck, FileWarning, UserPlus,
  Building, Landmark, Handshake, CircleDollarSign, CalendarCheck,
  CalendarX, PhoneCall, MessageSquare, Bell, Star, Award,
  BarChart2, LineChart as LineChartIcon, PieChart as PieChartIcon2,
  Printer, CalendarClock, FileSignature, DoorOpen, UserX,
  ArrowUpDown, CircleAlert, UserCog, ListTodo, Contact2,
  Shapes, EllipsisVertical,
} from 'lucide-react';

/* ── Chart colors ── */
const CHART_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899', '#f97316', '#6366f1', '#14b8a6'];
const GRADIENT_COLORS = [
  { from: '#3b82f6', to: '#1d4ed8' },
  { from: '#10b981', to: '#059669' },
  { from: '#f59e0b', to: '#d97706' },
  { from: '#ef4444', to: '#dc2626' },
  { from: '#8b5cf6', to: '#7c3aed' },
  { from: '#06b6d4', to: '#0891b2' },
];

/* ── Axis tick style for Persian text ── */
const AXIS_TICK_STYLE = {
  fontFamily: 'Vazirmatn, system-ui, sans-serif',
  fontSize: 11,
  fill: 'var(--crm-text-muted, #6b7280)',
} as const;

/* ── Persian tick formatter ── */
function persianTickFormatter(value: unknown) {
  if (typeof value === 'number') return toPersianDigits(value);
  return String(value);
}

/* ── Persian legend formatter ── */
function persianLegendFormatter(value: string, entry: Record<string, unknown>, index: number) {
  const map: Record<string, string> = {
    ...PROPERTY_TYPE_MAP,
    ...RENTAL_STATUS_MAP,
    ...SALE_STATUS_MAP,
    ...CONTRACT_STATUS_MAP,
    ...REQUIREMENT_STATUS_MAP,
    ...CUSTOMER_SOURCE_MAP,
    ...REQUIREMENT_TYPE_MAP,
  };
  return map[value] || value;
}

/* ── Custom Tooltip for all charts ── */
function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="px-3 py-2.5 rounded-lg text-xs bg-crm-surface2 text-crm-text border border-crm-border shadow-lg min-w-[160px] backdrop-blur-sm">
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

/* ── Animated Counter ── */
function AnimatedCounter({ value, duration = 1200 }: { value: number; duration?: number }) {
  const [display, setDisplay] = useState(() => value);
  useEffect(() => {
    let start = 0;
    const end = value;
    if (end === 0) return;
    const increment = Math.max(1, Math.ceil(end / (duration / 16)));
    const timer = setInterval(() => {
      start += increment;
      if (start >= end) { setDisplay(end); clearInterval(timer); }
      else setDisplay(start);
    }, 16);
    return () => clearInterval(timer);
  }, [value, duration]);
  return <>{toPersianDigits(display)}</>;
}

/* ── KPI Card Gradient Presets ── */
const KPI_GRADIENTS = [
  'from-blue-600/20 to-blue-800/10',
  'from-emerald-600/20 to-emerald-800/10',
  'from-violet-600/20 to-violet-800/10',
  'from-amber-600/20 to-amber-800/10',
  'from-cyan-600/20 to-cyan-800/10',
  'from-rose-600/20 to-rose-800/10',
  'from-teal-600/20 to-teal-800/10',
  'from-orange-600/20 to-orange-800/10',
  'from-pink-600/20 to-pink-800/10',
  'from-indigo-600/20 to-indigo-800/10',
];

/* ── KPI Card Component ── */
function KPICard({ icon: Icon, label, value, color, gradient, trend, trendLabel, subtitle, onClick, delay = 0 }: {
  icon: React.ComponentType<any>;
  label: string;
  value: number | string;
  color: string;
  gradient: string;
  trend?: 'up' | 'down' | 'neutral';
  trendLabel?: string;
  subtitle?: string;
  onClick?: () => void;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -6, scale: 1.03, transition: { duration: 0.2 } }}
      whileTap={{ scale: 0.97 }}
      onClick={onClick}
      className={`relative overflow-hidden rounded-2xl border border-white/10 dark:border-white/5 p-5 transition-all duration-300 cursor-pointer group
        bg-gradient-to-br ${gradient} backdrop-blur-md
        hover:shadow-[0_12px_32px_rgba(0,0,0,0.15)] dark:hover:shadow-[0_12px_32px_rgba(0,0,0,0.4)]
      `}
    >
      {/* Background decoration circles */}
      <div className="absolute -top-8 -left-8 w-24 h-24 rounded-full opacity-[0.07] group-hover:opacity-[0.14] transition-opacity duration-500"
        style={{ background: `radial-gradient(circle, currentColor, transparent)` }}
      />
      <div className="absolute -bottom-6 -right-6 w-20 h-20 rounded-full opacity-[0.04] group-hover:opacity-[0.08] transition-opacity duration-500"
        style={{ background: `radial-gradient(circle, currentColor, transparent)` }}
      />

      <div className="relative flex items-start justify-between">
        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-medium text-crm-text-muted mb-2 truncate uppercase tracking-wide">{label}</p>
          <p className={`text-2xl lg:text-3xl font-black ${color} leading-tight tabular-nums`}>
            {typeof value === 'number' ? <AnimatedCounter value={value} /> : value}
          </p>
          {subtitle && <p className="text-[11px] text-crm-text-muted mt-1.5 truncate">{subtitle}</p>}
        </div>
        <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${gradient} flex items-center justify-center shrink-0 group-hover:scale-110 group-hover:rotate-3 transition-all duration-300 border border-white/10`}>
          <Icon className={`w-5 h-5 ${color}`} />
        </div>
      </div>

      {/* Trend indicator */}
      {trend && trend !== 'neutral' && (
        <div className={`mt-3 flex items-center gap-1 text-[11px] font-semibold px-2 py-1 rounded-full w-fit
          ${trend === 'up' ? 'bg-crm-success/10 text-crm-success' : 'bg-crm-danger/10 text-crm-danger'}`}>
          {trend === 'up' ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
          <span>{trendLabel || (trend === 'up' ? 'افزایش' : 'کاهش')}</span>
        </div>
      )}
    </motion.div>
  );
}

/* ── Chart Card Wrapper ── */
function ChartCard({ title, icon: Icon, children, className = '', delay = 0, action }: {
  title: string;
  icon: React.ComponentType<any>;
  children: React.ReactNode;
  className?: string;
  delay?: number;
  action?: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className={`rounded-2xl border border-crm-border/40 bg-crm-surface/50 backdrop-blur-md overflow-hidden
        hover:shadow-[0_8px_24px_rgba(0,0,0,0.08)] dark:hover:shadow-[0_8px_24px_rgba(0,0,0,0.3)]
        transition-all duration-300 group ${className}`}
    >
      <div className="px-5 py-3.5 border-b border-crm-border/20 flex items-center justify-between bg-gradient-to-l from-transparent to-crm-primary/5">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-crm-primary/10 flex items-center justify-center group-hover:bg-crm-primary/15 transition-colors">
            <Icon className="w-4 h-4 text-crm-primary" />
          </div>
          <h3 className="text-sm font-bold text-crm-text">{title}</h3>
        </div>
        {action}
      </div>
      <div className="p-4">{children}</div>
    </motion.div>
  );
}

/* ── Progress Bar Component ── */
function ProgressBar({ value, max, color = '#3b82f6', label, showPercent = true }: {
  value: number; max: number; color?: string; label?: string; showPercent?: boolean;
}) {
  const percent = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="flex items-center gap-3">
      {label && <span className="text-xs text-crm-text-muted w-20 shrink-0 truncate">{label}</span>}
      <div className="flex-1 h-2.5 bg-crm-surface2/60 rounded-full overflow-hidden">
        <motion.div
          className="h-full rounded-full"
          style={{ backgroundColor: color }}
          initial={{ width: 0 }}
          animate={{ width: `${percent}%` }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>
      <span className="text-xs text-crm-text-muted w-10 text-left shrink-0 tabular-nums">
        {showPercent ? toPersianDigits(percent) + '%' : toPersianDigits(value)}
      </span>
    </div>
  );
}

/* ── List Item Card ── */
function ListItemCard({ title, subtitle, badge, badgeColor, icon: Icon, rightText, onClick }: {
  title: string; subtitle?: string; badge?: string; badgeColor?: string;
  icon?: React.ComponentType<any>; rightText?: string; onClick?: () => void;
}) {
  return (
    <motion.div
      whileHover={{ x: -2, transition: { duration: 0.15 } }}
      onClick={onClick}
      className="flex items-center gap-3 p-3 rounded-xl hover:bg-crm-primary/5 cursor-pointer transition-colors group"
    >
      {Icon && (
        <div className="w-9 h-9 rounded-lg bg-crm-primary/10 flex items-center justify-center shrink-0 group-hover:bg-crm-primary/15 transition-colors">
          <Icon className="w-4 h-4 text-crm-primary" />
        </div>
      )}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-crm-text truncate">{title}</p>
        {subtitle && <p className="text-xs text-crm-text-muted truncate mt-0.5">{subtitle}</p>}
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {badge && <Badge className={`text-[10px] ${badgeColor || 'crm-badge-active'}`}>{badge}</Badge>}
        {rightText && <span className="text-xs text-crm-text-muted">{rightText}</span>}
      </div>
    </motion.div>
  );
}

/* ── Empty State ── */
function EmptyState({ icon: Icon, title, description }: { icon: React.ComponentType<any>; title: string; description?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-8 text-center">
      <div className="w-12 h-12 rounded-xl bg-crm-surface2/60 flex items-center justify-center mb-3">
        <Icon className="w-6 h-6 text-crm-text-muted" />
      </div>
      <p className="text-sm font-medium text-crm-text-muted">{title}</p>
      {description && <p className="text-xs text-crm-text-muted/70 mt-1">{description}</p>}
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
    <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central" fontSize={11} fontFamily="Vazirmatn">
      {toPersianDigits(Math.round((percent as number) * 100))}%
    </text>
  );
}

/* ── Quick Action Card ── */
function QuickActionCard({ label, icon: Icon, color, bgColor, onClick, delay = 0 }: {
  label: string; icon: React.ComponentType<any>; color: string; bgColor: string; onClick: () => void; delay?: number;
}) {
  return (
    <motion.button
      onClick={onClick}
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -4, scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      className={`flex flex-col items-center gap-2.5 p-4 rounded-2xl border border-crm-border/30 bg-crm-surface/50 backdrop-blur-sm
        hover:shadow-[0_8px_24px_rgba(0,0,0,0.1)] transition-all duration-300 cursor-pointer group`}
    >
      <div className={`w-12 h-12 rounded-xl ${bgColor} flex items-center justify-center group-hover:scale-110 group-hover:rotate-3 transition-all duration-300`}>
        <Icon className={`w-5 h-5 ${color}`} />
      </div>
      <span className="text-xs font-semibold text-crm-text group-hover:text-crm-primary transition-colors">{label}</span>
    </motion.button>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   MAIN DASHBOARD COMPONENT
   ═══════════════════════════════════════════════════════════════════════════ */
export function Dashboard() {
  const { setActiveTab, setActiveDialog, setSearchFilters, currentUser } = useCRMStore();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [lists, setLists] = useState<DashboardLists | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const data = await handleApiResponse(await apiGet('/api/dashboard'));
      setStats((data.stats || null) as DashboardStats | null);
      setLists((data.lists || null) as DashboardLists | null);
    } catch (e) {
      console.error(e);
      crmToast.error(crmMessages.fetchFailed);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  const navigateTo = (tab: string, filters?: Record<string, string>) => {
    setActiveTab(tab);
    if (filters) {
      setSearchFilters(Object.entries(filters).map(([key, value]) => ({ key, label: key, value })));
    }
  };

  const handlePrint = () => {
    crmToast.info(crmMessages.printOpened);
    setTimeout(() => window.print(), 300);
  };

  /* ── Computed Chart Data ── */
  const propertyTypeData = useMemo(() => {
    if (!stats) return [];
    const map: Record<string, string> = PROPERTY_TYPE_MAP;
    const raw = stats.propertyTypeBreakdown || stats.propertiesByType || {};
    return Object.entries(raw).map(([key, value], i) => ({
      name: map[key] || key,
      value: value as number,
      color: CHART_COLORS[i % CHART_COLORS.length],
    })).sort((a, b) => b.value - a.value);
  }, [stats]);

  const customerSourceData = useMemo(() => {
    if (!stats) return [];
    const map: Record<string, string> = CUSTOMER_SOURCE_MAP;
    const raw = stats.customerSourceBreakdown || stats.customersBySource || {};
    return Object.entries(raw).map(([key, value], i) => ({
      name: map[key] || key,
      value: value as number,
      color: CHART_COLORS[i % CHART_COLORS.length],
    })).sort((a, b) => b.value - a.value);
  }, [stats]);

  const rentalStatusData = useMemo(() => {
    if (!stats) return [];
    const map: Record<string, string> = RENTAL_STATUS_MAP;
    const raw = stats.rentalStatusBreakdown || stats.rentalByStatus || {};
    return Object.entries(raw).map(([key, value], i) => ({
      name: map[key] || key,
      value: value as number,
      color: CHART_COLORS[i % CHART_COLORS.length],
    })).sort((a, b) => b.value - a.value);
  }, [stats]);

  const saleStatusData = useMemo(() => {
    if (!stats) return [];
    const map: Record<string, string> = SALE_STATUS_MAP;
    const raw = stats.saleStatusBreakdown || stats.saleByStatus || {};
    return Object.entries(raw).map(([key, value], i) => ({
      name: map[key] || key,
      value: value as number,
      color: CHART_COLORS[i % CHART_COLORS.length],
    })).sort((a, b) => b.value - a.value);
  }, [stats]);

  const contractStatusData = useMemo(() => {
    if (!stats) return [];
    const map: Record<string, string> = CONTRACT_STATUS_MAP;
    const raw = stats.contractStatusBreakdown || stats.contractsByStatus || {};
    return Object.entries(raw).map(([key, value], i) => ({
      name: map[key] || key,
      value: value as number,
      color: CHART_COLORS[i % CHART_COLORS.length],
    })).sort((a, b) => b.value - a.value);
  }, [stats]);

  const requirementStatusData = useMemo(() => {
    if (!stats) return [];
    const map: Record<string, string> = REQUIREMENT_STATUS_MAP;
    const raw = stats.requirementStatusBreakdown || stats.requirementsByStatus || {};
    return Object.entries(raw).map(([key, value], i) => ({
      name: map[key] || key,
      value: value as number,
      color: CHART_COLORS[i % CHART_COLORS.length],
    })).sort((a, b) => b.value - a.value);
  }, [stats]);

  /* ── Monthly trend data ── */
  const monthlyData = useMemo(() => {
    if (!stats?.monthlyTrend) return [];
    return (stats.monthlyTrend as any[]).map((m: any) => ({
      month: m.month || m.label,
      properties: m.properties || 0,
      customers: m.customers || 0,
      contracts: m.contracts || 0,
      requirements: m.requirements || 0,
    }));
  }, [stats]);

  /* ── Radar data for requirements ── */
  const requirementRadarData = useMemo(() => {
    if (!requirementStatusData.length) return [];
    const total = requirementStatusData.reduce((s, d) => s + d.value, 0);
    return requirementStatusData.map((d) => ({
      subject: d.name,
      value: d.value,
      fullMark: total,
    }));
  }, [requirementStatusData]);

  /* ── Loading skeleton ── */
  if (loading) {
    return (
      <div className="space-y-6" dir="rtl">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="crm-card p-5 space-y-3 rounded-2xl">
              <div className="crm-skeleton h-3 w-20 rounded" />
              <div className="crm-skeleton h-8 w-16 rounded" />
              <div className="crm-skeleton h-3 w-24 rounded" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="crm-card p-4 rounded-2xl"><div className="crm-skeleton h-[300px] rounded-xl" /></div>
          <div className="crm-card p-4 rounded-2xl"><div className="crm-skeleton h-[300px] rounded-xl" /></div>
          <div className="crm-card p-4 rounded-2xl"><div className="crm-skeleton h-[300px] rounded-xl" /></div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="crm-card p-4 rounded-2xl"><div className="crm-skeleton h-[300px] rounded-xl" /></div>
          <div className="crm-card p-4 rounded-2xl"><div className="crm-skeleton h-[300px] rounded-xl" /></div>
        </div>
      </div>
    );
  }

  const s = stats as any || {};
  const totalProperties = (s.totalRental || 0) + (s.totalSale || 0);
  const totalCustomers = s.totalCustomers || 0;
  const totalContracts = s.totalContracts || 0;
  const totalRequirements = s.totalRequirements || 0;
  const activeContracts = s.activeContracts || 0;
  const overdueFollowups = s.overdueFollowups || 0;
  const todayFollowups = s.todayFollowups || 0;
  const nearEndContracts = s.nearEndContracts || 0;
  const expiredContracts = s.expiredContracts || 0;
  const availableRental = s.availableRental || 0;
  const divarCustomers = s.divarCustomers || 0;
  const uncontactedDivar = s.uncontactedDivar || 0;

  return (
    <div className="space-y-6" dir="rtl">
      {/* ═══════════════════════════════════════════════════════════════
          HEADER
          ═══════════════════════════════════════════════════════════════ */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <motion.h1
            className="text-2xl font-black text-crm-text flex items-center gap-2.5"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.4 }}
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-crm-primary/20 to-crm-primary/5 flex items-center justify-center">
              <LayoutGrid className="w-5 h-5 text-crm-primary" />
            </div>
            داشبورد مدیریت املاک
          </motion.h1>
          <motion.p
            className="text-sm text-crm-text-muted mt-2 mr-12"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
          >
            {currentUser?.name ? `${currentUser.name} عزیز، خوش آمدید` : 'خلاصه وضعیت سیستم و آمار کلیدی'} — {formatDate(new Date())}
          </motion.p>
        </div>
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3 }}
          className="flex items-center gap-2"
        >
          <Button
            variant="outline"
            size="sm"
            onClick={handlePrint}
            className="border-crm-border bg-crm-surface text-crm-text-muted hover:text-crm-primary hover:border-crm-primary/30 transition-all print:hidden"
          >
            <Printer className="w-4 h-4 ms-1.5" />
            چاپ
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={refreshing}
            className="border-crm-border bg-crm-surface text-crm-text-muted hover:text-crm-primary hover:border-crm-primary/30 transition-all print:hidden"
          >
            <RefreshCw className={`w-4 h-4 ms-1.5 ${refreshing ? 'animate-spin' : ''}`} />
            بروزرسانی
          </Button>
        </motion.div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 1: KPI Summary Cards — 10 cards in 2 rows
          ═══════════════════════════════════════════════════════════════ */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        {/* Row 1: 5 cards */}
        <KPICard
          icon={Home}
          label="کل املاک"
          value={totalProperties}
          color="text-blue-500"
          gradient={KPI_GRADIENTS[0]}
          subtitle={`${toPersianDigits(s.totalRental || 0)} اجاره | ${toPersianDigits(s.totalSale || 0)} فروش`}
          onClick={() => navigateTo('rental-properties')}
          delay={0}
        />
        <KPICard
          icon={Users}
          label="کل مشتریان"
          value={totalCustomers}
          color="text-emerald-500"
          gradient={KPI_GRADIENTS[1]}
          subtitle={`${toPersianDigits(divarCustomers)} از دیوار`}
          onClick={() => navigateTo('customers')}
          delay={0.03}
        />
        <KPICard
          icon={FileSignature}
          label="قراردادهای فعال"
          value={activeContracts}
          color="text-violet-500"
          gradient={KPI_GRADIENTS[2]}
          subtitle={`از ${toPersianDigits(totalContracts)} قرارداد`}
          onClick={() => navigateTo('contracts')}
          delay={0.06}
        />
        <KPICard
          icon={CalendarClock}
          label="نزدیک پایان"
          value={nearEndContracts}
          color="text-amber-500"
          gradient={KPI_GRADIENTS[3]}
          subtitle="قرارداد رو به اتمام"
          trend={nearEndContracts > 0 ? 'down' : 'neutral'}
          trendLabel={nearEndContracts > 0 ? 'نیاز به پیگیری' : undefined}
          onClick={() => navigateTo('contract-deadlines')}
          delay={0.09}
        />
        <KPICard
          icon={Phone}
          label="پیگیری امروز"
          value={todayFollowups}
          color="text-cyan-500"
          gradient={KPI_GRADIENTS[4]}
          subtitle={overdueFollowups > 0 ? `${toPersianDigits(overdueFollowups)} سررسید گذشته` : undefined}
          trend={overdueFollowups > 0 ? 'down' : 'up'}
          trendLabel={overdueFollowups > 0 ? `${toPersianDigits(overdueFollowups)} عقب‌افتاده` : 'به‌موقع'}
          onClick={() => navigateTo('followups')}
          delay={0.12}
        />
      </div>

      {/* Row 2: 5 cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <KPICard
          icon={CalendarX}
          label="قراردادهای منقضی"
          value={expiredContracts}
          color="text-rose-500"
          gradient={KPI_GRADIENTS[5]}
          subtitle="نیاز به بررسی تمدید"
          trend={expiredContracts > 0 ? 'down' : 'neutral'}
          trendLabel={expiredContracts > 0 ? 'نیاز به اقدام' : undefined}
          onClick={() => navigateTo('contracts', { status: 'EXPIRED' })}
          delay={0.15}
        />
        <KPICard
          icon={DoorOpen}
          label="املاک موجود اجاره"
          value={availableRental}
          color="text-teal-500"
          gradient={KPI_GRADIENTS[6]}
          subtitle="آزاد برای اجاره"
          onClick={() => navigateTo('rental-properties', { status: 'AVAILABLE' })}
          delay={0.18}
        />
        <KPICard
          icon={Smartphone}
          label="مشتریان دیوار"
          value={divarCustomers}
          color="text-orange-500"
          gradient={KPI_GRADIENTS[7]}
          subtitle={`${toPersianDigits(uncontactedDivar)} تماس‌نخورده`}
          trend={uncontactedDivar > 0 ? 'down' : 'up'}
          trendLabel={uncontactedDivar > 0 ? `${toPersianDigits(uncontactedDivar)} تماس نخورده` : 'تماس خورده'}
          onClick={() => navigateTo('divar-customers')}
          delay={0.21}
        />
        <KPICard
          icon={UserX}
          label="تماس‌نخورده دیوار"
          value={uncontactedDivar}
          color="text-pink-500"
          gradient={KPI_GRADIENTS[8]}
          subtitle="نیاز به پیگیری فوری"
          trend={uncontactedDivar > 0 ? 'down' : 'neutral'}
          onClick={() => navigateTo('divar-customers')}
          delay={0.24}
        />
        <KPICard
          icon={ClipboardList}
          label="درخواست‌ها"
          value={totalRequirements}
          color="text-indigo-500"
          gradient={KPI_GRADIENTS[9]}
          subtitle={`${toPersianDigits(s.activeRequirements || 0)} فعال`}
          onClick={() => navigateTo('requirements')}
          delay={0.27}
        />
      </div>

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 2: Quick Actions Panel
          ═══════════════════════════════════════════════════════════════ */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3, duration: 0.4 }}
        className="rounded-2xl border border-crm-border/30 bg-crm-surface/40 backdrop-blur-md p-5 print:hidden"
      >
        <div className="flex items-center gap-2 mb-4">
          <div className="w-8 h-8 rounded-lg bg-crm-primary/10 flex items-center justify-center">
            <Zap className="w-4 h-4 text-crm-primary" />
          </div>
          <h3 className="text-sm font-bold text-crm-text">دسترسی سریع</h3>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7 gap-3">
          <QuickActionCard
            label="ملک اجاره"
            icon={Home}
            color="text-crm-primary"
            bgColor="bg-crm-primary/10"
            onClick={() => { setActiveTab('rental-properties'); setActiveDialog('add-rental'); }}
            delay={0.32}
          />
          <QuickActionCard
            label="ملک فروش"
            icon={Building2}
            color="text-crm-success"
            bgColor="bg-crm-success/10"
            onClick={() => { setActiveTab('sale-properties'); setActiveDialog('add-sale'); }}
            delay={0.34}
          />
          <QuickActionCard
            label="مشتری جدید"
            icon={UserPlus}
            color="text-violet-500"
            bgColor="bg-violet-500/10"
            onClick={() => { setActiveTab('customers'); setActiveDialog('add-customer'); }}
            delay={0.36}
          />
          <QuickActionCard
            label="قرارداد"
            icon={FileSignature}
            color="text-cyan-500"
            bgColor="bg-cyan-500/10"
            onClick={() => { setActiveTab('contracts'); setActiveDialog('add-contract'); }}
            delay={0.38}
          />
          <QuickActionCard
            label="درخواست"
            icon={ClipboardList}
            color="text-amber-500"
            bgColor="bg-amber-500/10"
            onClick={() => { setActiveTab('requirements'); setActiveDialog('add-requirement'); }}
            delay={0.40}
          />
          <QuickActionCard
            label="سررسیدها"
            icon={CalendarClock}
            color="text-rose-500"
            bgColor="bg-rose-500/10"
            onClick={() => navigateTo('contract-deadlines')}
            delay={0.42}
          />
          <QuickActionCard
            label="پیگیری‌ها"
            icon={PhoneCall}
            color="text-teal-500"
            bgColor="bg-teal-500/10"
            onClick={() => navigateTo('followups')}
            delay={0.44}
          />
        </div>
      </motion.div>

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 3: Charts Row 1 - Property & Customer Analysis
          ═══════════════════════════════════════════════════════════════ */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* 1. Property Type Distribution - PieChart */}
        <ChartCard title="توزیع انواع ملک" icon={Building2} delay={0.35}>
          {propertyTypeData.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={propertyTypeData}
                  cx="50%"
                  cy="50%"
                  outerRadius={95}
                  innerRadius={50}
                  dataKey="value"
                  nameKey="name"
                  label={renderPersianPieLabel}
                  labelLine={false}
                  animationBegin={0}
                  animationDuration={800}
                >
                  {propertyTypeData.map((entry, i) => (
                    <Cell key={i} fill={entry.color} stroke="transparent" />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
                <Legend
                  formatter={persianLegendFormatter}
                  iconType="circle"
                  iconSize={8}
                  wrapperStyle={{ fontSize: 11, fontFamily: 'Vazirmatn' }}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState icon={Building2} title="داده‌ای موجود نیست" />
          )}
        </ChartCard>

        {/* 2. Customer Source Distribution - Donut Chart */}
        <ChartCard title="منابع مشتریان" icon={Users} delay={0.4}>
          {customerSourceData.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={customerSourceData}
                  cx="50%"
                  cy="50%"
                  outerRadius={95}
                  innerRadius={60}
                  dataKey="value"
                  nameKey="name"
                  label={renderPersianPieLabel}
                  labelLine={false}
                  animationBegin={0}
                  animationDuration={800}
                >
                  {customerSourceData.map((entry, i) => (
                    <Cell key={i} fill={entry.color} stroke="transparent" />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
                <Legend
                  formatter={persianLegendFormatter}
                  iconType="circle"
                  iconSize={8}
                  wrapperStyle={{ fontSize: 11, fontFamily: 'Vazirmatn' }}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState icon={Users} title="داده‌ای موجود نیست" />
          )}
        </ChartCard>

        {/* 3. Contract Status - PieChart */}
        <ChartCard title="وضعیت قراردادها" icon={FileText} delay={0.45}>
          {contractStatusData.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={contractStatusData}
                  cx="50%"
                  cy="50%"
                  outerRadius={95}
                  innerRadius={50}
                  dataKey="value"
                  nameKey="name"
                  label={renderPersianPieLabel}
                  labelLine={false}
                  animationBegin={0}
                  animationDuration={800}
                >
                  {contractStatusData.map((entry, i) => (
                    <Cell key={i} fill={entry.color} stroke="transparent" />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
                <Legend
                  formatter={persianLegendFormatter}
                  iconType="circle"
                  iconSize={8}
                  wrapperStyle={{ fontSize: 11, fontFamily: 'Vazirmatn' }}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState icon={FileText} title="داده‌ای موجود نیست" />
          )}
        </ChartCard>
      </div>

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 4: Charts Row 2 - Status Bar Charts
          ═══════════════════════════════════════════════════════════════ */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* 4. Rental Status Breakdown - BarChart */}
        <ChartCard title="وضعیت املاک اجاره" icon={Home} delay={0.5}>
          {rentalStatusData.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={rentalStatusData} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--crm-border)" opacity={0.3} />
                <XAxis type="number" tickFormatter={persianTickFormatter} tick={AXIS_TICK_STYLE} />
                <YAxis type="category" dataKey="name" tick={AXIS_TICK_STYLE} width={80} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="value" name="count" radius={[0, 8, 8, 0]} animationDuration={800} barSize={20}>
                  {rentalStatusData.map((entry, i) => (
                    <Cell key={i} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState icon={Home} title="داده‌ای موجود نیست" />
          )}
        </ChartCard>

        {/* 5. Contract Status - BarChart */}
        <ChartCard title="وضعیت قراردادها (میله‌ای)" icon={FileSignature} delay={0.55}>
          {contractStatusData.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={contractStatusData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--crm-border)" opacity={0.3} />
                <XAxis dataKey="name" tick={AXIS_TICK_STYLE} />
                <YAxis tick={AXIS_TICK_STYLE} tickFormatter={persianTickFormatter} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="value" name="count" radius={[8, 8, 0, 0]} animationDuration={800} barSize={36}>
                  {contractStatusData.map((entry, i) => (
                    <Cell key={i} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState icon={FileSignature} title="داده‌ای موجود نیست" />
          )}
        </ChartCard>
      </div>

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 5: Monthly Trend - ComposedChart
          ═══════════════════════════════════════════════════════════════ */}
      {monthlyData.length > 0 && (
        <ChartCard title="روند ماهانه" icon={Activity} delay={0.6}>
          <ResponsiveContainer width="100%" height={300}>
            <ComposedChart data={monthlyData} margin={{ top: 10, right: 30, left: 10, bottom: 5 }}>
              <defs>
                <linearGradient id="propertyGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="customerGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--crm-border)" opacity={0.3} />
              <XAxis dataKey="month" tick={AXIS_TICK_STYLE} tickFormatter={persianTickFormatter} />
              <YAxis tick={AXIS_TICK_STYLE} tickFormatter={persianTickFormatter} />
              <Tooltip content={<CustomTooltip />} />
              <Legend formatter={persianLegendFormatter} wrapperStyle={{ fontSize: 11, fontFamily: 'Vazirmatn' }} />
              <Area type="monotone" dataKey="properties" name="املاک" fill="url(#propertyGradient)" stroke="#3b82f6" strokeWidth={2} />
              <Area type="monotone" dataKey="customers" name="مشتریان" fill="url(#customerGradient)" stroke="#10b981" strokeWidth={2} />
              <Bar dataKey="contracts" name="قراردادها" fill="#8b5cf6" radius={[4, 4, 0, 0]} barSize={20} />
              <Line type="monotone" dataKey="requirements" name="درخواست‌ها" stroke="#f59e0b" strokeWidth={2} dot={{ r: 3 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </ChartCard>
      )}

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 6: Requirements Radar + Property Summary
          ═══════════════════════════════════════════════════════════════ */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* 6. Requirements by Status - RadarChart */}
        <ChartCard title="وضعیت درخواست‌ها (رادار)" icon={Target} delay={0.65}>
          {requirementRadarData.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <RadarChart data={requirementRadarData} cx="50%" cy="50%" outerRadius={100}>
                <PolarGrid stroke="var(--crm-border)" opacity={0.3} />
                <PolarAngleAxis dataKey="subject" tick={{ ...AXIS_TICK_STYLE, fontSize: 10 }} />
                <PolarRadiusAxis tickFormatter={persianTickFormatter} tick={AXIS_TICK_STYLE} />
                <Radar name="درخواست‌ها" dataKey="value" stroke="#8b5cf6" fill="#8b5cf6" fillOpacity={0.2} strokeWidth={2} />
                <Tooltip content={<CustomTooltip />} />
                <Legend formatter={persianLegendFormatter} wrapperStyle={{ fontSize: 11, fontFamily: 'Vazirmatn' }} />
              </RadarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState icon={Target} title="داده‌ای موجود نیست" />
          )}
        </ChartCard>

        {/* Property Summary with Progress Bars */}
        <ChartCard title="خلاصه وضعیت املاک" icon={BarChart3} delay={0.7}>
          <div className="space-y-4">
            {propertyTypeData.slice(0, 6).map((item, i) => (
              <div key={item.name}>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-sm text-crm-text flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                    {item.name}
                  </span>
                  <span className="text-sm font-semibold text-crm-primary tabular-nums">{toPersianDigits(item.value)}</span>
                </div>
                <ProgressBar
                  value={item.value}
                  max={totalProperties || 1}
                  color={item.color}
                  showPercent={false}
                />
              </div>
            ))}
            {propertyTypeData.length === 0 && <EmptyState icon={BarChart3} title="داده‌ای موجود نیست" />}
          </div>
        </ChartCard>
      </div>

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 7: Performance Breakdown & Activity This Week
          ═══════════════════════════════════════════════════════════════ */}
      {s.performance?.breakdown && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Performance Index Breakdown */}
          <ChartCard title="جزئیات شاخص عملکرد" icon={Gauge} delay={0.72}>
            <div className="space-y-4">
              {[
                { label: 'نسبت قراردادهای فعال', value: s.performance.breakdown.activeContractsRatio, color: '#3b82f6' },
                { label: 'نرخ تکمیل پیگیری', value: s.performance.breakdown.followupCompletionRate, color: '#10b981' },
                { label: 'نرخ تبدیل', value: s.performance.breakdown.conversionRate, color: '#f59e0b' },
                { label: 'نسبت املاک موجود', value: s.performance.breakdown.propertyAvailabilityRatio, color: '#8b5cf6' },
              ].map((item, i) => (
                <div key={item.label}>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-sm text-crm-text">{item.label}</span>
                    <span className="text-sm font-bold tabular-nums" style={{ color: item.color }}>{toPersianDigits(item.value)}٪</span>
                  </div>
                  <div className="h-2.5 bg-crm-surface2 rounded-full overflow-hidden">
                    <motion.div
                      className="h-full rounded-full"
                      style={{ backgroundColor: item.color }}
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(item.value, 100)}%` }}
                      transition={{ duration: 1, delay: 0.8 + i * 0.15, ease: [0.22, 1, 0.36, 1] }}
                    />
                  </div>
                </div>
              ))}
              <div className="mt-3 pt-3 border-t border-crm-border/30 flex items-center justify-between">
                <span className="text-sm font-bold text-crm-text">شاخص کل</span>
                <span className={`text-lg font-black tabular-nums ${s.performance.index >= 70 ? 'text-crm-success' : s.performance.index >= 40 ? 'text-crm-warning' : 'text-crm-danger'}`}>
                  {toPersianDigits(s.performance.index)} از ۱۰۰
                </span>
              </div>
            </div>
          </ChartCard>

          {/* Activity This Week */}
          <ChartCard title="فعالیت هفته جاری" icon={Activity} delay={0.74}>
            <div className="space-y-3">
              {[
                { label: 'مشتریان جدید', value: s.activity?.newCustomersThisWeek || 0, icon: UserPlus, color: 'text-crm-success', bgColor: 'bg-crm-success/10' },
                { label: 'املاک جدید', value: s.activity?.newPropertiesThisWeek || 0, icon: HousePlus, color: 'text-crm-primary', bgColor: 'bg-crm-primary/10' },
                { label: 'قراردادهای جدید', value: s.activity?.newContractsThisWeek || 0, icon: Handshake, color: 'text-crm-brand', bgColor: 'bg-crm-brand/10' },
              ].map((item, i) => (
                <motion.div
                  key={item.label}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.9 + i * 0.1, duration: 0.4 }}
                  className="flex items-center gap-4 p-3.5 rounded-xl bg-crm-surface2/30 border border-crm-border/20 hover:border-crm-primary/20 transition-colors"
                >
                  <div className={`w-11 h-11 rounded-xl ${item.bgColor} flex items-center justify-center`}>
                    <item.icon className={`w-5 h-5 ${item.color}`} />
                  </div>
                  <div className="flex-1">
                    <p className="text-xs text-crm-text-muted">{item.label}</p>
                    <p className="text-xl font-black text-crm-text tabular-nums">{toPersianDigits(item.value)}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </ChartCard>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 8: Lists Row - Expiring Contracts, Urgent Followups, Upcoming Deadlines
          ═══════════════════════════════════════════════════════════════ */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Expiring Contracts */}
        <ChartCard
          title="قراردادهای نزدیک سررسید"
          icon={CalendarClock}
          delay={0.75}
          action={
            lists?.expiringContracts?.length > 0 ? (
              <button onClick={() => navigateTo('contract-deadlines')} className="text-xs text-crm-primary hover:text-crm-primary/80 transition-colors font-medium">
                مشاهده همه
              </button>
            ) : undefined
          }
        >
          <div className="space-y-1 max-h-[360px] overflow-y-auto crm-scroll-sidebar">
            {lists?.expiringContracts?.length > 0 ? (
              (lists as any || {}).expiringContracts.slice(0, 8).map((c: any) => {
                const remaining = getRemainingDays(c.endDate);
                return (
                  <ListItemCard
                    key={c.id}
                    icon={FileText}
                    title={c.code || `قرارداد ${toPersianDigits((c.id as string)?.substring(0, 6))}`}
                    subtitle={(c.customer)?.fullName || c.property?.code || ''}
                    badge={formatRemainingTime((c.endDate as string | Date | null))}
                    badgeColor={remaining < 30 ? 'crm-badge-urgent' : 'crm-badge-warning'}
                    onClick={() => navigateTo('contract-deadlines')}
                  />
                );
              })
            ) : lists?.contractsNearDeadline?.length > 0 ? (
              (lists as any || {}).contractsNearDeadline.slice(0, 8).map((c: any) => {
                const remaining = getRemainingDays(c.endDate);
                return (
                  <ListItemCard
                    key={c.id}
                    icon={FileText}
                    title={c.code || `قرارداد ${toPersianDigits((c.id as string)?.substring(0, 6))}`}
                    subtitle={(c.customer)?.fullName || c.property?.code || ''}
                    badge={formatRemainingTime((c.endDate as string | Date | null))}
                    badgeColor={remaining < 30 ? 'crm-badge-urgent' : 'crm-badge-warning'}
                    onClick={() => navigateTo('contract-deadlines')}
                  />
                );
              })
            ) : (
              <EmptyState icon={CalendarClock} title="قرارداد نزدیک سررسید نیست" />
            )}
          </div>
        </ChartCard>

        {/* Urgent Followups */}
        <ChartCard
          title="پیگیری‌های فوری"
          icon={AlertCircle}
          delay={0.8}
          action={
            lists?.urgentFollowups?.length > 0 ? (
              <button onClick={() => navigateTo('followups')} className="text-xs text-crm-primary hover:text-crm-primary/80 transition-colors font-medium">
                مشاهده همه
              </button>
            ) : undefined
          }
        >
          <div className="space-y-1 max-h-[360px] overflow-y-auto crm-scroll-sidebar">
            {lists?.urgentFollowups?.length > 0 ? (
              (lists as any || {}).urgentFollowups.slice(0, 8).map((f: any) => (
                <ListItemCard
                  key={f.id}
                  icon={Phone}
                  title={(f.customer)?.fullName || f.type || 'پیگیری'}
                  subtitle={(f.description as string)?.substring(0, 50) || ''}
                  badge={formatDate((f.dueDate as string | Date | null))}
                  badgeColor="crm-badge-urgent"
                  onClick={() => navigateTo('followups')}
                />
              ))
            ) : (lists?.overdueFollowups?.length ?? 0) > 0 ? (
              (lists as any || {}).overdueFollowups.slice(0, 8).map((f: any) => (
                <ListItemCard
                  key={f.id}
                  icon={Phone}
                  title={(f.customer)?.fullName || f.type || 'پیگیری'}
                  subtitle={(f.description as string)?.substring(0, 50) || ''}
                  badge={formatDate((f.dueDate as string | Date | null))}
                  badgeColor="crm-badge-urgent"
                  onClick={() => navigateTo('followups')}
                />
              ))
            ) : (
              <EmptyState icon={CheckCircle2} title="همه پیگیری‌ها انجام شده" description="پیگیری سررسید گذشته‌ای وجود ندارد" />
            )}
          </div>
        </ChartCard>

        {/* Upcoming Deadlines */}
        <ChartCard
          title="سررسیدهای آینده"
          icon={Calendar}
          delay={0.85}
          action={
            lists?.upcomingDeadlines?.length > 0 ? (
              <button onClick={() => navigateTo('contract-deadlines')} className="text-xs text-crm-primary hover:text-crm-primary/80 transition-colors font-medium">
                مشاهده همه
              </button>
            ) : undefined
          }
        >
          <div className="space-y-1 max-h-[360px] overflow-y-auto crm-scroll-sidebar">
            {lists?.upcomingDeadlines?.length > 0 ? (
              (lists as any || {}).upcomingDeadlines.slice(0, 8).map((d: any, i: number) => (
                <ListItemCard
                  key={d.id || i}
                  icon={Calendar}
                  title={d.title || d.description || 'سررسید'}
                  subtitle={d.type || formatDate((d.dueDate || d.endDate as string | Date | null))}
                  badge={formatRemainingTime((d.dueDate || d.endDate as string | Date | null))}
                  badgeColor="crm-badge-warning"
                  onClick={() => navigateTo('contract-deadlines')}
                />
              ))
            ) : lists?.requirementsNearDeadline?.length > 0 ? (
              (lists as any || {}).requirementsNearDeadline.slice(0, 8).map((r: any) => (
                <ListItemCard
                  key={r.id}
                  icon={ClipboardList}
                  title={(r.customer)?.fullName || r.code || 'درخواست'}
                  subtitle={`${REQUIREMENT_TYPE_MAP[(r.type as string)] || r.type} | ${PROPERTY_TYPE_MAP[r.propertyType] || r.propertyType || ''}`}
                  badge={formatDate((r.deadline as string | Date | null))}
                  badgeColor="crm-badge-warning"
                  onClick={() => navigateTo('requirements')}
                />
              ))
            ) : (
              <EmptyState icon={Calendar} title="سررسید نزدیکی وجود ندارد" />
            )}
          </div>
        </ChartCard>
      </div>

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 9: Recent Activities & Divar Customers
          ═══════════════════════════════════════════════════════════════ */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Recent Activities */}
        <ChartCard
          title="آخرین فعالیت‌ها"
          icon={Activity}
          delay={0.9}
          action={
            ((lists?.recentActivities?.length ?? 0) > 0 || (lists?.recentActivity?.length ?? 0) > 0) ? (
              <button onClick={() => navigateTo('audit-logs')} className="text-xs text-crm-primary hover:text-crm-primary/80 transition-colors font-medium">
                مشاهده همه
              </button>
            ) : undefined
          }
        >
          <div className="space-y-1 max-h-[360px] overflow-y-auto crm-scroll-sidebar">
            {(lists?.recentActivities?.length ?? 0) > 0 ? (
              (lists as any || {}).recentActivities.slice(0, 10).map((a: any, i: number) => (
                <ListItemCard
                  key={a.id || i}
                  icon={Activity}
                  title={a.description || a.action || 'فعالیت'}
                  subtitle={(a.user)?.name || a.createdAt ? formatDate(a.createdAt) : ''}
                  rightText={a.createdAt ? formatDate((a.createdAt as string | Date | null)) : ''}
                  onClick={() => navigateTo('audit-logs')}
                />
              ))
            ) : lists?.recentActivity?.length > 0 ? (
              (lists as any || {}).recentActivity.slice(0, 10).map((a: any, i: number) => (
                <ListItemCard
                  key={i}
                  icon={Activity}
                  title={a.description || a.action || 'فعالیت'}
                  subtitle={(a.user)?.name || a.createdAt ? formatDate(a.createdAt) : ''}
                  rightText={a.createdAt ? formatDate((a.createdAt as string | Date | null)) : ''}
                  onClick={() => navigateTo('audit-logs')}
                />
              ))
            ) : lists?.newFiles?.length > 0 ? (
              (lists as any || {}).newFiles.slice(0, 8).map((f: any) => (
                <ListItemCard
                  key={f.id}
                  icon={HousePlus}
                  title={f.code || 'ملک جدید'}
                  subtitle={`${PROPERTY_TYPE_MAP[(f.propertyType as string)] || ''} | ${f.region?.name || ''}`}
                  badge="جدید"
                  badgeColor="crm-badge-active"
                  onClick={() => navigateTo('rental-properties')}
                />
              ))
            ) : (
              <EmptyState icon={Activity} title="فعالیت اخیری ثبت نشده" />
            )}
          </div>
        </ChartCard>

        {/* Uncontacted Divar Customers */}
        <ChartCard
          title="مشتریان دیوار تماس‌نخورده"
          icon={Smartphone}
          delay={0.95}
          action={
            lists?.uncontactedDivarCustomers?.length > 0 ? (
              <button onClick={() => navigateTo('divar-customers')} className="text-xs text-crm-primary hover:text-crm-primary/80 transition-colors font-medium">
                مشاهده همه
              </button>
            ) : undefined
          }
        >
          <div className="space-y-1 max-h-[360px] overflow-y-auto crm-scroll-sidebar">
            {lists?.uncontactedDivarCustomers?.length > 0 ? (
              (lists as any || {}).uncontactedDivarCustomers.slice(0, 8).map((c: any) => (
                <ListItemCard
                  key={c.id}
                  icon={Smartphone}
                  title={c.fullName || c.phone || 'مشتری دیوار'}
                  subtitle={c.phone ? formatPhone((c.phone as string)) : ''}
                  badge="تماس نخورده"
                  badgeColor="crm-badge-warning"
                  onClick={() => navigateTo('divar-customers')}
                />
              ))
            ) : (
              <EmptyState icon={UserCheck} title="همه مشتریان دیوار تماس خورده‌اند" />
            )}
          </div>
        </ChartCard>
      </div>

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 10: Customer Acquisition Analysis
          ═══════════════════════════════════════════════════════════════ */}
      {customerSourceData.length > 0 && (
        <ChartCard title="تحلیل منابع مشتریان" icon={Target} delay={1.0}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie
                    data={customerSourceData}
                    cx="50%"
                    cy="50%"
                    outerRadius={90}
                    innerRadius={50}
                    dataKey="value"
                    nameKey="name"
                    label={renderPersianPieLabel}
                    labelLine={false}
                    animationBegin={0}
                    animationDuration={800}
                  >
                    {customerSourceData.map((entry, i) => (
                      <Cell key={i} fill={entry.color} stroke="transparent" />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-3">
              {customerSourceData.map((item, i) => {
                const total = customerSourceData.reduce((s, d) => s + d.value, 0);
                const percent = total > 0 ? Math.round((item.value / total) * 100) : 0;
                return (
                  <div key={item.name} className="flex items-center gap-3">
                    <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                    <span className="text-sm text-crm-text flex-1 truncate">{item.name}</span>
                    <span className="text-sm font-semibold text-crm-primary tabular-nums">{toPersianDigits(item.value)}</span>
                    <span className="text-xs text-crm-text-muted w-10 text-left tabular-nums">{toPersianDigits(percent)}%</span>
                  </div>
                );
              })}
            </div>
          </div>
        </ChartCard>
      )}

      {/* ═══════════════════════════════════════════════════════════════
          SECTION 11: Top Matches
          ═══════════════════════════════════════════════════════════════ */}
      {lists?.topMatches?.length > 0 && (
        <ChartCard
          title="بهترین تطابق‌ها"
          icon={Link2}
          delay={1.05}
          action={
            <button onClick={() => navigateTo('property-matches')} className="text-xs text-crm-primary hover:text-crm-primary/80 transition-colors font-medium">
              مشاهده همه
            </button>
          }
        >
          <div className="space-y-1 max-h-[320px] overflow-y-auto crm-scroll-sidebar">
            {(lists as any || {}).topMatches.slice(0, 8).map((m: any) => (
              <ListItemCard
                key={m.id}
                icon={Link2}
                title={(m.property)?.code || m.requirement?.code || 'تطابق'}
                subtitle={`${toPersianDigits((m.matchScore || 0 as string | number))}٪ تطابق`}
                badge={`${toPersianDigits((m.matchScore || 0 as string | number))}%`}
                badgeColor="crm-badge-active"
                onClick={() => navigateTo('property-matches')}
              />
            ))}
          </div>
        </ChartCard>
      )}
    </div>
  );
}
