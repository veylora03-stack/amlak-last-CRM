'use client';

// DealStageHistory — Timeline of stage changes for a deal

import { formatMoneyShort, toPersianDigits, formatDateShort } from '@/lib/utils-crm';
import { DealStageBadge } from './DealStageBadge';
import type { DealStage, DealStageHistory } from '@/types/crm-v11';
import { DEAL_STAGE_CONFIG } from '../types/deal-ui';
import { ArrowLeft, Clock, User } from 'lucide-react';

interface DealStageHistoryProps {
  history: DealStageHistory[];
  loading?: boolean;
}

export function DealStageHistory({ history, loading }: DealStageHistoryProps) {
  if (loading) {
    return (
      <div className="space-y-3" dir="rtl">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex gap-3 animate-pulse">
            <div className="w-2 h-2 rounded-full bg-muted mt-2" />
            <div className="flex-1 h-12 rounded-lg bg-muted/30" />
          </div>
        ))}
      </div>
    );
  }

  if (history.length === 0) {
    return (
      <div className="text-center py-8" dir="rtl">
        <p className="text-sm text-muted-foreground">تاریخچه‌ای وجود ندارد</p>
      </div>
    );
  }

  return (
    <div className="space-y-0" dir="rtl">
      {history.map((entry, index) => (
        <div key={entry.id} className="flex gap-3 relative">
          {/* Timeline line */}
          <div className="flex flex-col items-center shrink-0">
            <div className={`w-3 h-3 rounded-full border-2 mt-1.5 ${
              index === 0
                ? 'border-crm-primary bg-crm-primary/30'
                : 'border-border bg-background'
            }`} />
            {index < history.length - 1 && (
              <div className="w-0.5 flex-1 bg-border/50 min-h-[24px]" />
            )}
          </div>

          {/* Entry content */}
          <div className={`flex-1 pb-4 ${index === 0 ? '' : ''}`}>
            <div className="flex rounded-lg border border-border/30 p-3 bg-muted/10 space-y-2">
              {/* Stage transition */}
              <div className="flex items-center gap-2 flex-wrap">
                {entry.fromStage ? (
                  <>
                    <DealStageBadge stage={entry.fromStage as DealStage} size="sm" />
                    <ArrowLeft className="w-3 h-3 text-muted-foreground" />
                  </>
                ) : (
                  <span className="text-[10px] text-muted-foreground">ایجاد در</span>
                )}
                <DealStageBadge stage={entry.toStage as DealStage} size="sm" />
              </div>

              {/* Meta */}
              <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
                <div className="flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  <span>{formatDateShort(entry.createdAt)}</span>
                </div>
              </div>

              {/* Note */}
              {entry.note && (
                <p className="text-xs text-muted-foreground/80 border-r-2 border-crm-primary/30 pr-2">
                  {entry.note}
                </p>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
