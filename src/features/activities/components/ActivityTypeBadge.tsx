'use client';

import { Badge } from '@/components/ui/badge';
import { ACTIVITY_TYPE_MAP } from '@/lib/utils-crm';
import type { ActivityType } from '@/types/crm-v11';
import { ACTIVITY_TYPE_CONFIG } from '../types/activity-ui';

interface ActivityTypeBadgeProps {
  type: ActivityType;
  className?: string;
}

const typeColorMap: Record<ActivityType, string> = {
  CALL: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
  SMS: 'bg-pink-500/15 text-pink-400 border-pink-500/30',
  EMAIL: 'bg-violet-500/15 text-violet-400 border-violet-500/30',
  VISIT: 'bg-teal-500/15 text-teal-400 border-teal-500/30',
  MEETING: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  NOTE: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  FOLLOWUP: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
  TASK_COMPLETED: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30',
  DEAL_UPDATED: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30',
  LEAD_UPDATED: 'bg-purple-500/15 text-purple-400 border-purple-500/30',
  OTHER: 'bg-gray-500/15 text-gray-400 border-gray-500/30',
};

export function ActivityTypeBadge({ type, className = '' }: ActivityTypeBadgeProps) {
  const config = ACTIVITY_TYPE_CONFIG[type];
  const colorClass = typeColorMap[type] || 'bg-gray-500/15 text-gray-400 border-gray-500/30';

  return (
    <Badge
      variant="outline"
      className={`text-[10px] px-2 py-0.5 rounded-md border ${colorClass} ${className}`}
    >
      {ACTIVITY_TYPE_MAP[type] || config?.label || type}
    </Badge>
  );
}
