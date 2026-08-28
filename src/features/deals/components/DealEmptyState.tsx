'use client';

// DealEmptyState — Shown when there are no deals

import { Handshake, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface DealEmptyStateProps {
  hasFilters?: boolean;
  canCreateDeal?: boolean;
  onCreateDeal?: () => void;
}

export function DealEmptyState({ hasFilters, canCreateDeal, onCreateDeal }: DealEmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[400px] p-12" dir="rtl">
      <div className="flex flex-col items-center gap-4">
        <div className="w-16 h-16 rounded-2xl bg-crm-primary/10 flex items-center justify-center">
          <Handshake className="w-8 h-8 text-crm-primary" />
        </div>
        <h2 className="text-xl font-bold crm-text-primary">
          {hasFilters ? 'نتیجه‌ای یافت نشد' : 'هنوز معامله‌ای ثبت نشده'}
        </h2>
        <p className="text-sm text-muted-foreground text-center max-w-sm">
          {hasFilters
            ? 'فیلترهای خود را تغییر دهید یا جستجو را پاک کنید.'
            : 'اولین معامله خود را ایجاد کنید یا از بخش پایپلاین استفاده کنید.'}
        </p>
        {canCreateDeal && onCreateDeal && !hasFilters && (
          <Button onClick={onCreateDeal} className="crm-btn-primary rounded-lg mt-2">
            <Plus className="w-4 h-4 ms-1" />
            ایجاد معامله
          </Button>
        )}
      </div>
    </div>
  );
}
