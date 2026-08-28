'use client';

// StageBadge — Displays a deal stage as a colored badge

import { Badge } from '@/components/ui/badge';
import { getDealStageBadge, DEAL_STAGE_MAP } from '@/lib/utils-crm';
import type { PipelineStage } from '../types/pipeline-ui';
import { PIPELINE_STAGE_CONFIG } from '../types/pipeline-ui';

interface StageBadgeProps {
  stage: PipelineStage;
  size?: 'sm' | 'default';
}

export function StageBadge({ stage, size = 'default' }: StageBadgeProps) {
  const config = PIPELINE_STAGE_CONFIG[stage];
  const label = config?.label || DEAL_STAGE_MAP[stage] || stage;
  const badgeClass = getDealStageBadge(stage);

  return (
    <Badge
      className={`${badgeClass} ${size === 'sm' ? 'text-[10px] px-1.5 py-0' : 'text-xs'}`}
    >
      {label}
    </Badge>
  );
}
