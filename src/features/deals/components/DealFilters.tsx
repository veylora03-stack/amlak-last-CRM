'use client';

// DealFilters — Filter bar for the deals list

import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search, X } from 'lucide-react';
import type { DealStage } from '@/types/crm-v11';
import type { DealFiltersState } from '../types/deal-ui';
import { DEAL_STAGE_CONFIG, ALL_DEAL_STAGES } from '../types/deal-ui';

interface DealFiltersProps {
  filters: DealFiltersState;
  onFiltersChange: (filters: DealFiltersState) => void;
  users: { id: string; name: string }[];
}

export function DealFilters({ filters, onFiltersChange, users }: DealFiltersProps) {
  const hasActiveFilters = filters.stage !== '' || filters.assignedUserId !== '' || filters.search !== '';

  const clearFilters = () => {
    onFiltersChange({ stage: '', assignedUserId: '', search: '' });
  };

  return (
    <div className="flex flex-wrap items-center gap-2 mb-4" dir="rtl">
      {/* Search */}
      <div className="relative flex-1 min-w-[200px] max-w-[300px]">
        <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          value={filters.search}
          onChange={(e) => onFiltersChange({ ...filters, search: e.target.value })}
          placeholder="جستجوی نام یا کد معامله..."
          className="crm-input pr-9 text-sm"
          dir="rtl"
        />
      </div>

      {/* Stage Filter */}
      <Select
        value={filters.stage || '_all'}
        onValueChange={(v) => onFiltersChange({ ...filters, stage: (v === '_all' ? '' : v) as DealStage | '' })}
      >
        <SelectTrigger className="w-[160px] crm-input text-sm">
          <SelectValue placeholder="مرحله" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="_all">همه مراحل</SelectItem>
          {ALL_DEAL_STAGES.map((stage) => (
            <SelectItem key={stage} value={stage}>
              {DEAL_STAGE_CONFIG[stage].label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {/* Assigned User Filter */}
      <Select
        value={filters.assignedUserId || '_all'}
        onValueChange={(v) => onFiltersChange({ ...filters, assignedUserId: v === '_all' ? '' : v })}
      >
        <SelectTrigger className="w-[160px] crm-input text-sm">
          <SelectValue placeholder="مشاور" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="_all">همه مشاوران</SelectItem>
          {users.map((user) => (
            <SelectItem key={user.id} value={user.id}>
              {user.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {/* Clear */}
      {hasActiveFilters && (
        <Button variant="ghost" size="sm" onClick={clearFilters} className="text-xs text-muted-foreground hover:text-crm-danger">
          <X className="w-3 h-3 ms-1" />
          پاک کردن فیلترها
        </Button>
      )}
    </div>
  );
}
