'use client';

import { Activity } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { usePermissions } from '@/hooks/use-permissions';

interface ActivityFiltersProps {
  type: string;
  userId: string;
  search: string;
  startDateFrom: string;
  startDateTo: string;
  onTypeChange: (type: string) => void;
  onUserIdChange: (userId: string) => void;
  onSearchChange: (search: string) => void;
  onStartDateFromChange: (date: string) => void;
  onStartDateToChange: (date: string) => void;
  onReset: () => void;
  users: { id: string; name: string }[];
}

const ACTIVITY_TYPE_OPTIONS = [
  { value: '', label: 'همه انواع' },
  { value: 'CALL', label: 'تماس تلفنی' },
  { value: 'EMAIL', label: 'ایمیل' },
  { value: 'MEETING', label: 'جلسه' },
  { value: 'NOTE', label: 'یادداشت' },
  { value: 'TASK_COMPLETED', label: 'تکمیل وظیفه' },
];

export function ActivityFilters({
  type,
  userId,
  search,
  startDateFrom,
  startDateTo,
  onTypeChange,
  onUserIdChange,
  onSearchChange,
  onStartDateFromChange,
  onStartDateToChange,
  onReset,
  users,
}: ActivityFiltersProps) {
  const hasFilters = type || userId || search || startDateFrom || startDateTo;

  return (
    <div className="flex flex-wrap items-center gap-3 p-3 rounded-lg bg-crm-surface border border-crm-border" dir="rtl">
      {/* Search */}
      <div className="relative flex-1 min-w-[200px]">
        <input
          type="text"
          placeholder="جستجو در فعالیت‌ها..."
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          className="w-full h-9 rounded-lg border border-crm-border bg-background px-3 text-sm pr-3 focus:outline-none focus:ring-1 focus:ring-crm-primary"
        />
      </div>

      {/* Type filter */}
      <select
        value={type}
        onChange={(e) => onTypeChange(e.target.value)}
        className="h-9 rounded-lg border border-crm-border bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-crm-primary"
      >
        {ACTIVITY_TYPE_OPTIONS.map(opt => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>

      {/* User filter */}
      <select
        value={userId}
        onChange={(e) => onUserIdChange(e.target.value)}
        className="h-9 rounded-lg border border-crm-border bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-crm-primary"
      >
        <option value="">همه کاربران</option>
        {users.map(u => (
          <option key={u.id} value={u.id}>{u.name}</option>
        ))}
      </select>

      {/* Date range */}
      <input
        type="date"
        value={startDateFrom}
        onChange={(e) => onStartDateFromChange(e.target.value)}
        className="h-9 rounded-lg border border-crm-border bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-crm-primary"
        placeholder="از تاریخ"
      />
      <input
        type="date"
        value={startDateTo}
        onChange={(e) => onStartDateToChange(e.target.value)}
        className="h-9 rounded-lg border border-crm-border bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-crm-primary"
        placeholder="تا تاریخ"
      />

      {/* Reset */}
      {hasFilters && (
        <Button variant="ghost" size="sm" onClick={onReset} className="text-xs text-muted-foreground hover:text-crm-primary">
          پاک کردن فیلترها
        </Button>
      )}
    </div>
  );
}
