'use client';

// Sales KPI Cards Component
// Displays 6 KPI cards with values, percentage changes, and loading skeletons

import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { motion } from 'framer-motion';
import {
  UserPlus,
  Handshake,
  DollarSign,
  Trophy,
  Target,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';
import { toPersianDigits, formatMoneyShort } from '@/lib/utils-crm';
import type { DashboardKPI } from '../types/dashboard-ui';

interface SalesKpiCardsProps {
  kpi: DashboardKPI | null;
  loading: boolean;
}

// ── KPI Card Config ──
const KPI_CONFIG = [
  {
    key: 'newLeads' as const,
    label: 'لید جدید',
    icon: UserPlus,
    color: '#6366f1',
    bgColor: 'bg-indigo-500/10',
    borderColor: 'border-indigo-500/20',
    changeKey: 'newLeadsChange' as const,
    format: (v: number) => toPersianDigits(v),
  },
  {
    key: 'activeDeals' as const,
    label: 'معامله فعال',
    icon: Handshake,
    color: '#3b82f6',
    bgColor: 'bg-blue-500/10',
    borderColor: 'border-blue-500/20',
    changeKey: null,
    format: (v: number) => toPersianDigits(v),
  },
  {
    key: 'pipelineValue' as const,
    label: 'ارزش پایپلاین',
    icon: DollarSign,
    color: '#10b981',
    bgColor: 'bg-emerald-500/10',
    borderColor: 'border-emerald-500/20',
    changeKey: 'pipelineValueChange' as const,
    format: (v: string) => formatMoneyShort(Number(v)),
  },
  {
    key: 'wonDeals' as const,
    label: 'معاملات موفق',
    icon: Trophy,
    color: '#f59e0b',
    bgColor: 'bg-amber-500/10',
    borderColor: 'border-amber-500/20',
    changeKey: 'wonDealsChange' as const,
    format: (v: number) => toPersianDigits(v),
  },
  {
    key: 'winRate' as const,
    label: 'نرخ تبدیل',
    icon: Target,
    color: '#8b5cf6',
    bgColor: 'bg-violet-500/10',
    borderColor: 'border-violet-500/20',
    changeKey: 'winRateChange' as const,
    format: (v: number) => `${toPersianDigits(v)}٪`,
  },
  {
    key: 'avgDealValue' as const,
    label: 'میانگین ارزش معامله',
    icon: TrendingUp,
    color: '#06b6d4',
    bgColor: 'bg-cyan-500/10',
    borderColor: 'border-cyan-500/20',
    changeKey: null,
    format: (v: string) => formatMoneyShort(Number(v)),
  },
];

// ── Single KPI Card ──
// Memoized to prevent re-renders when other KPI cards change
const KpiCard = React.memo(function KpiCard({
  label,
  value,
  change,
  icon: Icon,
  color,
  bgColor,
  borderColor,
  loading,
}: {
  label: string;
  value: string;
  change?: number;
  icon: React.ElementType;
  color: string;
  bgColor: string;
  borderColor: string;
  loading: boolean;
}) {
  if (loading) {
    return (
      <Card className={`border ${borderColor} bg-card/50 backdrop-blur-sm`}>
        <CardContent className="p-4">
          <div className="flex items-center justify-between mb-3">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-8 w-8 rounded-lg" />
          </div>
          <Skeleton className="h-8 w-24 mb-2" />
          <Skeleton className="h-3 w-16" />
        </CardContent>
      </Card>
    );
  }

  const isPositive = change !== undefined && change > 0;
  const isNegative = change !== undefined && change < 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <Card className={`border ${borderColor} bg-card/50 backdrop-blur-sm hover:shadow-md transition-shadow`}>
        <CardContent className="p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm text-muted-foreground font-medium">{label}</span>
            <div className={`p-2 rounded-lg ${bgColor}`}>
              <Icon className="w-4 h-4" style={{ color }} />
            </div>
          </div>
          <div className="text-2xl font-bold tracking-tight mb-1" dir="ltr">
            {value}
          </div>
          {change !== undefined && (
            <div className="flex items-center gap-1 text-xs">
              {isPositive && (
                <ArrowUpRight className="w-3 h-3 text-emerald-500" />
              )}
              {isNegative && (
                <ArrowDownRight className="w-3 h-3 text-red-500" />
              )}
              <span className={isPositive ? 'text-emerald-500' : isNegative ? 'text-red-500' : 'text-muted-foreground'}>
                {change !== 0 ? `${toPersianDigits(Math.abs(change))}٪` : '—'}
              </span>
              <span className="text-muted-foreground">نسبت به دوره قبل</span>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
});

// ── Sales KPI Cards ──
export const SalesKpiCards = React.memo(function SalesKpiCards({ kpi, loading }: SalesKpiCardsProps) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
      {KPI_CONFIG.map((config) => {
        const rawValue = kpi
          ? (config.key === 'pipelineValue' || config.key === 'avgDealValue'
            ? kpi[config.key] as string
            : kpi[config.key] as number)
          : null;
        const change = kpi && config.changeKey
          ? kpi[config.changeKey] as number
          : undefined;

        return (
          <KpiCard
            key={config.key}
            label={config.label}
            value={rawValue !== null ? config.format(rawValue as never) : '—'}
            change={change}
            icon={config.icon}
            color={config.color}
            bgColor={config.bgColor}
            borderColor={config.borderColor}
            loading={loading}
          />
        );
      })}
    </div>
  );
});
