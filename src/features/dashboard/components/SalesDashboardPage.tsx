'use client';

// Sales Dashboard Page Component
// Main page that composes all dashboard sub-components
// Handles permission checks, data loading, and layout

import React, { Suspense } from 'react';
import dynamic from 'next/dynamic';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { motion } from 'framer-motion';
import { RefreshCw, BarChart3 } from 'lucide-react';
import { usePermissions } from '@/hooks/use-permissions';
import { crmToast } from '@/lib/crm-toast';
import { toPersianDigits } from '@/lib/utils-crm';
import { useSalesDashboard } from '../hooks/use-sales-dashboard';
import { SalesKpiCards } from './SalesKpiCards';
import { SalesFunnelChart } from './SalesFunnelChart';
import { DashboardFilters } from './DashboardFilters';
import { DashboardEmptyState } from './DashboardEmptyState';

// ── Lazy-loaded chart components (recharts is ~1.2MB, defer loading) ──
const PipelineValueChart = dynamic(
  () => import('./PipelineValueChart').then(m => ({ default: m.PipelineValueChart })),
  { ssr: false, loading: () => <ChartSkeleton /> }
);
const StageDistributionChart = dynamic(
  () => import('./StageDistributionChart').then(m => ({ default: m.StageDistributionChart })),
  { ssr: false, loading: () => <ChartSkeleton /> }
);
const LeadSourceChart = dynamic(
  () => import('./LeadSourceChart').then(m => ({ default: m.LeadSourceChart })),
  { ssr: false, loading: () => <ChartSkeleton /> }
);
const ConsultantPerformance = dynamic(
  () => import('./ConsultantPerformance').then(m => ({ default: m.ConsultantPerformance })),
  { ssr: false, loading: () => <ChartSkeleton /> }
);

// ── Chart loading skeleton ──
function ChartSkeleton() {
  return (
    <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
      <CardContent className="p-6 flex items-center justify-center min-h-[300px]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-crm-primary border-t-transparent rounded-full animate-spin" />
          <span className="text-xs text-muted-foreground">در حال بارگذاری نمودار...</span>
        </div>
      </CardContent>
    </Card>
  );
}

// ── Sales Dashboard Page ──
export function SalesDashboardPage() {
  const { canViewDealReport, hasPermission } = usePermissions();
  const { data, loading, error, filter, setFilter, refresh } = useSalesDashboard();

  // ── Permission check ──
  // DEAL_REPORT permission is required (ADMIN/MANAGER)
  // CONSULTANT sees limited data (API handles scoping)
  // VIEWER has no access
  if (!canViewDealReport()) {
    return (
      <div className="p-4 md:p-6 space-y-6">
        <DashboardEmptyState type="no-permission" />
      </div>
    );
  }

  // ── Error state ──
  if (error && !data) {
    return (
      <div className="p-4 md:p-6 space-y-6">
        <DashboardEmptyState
          type="no-data"
          message={`خطا در بارگذاری داده‌ها: ${error}`}
        />
      </div>
    );
  }

  // ── Determine if consultant performance should show ──
  const showConsultantPerformance = hasPermission('DEAL_REPORT');

  return (
    <div className="p-4 md:p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-indigo-500/10">
            <BarChart3 className="w-5 h-5 text-indigo-500" />
          </div>
          <div>
            <h1 className="text-xl font-bold">داشبورد فروش</h1>
            <p className="text-sm text-muted-foreground">
              نگاه کلی به عملکرد فروش و پایپلاین
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Filters */}
          <DashboardFilters
            filter={filter}
            onFilterChange={setFilter}
            loading={loading}
          />

          {/* Refresh */}
          <Button
            variant="outline"
            size="sm"
            className="h-8 w-8 p-0"
            disabled={loading}
            onClick={() => {
              refresh();
              crmToast.info('در حال بارگذاری...');
            }}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {/* Period info */}
      {data?.period && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-xs text-muted-foreground"
        >
          بازه: {new Date(data.period.from).toLocaleDateString('fa-IR')} — {new Date(data.period.to).toLocaleDateString('fa-IR')}
        </motion.div>
      )}

      {/* KPI Cards */}
      <SalesKpiCards
        kpi={data?.kpi ?? null}
        loading={loading}
      />

      {/* Charts Row 1: Funnel + Pipeline Value */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SalesFunnelChart
          funnel={data?.funnel ?? null}
          loading={loading}
        />
        <PipelineValueChart
          stageDistribution={data?.stageDistribution ?? null}
          loading={loading}
        />
      </div>

      {/* Charts Row 2: Stage Distribution + Lead Source */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <StageDistributionChart
          stageDistribution={data?.stageDistribution ?? null}
          loading={loading}
        />
        <LeadSourceChart
          leadSources={data?.leadSources ?? null}
          loading={loading}
        />
      </div>

      {/* Consultant Performance (ADMIN/MANAGER only) */}
      {showConsultantPerformance && (
        <ConsultantPerformance
          data={data?.consultantPerformance ?? null}
          loading={loading}
        />
      )}

      {/* No data state */}
      {!loading && data && !data.kpi.activeDeals && !data.kpi.newLeads && (
        <DashboardEmptyState type="no-data" />
      )}
    </div>
  );
}
