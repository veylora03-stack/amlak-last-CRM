'use client';

// Lead Source Chart Component
// Displays a pie chart showing lead distribution by source

import React, { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
} from '@/lib/recharts';
import { toPersianDigits } from '@/lib/utils-crm';
import type { LeadSourceMap, LeadSourceEntry } from '../types/dashboard-ui';
import { LEAD_SOURCE_LABELS, CHART_COLORS } from '../types/dashboard-ui';

interface LeadSourceChartProps {
  leadSources: LeadSourceMap | null;
  loading: boolean;
}

// ── Custom tooltip ──
function CustomTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload: LeadSourceEntry }> }) {
  if (!active || !payload?.length) return null;
  const data = payload[0].payload;
  return (
    <div className="bg-popover border border-border/50 rounded-lg p-3 shadow-lg text-xs">
      <div className="font-semibold mb-1">{data.label}</div>
      <div className="text-muted-foreground">
        تعداد: {toPersianDigits(data.count)}
      </div>
      <div className="text-muted-foreground">
        سهم: {toPersianDigits(data.percentage)}٪
      </div>
    </div>
  );
}

// ── Custom legend formatter ──
function legendFormatter(value: string, entry: { color?: string }) {
  return <span className="text-xs text-muted-foreground" style={{ color: entry.color }}>{value}</span>;
}

// ── Lead Source Chart ──
export function LeadSourceChart({ leadSources, loading }: LeadSourceChartProps) {
  const chartData = useMemo((): LeadSourceEntry[] => {
    if (!leadSources) return [];

    const total = Object.values(leadSources).reduce((sum, v) => sum + v, 0);
    const entries: LeadSourceEntry[] = [];

    Object.entries(leadSources)
      .sort(([, a], [, b]) => b - a)
      .forEach(([source, count], index) => {
        entries.push({
          source,
          label: LEAD_SOURCE_LABELS[source] || source,
          count,
          percentage: total > 0 ? Math.round((count / total) * 100) : 0,
          color: CHART_COLORS[index % CHART_COLORS.length],
        });
      });

    return entries;
  }, [leadSources]);

  if (loading) {
    return (
      <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
        <CardHeader className="pb-2">
          <Skeleton className="h-5 w-32" />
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
        <CardTitle className="text-base font-semibold">منابع لید</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-[280px]">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                dataKey="count"
                nameKey="label"
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={100}
                paddingAngle={2}
                label={({ label, percentage }) => `${label} ${toPersianDigits(percentage)}٪`}
                labelLine={{ stroke: 'var(--border)', strokeWidth: 1 }}
              >
                {chartData.map((entry, index) => (
                  <Cell key={index} fill={entry.color} fillOpacity={0.85} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
              <Legend
                formatter={legendFormatter}
                iconType="circle"
                iconSize={8}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
