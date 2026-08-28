'use client';

import { CheckSquare, ListFilter } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { TaskStatus, TaskPriority } from '@/types/crm-v11';
import { TASK_STATUS_MAP, TASK_PRIORITY_MAP } from '@/lib/utils-crm';
import { ALL_TASK_STATUSES, ALL_TASK_PRIORITIES } from '../types/task-ui';

interface TaskFiltersProps {
  status: string;
  priority: string;
  assignedUserId: string;
  search: string;
  onStatusChange: (status: string) => void;
  onPriorityChange: (priority: string) => void;
  onAssignedUserIdChange: (userId: string) => void;
  onSearchChange: (search: string) => void;
  onReset: () => void;
  users: { id: string; name: string }[];
}

export function TaskFilters({
  status,
  priority,
  assignedUserId,
  search,
  onStatusChange,
  onPriorityChange,
  onAssignedUserIdChange,
  onSearchChange,
  onReset,
  users,
}: TaskFiltersProps) {
  const hasFilters = status || priority || assignedUserId || search;

  return (
    <div className="flex flex-wrap items-center gap-3 p-3 rounded-lg bg-crm-surface border border-crm-border" dir="rtl">
      {/* Search */}
      <div className="relative flex-1 min-w-[200px]">
        <input
          type="text"
          placeholder="جستجو در وظایف..."
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          className="w-full h-9 rounded-lg border border-crm-border bg-background px-3 text-sm pr-3 focus:outline-none focus:ring-1 focus:ring-crm-primary"
        />
      </div>

      {/* Status filter */}
      <select
        value={status}
        onChange={(e) => onStatusChange(e.target.value)}
        className="h-9 rounded-lg border border-crm-border bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-crm-primary"
      >
        <option value="">همه وضعیت‌ها</option>
        {ALL_TASK_STATUSES.map(s => (
          <option key={s} value={s}>{TASK_STATUS_MAP[s]}</option>
        ))}
      </select>

      {/* Priority filter */}
      <select
        value={priority}
        onChange={(e) => onPriorityChange(e.target.value)}
        className="h-9 rounded-lg border border-crm-border bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-crm-primary"
      >
        <option value="">همه اولویت‌ها</option>
        {ALL_TASK_PRIORITIES.map(p => (
          <option key={p} value={p}>{TASK_PRIORITY_MAP[p]}</option>
        ))}
      </select>

      {/* User filter */}
      <select
        value={assignedUserId}
        onChange={(e) => onAssignedUserIdChange(e.target.value)}
        className="h-9 rounded-lg border border-crm-border bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-crm-primary"
      >
        <option value="">همه کاربران</option>
        {users.map(u => (
          <option key={u.id} value={u.id}>{u.name}</option>
        ))}
      </select>

      {/* Reset */}
      {hasFilters && (
        <Button variant="ghost" size="sm" onClick={onReset} className="text-xs text-muted-foreground hover:text-crm-primary">
          پاک کردن فیلترها
        </Button>
      )}
    </div>
  );
}
