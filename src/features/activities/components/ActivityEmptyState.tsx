'use client';

import { Activity } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { usePermissions } from '@/hooks/use-permissions';

interface ActivityEmptyStateProps {
  onCreateClick?: () => void;
  filterActive?: boolean;
}

export function ActivityEmptyState({ onCreateClick, filterActive = false }: ActivityEmptyStateProps) {
  const { canCreateActivity } = usePermissions();

  return (
    <div className="flex flex-col items-center justify-center min-h-[300px] p-8" dir="rtl">
      <div className="w-16 h-16 rounded-2xl bg-crm-primary/10 flex items-center justify-center mb-4">
        <Activity className="w-8 h-8 text-crm-primary/40" />
      </div>
      <h3 className="text-base font-semibold crm-text-primary mb-1">
        {filterActive ? 'فعالیتی یافت نشد' : 'هنوز فعالیتی ثبت نشده'}
      </h3>
      <p className="text-sm text-muted-foreground text-center max-w-sm mb-4">
        {filterActive
          ? 'فیلترهای خود را تغییر دهید یا فیلترها را پاک کنید.'
          : 'با ثبت اولین فعالیت، تاریخچه تعاملات خود را شروع کنید.'}
      </p>
      {!filterActive && canCreateActivity() && onCreateClick && (
        <Button size="sm" onClick={onCreateClick} className="rounded-lg gap-2">
          <Activity className="w-4 h-4" />
          ثبت فعالیت
        </Button>
      )}
    </div>
  );
}
