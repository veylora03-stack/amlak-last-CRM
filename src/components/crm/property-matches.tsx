'use client';

import { motion, AnimatePresence } from 'framer-motion';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { crmToast, crmMessages } from '@/lib/crm-toast';
import { createLogger } from '@/lib/logger';
import type { Customer, CustomerRequirement, PropertyMatch } from '@/types/crm-core';
const log = createLogger('PropertyMatches');
import { apiGet, apiPatch, handleApiResponse } from '@/lib/api-client';
import { PropertyDetail } from './property-detail';
import {
  REQUIREMENT_TYPE_MAP, REQUIREMENT_STATUS_MAP, PROPERTY_TYPE_MAP,
  formatMoneyShort, toPersianDigits, formatDate,
  getUrgencyLabel, getUrgencyBadge, getMatchBadge, getRequirementBadge,
  canEdit, canDelete,
} from '@/lib/utils-crm';
import { useCRMStore } from '@/lib/store';

/* ── Recharts ── */
import {
  ResponsiveContainer, PieChart, Pie, Cell, Tooltip,
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  BarChart, Bar, XAxis, YAxis, LineChart, Line, Legend,
  ComposedChart, Area,
} from '@/lib/recharts';

/* ── Lucide Icons ── */
import {
  Link2, Printer, ThumbsUp, ThumbsDown, MessageSquare, Loader2,
  CheckCircle, XCircle, AlertTriangle, TrendingUp, Target,
  Sparkles, Award, MapPin, Wallet, ArrowDownRight, ArrowUpRight,
  BarChart3, PieChart as PieChartIcon, Activity, Zap, Eye,
  Home, Building2, ShieldCheck, Lightbulb, ChevronDown, ChevronUp,
  Star, CircleDot, Layers, Search, ShieldAlert, TrendingDown,
  DollarSign, Percent, Gauge, Heart, Info, Flame,
  ArrowRight, ArrowLeft, CircleCheck, CircleX, CircleAlert,
  FileText, Clock, Users, PawPrint, Sun, TreePine, Scale,
  Car, Shield, Rocket, Brain, LucideIcon,
} from 'lucide-react';

/* ═══════════════════════════════════════════════════════════════
   CONSTANTS & HELPERS
   ═══════════════════════════════════════════════════════════════ */

const MATCH_STATUS_MAP: Record<string, string> = {
  proposed: 'پیشنهاد', approved: 'تأیید شده', rejected: 'رد شده', introduced: 'ارائه شده',
};

function getMatchStatusBadge(status: string): string {
  if (status === 'proposed') return 'crm-badge-negotiating';
  if (status === 'approved') return 'crm-badge-available';
  if (status === 'rejected') return 'crm-badge-urgent';
  if (status === 'introduced') return 'crm-badge-active';
  return 'crm-badge-warning';
}

const CHART_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899', '#f97316'];
const MATCH_QUALITY_COLORS = { excellent: '#10b981', good: '#3b82f6', fair: '#f59e0b', poor: '#ef4444' };
const CRITERIA_COLORS = ['#3b82f6', '#10b981', '#8b5cf6', '#06b6d4', '#f59e0b', '#ec4899', '#f97316', '#10b981', '#3b82f6', '#8b5cf6', '#06b6d4', '#f59e0b', '#ec4899', '#f97316', '#3b82f6'];

const AXIS_TICK_STYLE = {
  fontFamily: 'Vazirmatn, system-ui, sans-serif',
  fontSize: 12,
  fill: 'var(--crm-text-muted, #6b7280)',
} as any;

function persianTickFormatter(value: unknown) {
  if (typeof value === 'number') return toPersianDigits(value);
  return String(value);
}

type ScoreLevel = 'excellent' | 'good' | 'fair' | 'poor';

function getScoreLevel(score: number): ScoreLevel {
  if (score >= 80) return 'excellent';
  if (score >= 60) return 'good';
  if (score >= 40) return 'fair';
  return 'poor';
}

function getScoreLevelColor(level: ScoreLevel): string {
  return MATCH_QUALITY_COLORS[level];
}

function getScoreLevelLabel(level: ScoreLevel): string {
  const map: Record<ScoreLevel, string> = { excellent: 'عالی', good: 'خوب', fair: 'متوسط', poor: 'ضعیف' };
  return map[level];
}

function getScoreGradient(level: ScoreLevel): string {
  const map: Record<ScoreLevel, string> = {
    excellent: 'from-emerald-500/20 to-emerald-700/10',
    good: 'from-blue-500/20 to-blue-700/10',
    fair: 'from-amber-500/20 to-amber-700/10',
    poor: 'from-red-500/20 to-red-700/10',
  };
  return map[level];
}

function getScoreRingColor(level: ScoreLevel): string {
  const map: Record<ScoreLevel, string> = { excellent: '#10b981', good: '#3b82f6', fair: '#f59e0b', poor: '#ef4444' };
  return map[level];
}

function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="px-3 py-2.5 rounded-lg text-xs bg-crm-surface2 text-crm-text border border-crm-border shadow-lg min-w-[160px] backdrop-blur-sm">
      {label && <p className="font-semibold mb-1.5 leading-5 text-crm-primary">{label}</p>}
      {payload.map((item: any, i: number) => (
        <p key={i} className="leading-5 flex items-center gap-1.5" style={{ color: item.color }}>
          <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: item.color }} />
          {item.name ? `${item.name}: ` : ''}
          {typeof item.value === 'number' ? toPersianDigits(item.value) : item.value}
        </p>
      ))}
    </div>
  );
}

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

function parseCriteria(raw: unknown): string[] {
  if (!raw) return [];
  if (typeof raw === 'string') {
    try { const parsed = JSON.parse(raw); if (Array.isArray(parsed)) return parsed; } catch {}
    return raw.split(',').map(s => s.trim()).filter(Boolean);
  }
  if (Array.isArray(raw)) return raw;
  return [];
}

function parseAnalysisData(match: any) {
  try {
    if (match.matchReason) {
      const parsed = JSON.parse(match.matchReason);
      if (parsed.riskAssessment || parsed.neighborhoodQuality) return parsed;
    }
  } catch {}
  return null;
}

/* ═══════════════════════════════════════════════════════════════
   SUB-COMPONENTS
   ═══════════════════════════════════════════════════════════════ */

/* ── KPI Card ── */
function KPICard({ icon: Icon, label, value, color, gradient, trend, trendLabel, subtitle, delay = 0 }: {
  icon: React.ComponentType<any>; label: string; value: number | string;
  color: string; gradient: string; trend?: 'up' | 'down' | 'neutral';
  trendLabel?: string; subtitle?: string; delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -6, scale: 1.03, transition: { duration: 0.2 } }}
      whileTap={{ scale: 0.97 }}
      className={`relative overflow-hidden rounded-2xl border border-white/10 dark:border-white/5 p-5 transition-all duration-300 cursor-default group
        bg-gradient-to-br ${gradient} backdrop-blur-md
        hover:shadow-[0_12px_32px_rgba(0,0,0,0.15)] dark:hover:shadow-[0_12px_32px_rgba(0,0,0,0.4)]
      `}
    >
      <div className="absolute -top-8 -left-8 w-24 h-24 rounded-full opacity-[0.07] group-hover:opacity-[0.14] transition-opacity duration-500"
        style={{ background: 'radial-gradient(circle, currentColor, transparent)' }} />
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
      {trend && trend !== 'neutral' && (
        <div className={`mt-3 flex items-center gap-1 text-[11px] font-semibold px-2 py-1 rounded-full w-fit
          ${trend === 'up' ? 'bg-crm-success/10 text-crm-success' : 'bg-crm-danger/10 text-crm-danger'}`}>
          {trend === 'up' ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
          <span>{trendLabel || (trend === 'up' ? 'افزایش' : 'کاهش')}</span>
        </div>
      )}
    </motion.div>
  );
}

/* ── Chart Card ── */
function ChartCard({ title, icon: Icon, children, className = '', delay = 0, action }: {
  title: string; icon: React.ComponentType<any>; children: React.ReactNode;
  className?: string; delay?: number; action?: React.ReactNode;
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

/* ── Circular Score Gauge ── */
function ScoreGauge({ score, size = 80, strokeWidth = 7, showLabel = true }: {
  score: number; size?: number; strokeWidth?: number; showLabel?: boolean;
}) {
  const level = getScoreLevel(score);
  const color = getScoreRingColor(level);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = (score / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none"
          stroke="var(--crm-border, #334155)" strokeWidth={strokeWidth} opacity={0.3} />
        <motion.circle
          cx={size / 2} cy={size / 2} r={radius} fill="none"
          stroke={color} strokeWidth={strokeWidth} strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: circumference - progress }}
          transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      {showLabel && (
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-lg font-black tabular-nums" style={{ color }}>{toPersianDigits(Math.round(score))}</span>
          <span className="text-[9px] font-medium text-crm-text-muted">٪</span>
        </div>
      )}
    </div>
  );
}

/* ── Criteria Progress Bar ── */
function CriteriaBar({ label, value, max, color }: {
  label: string; value: number; max: number; color: string;
}) {
  const percent = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="flex items-center gap-2 min-w-0 w-full" dir="rtl">
      <span className="text-[11px] text-crm-text-muted w-28 sm:w-36 shrink-0 truncate" title={label} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</span>
      <div className="flex-1 h-2.5 bg-crm-surface2/60 rounded-full overflow-hidden min-w-[40px]">
        <motion.div
          className="h-full rounded-full"
          style={{ backgroundColor: color }}
          initial={{ width: 0 }}
          animate={{ width: `${percent}%` }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>
      <span className="text-[11px] text-crm-text-muted w-8 shrink-0 tabular-nums" dir="ltr">
        {toPersianDigits(percent)}٪
      </span>
    </div>
  );
}

/* ── Insight Card ── */
function InsightCard({ insight }: { insight: { type: string; title: string; detail: string; icon: string; priority?: string } }) {
  const colorMap: Record<string, string> = {
    strength: 'text-crm-success bg-crm-success/10 border-crm-success/20',
    weakness: 'text-crm-danger bg-crm-danger/10 border-crm-danger/20',
    opportunity: 'text-crm-primary bg-crm-primary/10 border-crm-primary/20',
    warning: 'text-crm-warning bg-crm-warning/10 border-crm-warning/20',
    action: 'text-purple-500 bg-purple-500/10 border-purple-500/20',
  };
  const iconMap: Record<string, React.ComponentType<any>> = {
    CheckCircle, AlertTriangle, TrendingUp, TrendingDown, Star, MessageSquare, MapPin, Building2, ShieldAlert, Wallet, Zap, Eye, Sparkles, Award, Target, DollarSign, Heart, ShieldCheck, Clock, Users, PawPrint, Sun, TreePine, Scale, Car, Shield, Rocket, Brain, Lightbulb, FileText, Layers, ArrowRight, Home, Flame,
  };
  const Icon = iconMap[insight.icon] || (insight.type === 'strength' ? CheckCircle : insight.type === 'warning' ? AlertTriangle : Lightbulb);
  const isHighPriority = insight.priority === 'high';

  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      className={`flex items-start gap-3 p-3 rounded-xl border ${colorMap[insight.type] || colorMap.action} ${isHighPriority ? 'ring-1 ring-current/20' : ''}`}
    >
      <Icon className="w-4 h-4 shrink-0 mt-1" />
      <div className="min-w-0 flex-1 overflow-hidden">
        <p className="text-xs font-bold leading-5" style={{ overflowWrap: 'break-word', wordBreak: 'break-word' }}>{insight.title}</p>
        <p className="text-xs opacity-80 leading-5 mt-0.5" style={{ overflowWrap: 'break-word', wordBreak: 'break-word' }}>{insight.detail}</p>
      </div>
    </motion.div>
  );
}

/* ── Mini Score Bar ── */
function MiniScoreBar({ label, score, icon: Icon }: { label: string; score: number; icon: React.ComponentType<any> }) {
  const color = score >= 70 ? '#10b981' : score >= 40 ? '#f59e0b' : '#ef4444';
  return (
    <div className="flex items-center gap-2 min-w-0 w-full" dir="rtl">
      <Icon className="w-3.5 h-3.5 text-crm-text-muted shrink-0" />
      <span className="text-[11px] text-crm-text-muted w-20 sm:w-28 shrink-0 truncate" title={label} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</span>
      <div className="flex-1 h-2 bg-crm-surface2/60 rounded-full overflow-hidden min-w-[30px]">
        <motion.div className="h-full rounded-full" style={{ backgroundColor: color }}
          initial={{ width: 0 }} animate={{ width: `${score}%` }} transition={{ duration: 0.8 }} />
      </div>
      <span className="text-[11px] font-bold tabular-nums w-7 shrink-0" dir="ltr" style={{ color }}>{toPersianDigits(score)}</span>
    </div>
  );
}

/* ── Risk Meter ── */
function RiskMeter({ overallRisk, factors, mitigationSuggestions }: { overallRisk: number; factors: { factor: string; level: string; detail: string }[]; mitigationSuggestions?: string[] }) {
  const riskColor = overallRisk < 20 ? '#10b981' : overallRisk < 40 ? '#f59e0b' : '#ef4444';
  const riskLabel = overallRisk < 20 ? 'ریسک پایین' : overallRisk < 40 ? 'ریسک متوسط' : 'ریسک بالا';

  return (
    <div className="space-y-3 min-w-0">
      <div className="flex items-center gap-3">
        <div className="flex-1 h-3 bg-crm-surface2/60 rounded-full overflow-hidden min-w-0">
          <motion.div className="h-full rounded-full" style={{ backgroundColor: riskColor }}
            initial={{ width: 0 }} animate={{ width: `${overallRisk}%` }} transition={{ duration: 1 }} />
        </div>
        <span className="text-xs font-bold tabular-nums shrink-0" style={{ color: riskColor }}>{toPersianDigits(Math.round(overallRisk))}٪</span>
      </div>
      <p className="text-xs font-medium break-words" style={{ color: riskColor }}>{riskLabel}</p>
      {factors.length > 0 && (
        <div className="space-y-2">
          {factors.map((f, i) => (
            <div key={i} className="flex items-start gap-2 text-[11px] leading-5 min-w-0 w-full" dir="rtl">
              <span className={`w-2 h-2 rounded-full shrink-0 mt-1.5 ${f.level === 'high' ? 'bg-crm-danger' : f.level === 'medium' ? 'bg-crm-warning' : 'bg-crm-success'}`} />
              <span className="text-crm-text-muted shrink-0 break-words">{f.factor}:</span>
              <span className="text-crm-text break-words min-w-0 flex-1">{f.detail}</span>
            </div>
          ))}
        </div>
      )}
      {mitigationSuggestions && mitigationSuggestions.length > 0 && (
        <div className="pt-2 border-t border-crm-border/20 space-y-1">
          <p className="text-[11px] font-bold text-crm-primary leading-5 break-words">راهکارهای کاهش ریسک:</p>
          {mitigationSuggestions.map((s, i) => (
            <p key={i} className="text-[11px] text-crm-text-muted leading-5 break-words">• {s}</p>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── Affordability Meter ── */
function AffordabilityMeter({ affordability }: { affordability: { budgetUtilization: number; negotiationMargin: number; budgetVerdict: string; totalCostEstimate: number | null; monthlyCostEstimate: number | null; costProjection?: any; downPaymentRatio?: number | null } }) {
  const { budgetUtilization, negotiationMargin, budgetVerdict, totalCostEstimate, monthlyCostEstimate, costProjection, downPaymentRatio } = affordability;
  const verdictConfig: Record<string, { label: string; color: string; icon: React.ComponentType<any> }> = {
    comfortable: { label: 'بودجه راحت', color: 'text-crm-success', icon: CheckCircle },
    tight: { label: 'بودجه محدود', color: 'text-crm-warning', icon: AlertTriangle },
    over_budget: { label: 'خارج از بودجه', color: 'text-crm-danger', icon: XCircle },
    under_budget: { label: 'زیر بودجه', color: 'text-crm-primary', icon: ArrowDownRight },
  };
  const config = verdictConfig[budgetVerdict] || verdictConfig.comfortable;
  const Icon = config.icon;

  return (
    <div className="space-y-3 min-w-0">
      <div className="flex items-center gap-2">
        <Icon className={`w-4 h-4 shrink-0 ${config.color}`} />
        <span className={`text-sm font-bold break-words ${config.color}`}>{config.label}</span>
      </div>
      <div className="space-y-2">
        <div>
          <div className="flex justify-between text-xs mb-1 gap-2">
            <span className="text-crm-text-muted truncate min-w-0">مصرف بودجه</span>
            <span className="font-bold tabular-nums shrink-0">{toPersianDigits(Math.round(budgetUtilization * 100))}٪</span>
          </div>
          <div className="h-2.5 bg-crm-surface2/60 rounded-full overflow-hidden">
            <motion.div className="h-full rounded-full"
              style={{ backgroundColor: budgetUtilization > 0.95 ? '#ef4444' : budgetUtilization > 0.8 ? '#f59e0b' : '#10b981' }}
              initial={{ width: 0 }} animate={{ width: `${Math.min(100, budgetUtilization * 100)}%` }} transition={{ duration: 0.8 }} />
          </div>
        </div>
        <div>
          <div className="flex justify-between text-xs mb-1 gap-2">
            <span className="text-crm-text-muted truncate min-w-0">حاشیه مذاکره</span>
            <span className="font-bold tabular-nums shrink-0">{toPersianDigits(Math.round(negotiationMargin * 100))}٪</span>
          </div>
          <div className="h-2.5 bg-crm-surface2/60 rounded-full overflow-hidden">
            <motion.div className="h-full rounded-full bg-purple-500"
              initial={{ width: 0 }} animate={{ width: `${Math.min(100, negotiationMargin * 100)}%` }} transition={{ duration: 0.8 }} />
          </div>
        </div>
      </div>
      {totalCostEstimate ? (
        <div className="pt-2 border-t border-crm-border/20">
          <p className="text-xs text-crm-text-muted leading-5 break-words">هزینه تخمینی: <span className="text-crm-text font-bold">{toPersianDigits(formatMoneyShort(totalCostEstimate))}</span></p>
          {monthlyCostEstimate ? <p className="text-xs text-crm-text-muted leading-5 mt-1 break-words">ماهانه: <span className="text-crm-text font-bold">{toPersianDigits(formatMoneyShort(monthlyCostEstimate))}</span></p> : null}
          {downPaymentRatio ? <p className="text-xs text-crm-text-muted leading-5 mt-1 break-words">پیش‌پرداخت: <span className="text-crm-text font-bold">{toPersianDigits(Math.round(downPaymentRatio * 100))}٪</span></p> : null}
        </div>
      ) : null}
    </div>
  );
}

/* ── Deal Probability Gauge ── */
function DealProbabilityGauge({ probability, recommendation, timeToClose, closingFactors }: { probability: number; recommendation: string; timeToClose?: string; closingFactors?: string[] }) {
  const recConfig: Record<string, { label: string; color: string; bg: string }> = {
    strongly_recommend: { label: 'پیشنهاد قوی', color: '#10b981', bg: 'bg-crm-success/10 border-crm-success/20' },
    recommend: { label: 'توصیه می‌شود', color: '#3b82f6', bg: 'bg-crm-primary/10 border-crm-primary/20' },
    neutral: { label: 'خنثی', color: '#f59e0b', bg: 'bg-crm-warning/10 border-crm-warning/20' },
    caution: { label: 'با احتیاط', color: '#f97316', bg: 'bg-orange-500/10 border-orange-500/20' },
    not_recommended: { label: 'توصیه نمی‌شود', color: '#ef4444', bg: 'bg-crm-danger/10 border-crm-danger/20' },
  };
  const config = recConfig[recommendation] || recConfig.neutral;
  const percent = Math.round(probability * 100);
  const timeToCloseLabels: Record<string, string> = { immediate: 'فوری', days: 'چند روزه', weeks: 'چند هفته‌ای', months: 'چند ماهه' };

  return (
    <div className="space-y-3 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-crm-text-muted truncate min-w-0">احتمال معامله</span>
        <span className="text-lg font-black tabular-nums shrink-0" style={{ color: config.color }}>{toPersianDigits(percent)}٪</span>
      </div>
      <div className="h-3 bg-crm-surface2/60 rounded-full overflow-hidden">
        <motion.div className="h-full rounded-full" style={{ backgroundColor: config.color }}
          initial={{ width: 0 }} animate={{ width: `${percent}%` }} transition={{ duration: 1.2 }} />
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${config.bg}`} style={{ color: config.color }}>
          <Star className="w-3 h-3" />
          {config.label}
        </div>
        {timeToClose && (
          <div className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] bg-crm-surface2/50 text-crm-text-muted">
            <Clock className="w-3 h-3" />
            {timeToCloseLabels[timeToClose] || timeToClose}
          </div>
        )}
      </div>
      {closingFactors && closingFactors.length > 0 && (
        <div className="pt-2 border-t border-crm-border/20 space-y-1">
          <p className="text-[11px] font-bold text-crm-primary break-words">عوامل تسریع:</p>
          {closingFactors.map((f, i) => <p key={i} className="text-[11px] text-crm-text-muted leading-5 break-words">• {f}</p>)}
        </div>
      )}
    </div>
  );
}

/* ── Market Analysis Panel ── */
function MarketAnalysisPanel({ analysis }: { analysis: any }) {
  const { pricePerSqm, regionAvgPricePerSqm, pricePosition, pricePositionPercent, investmentScore, rentalYield, marketTrend, priceForecast, supplyDemandIndex, liquidityScore } = analysis;

  return (
    <div className="space-y-3 min-w-0">
      {pricePerSqm && regionAvgPricePerSqm ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-crm-text-muted truncate min-w-0">قیمت هر متر</span>
            <span className="text-xs font-bold text-crm-text shrink-0">{toPersianDigits(formatMoneyShort(pricePerSqm))}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-crm-text-muted truncate min-w-0">میانگین منطقه</span>
            <span className="text-xs font-bold text-crm-text-muted shrink-0">{toPersianDigits(formatMoneyShort(regionAvgPricePerSqm))}</span>
          </div>
          {pricePositionPercent !== null && (
            <div className={`flex items-center gap-1.5 text-xs font-bold leading-5 min-w-0 ${pricePosition === 'below_market' ? 'text-crm-success' : pricePosition === 'above_market' ? 'text-crm-danger' : 'text-crm-primary'}`}>
              {pricePosition === 'below_market' ? <TrendingDown className="w-3.5 h-3.5 shrink-0" /> : pricePosition === 'above_market' ? <TrendingUp className="w-3.5 h-3.5 shrink-0" /> : <Activity className="w-3.5 h-3.5 shrink-0" />}
              <span className="break-words">{pricePosition === 'below_market' ? `${toPersianDigits(Math.abs(pricePositionPercent).toFixed(0))}٪ زیر بازار` : pricePosition === 'above_market' ? `${toPersianDigits(pricePositionPercent.toFixed(0))}٪ بالاتر` : 'در سطح بازار'}</span>
            </div>
          )}
        </div>
      ) : (
        <p className="text-xs text-crm-text-muted break-words">اطلاعات کافی برای تحلیل بازار موجود نیست</p>
      )}
      <div className="pt-2 border-t border-crm-border/20 space-y-2">
        <MiniScoreBar label="سرمایه‌گذاری" score={investmentScore} icon={TrendingUp} />
        {liquidityScore && <MiniScoreBar label="نقدشوندگی" score={liquidityScore} icon={DollarSign} />}
        {supplyDemandIndex && <MiniScoreBar label="تقاضا" score={supplyDemandIndex} icon={Activity} />}
      </div>
      {rentalYield !== null && (
        <div className="pt-2 border-t border-crm-border/20">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-crm-text-muted truncate min-w-0">بازده سالانه اجاره</span>
            <span className={`text-xs font-bold shrink-0 ${rentalYield > 5 ? 'text-crm-success' : rentalYield > 3 ? 'text-crm-primary' : 'text-crm-warning'}`}>
              {toPersianDigits(rentalYield.toFixed(1))}٪
            </span>
          </div>
        </div>
      )}
      {priceForecast && (
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-crm-text-muted truncate min-w-0">پیش‌بینی قیمت</span>
          <span className={`text-xs font-bold shrink-0 ${priceForecast === 'appreciating' ? 'text-crm-success' : priceForecast === 'depreciating' ? 'text-crm-danger' : 'text-crm-text-muted'}`}>
            {priceForecast === 'appreciating' ? 'صعودی' : priceForecast === 'depreciating' ? 'نزولی' : 'باثبات'}
          </span>
        </div>
      )}
    </div>
  );
}

/* ── Lifestyle Compatibility Panel ── */
function LifestylePanel({ compatibility }: { compatibility: any }) {
  const { score, familyCompat, petCompat, singleCompat, seniorCompat, details } = compatibility;
  const compatLabel = (v: string) => {
    const map: Record<string, { label: string; color: string }> = {
      excellent: { label: 'عالی', color: 'text-crm-success' },
      good: { label: 'خوب', color: 'text-crm-primary' },
      fair: { label: 'متوسط', color: 'text-crm-warning' },
      poor: { label: 'ضعیف', color: 'text-crm-danger' },
      allowed: { label: 'مجاز', color: 'text-crm-success' },
      not_allowed: { label: 'غیرمجاز', color: 'text-crm-danger' },
      unknown: { label: 'نامشخص', color: 'text-crm-text-muted' },
    };
    return map[v] || map.unknown;
  };

  return (
    <div className="space-y-3 min-w-0">
      <MiniScoreBar label="تطبیق سبک زندگی" score={score} icon={Heart} />
      <div className="space-y-1.5 mt-2">
        {familyCompat !== 'unknown' && (
          <div className="flex items-center gap-2 text-xs leading-5 min-w-0">
            <Users className="w-3.5 h-3.5 text-crm-text-muted shrink-0" />
            <span className="text-crm-text-muted truncate min-w-0">خانوادگی:</span>
            <span className={compatLabel(familyCompat).color + ' font-bold shrink-0'}>{compatLabel(familyCompat).label}</span>
          </div>
        )}
        {petCompat !== 'unknown' && (
          <div className="flex items-center gap-2 text-xs leading-5 min-w-0">
            <PawPrint className="w-3.5 h-3.5 text-crm-text-muted shrink-0" />
            <span className="text-crm-text-muted truncate min-w-0">حیوان خانگی:</span>
            <span className={compatLabel(petCompat).color + ' font-bold shrink-0'}>{compatLabel(petCompat).label}</span>
          </div>
        )}
        {singleCompat !== 'unknown' && (
          <div className="flex items-center gap-2 text-xs leading-5 min-w-0">
            <Users className="w-3.5 h-3.5 text-crm-text-muted shrink-0" />
            <span className="text-crm-text-muted truncate min-w-0">مجردی:</span>
            <span className={compatLabel(singleCompat).color + ' font-bold shrink-0'}>{compatLabel(singleCompat).label}</span>
          </div>
        )}
        {seniorCompat && seniorCompat !== 'unknown' && (
          <div className="flex items-center gap-2 text-xs leading-5 min-w-0">
            <ShieldCheck className="w-3.5 h-3.5 text-crm-text-muted shrink-0" />
            <span className="text-crm-text-muted truncate min-w-0">سالمندان:</span>
            <span className={compatLabel(seniorCompat).color + ' font-bold shrink-0'}>{compatLabel(seniorCompat).label}</span>
          </div>
        )}
      </div>
      {details && details.length > 0 && (
        <div className="pt-2 border-t border-crm-border/20 space-y-1">
          {details.map((d: string, i: number) => <p key={i} className="text-[11px] text-crm-text-muted leading-5 break-words">• {d}</p>)}
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ═══════════════════════════════════════════════════════════════ */

export function PropertyMatches() {
  const { currentUser } = useCRMStore();
  const [requirements, setRequirements] = useState<CustomerRequirement[]>([]);
  const [pageSize, setPageSize] = useState(50);
  const [selectedReq, setSelectedReq] = useState<string | null>(null);
  const [matches, setMatches] = useState<PropertyMatch[]>([]);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [expandedMatch, setExpandedMatch] = useState<string | null>(null);

  // Customer search state
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerSearchResults, setCustomerSearchResults] = useState<Customer[]>([]);
  const [customerSearchLoading, setCustomerSearchLoading] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [customerRequirements, setCustomerRequirements] = useState<CustomerRequirement[]>([]);

  // Dialog state
  const [rejectDialog, setRejectDialog] = useState<{ open: boolean; matchId: string }>({ open: false, matchId: '' });
  const [introduceDialog, setIntroduceDialog] = useState<{ open: boolean; matchId: string }>({ open: false, matchId: '' });
  const [rejectReason, setRejectReason] = useState('');
  const [introduceResult, setIntroduceResult] = useState('');
  const [introduceMethod, setIntroduceMethod] = useState('');
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(null);

  // ── Fetch requirements ──
  useEffect(() => {
    apiGet(`/api/requirements?pageSize=${pageSize}`)
      .then(r => handleApiResponse(r))
      .then((d) => setRequirements((d.data || [] as CustomerRequirement[])))
      .catch(e => { log.error('Fetch requirements failed', e); crmToast.error(crmMessages.fetchFailed); });
  }, [pageSize]);

  // ── Customer search ──
  const searchCustomers = useCallback(async (query: string) => {
    if (query.length < 2) { setCustomerSearchResults([]); return; }
    setCustomerSearchLoading(true);
    try {
      const res = await apiGet(`/api/customers?search=${encodeURIComponent(query)}&searchBy=name&pageSize=20`);
      const data = await handleApiResponse(res) as any;
      setCustomerSearchResults(data.data || []);
    } catch (e) { log.error('Customer search failed', e); setCustomerSearchResults([]); }
    finally { setCustomerSearchLoading(false); }
  }, []);

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => { searchCustomers(customerSearch); }, 300);
    return () => clearTimeout(timer);
  }, [customerSearch, searchCustomers]);

  // ── When a customer is selected, load their requirements ──
  useEffect(() => {
    if (!selectedCustomer) { setCustomerRequirements([]); return; }
    apiGet(`/api/requirements?customerId=${selectedCustomer.id}&pageSize=50`)
      .then(r => handleApiResponse(r))
      .then((d) => {
        const reqs = d.data || [];
        setCustomerRequirements((reqs as CustomerRequirement[]));
        // Auto-select first requirement if only one
        if ((reqs as unknown[]).length === 1) {
          setSelectedReq(reqs[0].id);
        }
      })
      .catch(e => { log.error('Fetch customer requirements failed', e); setCustomerRequirements([]); });
  }, [selectedCustomer]);

  // ── Fetch matches ──
  useEffect(() => {
    if (!selectedReq) return;
    setLoading(true);
    let cancelled = false;
    apiGet(`/api/requirements/${selectedReq}/matches`)
      .then(r => handleApiResponse(r))
      .then((d) => { if (!cancelled) { setMatches((d.data || d.matches || d || [] as PropertyMatch[])); setExpandedMatch(null); } })
      .catch(e => { log.error('Fetch matches failed', e); if (!cancelled) setMatches([]); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [selectedReq]);

  const effectiveMatches = selectedReq ? matches : [];
  const matchesLoading = !!(selectedReq && loading);
  const selectedRequirement = useMemo(() => requirements.find(r => r.id === selectedReq) || customerRequirements.find(r => r.id === selectedReq), [requirements, customerRequirements, selectedReq]);

  const refreshMatches = useCallback(() => {
    if (!selectedReq) return;
    setLoading(true);
    apiGet(`/api/requirements/${selectedReq}/matches`)
      .then(r => handleApiResponse(r))
      .then((d) => setMatches((d.data || d.matches || d || [] as PropertyMatch[])))
      .catch(e => { log.error('Refresh matches failed', e); setMatches([]); })
      .finally(() => setLoading(false));
  }, [selectedReq]);

  // ── Actions ──
  const handleApprove = async (matchId: string) => {
    setActionLoading(matchId);
    try {
      await handleApiResponse(await apiPatch(`/api/matches/${matchId}`, { action: 'approve' }));
      crmToast.success(crmMessages.matchApproved);
      refreshMatches();
    } catch (e) { log.error('Approve match failed', e); crmToast.error(crmMessages.serverError); }
    finally { setActionLoading(null); }
  };

  const handleReject = async () => {
    const matchId = rejectDialog.matchId;
    setActionLoading(matchId);
    try {
      await handleApiResponse(await apiPatch(`/api/matches/${matchId}`, { action: 'reject', reason: rejectReason }));
      crmToast.success(crmMessages.matchRejected);
      setRejectDialog({ open: false, matchId: '' });
      setRejectReason('');
      refreshMatches();
    } catch (e) { log.error('Reject match failed', e); crmToast.error(crmMessages.serverError); }
    finally { setActionLoading(null); }
  };

  const handleIntroduce = async () => {
    const matchId = introduceDialog.matchId;
    setActionLoading(matchId);
    try {
      await handleApiResponse(await apiPatch(`/api/matches/${matchId}`, { action: 'introduce', result: `${introduceMethod}: ${introduceResult}` }));
      crmToast.success(crmMessages.matchPresented);
      setIntroduceDialog({ open: false, matchId: '' });
      setIntroduceResult('');
      setIntroduceMethod('');
      refreshMatches();
    } catch (e) { log.error('Introduce match failed', e); crmToast.error(crmMessages.serverError); }
    finally { setActionLoading(null); }
  };

  /* ═══════════════════════════════════════════════════════
     COMPUTED ANALYTICS
     ═══════════════════════════════════════════════════════ */

  const analytics = useMemo(() => {
    if (!effectiveMatches.length) return null;

    const sorted = [...effectiveMatches].sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0));
    const bestMatch = sorted[0];
    const avgScore = Math.round(sorted.reduce((s, m) => s + (m.matchScore ?? 0), 0) / sorted.length);
    const maxScore = Math.round(sorted[0]?.matchScore ?? 0);
    const minScore = Math.round(sorted[sorted.length - 1]?.matchScore ?? 0);

    const excellent = sorted.filter(m => (m.matchScore ?? 0) >= 80).length;
    const good = sorted.filter(m => { const s = m.matchScore ?? 0; return s >= 60 && s < 80; }).length;
    const fair = sorted.filter(m => { const s = m.matchScore ?? 0; return s >= 40 && s < 60; }).length;
    const poor = sorted.filter(m => (m.matchScore ?? 0) < 40).length;

    const qualityDistribution = [
      { name: 'عالی', value: excellent, color: '#10b981' },
      { name: 'خوب', value: good, color: '#3b82f6' },
      { name: 'متوسط', value: fair, color: '#f59e0b' },
      { name: 'ضعیف', value: poor, color: '#ef4444' },
    ].filter(d => d.value > 0);

    const histogramBuckets = [
      { range: '۰-۲۰', min: 0, max: 20 },
      { range: '۲۰-۴۰', min: 20, max: 40 },
      { range: '۴۰-۶۰', min: 40, max: 60 },
      { range: '۶۰-۸۰', min: 60, max: 80 },
      { range: '۸۰-۱۰۰', min: 80, max: 100 },
    ];
    const histogram = histogramBuckets.map(b => ({
      range: b.range,
      count: sorted.filter(m => {
        const s = m.matchScore ?? 0;
        return b.max === 100 ? s >= b.min && s <= b.max : s >= b.min && s < b.max;
      }).length,
    }));

    const bestAnalysis = parseAnalysisData(bestMatch);
    const categoryBreakdown = bestAnalysis?.criteriaBreakdown || [];

    // Build radar data from real computed details - use criteriaBreakdown first, then fall back to details
    const categoryLabels: Record<string, string> = {
      region: 'منطقه', neighborhood: 'محله', budget: 'بودجه', area: 'مساحت',
      bedrooms: 'اتاق', parking: 'پارکینگ', elevator: 'آسانسور', yearBuilt: 'سال ساخت',
      floor: 'طبقه', direction: 'جهت', amenities: 'امکانات', lifestyle: 'سبک زندگی',
      market: 'بازار', risk: 'ریسک', neighborhoodQuality: 'کیفیت محله',
      structuralQuality: 'کیفیت ساخت', accessibility: 'دسترسی', environmental: 'محیطی',
      legalCompliance: 'حقوقی', investment: 'سرمایه‌گذاری', emotional: 'جذابیت',
      commute: ' رفت‌وآمد', competitiveness: 'رقابت',
    };

    let radarData;
    if (categoryBreakdown.length > 0) {
      // criteriaBreakdown stores WEIGHTED scores (score ≤ maxScore, e.g. region 12/12,
      // budget 16/16) — the radar domain is 0-100, so convert to a percentage of the
      // category's max score, otherwise the polygon collapses to a tiny dot.
      radarData = categoryBreakdown.map((cb: any, i: number) => ({
        criterion: cb.category,
        score: cb.maxScore > 0 ? Math.round((cb.score / cb.maxScore) * 100) : 0,
        maxScore: 100,
        color: CRITERIA_COLORS[i % CRITERIA_COLORS.length],
      }));
    } else if (bestAnalysis?.details) {
      // Use real computed scores from the details object
      const details = bestAnalysis.details;
      radarData = Object.entries(details)
        .filter(([_, v]: [string, any]) => typeof v.score === 'number' && v.score > 0)
        .map(([key, v]: [string, any], i: number) => ({
          criterion: categoryLabels[key] || key,
          score: Math.round(v.score),
          maxScore: 100,
          color: CRITERIA_COLORS[i % CRITERIA_COLORS.length],
        }))
        .slice(0, 8); // Limit to 8 for readability
    } else {
      // Final fallback: aggregate from all matches using real detail scores
      const avgScores: Record<string, number[]> = {};
      for (const m of sorted) {
        const a = parseAnalysisData(m);
        if (a?.details) {
          for (const [key, v] of Object.entries(a.details)) {
            const detail = v as any;
            if (typeof detail.score === 'number') {
              if (!avgScores[key]) avgScores[key] = [];
              avgScores[key].push(detail.score);
            }
          }
        }
      }
      radarData = Object.entries(avgScores)
        .map(([key, scores], i) => ({
          criterion: categoryLabels[key] || key,
          score: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length),
          maxScore: 100,
          color: CRITERIA_COLORS[i % CRITERIA_COLORS.length],
        }))
        .slice(0, 8);
    }

    const allInsights: { type: string; title: string; detail: string; icon: string; priority?: string }[] = [];
    for (const m of sorted.slice(0, 5)) {
      const analysis = parseAnalysisData(m);
      if (analysis?.smartInsights) {
        for (const insight of analysis.smartInsights) {
          if (!allInsights.find(i => i.title === insight.title)) {
            allInsights.push(insight);
          }
        }
      }
    }

    return {
      sorted, bestMatch, avgScore, maxScore, minScore,
      excellent, good, fair, poor,
      qualityDistribution, histogram, radarData, categoryBreakdown,
      allInsights,
    };
  }, [effectiveMatches]);

  /* ═══════════════════════════════════════════════════════
     RENDER
     ═══════════════════════════════════════════════════════ */

  return (
    <div className="space-y-6" dir="rtl" id="printable-content">
      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-black text-crm-text flex items-center gap-2">
            <Link2 className="w-6 h-6 text-crm-primary" />
            پیشنهادهای ملک
            <Sparkles className="w-5 h-5 text-crm-primary animate-pulse" />
          </h2>
          <p className="text-sm text-crm-text-muted mt-1">تحلیل هوشمند و پیشرفته تطبیق املاک با درخواست مشتری</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={refreshMatches} disabled={matchesLoading}>
            <Activity className="w-4 h-4 ml-1" />
            بروزرسانی
          </Button>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════
         CUSTOMER SEARCH SECTION
         ═══════════════════════════════════════════════════════ */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-2xl border border-crm-primary/20 bg-gradient-to-l from-crm-primary/5 to-transparent p-5"
      >
        <div className="flex items-center gap-3 mb-2">
          <div className="w-8 h-8 rounded-lg bg-crm-primary/10 flex items-center justify-center">
            <Search className="w-4 h-4 text-crm-primary" />
          </div>
          <h3 className="text-sm font-bold text-crm-text">جستجوی مشتری</h3>
          <span className="text-xs text-crm-text-muted leading-4">نام مشتری را وارد کنید تا درخواست‌هایش نمایش داده شود</span>
        </div>

        <div className="relative">
          <input
            type="text"
            value={customerSearch}
            onChange={(e) => setCustomerSearch(e.target.value)}
            placeholder="نام مشتری را جستجو کنید..."
            className="w-full rounded-xl border border-crm-border/40 bg-crm-surface/50 px-4 py-3 pr-11 text-sm text-crm-text placeholder:text-crm-text-muted focus:outline-none focus:ring-2 focus:ring-crm-primary/30 focus:border-crm-primary/50 transition-all"
            dir="rtl"
          />
          <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-crm-text-muted" />
          {customerSearchLoading && <Loader2 className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-crm-primary animate-spin" />}
        </div>

        {/* Search Results */}
        {customerSearchResults.length > 0 && !selectedCustomer && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-3 max-h-60 overflow-y-auto rounded-xl border border-crm-border/20 bg-crm-surface/50"
          >
            {customerSearchResults.map((customer: any) => (
              <button
                key={customer.id}
                onClick={() => { setSelectedCustomer(customer); setCustomerSearch((customer.fullName as string)); setCustomerSearchResults([]); }}
                className="w-full flex items-center gap-3 px-4 py-3 hover:bg-crm-primary/5 transition-colors text-right border-b border-crm-border/10 last:border-0"
              >
                <div className="w-9 h-9 rounded-full bg-crm-primary/10 flex items-center justify-center shrink-0">
                  <span className="text-xs font-bold text-crm-primary">{(customer.fullName as string)?.charAt(0) || '?'}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-crm-text truncate">{customer.fullName}</p>
                  <p className="text-[11px] text-crm-text-muted">{String(customer.code)} — {String(customer.phonePrimary)}</p>
                </div>
                <ArrowLeft className="w-4 h-4 text-crm-text-muted shrink-0" />
              </button>
            ))}
          </motion.div>
        )}

        {/* Selected Customer Card */}
        {selectedCustomer && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-3 rounded-xl border border-crm-primary/20 bg-crm-primary/5 p-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-crm-primary/15 flex items-center justify-center">
                  <span className="text-sm font-bold text-crm-primary">{selectedCustomer.fullName?.charAt(0) || '?'}</span>
                </div>
                <div>
                  <p className="text-sm font-bold text-crm-text">{selectedCustomer.fullName}</p>
                  <p className="text-[11px] text-crm-text-muted whitespace-nowrap"><span dir="ltr">{selectedCustomer.code}</span> — <span dir="ltr">{selectedCustomer.phonePrimary}</span></p>
                </div>
              </div>
              <button
                onClick={() => { setSelectedCustomer(null); setCustomerSearch(''); setCustomerRequirements([]); }}
                className="text-crm-text-muted hover:text-crm-danger transition-colors"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            {/* Customer Requirements */}
            {customerRequirements.length > 0 && (
              <div className="mt-3 pt-3 border-t border-crm-border/20">
                <p className="text-[11px] font-bold text-crm-text-muted mb-2">درخواست‌های مشتری ({toPersianDigits(customerRequirements.length)}):</p>
                <div className="space-y-2">
                  {customerRequirements.map((req: any) => (
                    <button
                      key={req.id}
                      onClick={() => setSelectedReq((req.id as string | null))}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg border transition-all text-right ${
                        selectedReq === req.id
                          ? 'border-crm-primary/30 bg-crm-primary/10 shadow-sm'
                          : 'border-crm-border/20 bg-crm-surface/50 hover:bg-crm-primary/5'
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-crm-text whitespace-nowrap" dir="ltr">{req.code}</span>
                          <Badge className={getRequirementBadge((req.status as string))}>{REQUIREMENT_STATUS_MAP[req.status] || req.status}</Badge>
                          <Badge className="crm-badge-negotiating">{REQUIREMENT_TYPE_MAP[(req.requirementType as string)] || req.requirementType}</Badge>
                          {req.propertyType && <Badge className="crm-badge-available">{PROPERTY_TYPE_MAP[(req.propertyType as string)] || req.propertyType}</Badge>}
                        </div>
                        {req.description && <p className="text-[10px] text-crm-text-muted mt-1 truncate">{req.description}</p>}
                      </div>
                      {req.urgency >= 3 && <Flame className="w-4 h-4 text-crm-danger shrink-0" />}
                      {selectedReq === req.id && <CheckCircle className="w-4 h-4 text-crm-primary shrink-0" />}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {customerRequirements.length === 0 && (
              <div className="mt-3 pt-3 border-t border-crm-border/20 text-center">
                <p className="text-[11px] text-crm-text-muted">درخواست فعالی برای این مشتری یافت نشد</p>
              </div>
            )}
          </motion.div>
        )}
      </motion.div>

      {/* ── Requirement Selector (if no customer selected) ── */}
      {!selectedCustomer && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-crm-border/40 bg-crm-surface/50 backdrop-blur-md p-5"
        >
          <div className="flex items-center gap-3 mb-2">
            <div className="w-8 h-8 rounded-lg bg-crm-primary/10 flex items-center justify-center">
              <Target className="w-4 h-4 text-crm-primary" />
            </div>
            <h3 className="text-sm font-bold text-crm-text">انتخاب درخواست مشتری</h3>
          </div>
          <Select value={selectedReq || ''} onValueChange={setSelectedReq}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="یک درخواست مشتری انتخاب کنید..." />
            </SelectTrigger>
            <SelectContent>
              {requirements.filter(r => r.isActive).map((r: any) => (
                <SelectItem key={r.id} value={r.id}>
                  <div className="flex items-center gap-2">
                    <span className="font-bold">{r.code}</span>
                    <span className="text-crm-text-muted truncate">—</span>
                    <span>{(r.customer)?.fullName || 'مشتری'}</span>
                    <Badge className={getRequirementBadge((r.status as string))}>{REQUIREMENT_STATUS_MAP[r.status] || r.status}</Badge>
                    {r.urgency >= 3 && <Flame className="w-3 h-3 text-crm-danger" />}
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {selectedRequirement && (
            <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
              <Badge className="crm-badge-available">{REQUIREMENT_TYPE_MAP[selectedRequirement.requirementType] || selectedRequirement.requirementType}</Badge>
              {selectedRequirement.propertyType && <Badge className="crm-badge-negotiating">{PROPERTY_TYPE_MAP[selectedRequirement.propertyType] || selectedRequirement.propertyType}</Badge>}
              {selectedRequirement.urgency >= 3 && <Badge className="crm-badge-urgent">{getUrgencyLabel(selectedRequirement.urgency)}</Badge>}
              {selectedRequirement.deadline && <Badge className="crm-badge-warning"><Clock className="w-3 h-3 ml-1" />{formatDate(selectedRequirement.deadline)}</Badge>}
            </div>
          )}
        </motion.div>
      )}

      {/* ── Loading ── */}
      {matchesLoading && (
        <div className="flex items-center justify-center py-20">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="w-10 h-10 text-crm-primary animate-spin" />
            <p className="text-sm text-crm-text-muted">در حال تحلیل هوشمند املاک...</p>
            <p className="text-[11px] text-crm-text-muted">بررسی ۱۴+ معیار، تحلیل بازار، ارزیابی ریسک، کیفیت ساخت، محیط زیست، حقوقی و سرمایه‌گذاری</p>
          </div>
        </div>
      )}

      {/* ── No Selection ── */}
      {!selectedReq && !matchesLoading && (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <div className="w-20 h-20 rounded-2xl bg-crm-primary/10 flex items-center justify-center mb-4">
            <Brain className="w-10 h-10 text-crm-primary" />
          </div>
          <h3 className="text-lg font-bold text-crm-text mb-2">تحلیل هوشمند تطبیق املاک v5</h3>
          <p className="text-sm text-crm-text-muted max-w-md">نام مشتری را جستجو کنید یا یک درخواست انتخاب کنید تا سیستم با ۴۴+ نوع تحلیل، املاک متناسب را رتبه‌بندی کند</p>
          <div className="mt-6 grid grid-cols-5 gap-3 text-center">
            <div className="p-3 rounded-xl bg-crm-surface2/50">
              <Target className="w-6 h-6 text-crm-primary mx-auto mb-1" />
              <p className="text-xs text-crm-text-muted leading-4">تحلیل ۱۴+ بُعدی</p>
            </div>
            <div className="p-3 rounded-xl bg-crm-surface2/50">
              <ShieldCheck className="w-6 h-6 text-crm-success mx-auto mb-1" />
              <p className="text-xs text-crm-text-muted leading-4">ارزیابی ریسک</p>
            </div>
            <div className="p-3 rounded-xl bg-crm-surface2/50">
              <TrendingUp className="w-6 h-6 text-crm-warning mx-auto mb-1" />
              <p className="text-xs text-crm-text-muted leading-4">تحلیل بازار</p>
            </div>
            <div className="p-3 rounded-xl bg-crm-surface2/50">
              <Scale className="w-6 h-6 text-purple-500 mx-auto mb-1" />
              <p className="text-xs text-crm-text-muted leading-4">انطباق حقوقی</p>
            </div>
            <div className="p-3 rounded-xl bg-crm-surface2/50">
              <Rocket className="w-6 h-6 text-orange-500 mx-auto mb-1" />
              <p className="text-xs text-crm-text-muted leading-4">سرمایه‌گذاری</p>
            </div>
          </div>
        </div>
      )}

      {/* ── No Matches ── */}
      {selectedReq && !matchesLoading && effectiveMatches.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-16 h-16 rounded-2xl bg-crm-warning/10 flex items-center justify-center mb-4">
            <AlertTriangle className="w-8 h-8 text-crm-warning" />
          </div>
          <h3 className="text-lg font-bold text-crm-text mb-2">ملک متناسبی یافت نشد</h3>
          <p className="text-sm text-crm-text-muted">هیچ ملکی با شرایط الزامی درخواست مطابقت ندارد</p>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════
         ANALYTICS DASHBOARD
         ═══════════════════════════════════════════════════════ */}
      {analytics && !matchesLoading && (
        <AnimatePresence>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
            {/* ── KPI Cards ── */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <KPICard icon={Link2} label="تعداد پیشنهادها" value={analytics.sorted.length} color="text-crm-primary" gradient="from-blue-500/20 to-blue-700/10" delay={0} subtitle={`از ${toPersianDigits(effectiveMatches.length)} ملک`} />
              <KPICard icon={Target} label="میانگین تطابق" value={analytics.avgScore} color="text-crm-success" gradient="from-emerald-500/20 to-emerald-700/10" delay={0.1} subtitle={`${toPersianDigits(analytics.minScore)} تا ${toPersianDigits(analytics.maxScore)}`} />
              <KPICard icon={Award} label="بهترین تطابق" value={analytics.maxScore} color="text-crm-warning" gradient="from-amber-500/20 to-amber-700/10" delay={0.2} subtitle={analytics.bestMatch?.property?.code || ''} />
              <KPICard icon={Star} label="امتیاز عالی" value={analytics.excellent} color="text-purple-500" gradient="from-purple-500/20 to-purple-700/10" delay={0.3} subtitle={`${toPersianDigits(analytics.excellent + analytics.good)} مناسب`} />
            </div>

            {/* ── Charts Row ── */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <ChartCard title="توزیع کیفیت" icon={PieChartIcon} delay={0.2}>
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={analytics.qualityDistribution} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3} dataKey="value" animationBegin={0} animationDuration={1000}>
                        {analytics.qualityDistribution.map((entry: any, i: number) => (
                          <Cell key={i} fill={entry.color} stroke="transparent" />
                        ))}
                      </Pie>
                      <Tooltip content={<CustomTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex flex-wrap gap-3 justify-center mt-2">
                  {analytics.qualityDistribution.map((d: any, i: number) => (
                    <div key={i} className="flex items-center gap-1.5 text-[11px]">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                      <span className="text-crm-text-muted truncate">{d.name}</span>
                      <span className="font-bold text-crm-text">{toPersianDigits((d.value as string | number))}</span>
                    </div>
                  ))}
                </div>
              </ChartCard>

              <ChartCard title="توزیع امتیازها" icon={BarChart3} delay={0.3}>
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.histogram} barCategoryGap="20%">
                      <XAxis dataKey="range" tick={AXIS_TICK_STYLE} axisLine={false} tickLine={false} />
                      <YAxis tick={AXIS_TICK_STYLE} axisLine={false} tickLine={false} />
                      <Tooltip content={<CustomTooltip />} />
                      <Bar dataKey="count" name="تعداد" radius={[6, 6, 0, 0]} animationDuration={1000}>
                        {analytics.histogram.map((_, i: number) => (
                          <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </ChartCard>

              <ChartCard title="تحلیل چندبعدی بهترین" icon={Activity} delay={0.4}>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart data={analytics.radarData} cx="50%" cy="50%" outerRadius="55%">
                      <PolarGrid stroke="var(--crm-border, #334155)" strokeOpacity={0.3} />
                      <PolarAngleAxis dataKey="criterion" tick={{ ...AXIS_TICK_STYLE, fontSize: 9, width: 60, overflow: 'hidden', textOverflow: 'ellipsis' }} tickFormatter={(v: string) => v.length > 5 ? v.substring(0, 5) + '…' : v} />
                      <PolarRadiusAxis angle={90} domain={[0, 100]} tick={false} axisLine={false} />
                      <Radar name="امتیاز" dataKey="score" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.2} strokeWidth={2} animationDuration={1000} />
                      <Tooltip content={<CustomTooltip />} />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
              </ChartCard>
            </div>

            {/* ── Real Score Comparison Chart ── */}
            <ChartCard title="مقایسه امتیازات پیشنهادها" icon={BarChart3} delay={0.5}>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.sorted.slice(0, 10).map((m: any, i: number) => {
                    const a = parseAnalysisData(m);
                    return {
                      name: (m.property)?.code || `ملک ${i + 1}`,
                      تطابق: Math.round((m.matchScore ?? 0 as number)),
                      بازار: a?.marketAnalysis?.investmentScore || 0,
                      ریسک: a?.riskAssessment ? (100 - a.riskAssessment.overallRisk) : 0,
                      بودجه: a?.affordability ? Math.round((1 - a.affordability.budgetUtilization) * 100) : 0,
                    };
                  })} barCategoryGap="15%" layout="vertical">
                    <XAxis type="number" domain={[0, 100]} tick={AXIS_TICK_STYLE} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="name" tick={AXIS_TICK_STYLE} axisLine={false} tickLine={false} width={70} />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend wrapperStyle={{ fontFamily: 'Vazirmatn, system-ui, sans-serif', fontSize: 11 }} />
                    <Bar dataKey="تطابق" fill="#3b82f6" radius={[0, 4, 4, 0]} animationDuration={800} />
                    <Bar dataKey="بازار" fill="#10b981" radius={[0, 4, 4, 0]} animationDuration={900} />
                    <Bar dataKey="ریسک" fill="#f59e0b" radius={[0, 4, 4, 0]} animationDuration={1000} />
                    <Bar dataKey="بودجه" fill="#8b5cf6" radius={[0, 4, 4, 0]} animationDuration={1100} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>

            {/* ── Smart Insights Row ── */}
            {analytics.allInsights.length > 0 && (
              <ChartCard title="تحلیل‌های هوشمند" icon={Sparkles} delay={0.3}>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {analytics.allInsights.slice(0, 9).map((insight, i) => (
                    <InsightCard key={i} insight={insight} />
                  ))}
                </div>
              </ChartCard>
            )}

            {/* ── Category Breakdown ── */}
            {analytics.categoryBreakdown.length > 0 && (
              <ChartCard title="تحلیل دسته‌بندی معیارها" icon={Layers} delay={0.35}>
                <div className="space-y-4">
                  {analytics.categoryBreakdown.map((cb: any, i: number) => {
                    const percent = cb.maxScore > 0 ? Math.round((cb.score / cb.maxScore) * 100) : 0;
                    const color = CRITERIA_COLORS[i % CRITERIA_COLORS.length];
                    return (
                      <div key={i}>
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-[12px] font-bold text-crm-text">{cb.category}</span>
                          <span className="text-[12px] font-bold tabular-nums" style={{ color }}>{toPersianDigits(percent)}٪</span>
                        </div>
                        <div className="h-3 bg-crm-surface2/60 rounded-full overflow-hidden">
                          <motion.div className="h-full rounded-full" style={{ backgroundColor: color }}
                            initial={{ width: 0 }} animate={{ width: `${percent}%` }} transition={{ duration: 0.8, delay: i * 0.1 }} />
                        </div>
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {cb.criteria.slice(0, 3).map((c: string, j: number) => (
                            <span key={j} className="text-[11px] px-1.5 py-0.5 rounded bg-crm-surface2/50 text-crm-text-muted">{c}</span>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </ChartCard>
            )}

            {/* ═══════════════════════════════════════════════════════
               MATCH CARDS
               ═══════════════════════════════════════════════════════ */}
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-crm-text flex items-center gap-2">
                <Home className="w-4 h-4 text-crm-primary" />
                لیست پیشنهادها
                <Badge className="crm-badge-available text-[10px]">{toPersianDigits(effectiveMatches.length)}</Badge>
              </h3>
            </div>

            <div className="space-y-4">
              {[...effectiveMatches].sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0)).map((match: any, idx: number) => {
                const analysis = parseAnalysisData(match);
                const score = Number(match.matchScore ?? 0);
                const level = getScoreLevel(score) as ScoreLevel;
                const isExpanded = expandedMatch === match.id;
                const prop = match.property;
                const matchedCriteria = parseCriteria(match.matchedCriteria);
                const unmatchedCriteria = parseCriteria(match.unmatchedCriteria);

                return (
                  <motion.div
                    key={match.id}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.05, duration: 0.4 }}
                    className={`rounded-2xl border overflow-hidden transition-all duration-300
                      ${isExpanded ? 'border-crm-primary/30 shadow-lg shadow-crm-primary/5' : 'border-crm-border/40 hover:border-crm-primary/20'}
                      bg-crm-surface/50 backdrop-blur-md`}
                  >
                    {/* ── Match Header ── */}
                    <div className="p-4 cursor-pointer hover:bg-crm-primary/5 transition-colors" onClick={() => setExpandedMatch(isExpanded ? null : match.id)}>
                      <div className="flex items-center gap-4">
                        <ScoreGauge score={score} size={64} strokeWidth={5} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-sm font-bold text-crm-text truncate">{prop?.title || prop?.code || '—'}</span>
                            <Badge className={getMatchBadge(score)}>{getScoreLevelLabel(level)}</Badge>
                            <Badge className={getMatchStatusBadge(match.status)}>{MATCH_STATUS_MAP[match.status] || match.status}</Badge>
                            {idx === 0 && <Flame className="w-4 h-4 text-crm-danger" />}
                            {analysis?.comparativeRank && analysis.comparativeRank <= 3 && <Award className="w-4 h-4 text-crm-warning" />}
                          </div>
                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-crm-text-muted leading-5">
                            {prop?.region?.name && <span className="flex items-center gap-1 whitespace-nowrap"><MapPin className="w-3 h-3" />{prop.region.name}</span>}
                            {prop?.buildingArea && <span className="flex items-center gap-1 whitespace-nowrap"><Home className="w-3 h-3" />{toPersianDigits(prop.buildingArea)} متر</span>}
                            {prop?.bedrooms && <span className="whitespace-nowrap">{toPersianDigits(prop.bedrooms)} خواب</span>}
                            {prop?.rentalInfo && <span className="flex items-center gap-1 whitespace-nowrap"><Wallet className="w-3 h-3" />{toPersianDigits(formatMoneyShort(Number(prop.rentalInfo.mortgageAmount)))} رهن / {toPersianDigits(formatMoneyShort(Number(prop.rentalInfo.rentAmount)))} اجاره</span>}
                            {prop?.saleInfo && <span className="flex items-center gap-1 whitespace-nowrap"><DollarSign className="w-3 h-3" />{toPersianDigits(formatMoneyShort(Number(prop.saleInfo.totalPrice)))}</span>}
                          </div>
                          <div className="flex flex-wrap gap-1 mt-2">
                            {matchedCriteria.slice(0, 4).map((c: string, i: number) => (
                              <span key={i} className="inline-flex items-center gap-0.5 text-[11px] px-1.5 py-0.5 rounded-full bg-crm-success/10 text-crm-success border border-crm-success/20">
                                <CheckCircle className="w-2.5 h-2.5" />{c}
                              </span>
                            ))}
                            {unmatchedCriteria.slice(0, 2).map((c: string, i: number) => (
                              <span key={i} className="inline-flex items-center gap-0.5 text-[11px] px-1.5 py-0.5 rounded-full bg-crm-danger/10 text-crm-danger border border-crm-danger/20">
                                <XCircle className="w-2.5 h-2.5" />{c}
                              </span>
                            ))}
                          </div>
                        </div>
                        <div className="shrink-0">
                          {isExpanded ? <ChevronUp className="w-5 h-5 text-crm-text-muted" /> : <ChevronDown className="w-5 h-5 text-crm-text-muted" />}
                        </div>
                      </div>
                    </div>

                    {/* ── Expanded Details ── */}
                    <AnimatePresence>
                      {isExpanded && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.3 }}
                          className="overflow-hidden"
                        >
                          <div className="border-t border-crm-border/20 p-5 space-y-6">
                            {/* ── Analysis Grid ── */}
                            {analysis && (
                              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 auto-rows-min">
                                {/* Deal Probability */}
                                <div className="rounded-xl border border-crm-border/20 p-3 bg-crm-surface/30 overflow-hidden min-w-0" style={{ overflowWrap: 'break-word', wordBreak: 'break-word' }}>
                                  <div className="flex items-center gap-2 mb-2 min-w-0">
                                    <Gauge className="w-4 h-4 text-crm-primary shrink-0" />
                                    <h4 className="text-[11px] font-bold text-crm-text leading-5 break-words min-w-0" style={{ overflowWrap: 'break-word', wordBreak: 'break-word' }}>احتمال معامله</h4>
                                  </div>
                                  <DealProbabilityGauge
                                    probability={analysis.dealProbability?.probability || 0}
                                    recommendation={analysis.dealProbability?.recommendation || 'neutral'}
                                    timeToClose={analysis.dealProbability?.timeToClose}
                                    closingFactors={analysis.dealProbability?.closingFactors}
                                  />
                                </div>

                                {/* Risk Assessment */}
                                <div className="rounded-xl border border-crm-border/20 p-3 bg-crm-surface/30 overflow-hidden min-w-0" style={{ overflowWrap: 'break-word', wordBreak: 'break-word' }}>
                                  <div className="flex items-center gap-2 mb-2 min-w-0">
                                    <ShieldAlert className="w-4 h-4 text-crm-warning shrink-0" />
                                    <h4 className="text-[11px] font-bold text-crm-text leading-5 break-words min-w-0" style={{ overflowWrap: 'break-word', wordBreak: 'break-word' }}>ارزیابی ریسک</h4>
                                  </div>
                                  <RiskMeter overallRisk={analysis.riskAssessment?.overallRisk || 0} factors={analysis.riskAssessment?.factors || []} mitigationSuggestions={analysis.riskAssessment?.mitigationSuggestions} />
                                </div>

                                {/* Affordability */}
                                <div className="rounded-xl border border-crm-border/20 p-3 bg-crm-surface/30 overflow-hidden min-w-0" style={{ overflowWrap: 'break-word', wordBreak: 'break-word' }}>
                                  <div className="flex items-center gap-2 mb-2 min-w-0">
                                    <Wallet className="w-4 h-4 text-crm-success shrink-0" />
                                    <h4 className="text-[11px] font-bold text-crm-text leading-5 break-words min-w-0" style={{ overflowWrap: 'break-word', wordBreak: 'break-word' }}>تحلیل بودجه</h4>
                                  </div>
                                  <AffordabilityMeter affordability={analysis.affordability || { budgetUtilization: 0, negotiationMargin: 0, budgetVerdict: 'comfortable', totalCostEstimate: null, monthlyCostEstimate: null }} />
                                </div>

                                {/* Market Analysis */}
                                <div className="rounded-xl border border-crm-border/20 p-3 bg-crm-surface/30 overflow-hidden min-w-0" style={{ overflowWrap: 'break-word', wordBreak: 'break-word' }}>
                                  <div className="flex items-center gap-2 mb-2 min-w-0">
                                    <TrendingUp className="w-4 h-4 text-crm-primary shrink-0" />
                                    <h4 className="text-[11px] font-bold text-crm-text leading-5 break-words min-w-0" style={{ overflowWrap: 'break-word', wordBreak: 'break-word' }}>تحلیل بازار</h4>
                                  </div>
                                  <MarketAnalysisPanel analysis={analysis.marketAnalysis || { investmentScore: 50, marketTrend: 'neutral' }} />
                                </div>

                                {/* Lifestyle Compatibility */}
                                <div className="rounded-xl border border-crm-border/20 p-3 bg-crm-surface/30 overflow-hidden min-w-0" style={{ overflowWrap: 'break-word', wordBreak: 'break-word' }}>
                                  <div className="flex items-center gap-2 mb-2 min-w-0">
                                    <Heart className="w-4 h-4 text-pink-500 shrink-0" />
                                    <h4 className="text-[11px] font-bold text-crm-text leading-5 break-words min-w-0" style={{ overflowWrap: 'break-word', wordBreak: 'break-word' }}>تطبیق سبک زندگی</h4>
                                  </div>
                                  <LifestylePanel compatibility={analysis.lifestyleCompatibility || { score: 0, familyCompat: 'unknown', petCompat: 'unknown', singleCompat: 'unknown', seniorCompat: 'unknown', details: [] }} />
                                </div>

                                {/* Criteria Breakdown */}
                                <div className="rounded-xl border border-crm-border/20 p-3 bg-crm-surface/30 overflow-hidden min-w-0" style={{ overflowWrap: 'break-word', wordBreak: 'break-word' }}>
                                  <div className="flex items-center gap-2 mb-2 min-w-0">
                                    <Layers className="w-4 h-4 text-purple-500 shrink-0" />
                                    <h4 className="text-[11px] font-bold text-crm-text leading-5 break-words min-w-0" style={{ overflowWrap: 'break-word', wordBreak: 'break-word' }}>جزئیات امتیازدهی</h4>
                                  </div>
                                  <div className="space-y-2">
                                    {(analysis.criteriaBreakdown || []).map((cb: any, i: number) => (
                                      <CriteriaBar key={i} label={cb.category} value={cb.score} max={cb.maxScore} color={CRITERIA_COLORS[i % CRITERIA_COLORS.length]} />
                                    ))}
                                  </div>
                                </div>

                                {/* NEW: Quality & Structural Analysis */}
                                {analysis.structuralQuality && (
                                  <div className="rounded-xl border border-crm-border/20 p-3 bg-crm-surface/30 overflow-hidden min-w-0" style={{ overflowWrap: 'break-word', wordBreak: 'break-word' }}>
                                    <div className="flex items-center gap-2 mb-2 min-w-0">
                                      <Building2 className="w-4 h-4 text-blue-500 shrink-0" />
                                      <h4 className="text-[11px] font-bold text-crm-text leading-5 break-words min-w-0" style={{ overflowWrap: 'break-word', wordBreak: 'break-word' }}>کیفیت ساخت</h4>
                                    </div>
                                    <div className="space-y-2">
                                      <MiniScoreBar label="کیفیت کلی" score={analysis.structuralQuality.score} icon={Building2} />
                                      <MiniScoreBar label="سن بنا" score={analysis.structuralQuality.buildingAge} icon={Clock} />
                                      <MiniScoreBar label="بازسازی" score={analysis.structuralQuality.renovationStatus} icon={Sparkles} />
                                      <MiniScoreBar label="مصالح" score={analysis.structuralQuality.materialQuality} icon={Layers} />
                                    </div>
                                    {analysis.structuralQuality.details?.length > 0 && (
                                      <div className="pt-2 mt-2 border-t border-crm-border/20 space-y-1">
                                        {analysis.structuralQuality.details.slice(0, 3).map((d: string, i: number) => (
                                          <p key={i} className="text-[11px] text-crm-text-muted leading-5 break-words">• {d}</p>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                )}

                                {/* NEW: Neighborhood Quality */}
                                {analysis.neighborhoodQuality && (
                                  <div className="rounded-xl border border-crm-border/20 p-3 bg-crm-surface/30 overflow-hidden min-w-0" style={{ overflowWrap: 'break-word', wordBreak: 'break-word' }}>
                                    <div className="flex items-center gap-2 mb-2 min-w-0">
                                      <MapPin className="w-4 h-4 text-green-500 shrink-0" />
                                      <h4 className="text-[11px] font-bold text-crm-text leading-5 break-words min-w-0" style={{ overflowWrap: 'break-word', wordBreak: 'break-word' }}>کیفیت محله</h4>
                                    </div>
                                    <div className="space-y-2">
                                      <MiniScoreBar label="زیرساخت" score={analysis.neighborhoodQuality.infrastructure} icon={Building2} />
                                      <MiniScoreBar label="دسترسی" score={analysis.neighborhoodQuality.accessibility} icon={Car} />
                                      <MiniScoreBar label="امکانات" score={analysis.neighborhoodQuality.amenities} icon={Home} />
                                      <MiniScoreBar label="امنیت" score={analysis.neighborhoodQuality.safety} icon={Shield} />
                                    </div>
                                  </div>
                                )}

                                {/* NEW: Environmental & Legal */}
                                {analysis.environmentalAnalysis && (
                                  <div className="rounded-xl border border-crm-border/20 p-3 bg-crm-surface/30 overflow-hidden min-w-0" style={{ overflowWrap: 'break-word', wordBreak: 'break-word' }}>
                                    <div className="flex items-center gap-2 mb-2 min-w-0">
                                      <TreePine className="w-4 h-4 text-emerald-500 shrink-0" />
                                      <h4 className="text-[11px] font-bold text-crm-text leading-5 break-words min-w-0" style={{ overflowWrap: 'break-word', wordBreak: 'break-word' }}>تحلیل محیطی</h4>
                                    </div>
                                    <div className="space-y-2">
                                      <MiniScoreBar label="کیفیت محیط" score={analysis.environmentalAnalysis.score} icon={TreePine} />
                                      <div className="flex items-center justify-between text-[11px] leading-5 gap-2 min-w-0">
                                        <span className="text-crm-text-muted truncate min-w-0">سطح صدا</span>
                                        <span className="font-bold shrink-0">{analysis.environmentalAnalysis.noiseLevel === 'low' ? 'کم' : analysis.environmentalAnalysis.noiseLevel === 'high' ? 'زیاد' : 'متوسط'}</span>
                                      </div>
                                      <div className="flex items-center justify-between text-[11px] leading-5 gap-2 min-w-0">
                                        <span className="text-crm-text-muted truncate min-w-0">هوا</span>
                                        <span className="font-bold shrink-0">{analysis.environmentalAnalysis.airQuality === 'good' ? 'خوب' : analysis.environmentalAnalysis.airQuality === 'poor' ? 'ضعیف' : 'متوسط'}</span>
                                      </div>
                                      {analysis.environmentalAnalysis.greenSpaceProximity && (
                                        <div className="flex items-center gap-1.5 text-[11px] text-crm-success leading-5 min-w-0">
                                          <TreePine className="w-3 h-3 shrink-0" />نزدیک فضای سبز
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                )}

                                {/* NEW: Legal Compliance */}
                                {analysis.legalCompliance && (
                                  <div className="rounded-xl border border-crm-border/20 p-3 bg-crm-surface/30 overflow-hidden min-w-0" style={{ overflowWrap: 'break-word', wordBreak: 'break-word' }}>
                                    <div className="flex items-center gap-2 mb-2 min-w-0">
                                      <Scale className="w-4 h-4 text-indigo-500 shrink-0" />
                                      <h4 className="text-[11px] font-bold text-crm-text leading-5 break-words min-w-0" style={{ overflowWrap: 'break-word', wordBreak: 'break-word' }}>انطباق حقوقی</h4>
                                    </div>
                                    <div className="space-y-2">
                                      <MiniScoreBar label="انطباق حقوقی" score={analysis.legalCompliance.score} icon={Scale} />
                                      <div className="flex items-center justify-between text-[11px] leading-5 gap-2 min-w-0">
                                        <span className="text-crm-text-muted truncate min-w-0">وضعیت سند</span>
                                        <span className={`font-bold shrink-0 ${analysis.legalCompliance.deedStatus === 'clear' ? 'text-crm-success' : analysis.legalCompliance.deedStatus === 'major_issue' ? 'text-crm-danger' : 'text-crm-warning'}`}>
                                          {analysis.legalCompliance.deedStatus === 'clear' ? 'مطمئن' : analysis.legalCompliance.deedStatus === 'minor_issue' ? 'نیاز به بررسی' : analysis.legalCompliance.deedStatus === 'major_issue' ? 'مشکل جدی' : 'نامشخص'}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                )}

                                {/* NEW: Investment Potential */}
                                {analysis.investmentPotential && (
                                  <div className="rounded-xl border border-crm-border/20 p-3 bg-crm-surface/30 overflow-hidden min-w-0" style={{ overflowWrap: 'break-word', wordBreak: 'break-word' }}>
                                    <div className="flex items-center gap-2 mb-2 min-w-0">
                                      <Rocket className="w-4 h-4 text-orange-500 shrink-0" />
                                      <h4 className="text-[11px] font-bold text-crm-text leading-5 break-words min-w-0" style={{ overflowWrap: 'break-word', wordBreak: 'break-word' }}>پتانسیل سرمایه‌گذاری</h4>
                                    </div>
                                    <div className="space-y-2">
                                      <MiniScoreBar label="پتانسیل سرمایه‌گذاری" score={analysis.investmentPotential.score} icon={Rocket} />
                                      <MiniScoreBar label="بازده تعدیل‌شده" score={analysis.investmentPotential.riskAdjustedReturn} icon={TrendingUp} />
                                      <div className="flex items-center justify-between text-[11px] leading-5 gap-2 min-w-0">
                                        <span className="text-crm-text-muted truncate min-w-0">پتانسیل رشد</span>
                                        <span className={`font-bold shrink-0 ${analysis.investmentPotential.appreciationPotential === 'high' ? 'text-crm-success' : analysis.investmentPotential.appreciationPotential === 'low' ? 'text-crm-danger' : 'text-crm-warning'}`}>
                                          {analysis.investmentPotential.appreciationPotential === 'high' ? 'بالا' : analysis.investmentPotential.appreciationPotential === 'low' ? 'پایین' : 'متوسط'}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                )}

                                {/* NEW: Emotional Appeal */}
                                {analysis.emotionalAppeal && (
                                  <div className="rounded-xl border border-crm-border/20 p-3 bg-crm-surface/30 overflow-hidden min-w-0" style={{ overflowWrap: 'break-word', wordBreak: 'break-word' }}>
                                    <div className="flex items-center gap-2 mb-2 min-w-0">
                                      <Sun className="w-4 h-4 text-yellow-500 shrink-0" />
                                      <h4 className="text-[11px] font-bold text-crm-text leading-5 break-words min-w-0" style={{ overflowWrap: 'break-word', wordBreak: 'break-word' }}>جذابیت عاطفی</h4>
                                    </div>
                                    <div className="space-y-2">
                                      <MiniScoreBar label="جذابیت کلی" score={analysis.emotionalAppeal.score} icon={Heart} />
                                      <MiniScoreBar label="نورگیر" score={analysis.emotionalAppeal.naturalLight} icon={Sun} />
                                      <MiniScoreBar label="ویو" score={analysis.emotionalAppeal.view} icon={Eye} />
                                      <MiniScoreBar label="حریم خصوصی" score={analysis.emotionalAppeal.privacy} icon={Shield} />
                                      <MiniScoreBar label="آسایش" score={analysis.emotionalAppeal.comfort} icon={Home} />
                                    </div>
                                  </div>
                                )}

                                {/* NEW: Accessibility */}
                                {analysis.accessibilityScore && (
                                  <div className="rounded-xl border border-crm-border/20 p-3 bg-crm-surface/30 overflow-hidden min-w-0" style={{ overflowWrap: 'break-word', wordBreak: 'break-word' }}>
                                    <div className="flex items-center gap-2 mb-2 min-w-0">
                                      <ShieldCheck className="w-4 h-4 text-teal-500 shrink-0" />
                                      <h4 className="text-[11px] font-bold text-crm-text leading-5 break-words min-w-0" style={{ overflowWrap: 'break-word', wordBreak: 'break-word' }}>دسترسی و مناسب‌سازی</h4>
                                    </div>
                                    <div className="space-y-2">
                                      <MiniScoreBar label="دسترسی" score={analysis.accessibilityScore.score} icon={ShieldCheck} />
                                      <MiniScoreBar label="پارکینگ" score={analysis.accessibilityScore.parkingConvenience} icon={Car} />
                                      {analysis.accessibilityScore.elderlyFriendly && (
                                        <div className="flex items-center gap-1.5 text-[11px] text-crm-success leading-5 min-w-0">
                                          <ShieldCheck className="w-3 h-3 shrink-0" />مناسب سالمندان
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                )}

                                {/* NEW: Competitiveness */}
                                {analysis.competitiveness && (
                                  <div className="rounded-xl border border-crm-border/20 p-3 bg-crm-surface/30 overflow-hidden min-w-0" style={{ overflowWrap: 'break-word', wordBreak: 'break-word' }}>
                                    <div className="flex items-center gap-2 mb-2 min-w-0">
                                      <Target className="w-4 h-4 text-rose-500 shrink-0" />
                                      <h4 className="text-[11px] font-bold text-crm-text leading-5 break-words min-w-0" style={{ overflowWrap: 'break-word', wordBreak: 'break-word' }}>رقابت‌پذیری</h4>
                                    </div>
                                    <div className="space-y-2">
                                      <MiniScoreBar label="رقابت‌پذیری" score={analysis.competitiveness.score} icon={Target} />
                                      <div className="flex items-center justify-between text-[11px] leading-5 gap-2 min-w-0">
                                        <span className="text-crm-text-muted truncate min-w-0">تعداد رقبا</span>
                                        <span className="font-bold shrink-0">{toPersianDigits(analysis.competitiveness.similarListings || 0)}</span>
                                      </div>
                                      <div className="flex items-center justify-between text-[11px] leading-5 gap-2 min-w-0">
                                        <span className="text-crm-text-muted truncate min-w-0">سطح تقاضا</span>
                                        <span className={`font-bold shrink-0 ${analysis.competitiveness.demandLevel === 'high' ? 'text-crm-success' : analysis.competitiveness.demandLevel === 'low' ? 'text-crm-danger' : 'text-crm-warning'}`}>
                                          {analysis.competitiveness.demandLevel === 'high' ? 'بالا' : analysis.competitiveness.demandLevel === 'low' ? 'پایین' : 'متوسط'}
                                        </span>
                                      </div>
                                      {analysis.competitiveness.priceAdvantage !== null && analysis.competitiveness.priceAdvantage !== undefined && (
                                        <div className={`flex items-center gap-1 text-xs font-bold leading-5 min-w-0 break-words ${analysis.competitiveness.priceAdvantage > 0 ? 'text-crm-success' : 'text-crm-danger'}`}>
                                          {analysis.competitiveness.priceAdvantage > 0 ? <TrendingDown className="w-3 h-3 shrink-0" /> : <TrendingUp className="w-3 h-3 shrink-0" />}
                                          {toPersianDigits(Math.abs(analysis.competitiveness.priceAdvantage).toFixed(0))}٪ {analysis.competitiveness.priceAdvantage > 0 ? 'ارزان‌تر' : 'گران‌تر'} از رقبا
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                )}

                                {/* NEW: Comparative Rank */}
                                {analysis.comparativeRank && (
                                  <div className="rounded-xl border border-crm-primary/20 p-4 bg-crm-primary/5 min-w-0">
                                    <div className="flex items-center gap-2 mb-2 min-w-0">
                                      <Award className="w-4 h-4 text-crm-primary shrink-0" />
                                      <h4 className="text-[11px] font-bold text-crm-text leading-5 break-words min-w-0">رتبه مقایسه‌ای</h4>
                                    </div>
                                    <div className="flex items-center justify-center gap-4">
                                      <div className="text-center">
                                        <p className="text-3xl font-black text-crm-primary">{toPersianDigits(analysis.comparativeRank)}</p>
                                        <p className="text-[11px] text-crm-text-muted break-words">از {toPersianDigits(effectiveMatches.length)} ملک</p>
                                      </div>
                                      <div className="text-center">
                                        <p className="text-3xl font-black text-crm-success">{toPersianDigits(analysis.comparativePercentile || 0)}٪</p>
                                        <p className="text-[11px] text-crm-text-muted break-words">صدک</p>
                                      </div>
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}

                            {/* ── Smart Insights ── */}
                            {analysis?.smartInsights && analysis.smartInsights.length > 0 && (
                              <div>
                                <h4 className="text-[12px] font-bold text-crm-text flex items-center gap-2 mb-2">
                                  <Sparkles className="w-4 h-4 text-crm-primary" />
                                  پیشنهادهای هوشمند ({toPersianDigits(analysis.smartInsights.length)})
                                </h4>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                  {analysis.smartInsights.map((insight: any, i: number) => (
                                    <InsightCard key={i} insight={insight} />
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* ── Matched/Unmatched Criteria ── */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div className="rounded-xl border border-crm-success/20 p-4 bg-crm-success/5">
                                <div className="flex items-center gap-2 mb-2">
                                  <CheckCircle className="w-4 h-4 text-crm-success" />
                                  <h4 className="text-[12px] font-bold text-crm-success">معیارهای منطبق</h4>
                                  <Badge className="crm-badge-available text-[10px]">{toPersianDigits(matchedCriteria.length)}</Badge>
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                  {matchedCriteria.map((c: string, i: number) => (
                                    <span key={i} className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-crm-success/10 text-crm-success border border-crm-success/20">
                                      <CheckCircle className="w-3 h-3" />{c}
                                    </span>
                                  ))}
                                </div>
                              </div>
                              <div className="rounded-xl border border-crm-danger/20 p-4 bg-crm-danger/5">
                                <div className="flex items-center gap-2 mb-2">
                                  <XCircle className="w-4 h-4 text-crm-danger" />
                                  <h4 className="text-[12px] font-bold text-crm-danger">عدم تطابق</h4>
                                  <Badge className="crm-badge-urgent text-[10px]">{toPersianDigits(unmatchedCriteria.length)}</Badge>
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                  {unmatchedCriteria.map((c: string, i: number) => (
                                    <span key={i} className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-crm-danger/10 text-crm-danger border border-crm-danger/20">
                                      <XCircle className="w-3 h-3" />{c}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            </div>

                            {/* ── Action Buttons ── */}
                            <div className="flex flex-wrap gap-2 pt-2 border-t border-crm-border/20">
                              {match.status === 'proposed' && (
                                <>
                                  <Button size="sm" className="bg-crm-success hover:bg-crm-success/90 text-white"
                                    onClick={() => handleApprove(match.id)} disabled={actionLoading === match.id}>
                                    {actionLoading === match.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <ThumbsUp className="w-4 h-4" />}
                                    تأیید
                                  </Button>
                                  <Button size="sm" variant="outline" className="border-crm-danger/30 text-crm-danger hover:bg-crm-danger/10"
                                    onClick={() => setRejectDialog({ open: true, matchId: match.id })}>
                                    <ThumbsDown className="w-4 h-4" />
                                    رد
                                  </Button>
                                  <Button size="sm" variant="outline" className="border-crm-primary/30 text-crm-primary hover:bg-crm-primary/10"
                                    onClick={() => setIntroduceDialog({ open: true, matchId: match.id })}>
                                    <MessageSquare className="w-4 h-4" />
                                    ارائه به مشتری
                                  </Button>
                                </>
                              )}
                              <Button size="sm" variant="ghost" onClick={() => setSelectedPropertyId(match.propertyId || match.property?.id)}>
                                <Eye className="w-4 h-4" />
                                مشاهده ملک
                              </Button>
                              <Button size="sm" variant="ghost" onClick={() => window.print()}>
                                <Printer className="w-4 h-4" />
                                چاپ
                              </Button>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        </AnimatePresence>
      )}

      {/* ── Reject Dialog ── */}
      <Dialog open={rejectDialog.open} onOpenChange={(o) => setRejectDialog({ open: o, matchId: '' })}>
        <DialogContent aria-describedby={undefined} className="max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ThumbsDown className="w-5 h-5 text-crm-danger" />
              علت رد پیشنهاد
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div>
              <Label>دلیل رد</Label>
              <Textarea value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="دلیل رد این پیشنهاد را وارد کنید..." className="mt-1.5" rows={3} />
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setRejectDialog({ open: false, matchId: '' })}>انصراف</Button>
              <Button className="bg-crm-danger hover:bg-crm-danger/90 text-white" onClick={handleReject} disabled={actionLoading !== null}>
                {actionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ThumbsDown className="w-4 h-4" />}
                رد پیشنهاد
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Introduce Dialog ── */}
      <Dialog open={introduceDialog.open} onOpenChange={(o) => setIntroduceDialog({ open: o, matchId: '' })}>
        <DialogContent aria-describedby={undefined} className="max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-crm-primary" />
              ارائه به مشتری
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div>
              <Label>روش ارائه</Label>
              <Select value={introduceMethod} onValueChange={setIntroduceMethod}>
                <SelectTrigger className="mt-1.5"><SelectValue placeholder="انتخاب کنید..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="حضوری">حضوری</SelectItem>
                  <SelectItem value="تلفنی">تلفنی</SelectItem>
                  <SelectItem value="پیامک">پیامک</SelectItem>
                  <SelectItem value="واتساپ">واتساپ</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>نتیجه ارائه</Label>
              <Textarea value={introduceResult} onChange={(e) => setIntroduceResult(e.target.value)} placeholder="نتیجه ارائه ملک به مشتری..." className="mt-1.5" rows={3} />
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setIntroduceDialog({ open: false, matchId: '' })}>انصراف</Button>
              <Button className="bg-crm-primary hover:bg-crm-primary/90 text-white" onClick={handleIntroduce} disabled={actionLoading !== null || !introduceMethod}>
                {actionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <MessageSquare className="w-4 h-4" />}
                ثبت ارائه
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Property Detail Dialog ── */}
      <Dialog open={!!selectedPropertyId} onOpenChange={(open) => { if (!open) setSelectedPropertyId(null); }}>
        <DialogContent aria-describedby={undefined} className="max-w-5xl max-h-[90vh] overflow-y-auto p-0" dir="rtl">
          {selectedPropertyId && (
            <PropertyDetail
              propertyId={selectedPropertyId}
              onClose={() => setSelectedPropertyId(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
