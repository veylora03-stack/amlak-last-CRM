'use client';

// ActivitiesPage — Main Activity Center
// Route: /activities (via crm-app.tsx tab switching)
// Features: Timeline View, Filter, Search, Create Activity

import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Activity as ActivityIcon, Plus, List, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { usePermissions } from '@/hooks/use-permissions';
import { useActivities } from '../hooks/use-activities';
import { ActivityTimeline } from './ActivityTimeline';
import { ActivityCard } from './ActivityCard';
import { ActivityFilters } from './ActivityFilters';
import { ActivityForm } from './ActivityForm';
import { ActivityEmptyState } from './ActivityEmptyState';
import { ActivityTypeBadge } from './ActivityTypeBadge';
import type { Activity as ActivityType, ActivityFormData, ActivityType as ActivityTypeEnum } from '@/types/crm-v11';
import type { ActivityFiltersState } from '../types/activity-ui';

type ViewMode = 'timeline' | 'list';

export function ActivitiesPage() {
  const {
    activities,
    total,
    page,
    pageSize,
    totalPages,
    loading,
    error,
    timeline,
    timelineLoading,
    fetchActivities,
    fetchTimeline,
    createActivity,
    updateActivity,
    deleteActivity,
    setPage,
  } = useActivities();

  const { canCreateActivity, canEditActivity, canDeleteActivity } = usePermissions();

  const [viewMode, setViewMode] = useState<ViewMode>('timeline');
  const [formOpen, setFormOpen] = useState(false);
  const [editActivity, setEditActivity] = useState<ActivityType | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  // Filters
  const [filters, setFilters] = useState<ActivityFiltersState>({
    type: '',
    userId: '',
    search: '',
    startDateFrom: '',
    startDateTo: '',
  });

  // Mock users list (in real app, fetch from API)
  const [users] = useState<{ id: string; name: string }[]>([]);

  // Fetch data on mount and when filters change
  useEffect(() => {
    if (viewMode === 'timeline') {
      fetchTimeline();
    } else {
      fetchActivities({
        page,
        pageSize,
        type: filters.type || undefined,
        userId: filters.userId || undefined,
        search: filters.search || undefined,
        startDateFrom: filters.startDateFrom || undefined,
        startDateTo: filters.startDateTo || undefined,
      });
    }
  }, [viewMode, page, filters, fetchActivities, fetchTimeline]);

  // ── Handle create ──
  const handleCreate = useCallback(async (data: ActivityFormData): Promise<ActivityType | null> => {
    return createActivity(data);
  }, [createActivity]);

  // ── Handle edit ──
  const handleEdit = useCallback((activity: ActivityType) => {
    setEditActivity(activity);
    setFormOpen(true);
  }, []);

  // ── Handle delete ──
  const handleDelete = useCallback(async (id: string) => {
    setDeleteConfirm(id);
  }, []);

  const confirmDelete = useCallback(async () => {
    if (deleteConfirm) {
      await deleteActivity(deleteConfirm);
      setDeleteConfirm(null);
    }
  }, [deleteConfirm, deleteActivity]);

  // ── Reset filters ──
  const resetFilters = useCallback(() => {
    setFilters({ type: '', userId: '', search: '', startDateFrom: '', startDateTo: '' });
  }, []);

  const hasFilters = filters.type || filters.userId || filters.search || filters.startDateFrom || filters.startDateTo;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-4"
      dir="rtl"
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-crm-primary/10 flex items-center justify-center">
            <ActivityIcon className="w-5 h-5 text-crm-primary" />
          </div>
          <div>
            <h1 className="text-lg font-bold crm-text-primary">فعالیت‌ها</h1>
            <p className="text-xs text-muted-foreground">
              {total > 0 ? `${toPersianDigits(total)} فعالیت` : 'مدیریت فعالیت‌ها و تعاملات'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* View mode toggle */}
          <div className="flex rounded-lg border border-crm-border overflow-hidden">
            <button
              onClick={() => setViewMode('timeline')}
              className={`px-3 py-1.5 text-xs transition-colors ${viewMode === 'timeline' ? 'bg-crm-primary/10 text-crm-primary' : 'text-muted-foreground hover:text-crm-primary'}`}
            >
              <Clock className="w-3.5 h-3.5 inline-block ml-1" />
              تایم‌لاین
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`px-3 py-1.5 text-xs transition-colors ${viewMode === 'list' ? 'bg-crm-primary/10 text-crm-primary' : 'text-muted-foreground hover:text-crm-primary'}`}
            >
              <List className="w-3.5 h-3.5 inline-block ml-1" />
              لیست
            </button>
          </div>

          {/* Create button */}
          {canCreateActivity() && (
            <Button size="sm" onClick={() => { setEditActivity(null); setFormOpen(true); }} className="rounded-lg gap-1.5">
              <Plus className="w-4 h-4" />
              فعالیت جدید
            </Button>
          )}
        </div>
      </div>

      {/* Filters */}
      <ActivityFilters
        type={filters.type}
        userId={filters.userId}
        search={filters.search}
        startDateFrom={filters.startDateFrom}
        startDateTo={filters.startDateTo}
        onTypeChange={(v) => setFilters(prev => ({ ...prev, type: v as ActivityTypeEnum | '' }))}
        onUserIdChange={(v) => setFilters(prev => ({ ...prev, userId: v }))}
        onSearchChange={(v) => setFilters(prev => ({ ...prev, search: v }))}
        onStartDateFromChange={(v) => setFilters(prev => ({ ...prev, startDateFrom: v }))}
        onStartDateToChange={(v) => setFilters(prev => ({ ...prev, startDateTo: v }))}
        onReset={resetFilters}
        users={users}
      />

      {/* Content */}
      {loading || timelineLoading ? (
        <div className="flex items-center justify-center py-12">
          <div className="w-8 h-8 border-2 border-crm-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : error ? (
        <div className="p-6 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-center text-sm" dir="rtl">
          {error}
        </div>
      ) : viewMode === 'timeline' ? (
        timeline.length > 0 ? (
          <ActivityTimeline
            timeline={timeline}
            onEdit={canEditActivity() ? handleEdit : undefined}
            onDelete={canDeleteActivity() ? handleDelete : undefined}
          />
        ) : (
          <ActivityEmptyState onCreateClick={() => { setEditActivity(null); setFormOpen(true); }} filterActive={!!hasFilters} />
        )
      ) : (
        // List view
        activities.length > 0 ? (
          <div className="space-y-2">
            {activities.map(activity => (
              <ActivityCard
                key={activity.id}
                activity={activity}
                onEdit={canEditActivity() ? handleEdit : undefined}
                onDelete={canDeleteActivity() ? handleDelete : undefined}
              />
            ))}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 pt-4">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(page - 1)}
                  disabled={page <= 1}
                  className="rounded-lg text-xs"
                >
                  قبلی
                </Button>
                <span className="text-xs text-muted-foreground">
                  صفحه {toPersianDigits(page)} از {toPersianDigits(totalPages)}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(page + 1)}
                  disabled={page >= totalPages}
                  className="rounded-lg text-xs"
                >
                  بعدی
                </Button>
              </div>
            )}
          </div>
        ) : (
          <ActivityEmptyState onCreateClick={() => { setEditActivity(null); setFormOpen(true); }} filterActive={!!hasFilters} />
        )
      )}

      {/* Activity Form */}
      <ActivityForm
        mode={editActivity ? 'edit' : 'create'}
        activity={editActivity}
        open={formOpen}
        onOpenChange={setFormOpen}
        onSubmit={handleCreate}
      />

      {/* Delete Confirmation */}
      {deleteConfirm && (
        <div role="alertdialog" aria-modal="true" aria-label="حذف فعالیت" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setDeleteConfirm(null)}>
          <div className="bg-card rounded-xl p-6 max-w-sm w-full border border-border shadow-xl" onClick={(e) => e.stopPropagation()} dir="rtl">
            <h3 className="text-sm font-bold crm-text-primary mb-2">حذف فعالیت</h3>
            <p className="text-xs text-muted-foreground mb-4">آیا از حذف این فعالیت مطمئن هستید؟</p>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" size="sm" onClick={() => setDeleteConfirm(null)} className="rounded-lg text-xs">انصراف</Button>
              <Button size="sm" onClick={confirmDelete} className="rounded-lg text-xs bg-red-500 hover:bg-red-600 text-white">حذف</Button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}

// Helper — already imported from utils-crm but used locally for the page header
function toPersianDigits(num: number | string): string {
  const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return String(num).replace(/[0-9]/g, (d) => PERSIAN_DIGITS[parseInt(d)]);
}
