'use client';

// PipelineHeader — Header bar for the Pipeline board
// Shows: title, total deals, total value, weighted pipeline value, refresh button

import { Kanban, RefreshCw, Loader2, TrendingUp, DollarSign, BarChart3 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toPersianDigits, formatMoneyShort } from '@/lib/utils-crm';
import type { PipelineData } from '../types/pipeline-ui';

interface PipelineHeaderProps {
  pipeline: PipelineData | null;
  loading: boolean;
  onRefresh: () => void;
}

export function PipelineHeader({ pipeline, loading, onRefresh }: PipelineHeaderProps) {
  // Calculate weighted pipeline value (sum of deal.value * deal.probability / 100)
  const weightedValue = pipeline
    ? Object.values(pipeline.columns)
        .flat()
        .reduce((sum, deal) => sum + (deal.value * deal.probability) / 100, 0)
    : 0;

  return (
    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4" dir="rtl">
      {/* Title */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-crm-primary/10 flex items-center justify-center">
          <Kanban className="w-5 h-5 text-crm-primary" />
        </div>
        <div>
          <h1 className="text-lg font-bold crm-text-primary">پایپلاین فروش</h1>
          <p className="text-xs text-muted-foreground">مدیریت مراحل معاملات</p>
        </div>
      </div>

      {/* Stats */}
      <div className="flex items-center gap-3 flex-wrap">
        {/* Total Deals */}
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-muted/30 border border-border/30">
          <BarChart3 className="w-3.5 h-3.5 text-crm-primary/70" />
          <span className="text-xs text-muted-foreground">معامله:</span>
          <span className="text-xs font-bold crm-text-primary">
            {toPersianDigits(pipeline?.totalDeals ?? 0)}
          </span>
        </div>

        {/* Total Value */}
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-muted/30 border border-border/30">
          <DollarSign className="w-3.5 h-3.5 text-emerald-400/70" />
          <span className="text-xs text-muted-foreground">ارزش:</span>
          <span className="text-xs font-bold crm-text-primary">
            {formatMoneyShort(pipeline?.totalValue ?? 0)}
          </span>
        </div>

        {/* Weighted Value */}
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-muted/30 border border-border/30">
          <TrendingUp className="w-3.5 h-3.5 text-amber-400/70" />
          <span className="text-xs text-muted-foreground">وزنی:</span>
          <span className="text-xs font-bold crm-text-primary">
            {formatMoneyShort(weightedValue)}
          </span>
        </div>

        {/* Refresh */}
        <Button
          variant="ghost"
          size="icon"
          onClick={onRefresh}
          disabled={loading}
          className="hover:bg-crm-primary/5 rounded-lg h-8 w-8"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin text-crm-primary" />
          ) : (
            <RefreshCw className="w-4 h-4 text-muted-foreground" />
          )}
        </Button>
      </div>
    </div>
  );
}
