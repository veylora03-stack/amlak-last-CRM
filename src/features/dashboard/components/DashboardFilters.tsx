'use client';

// Dashboard Filters Component
// Date range selector with preset periods and custom range
// Uses native HTML date inputs (no @/components/ui/calendar dependency)

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Input } from '@/components/ui/input';
import { CalendarDays, ChevronDown } from 'lucide-react';
import { toPersianDigits } from '@/lib/utils-crm';
import type { DashboardFilter, DashboardPeriod } from '../types/dashboard-ui';
import { PERIOD_OPTIONS } from '../types/dashboard-ui';

interface DashboardFiltersProps {
  filter: DashboardFilter;
  onFilterChange: (filter: DashboardFilter) => void;
  loading: boolean;
}

// ── Date format helper ──
function formatDateShort(dateStr: string): string {
  const date = new Date(dateStr);
  return toPersianDigits(
    `${date.getFullYear()}/${String(date.getMonth() + 1).padStart(2, '0')}/${String(date.getDate()).padStart(2, '0')}`
  );
}

// ── Dashboard Filters ──
export function DashboardFilters({ filter, onFilterChange, loading }: DashboardFiltersProps) {
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [calendarOpen, setCalendarOpen] = useState(false);

  function handlePeriodClick(period: DashboardPeriod) {
    if (period === 'custom') {
      setCalendarOpen(true);
      return;
    }
    onFilterChange({ period });
  }

  function handleCustomRangeApply() {
    if (customFrom && customTo) {
      const from = new Date(customFrom);
      const to = new Date(customTo);
      to.setHours(23, 59, 59, 999);
      onFilterChange({
        period: 'custom',
        from: from.toISOString(),
        to: to.toISOString(),
      });
      setCalendarOpen(false);
    }
  }

  return (
    <div className="flex items-center gap-2 flex-wrap">
      {/* Period buttons */}
      {PERIOD_OPTIONS.map((option) => {
        if (option.value === 'custom') {
          return (
            <Popover key={option.value} open={calendarOpen} onOpenChange={setCalendarOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant={filter.period === 'custom' ? 'default' : 'outline'}
                  size="sm"
                  className="h-8 text-xs gap-1"
                  disabled={loading}
                >
                  <CalendarDays className="w-3.5 h-3.5" />
                  {filter.period === 'custom' && filter.from && filter.to
                    ? `${formatDateShort(filter.from)} — ${formatDateShort(filter.to)}`
                    : option.label
                  }
                  <ChevronDown className="w-3 h-3" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-4" align="start">
                <div className="space-y-3">
                  <div className="text-sm font-medium">انتخاب بازه زمانی</div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">از</div>
                      <Input
                        type="date"
                        value={customFrom}
                        onChange={(e) => setCustomFrom(e.target.value)}
                        className="h-8 text-xs"
                      />
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">تا</div>
                      <Input
                        type="date"
                        value={customTo}
                        onChange={(e) => setCustomTo(e.target.value)}
                        className="h-8 text-xs"
                      />
                    </div>
                  </div>
                  <Button
                    size="sm"
                    className="w-full"
                    disabled={!customFrom || !customTo}
                    onClick={handleCustomRangeApply}
                  >
                    اعمال
                  </Button>
                </div>
              </PopoverContent>
            </Popover>
          );
        }

        return (
          <Button
            key={option.value}
            variant={filter.period === option.value ? 'default' : 'outline'}
            size="sm"
            className="h-8 text-xs"
            disabled={loading}
            onClick={() => handlePeriodClick(option.value)}
          >
            {option.label}
          </Button>
        );
      })}
    </div>
  );
}
