'use client';

import { Badge } from '@/components/ui/badge';
import type { TaskPriority } from '@/types/crm-v11';
import { TASK_PRIORITY_MAP } from '@/lib/utils-crm';
import { TASK_PRIORITY_CONFIG } from '../types/task-ui';

interface TaskPriorityBadgeProps {
  priority: TaskPriority;
  className?: string;
}

export function TaskPriorityBadge({ priority, className = '' }: TaskPriorityBadgeProps) {
  const config = TASK_PRIORITY_CONFIG[priority];
  const bgClass = config?.bgClass || 'bg-gray-500/15 text-gray-400 border-gray-500/30';

  return (
    <Badge
      variant="outline"
      className={`text-[10px] px-2 py-0.5 rounded-md border ${bgClass} ${className}`}
    >
      {TASK_PRIORITY_MAP[priority] || config?.label || priority}
    </Badge>
  );
}
