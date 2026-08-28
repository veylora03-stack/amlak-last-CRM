'use client';

// PipelineColumn — A single column in the Kanban board
// Contains: header with stage info, deal count, total value, and sortable deal cards
// Memoized to prevent re-renders when other columns change

import React, { useMemo } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { DealCard } from './DealCard';
import { StageBadge } from './StageBadge';
import { toPersianDigits, formatMoneyShort } from '@/lib/utils-crm';
import type { PipelineDeal, PipelineStage } from '../types/pipeline-ui';
import { PIPELINE_STAGE_CONFIG } from '../types/pipeline-ui';
import { ScrollArea } from '@/components/ui/scroll-area';

interface PipelineColumnProps {
  stage: PipelineStage;
  deals: PipelineDeal[];
  isDragDisabled?: boolean;
  onDealClick?: (deal: PipelineDeal) => void;
}

export const PipelineColumn = React.memo(function PipelineColumn({ stage, deals, isDragDisabled = false, onDealClick }: PipelineColumnProps) {
  const config = PIPELINE_STAGE_CONFIG[stage];
  const totalValue = useMemo(() => deals.reduce((sum, d) => sum + (d.value || 0), 0), [deals]);
  const dealIds = useMemo(() => deals.map(d => d.id), [deals]);

  const { setNodeRef, isOver } = useDroppable({
    id: stage,
    data: {
      type: 'column',
      stage,
    },
  });

  return (
    <div
      className={`
        flex flex-col min-w-[280px] max-w-[320px] w-[280px] md:w-[300px]
        rounded-xl border border-border/40
        transition-all duration-200
        ${isOver ? 'border-crm-primary/50 bg-crm-primary/5 shadow-lg' : 'bg-muted/20'}
      `}
      dir="rtl"
    >
      {/* Column Header */}
      <div className={`flex items-center justify-between px-3 py-2.5 rounded-t-xl border-b border-border/30 ${config.headerClass}`}>
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-bold">{config.label}</h3>
          <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-background/30 text-[10px] font-bold flex items-center justify-center">
            {toPersianDigits(deals.length)}
          </span>
        </div>
        <span className="text-[10px] font-medium opacity-80">
          {formatMoneyShort(totalValue)}
        </span>
      </div>

      {/* Deal Cards */}
      <div
        ref={setNodeRef}
        className={`
          flex-1 min-h-[100px] p-2 space-y-2
          overflow-y-auto max-h-[calc(100vh-220px)]
          crm-scroll-sidebar
          ${deals.length === 0 ? 'flex items-center justify-center' : ''}
        `}
      >
        <SortableContext items={dealIds} strategy={verticalListSortingStrategy}>
          {deals.map((deal) => (
            <DealCard
              key={deal.id}
              deal={deal}
              isDragDisabled={isDragDisabled}
              onClick={onDealClick}
            />
          ))}
        </SortableContext>

        {deals.length === 0 && (
          <p className="text-xs text-muted-foreground/40 text-center py-4">
            معامله‌ای در این مرحله نیست
          </p>
        )}
      </div>
    </div>
  );
});
