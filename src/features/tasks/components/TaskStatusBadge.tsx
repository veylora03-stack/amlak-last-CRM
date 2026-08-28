'use client';

import { Badge } from '@/components/ui/badge';
import type { TaskStatus } from '@/types/crm-v11';
import { TASK_STATUS_MAP } from '@/lib/utils-crm';
import { TASK_STATUS_CONFIG } from '../types/task-ui';

interface TaskStatusBadgeProps {
  status: TaskStatus;
  className?: string;
}

export function TaskStatusBadge({ status, className = '' }: TaskStatusBadgeProps) {
  const config = TASK_STATUS_CONFIG[status];
  const bgClass = config?.bgClass || 'bg-gray-500/15 text-gray-400 border-gray-500/30';

  return (
    <Badge
      variant="outline"
      className={`text-[10px] px-2 py-0.5 rounded-md border ${bgClass} ${className}`}
    >
      {TASK_STATUS_MAP[status] || config?.label || status}
    </Badge>
  );
}
