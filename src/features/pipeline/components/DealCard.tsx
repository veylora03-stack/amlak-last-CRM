'use client';

// DealCard — A single deal card within a pipeline column
// Displays: title, customer, property, value, probability, assigned user, stage badge
// Memoized to prevent unnecessary re-renders when pipeline data changes

import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, User, Building2, Home } from 'lucide-react';
import { StageBadge } from './StageBadge';
import { formatMoneyShort, toPersianDigits, formatDateShort } from '@/lib/utils-crm';
import type { PipelineDeal, PipelineStage } from '../types/pipeline-ui';
import { PIPELINE_STAGE_CONFIG } from '../types/pipeline-ui';

interface DealCardProps {
  deal: PipelineDeal;
  isDragDisabled?: boolean;
  onClick?: (deal: PipelineDeal) => void;
}

export const DealCard = React.memo(function DealCard({ deal, isDragDisabled = false, onClick }: DealCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: deal.id,
    data: {
      type: 'deal',
      deal,
    },
    disabled: isDragDisabled,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const stageConfig = PIPELINE_STAGE_CONFIG[deal.stage as PipelineStage];

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`
        group relative rounded-lg border border-border/60 bg-card p-3
        cursor-pointer select-none
        transition-all duration-200
        hover:border-border hover:shadow-md
        ${isDragging ? 'opacity-50 shadow-lg z-50 rotate-2 scale-105' : 'opacity-100'}
        ${isDragDisabled ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'}
      `}
      onClick={() => onClick?.(deal)}
      {...attributes}
      {...listeners}
    >
      {/* Drag handle indicator */}
      {!isDragDisabled && (
        <div className="absolute top-2 left-2 opacity-0 group-hover:opacity-40 transition-opacity">
          <GripVertical className="w-3 h-3" />
        </div>
      )}

      {/* Deal Title */}
      <div className="flex items-start gap-2 mb-2">
        <h4 className="text-sm font-semibold crm-text-primary leading-tight flex-1 line-clamp-2" dir="rtl">
          {deal.title}
        </h4>
      </div>

      {/* Customer / Lead name */}
      {(deal.customer || deal.lead) && (
        <div className="flex items-center gap-1.5 mb-1.5" dir="rtl">
          <User className="w-3 h-3 text-muted-foreground/60 shrink-0" />
          <span className="text-xs text-muted-foreground truncate">
            {deal.customer?.fullName || deal.lead?.fullName || '—'}
          </span>
        </div>
      )}

      {/* Property name */}
      {deal.property && (
        <div className="flex items-center gap-1.5 mb-1.5" dir="rtl">
          <Building2 className="w-3 h-3 text-muted-foreground/60 shrink-0" />
          <span className="text-xs text-muted-foreground truncate">
            {deal.property.title}
          </span>
        </div>
      )}

      {/* Value & Probability */}
      <div className="flex items-center justify-between mt-2 pt-2 border-t border-border/30" dir="rtl">
        <span className="text-xs font-bold crm-text-primary">
          {formatMoneyShort(deal.value)}
        </span>
        <span className="text-[10px] text-muted-foreground">
          {toPersianDigits(deal.probability)}٪
        </span>
      </div>

      {/* Assigned User + Stage badge */}
      <div className="flex items-center justify-between mt-2" dir="rtl">
        {deal.assignedUser ? (
          <div className="flex items-center gap-1">
            <div className="w-5 h-5 rounded-full bg-crm-primary/20 flex items-center justify-center text-[9px] font-bold text-crm-primary shrink-0">
              {deal.assignedUser.name.charAt(0)}
            </div>
            <span className="text-[10px] text-muted-foreground truncate max-w-[60px]">
              {deal.assignedUser.name}
            </span>
          </div>
        ) : (
          <span className="text-[10px] text-muted-foreground/50">بدون مشاور</span>
        )}
        <StageBadge stage={deal.stage as PipelineStage} size="sm" />
      </div>

      {/* Color indicator bar */}
      <div
        className="absolute bottom-0 right-0 left-0 h-[2px] rounded-b-lg"
        style={{ backgroundColor: stageConfig?.color || 'transparent' }}
      />
    </div>
  );
});
