'use client';

// DealStageBadge — Displays a deal stage as a colored badge

import { Badge } from '@/components/ui/badge';
import { getDealStageBadge, DEAL_STAGE_MAP } from '@/lib/utils-crm';
import type { DealStage } from '@/types/crm-v11';
import { DEAL_STAGE_CONFIG } from '../types/deal-ui';

interface DealStageBadgeProps {
  stage: DealStage;
  size?: 'sm' | 'default';
}

export function DealStageBadge({ stage, size = 'default' }: DealStageBadgeProps) {
  const config = DEAL_STAGE_CONFIG[stage];
  const label = config?.label || DEAL_STAGE_MAP[stage] || stage;
  const badgeClass = getDealStageBadge(stage);

  return (
    <Badge className={`${badgeClass} ${size === 'sm' ? 'text-[10px] px-1.5 py-0' : 'text-xs'}`}>
      {label}
    </Badge>
  );
}
