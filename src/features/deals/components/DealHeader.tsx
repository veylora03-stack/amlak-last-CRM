'use client';

// DealHeader — Header bar for Deal Detail page

import { Button } from '@/components/ui/button';
import { DealStageBadge } from './DealStageBadge';
import { formatMoneyShort, toPersianDigits, formatDateShort } from '@/lib/utils-crm';
import { ArrowRight, Edit2, Trash2, User, Building2, Home, Calendar } from 'lucide-react';
import type { Deal, DealStage } from '@/types/crm-v11';
import { DEAL_STAGE_CONFIG, DEAL_STAGE_TRANSITIONS } from '../types/deal-ui';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

interface DealHeaderProps {
  deal: Deal;
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onStageChange: (stage: DealStage) => void;
  canEdit: boolean;
  canDelete: boolean;
  canChangeStage: boolean;
}

export function DealHeader({
  deal,
  onBack,
  onEdit,
  onDelete,
  onStageChange,
  canEdit,
  canDelete,
  canChangeStage,
}: DealHeaderProps) {
  const allowedTransitions = DEAL_STAGE_TRANSITIONS[deal.stage] || [];

  return (
    <div className="space-y-4" dir="rtl">
      {/* Back + Actions row */}
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" onClick={onBack} className="text-sm gap-1">
          <ArrowRight className="w-4 h-4" />
          بازگشت
        </Button>

        <div className="flex items-center gap-2">
          {canChangeStage && allowedTransitions.length > 0 && (
            <Select onValueChange={(v) => onStageChange(v as DealStage)}>
              <SelectTrigger className="w-[140px] crm-input text-xs h-8">
                <SelectValue placeholder="تغییر مرحله" />
              </SelectTrigger>
              <SelectContent>
                {allowedTransitions.map((stage) => (
                  <SelectItem key={stage} value={stage}>
                    {DEAL_STAGE_CONFIG[stage].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {canEdit && (
            <Button variant="outline" size="sm" onClick={onEdit} className="gap-1 text-xs h-8">
              <Edit2 className="w-3 h-3" />
              ویرایش
            </Button>
          )}
          {canDelete && (
            <Button variant="outline" size="sm" onClick={onDelete} className="gap-1 text-xs h-8 text-red-400 hover:text-red-500 border-red-400/30">
              <Trash2 className="w-3 h-3" />
              حذف
            </Button>
          )}
        </div>
      </div>

      {/* Deal Info Card */}
      <div className="rounded-xl border border-border/40 bg-card p-4 space-y-3">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-lg font-bold crm-text-primary">{deal.title}</h1>
            <p className="text-xs text-muted-foreground">{deal.code}</p>
          </div>
          <DealStageBadge stage={deal.stage} />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-border/30">
          {/* Value */}
          <div>
            <p className="text-[10px] text-muted-foreground mb-0.5">ارزش</p>
            <p className="text-sm font-bold crm-text-primary">{formatMoneyShort(deal.value)}</p>
          </div>

          {/* Probability */}
          <div>
            <p className="text-[10px] text-muted-foreground mb-0.5">احتمال</p>
            <p className="text-sm font-bold crm-text-primary">{toPersianDigits(deal.probability)}٪</p>
          </div>

          {/* Assigned User */}
          <div>
            <p className="text-[10px] text-muted-foreground mb-0.5">مشاور</p>
            <p className="text-sm crm-text-primary">{deal.assignedUser?.name || '—'}</p>
          </div>

          {/* Expected Close Date */}
          <div>
            <p className="text-[10px] text-muted-foreground mb-0.5">تاریخ مورد انتظار</p>
            <p className="text-sm crm-text-primary">{deal.expectedCloseDate ? formatDateShort(deal.expectedCloseDate) : '—'}</p>
          </div>
        </div>

        {/* Relations */}
        <div className="flex flex-wrap gap-3 pt-2 border-t border-border/30">
          {deal.customer && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <User className="w-3 h-3" />
              <span>{deal.customer.fullName}</span>
            </div>
          )}
          {deal.lead && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <User className="w-3 h-3" />
              <span>لید: {deal.lead.fullName}</span>
            </div>
          )}
          {deal.property && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Building2 className="w-3 h-3" />
              <span>{deal.property.title || deal.property.code}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
