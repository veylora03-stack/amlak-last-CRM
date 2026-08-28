'use client';

import { CheckSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { usePermissions } from '@/hooks/use-permissions';

interface TaskEmptyStateProps {
  onCreateClick?: () => void;
  filterActive?: boolean;
}

export function TaskEmptyState({ onCreateClick, filterActive = false }: TaskEmptyStateProps) {
  const { canCreateTask } = usePermissions();

  return (
    <div className="flex flex-col items-center justify-center min-h-[300px] p-8" dir="rtl">
      <div className="w-16 h-16 rounded-2xl bg-crm-primary/10 flex items-center justify-center mb-4">
        <CheckSquare className="w-8 h-8 text-crm-primary/40" />
      </div>
      <h3 className="text-base font-semibold crm-text-primary mb-1">
        {filterActive ? 'وظیفه‌ای یافت نشد' : 'هنوز وظیفه‌ای ثبت نشده'}
      </h3>
      <p className="text-sm text-muted-foreground text-center max-w-sm mb-4">
        {filterActive
          ? 'فیلترهای خود را تغییر دهید یا فیلترها را پاک کنید.'
          : 'با ثبت اولین وظیفه، مدیریت کارهای خود را شروع کنید.'}
      </p>
      {!filterActive && canCreateTask() && onCreateClick && (
        <Button size="sm" onClick={onCreateClick} className="rounded-lg gap-2">
          <CheckSquare className="w-4 h-4" />
          ثبت وظیفه
        </Button>
      )}
    </div>
  );
}
