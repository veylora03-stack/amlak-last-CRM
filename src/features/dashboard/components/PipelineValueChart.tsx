'use client';

// Pipeline Value Chart Component
// Displays a bar chart showing pipeline value by deal stage

import React, { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from '@/lib/recharts';
import { toPersianDigits, formatMoneyShort } from '@/lib/utils-crm';
import type { StageDistributionMap } from '../types/dashboard-ui';
import { DEAL_STAGE_CONFIG } from '@/features/deals/types/deal-ui';

interface PipelineValueChartProps {
  stageDistribution: StageDistributionMap | null;
  loading: boolean;
}

// ── Stage order (active pipeline stages only) ──
const ACTIVE_STAGES = ['QUALIFICATION', 'PROPOSAL', 'NEGOTIATION', 'CLOSING'] as const;

// ── Custom tooltip ──
function CustomTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload: { stage: string; label: string; value: number; count: number } }> }) {
  if (!active || !payload?.length) return null;
  const data = payload[0].payload;
  return (
    <div className="bg-popover border border-border/50 rounded-lg p-3 shadow-lg text-xs">
      <div className="font-semibold mb-1">{data.label}</div>
      <div className="text-muted-foreground">
        ارزش: {formatMoneyShort(data.value)}
      </div>
      <div className="text-muted-foreground">
        تعداد: {toPersianDigits(data.count)}
      </div>
    </div>
  );
}

// ── Pipeline Value Chart ──
export function PipelineValueChart({ stageDistribution, loading }: PipelineValueChartProps) {
  const chartData = useMemo(() => {
    if (!stageDistribution) return [];

    return ACTIVE_STAGES.map((stage) => {
      const config = DEAL_STAGE_CONFIG[stage];
      const item = stageDistribution[stage];
      return {
        stage,
        label: config?.label || stage,
        value: Number(item?.value || 0),
        count: item?.count || 0,
        color: config?.color || '#3b82f6',
      };
    });
  }, [stageDistribution]);

  if (loading) {
    return (
      <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
        <CardHeader className="pb-2">
          <Skeleton className="h-5 w-40" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[280px] w-full" />
        </CardContent>
      </Card>
    );
  }

  if (!chartData.length) return null;

  return (
    <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-semibold">ارزش پایپلاین بر اساس مرحله</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-[280px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 5, right: 30, left: 10, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.3} />
              <XAxis
                type="number"
                tickFormatter={(v) => formatMoneyShort(v)}
                tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }}
              />
              <YAxis
                type="category"
                dataKey="label"
                width={90}
                tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
              />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="value" radius={[0, 6, 6, 0]} maxBarSize={36}>
                {chartData.map((entry, index) => (
                  <Cell key={index} fill={entry.color} fillOpacity={0.8} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
