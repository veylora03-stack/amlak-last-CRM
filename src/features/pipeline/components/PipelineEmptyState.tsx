'use client';

// PipelineEmptyState — Shown when there are no deals in the pipeline

import { Kanban } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';

interface PipelineEmptyStateProps {
  canCreateDeal?: boolean;
  onCreateDeal?: () => void;
}

export function PipelineEmptyState({ canCreateDeal, onCreateDeal }: PipelineEmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[400px] p-12" dir="rtl">
      <div className="flex flex-col items-center gap-4">
        <div className="w-16 h-16 rounded-2xl bg-crm-primary/10 flex items-center justify-center">
          <Kanban className="w-8 h-8 text-crm-primary" />
        </div>
        <h2 className="text-xl font-bold crm-text-primary">پایپلاین فروش</h2>
        <p className="text-sm text-muted-foreground text-center max-w-sm">
          هنوز معامله‌ای در پایپلاین وجود ندارد. معاملات جدید از بخش لیدها یا قراردادها ایجاد کنید.
        </p>
        {canCreateDeal && onCreateDeal && (
          <Button
            onClick={onCreateDeal}
            className="crm-btn-primary rounded-lg mt-2"
          >
            <Plus className="w-4 h-4 ms-1" />
            ایجاد معامله جدید
          </Button>
        )}
      </div>
    </div>
  );
}
