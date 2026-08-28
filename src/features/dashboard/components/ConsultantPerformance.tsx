'use client';

// Consultant Performance Component
// Displays a table with per-consultant performance metrics
// Only visible to ADMIN/MANAGER roles

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { motion } from 'framer-motion';
import { toPersianDigits, formatMoneyShort } from '@/lib/utils-crm';
import type { ConsultantPerformanceData } from '../types/dashboard-ui';

interface ConsultantPerformanceProps {
  data: ConsultantPerformanceData[] | null;
  loading: boolean;
}

// ── Win rate badge color ──
function getWinRateBadge(winRate: number): { variant: 'default' | 'secondary' | 'destructive' | 'outline'; className: string } {
  if (winRate >= 50) return { variant: 'default', className: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' };
  if (winRate >= 25) return { variant: 'secondary', className: 'bg-amber-500/20 text-amber-400 border-amber-500/30' };
  return { variant: 'destructive', className: 'bg-red-500/20 text-red-400 border-red-500/30' };
}

// ── Consultant Performance Table ──
export function ConsultantPerformance({ data, loading }: ConsultantPerformanceProps) {
  if (loading) {
    return (
      <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
        <CardHeader className="pb-2">
          <Skeleton className="h-5 w-48" />
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full rounded-lg" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!data || data.length === 0) return null;

  // Sort by deal count descending
  const sorted = [...data].sort((a, b) => b.dealCount - a.dealCount);

  return (
    <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-semibold">عملکرد مشاوران</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/30">
                <th className="text-right py-2 px-3 font-medium text-muted-foreground text-xs">مشاور</th>
                <th className="text-center py-2 px-3 font-medium text-muted-foreground text-xs">لید</th>
                <th className="text-center py-2 px-3 font-medium text-muted-foreground text-xs">معامله</th>
                <th className="text-center py-2 px-3 font-medium text-muted-foreground text-xs">موفق</th>
                <th className="text-center py-2 px-3 font-medium text-muted-foreground text-xs">نرخ موفقیت</th>
                <th className="text-left py-2 px-3 font-medium text-muted-foreground text-xs">درآمد</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((consultant, index) => {
                const badge = getWinRateBadge(consultant.winRate);
                return (
                  <motion.tr
                    key={consultant.userId}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.2, delay: index * 0.05 }}
                    className="border-b border-border/10 hover:bg-muted/30 transition-colors"
                  >
                    <td className="py-2.5 px-3 font-medium">{consultant.userName}</td>
                    <td className="py-2.5 px-3 text-center text-muted-foreground">
                      {toPersianDigits(consultant.leadCount)}
                    </td>
                    <td className="py-2.5 px-3 text-center text-muted-foreground">
                      {toPersianDigits(consultant.dealCount)}
                    </td>
                    <td className="py-2.5 px-3 text-center text-muted-foreground">
                      {toPersianDigits(consultant.wonDeals)}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <Badge variant={badge.variant} className={`text-[10px] ${badge.className}`}>
                        {toPersianDigits(consultant.winRate)}٪
                      </Badge>
                    </td>
                    <td className="py-2.5 px-3 text-left font-medium" dir="ltr">
                      {formatMoneyShort(Number(consultant.totalDealValue))}
                    </td>
                  </motion.tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
