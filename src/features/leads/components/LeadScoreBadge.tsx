// ==================== LeadScoreBadge ====================
// Displays lead score as a colored badge with Persian label

'use client';

import { Badge } from '@/components/ui/badge';
import { getLeadScoreBadge, toPersianDigits } from '@/lib/utils-crm';
import { getScoreRangeLabel } from '../types/lead-ui';

interface LeadScoreBadgeProps {
  score: number;
  showLabel?: boolean;
  className?: string;
}

export function LeadScoreBadge({ score, showLabel = true, className }: LeadScoreBadgeProps) {
  const colorClass = getLeadScoreBadge(score);
  const rangeLabel = getScoreRangeLabel(score);

  return (
    <Badge className={`${colorClass} ${className || ''}`}>
      {toPersianDigits(score)}
      {showLabel && <span className="mr-1 text-[10px] opacity-70">({rangeLabel})</span>}
    </Badge>
  );
}
