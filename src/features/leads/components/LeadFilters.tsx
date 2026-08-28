// ==================== LeadFilters ====================
// Filter bar for the Lead list page
// Filters: Status, Source, Assigned User, Score Range, Date Range, Search

'use client';

import React from 'react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Search, Filter, X } from 'lucide-react';
import { LEAD_STATUS_MAP, LEAD_SOURCE_MAP } from '@/lib/utils-crm';
import type { LeadStatus, LeadSource } from '@/types/crm-v11';
import type { LeadFiltersState } from '../types/lead-ui';

interface LeadFiltersProps {
  filters: LeadFiltersState;
  onFiltersChange: (filters: LeadFiltersState) => void;
  users: { id: string; name: string }[];
  regions: { id: string; name: string }[];
}

// Status options for select
const STATUS_OPTIONS: { value: LeadStatus; label: string }[] = [
  { value: 'NEW', label: LEAD_STATUS_MAP['NEW'] },
  { value: 'CONTACTED', label: LEAD_STATUS_MAP['CONTACTED'] },
  { value: 'QUALIFIED', label: LEAD_STATUS_MAP['QUALIFIED'] },
  { value: 'VISIT_SCHEDULED', label: LEAD_STATUS_MAP['VISIT_SCHEDULED'] },
  { value: 'NEGOTIATION', label: LEAD_STATUS_MAP['NEGOTIATION'] },
  { value: 'WON', label: LEAD_STATUS_MAP['WON'] },
  { value: 'LOST', label: LEAD_STATUS_MAP['LOST'] },
  { value: 'ARCHIVED', label: LEAD_STATUS_MAP['ARCHIVED'] },
];

// Source options for select
const SOURCE_OPTIONS: { value: LeadSource; label: string }[] = [
  { value: 'WEBSITE', label: LEAD_SOURCE_MAP['WEBSITE'] },
  { value: 'REFERRAL', label: LEAD_SOURCE_MAP['REFERRAL'] },
  { value: 'DIVAR', label: LEAD_SOURCE_MAP['DIVAR'] },
  { value: 'SOCIAL_MEDIA', label: LEAD_SOURCE_MAP['SOCIAL_MEDIA'] },
  { value: 'DIRECT_CALL', label: LEAD_SOURCE_MAP['DIRECT_CALL'] },
  { value: 'IN_PERSON', label: LEAD_SOURCE_MAP['IN_PERSON'] },
  { value: 'COLD_CALL', label: LEAD_SOURCE_MAP['COLD_CALL'] },
  { value: 'EMAIL', label: LEAD_SOURCE_MAP['EMAIL'] },
  { value: 'ADVERTISEMENT', label: LEAD_SOURCE_MAP['ADVERTISEMENT'] },
  { value: 'OTHER', label: LEAD_SOURCE_MAP['OTHER'] },
];

export function LeadFilters({ filters, onFiltersChange, users, regions }: LeadFiltersProps) {
  const update = (key: keyof LeadFiltersState, value: LeadFiltersState[keyof LeadFiltersState]) => {
    onFiltersChange({ ...filters, [key]: value });
  };

  const hasActiveFilters = filters.status || filters.source || filters.assignedUserId || filters.regionId ||
    filters.minScore !== '' || filters.maxScore !== '' || filters.search;

  const clearFilters = () => {
    onFiltersChange({
      status: '',
      source: '',
      assignedUserId: '',
      regionId: '',
      minScore: '',
      maxScore: '',
      search: '',
      searchBy: 'all',
    });
  };

  return (
    <div className="crm-card crm-card-accent p-4 space-y-4" dir="rtl">
      {/* Search row */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex-1 min-w-[200px] max-w-md relative">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="جستجو با نام، کد یا شماره تماس..."
            value={filters.search}
            onChange={(e) => update('search', e.target.value)}
            className="pr-9 bg-crm-surface border-crm-border"
          />
        </div>
        <Select value={filters.searchBy} onValueChange={(v) => update('searchBy', v as LeadFiltersState['searchBy'])}>
          <SelectTrigger className="w-[130px] bg-crm-surface border-crm-border text-sm">
            <SelectValue placeholder="جستجو در" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">همه</SelectItem>
            <SelectItem value="name">نام</SelectItem>
            <SelectItem value="phone">شماره تماس</SelectItem>
            <SelectItem value="code">کد</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Filter row */}
      <div className="flex items-center gap-3 flex-wrap">
        <Filter className="w-4 h-4 text-muted-foreground flex-shrink-0" />

        {/* Status filter */}
        <Select value={filters.status || '_all'} onValueChange={(v) => update('status', (v === '_all' ? '' : v) as LeadStatus | '')}>
          <SelectTrigger className="w-[150px] bg-crm-surface border-crm-border text-sm">
            <SelectValue placeholder="وضعیت" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="_all">همه وضعیت‌ها</SelectItem>
            {STATUS_OPTIONS.map(opt => (
              <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Source filter */}
        <Select value={filters.source || '_all'} onValueChange={(v) => update('source', (v === '_all' ? '' : v) as LeadSource | '')}>
          <SelectTrigger className="w-[140px] bg-crm-surface border-crm-border text-sm">
            <SelectValue placeholder="منبع" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="_all">همه منابع</SelectItem>
            {SOURCE_OPTIONS.map(opt => (
              <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Assigned user filter */}
        {users.length > 0 && (
          <Select value={filters.assignedUserId || '_all'} onValueChange={(v) => update('assignedUserId', v === '_all' ? '' : v)}>
            <SelectTrigger className="w-[150px] bg-crm-surface border-crm-border text-sm">
              <SelectValue placeholder="مشاور" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="_all">همه مشاوران</SelectItem>
              {users.map(u => (
                <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {/* Score range */}
        <div className="flex items-center gap-1">
          <Input
            type="number"
            placeholder="امتیاز از"
            value={filters.minScore}
            onChange={(e) => update('minScore', e.target.value === '' ? '' : Number(e.target.value))}
            className="w-[80px] bg-crm-surface border-crm-border text-sm"
            min={0}
            max={100}
          />
          <span className="text-muted-foreground text-xs">تا</span>
          <Input
            type="number"
            placeholder="امتیاز تا"
            value={filters.maxScore}
            onChange={(e) => update('maxScore', e.target.value === '' ? '' : Number(e.target.value))}
            className="w-[80px] bg-crm-surface border-crm-border text-sm"
            min={0}
            max={100}
          />
        </div>

        {/* Clear filters */}
        {hasActiveFilters && (
          <Button variant="ghost" size="sm" onClick={clearFilters} className="gap-1 text-xs text-crm-danger hover:bg-crm-danger/10">
            <X className="w-3 h-3" />
            پاک کردن فیلترها
          </Button>
        )}
      </div>
    </div>
  );
}
