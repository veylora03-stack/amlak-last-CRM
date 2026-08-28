// ==================== LeadEmptyState ====================
// Shown when no leads exist or no results match filters

'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { UserPlus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface LeadEmptyStateProps {
  /** Whether this is because of no results (filtered) or truly empty */
  hasFilters?: boolean;
  onCreateClick?: () => void;
  canCreate?: boolean;
}

export function LeadEmptyState({ hasFilters = false, onCreateClick, canCreate = false }: LeadEmptyStateProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="flex flex-col items-center justify-center min-h-[350px] p-12"
      dir="rtl"
    >
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="w-20 h-20 rounded-2xl bg-crm-primary/10 flex items-center justify-center">
          {hasFilters ? (
            <Search className="w-10 h-10 text-crm-primary/60" />
          ) : (
            <UserPlus className="w-10 h-10 text-crm-primary/60" />
          )}
        </div>
        <h3 className="text-lg font-semibold crm-text-primary">
          {hasFilters ? 'لیدی یافت نشد' : 'هنوز لیدی ثبت نشده است'}
        </h3>
        <p className="text-sm text-muted-foreground max-w-sm">
          {hasFilters
            ? 'با تغییر فیلترها یا عبارت جستجو، ممکن است نتیجه‌ای پیدا کنید.'
            : 'اولین لید را ثبت کنید تا فرآیند فروش خود را آغاز نمایید.'}
        </p>
        {canCreate && onCreateClick && (
          <Button
            onClick={onCreateClick}
            className="crm-btn-primary mt-2 gap-2"
          >
            <UserPlus className="w-4 h-4" />
            ایجاد لید
          </Button>
        )}
      </div>
    </motion.div>
  );
}
