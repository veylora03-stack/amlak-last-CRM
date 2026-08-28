'use client';

// Sales Funnel Chart Component
// Displays a horizontal funnel visualization showing lead progression through stages

import React, { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { motion } from 'framer-motion';
import { toPersianDigits } from '@/lib/utils-crm';
import type { SalesFunnelData, FunnelStage } from '../types/dashboard-ui';
import { FUNNEL_STAGE_CONFIG } from '../types/dashboard-ui';

interface SalesFunnelChartProps {
  funnel: SalesFunnelData | null;
  loading: boolean;
}

// ── Compute funnel stages with conversion rates ──
function computeFunnelStages(data: SalesFunnelData): FunnelStage[] {
  const stages: FunnelStage[] = [];
  const config = FUNNEL_STAGE_CONFIG;

  for (let i = 0; i < config.length; i++) {
    const count = data[config[i].key];
    const prevCount = i > 0 ? data[config[i - 1].key] : count;
    const rate = prevCount > 0 ? Math.round((count / prevCount) * 100) : 0;

    stages.push({
      key: config[i].key,
      label: config[i].label,
      count,
      rate: i === 0 ? 100 : rate,
      color: config[i].color,
    });
  }

  return stages;
}

// ── Sales Funnel Chart ──
export function SalesFunnelChart({ funnel, loading }: SalesFunnelChartProps) {
  // Hooks MUST be called unconditionally at the top — calling useMemo after an
  // early return violates the Rules of Hooks and crashes with "Rendered more
  // hooks than during the previous render" when `loading` flips to false.
  const stages = useMemo(() => (funnel ? computeFunnelStages(funnel) : []), [funnel]);
  const maxCount = useMemo(() => Math.max(...stages.map((s) => s.count), 1), [stages]);

  if (loading) {
    return (
      <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
        <CardHeader className="pb-2">
          <Skeleton className="h-5 w-32" />
        </CardHeader>
        <CardContent className="space-y-3">
          {Array.from({ length: 7 }).map((_, i) => (
            <Skeleton key={i} className="h-8 w-full rounded-lg" />
          ))}
        </CardContent>
      </Card>
    );
  }

  if (!funnel) return null;

  return (
    <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-semibold">قیف فروش</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {stages.map((stage, index) => {
          const widthPercent = Math.max((stage.count / maxCount) * 100, 5);
          const overallRate = funnel.new > 0
            ? Math.round((stage.count / funnel.new) * 100)
            : 0;

          return (
            <motion.div
              key={stage.key}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.3, delay: index * 0.05 }}
              className="flex items-center gap-3"
            >
              {/* Label */}
              <div className="w-28 text-xs text-muted-foreground text-left shrink-0">
                {stage.label}
              </div>

              {/* Bar */}
              <div className="flex-1 relative h-8">
                <div
                  className="absolute inset-y-0 right-0 rounded-lg transition-all duration-500"
                  style={{
                    width: `${widthPercent}%`,
                    backgroundColor: `${stage.color}20`,
                    borderRight: `3px solid ${stage.color}`,
                  }}
                >
                  <div className="flex items-center h-full px-3 justify-between">
                    <span className="text-xs font-bold" style={{ color: stage.color }}>
                      {toPersianDigits(stage.count)}
                    </span>
                    {index > 0 && (
                      <span className="text-[10px] text-muted-foreground">
                        {toPersianDigits(stage.rate)}٪
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Overall rate */}
              <div className="w-16 text-xs text-muted-foreground text-right shrink-0">
                {toPersianDigits(overallRate)}٪
              </div>
            </motion.div>
          );
        })}

        {/* Legend */}
        <div className="flex items-center gap-4 pt-2 border-t border-border/30 mt-3">
          <span className="text-[10px] text-muted-foreground">
            نرخ تبدیل از مرحله قبل
          </span>
          <span className="text-[10px] text-muted-foreground">
            نرخ تبدیل کل از لید جدید
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
