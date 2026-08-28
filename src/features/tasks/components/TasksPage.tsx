'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { CheckSquare, Plus, ListFilter, Calendar, AlertCircle, Clock, Inbox } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { usePermissions } from '@/hooks/use-permissions';
import { useTasks } from '../hooks/use-tasks';
import { TaskCard } from './TaskCard';
import { TaskFilters } from './TaskFilters';
import { TaskForm } from './TaskForm';
import { TaskEmptyState } from './TaskEmptyState';
import type { Task, TaskFormData, TaskStatus, TaskPriority } from '@/types/crm-v11';
import type { TaskFiltersState, TaskViewTab } from '../types/task-ui';
import { formatDateShort, toPersianDigits } from '@/lib/utils-crm';

export function TasksPage() {
  const {
    tasks,
    total,
    page,
    pageSize,
    totalPages,
    loading,
    error,
    fetchTasks,
    createTask,
    updateTask,
    deleteTask,
    completeTask,
    assignTask,
    setPage,
  } = useTasks();

  const { canCreateTask, canEditTask, canDeleteTask, canAssignTask } = usePermissions();

  const [viewTab, setViewTab] = useState<TaskViewTab>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editTask, setEditTask] = useState<Task | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  // Filters
  const [filters, setFilters] = useState<TaskFiltersState>({
    status: '',
    priority: '',
    assignedUserId: '',
    search: '',
  });

  // Mock users list
  const [users] = useState<{ id: string; name: string }[]>([]);

  // Categorize tasks
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const todayTasks = tasks.filter(t => {
    if (!t.dueDate || t.status === 'DONE' || t.status === 'CANCELLED') return false;
    const due = new Date(t.dueDate);
    return due >= today && due < tomorrow;
  });

  const overdueTasks = tasks.filter(t => {
    if (!t.dueDate || t.status === 'DONE' || t.status === 'CANCELLED') return false;
    return new Date(t.dueDate) < today;
  });

  const upcomingTasks = tasks.filter(t => {
    if (!t.dueDate || t.status === 'DONE' || t.status === 'CANCELLED') return false;
    return new Date(t.dueDate) >= tomorrow;
  });

  const noDateTasks = tasks.filter(t => {
    if (t.dueDate || t.status === 'DONE' || t.status === 'CANCELLED') return false;
    return true;
  });

  // Fetch data
  useEffect(() => {
    const params: Record<string, unknown> = {
      page,
      pageSize,
      search: filters.search || undefined,
      status: filters.status || undefined,
      priority: filters.priority || undefined,
      assignedUserId: filters.assignedUserId || undefined,
    };
    fetchTasks(params);
  }, [page, filters, fetchTasks]);

  // ── Handle create ──
  const handleCreate = useCallback(async (data: TaskFormData): Promise<Task | null> => {
    return createTask(data);
  }, [createTask]);

  // ── Handle edit ──
  const handleEdit = useCallback((task: Task) => {
    setEditTask(task);
    setFormOpen(true);
  }, []);

  // ── Handle delete ──
  const handleDelete = useCallback(async (id: string) => {
    setDeleteConfirm(id);
  }, []);

  const confirmDelete = useCallback(async () => {
    if (deleteConfirm) {
      await deleteTask(deleteConfirm);
      setDeleteConfirm(null);
    }
  }, [deleteConfirm, deleteTask]);

  // ── Handle complete ──
  const handleComplete = useCallback(async (id: string) => {
    await completeTask(id);
  }, [completeTask]);

  // ── Reset filters ──
  const resetFilters = useCallback(() => {
    setFilters({ status: '', priority: '', assignedUserId: '', search: '' });
  }, []);

  const hasFilters = filters.status || filters.priority || filters.assignedUserId || filters.search;

  // Render task list for a section
  const renderTaskList = (taskList: Task[], emptyMessage: string) => {
    if (taskList.length === 0) {
      return (
        <div className="text-center py-8 text-sm text-muted-foreground" dir="rtl">
          {emptyMessage}
        </div>
      );
    }
    return (
      <div className="space-y-2">
        {taskList.map(task => (
          <TaskCard
            key={task.id}
            task={task}
            onEdit={canEditTask() ? handleEdit : undefined}
            onDelete={canDeleteTask() ? handleDelete : undefined}
            onComplete={canEditTask() ? handleComplete : undefined}
          />
        ))}
      </div>
    );
  };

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
            <CheckSquare className="w-5 h-5 text-crm-primary" />
          </div>
          <div>
            <h1 className="text-lg font-bold crm-text-primary">وظایف</h1>
            <p className="text-xs text-muted-foreground">
              {total > 0 ? `${toPersianDigits(total)} وظیفه` : 'مدیریت وظایف و پیگیری‌ها'}
            </p>
          </div>
        </div>

        {canCreateTask() && (
          <Button size="sm" onClick={() => { setEditTask(null); setFormOpen(true); }} className="rounded-lg gap-1.5">
            <Plus className="w-4 h-4" />
            وظیفه جدید
          </Button>
        )}
      </div>

      {/* Quick stats */}
      <div className="grid grid-cols-3 gap-3">
        <div className="flex items-center gap-2 p-3 rounded-lg bg-crm-surface border border-crm-border">
          <AlertCircle className="w-4 h-4 text-red-400" />
          <div>
            <p className="text-xs text-muted-foreground">عقب‌افتاده</p>
            <p className="text-sm font-bold text-red-400">{toPersianDigits(overdueTasks.length)}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 p-3 rounded-lg bg-crm-surface border border-crm-border">
          <Calendar className="w-4 h-4 text-crm-primary" />
          <div>
            <p className="text-xs text-muted-foreground">امروز</p>
            <p className="text-sm font-bold crm-text-primary">{toPersianDigits(todayTasks.length)}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 p-3 rounded-lg bg-crm-surface border border-crm-border">
          <Clock className="w-4 h-4 text-amber-400" />
          <div>
            <p className="text-xs text-muted-foreground">آینده</p>
            <p className="text-sm font-bold text-amber-400">{toPersianDigits(upcomingTasks.length)}</p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <TaskFilters
        status={filters.status}
        priority={filters.priority}
        assignedUserId={filters.assignedUserId}
        search={filters.search}
        onStatusChange={(v) => setFilters(prev => ({ ...prev, status: v as TaskStatus | '' }))}
        onPriorityChange={(v) => setFilters(prev => ({ ...prev, priority: v as TaskPriority | '' }))}
        onAssignedUserIdChange={(v) => setFilters(prev => ({ ...prev, assignedUserId: v }))}
        onSearchChange={(v) => setFilters(prev => ({ ...prev, search: v }))}
        onReset={resetFilters}
        users={users}
      />

      {/* Content */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="w-8 h-8 border-2 border-crm-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : error ? (
        <div className="p-6 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-center text-sm" dir="rtl">
          {error}
        </div>
      ) : tasks.length === 0 ? (
        <TaskEmptyState onCreateClick={() => { setEditTask(null); setFormOpen(true); }} filterActive={!!hasFilters} />
      ) : (
        <div className="space-y-4">
          {/* Overdue section */}
          {overdueTasks.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-2">
                <AlertCircle className="w-4 h-4 text-red-400" />
                <span className="text-xs font-medium text-red-400">عقب‌افتاده ({toPersianDigits(overdueTasks.length)})</span>
              </div>
              {renderTaskList(overdueTasks, '')}
            </div>
          )}

          {/* Today section */}
          {todayTasks.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Calendar className="w-4 h-4 text-crm-primary" />
                <span className="text-xs font-medium crm-text-primary">امروز ({toPersianDigits(todayTasks.length)})</span>
              </div>
              {renderTaskList(todayTasks, '')}
            </div>
          )}

          {/* Upcoming section */}
          {upcomingTasks.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Clock className="w-4 h-4 text-amber-400" />
                <span className="text-xs font-medium text-amber-400">آینده ({toPersianDigits(upcomingTasks.length)})</span>
              </div>
              {renderTaskList(upcomingTasks, 'وظیفه‌ای برای آینده نیست')}
            </div>
          )}

          {/* No-date section */}
          {noDateTasks.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Inbox className="w-4 h-4 text-muted-foreground" />
                <span className="text-xs font-medium text-muted-foreground">بدون تاریخ سررسید ({toPersianDigits(noDateTasks.length)})</span>
              </div>
              {renderTaskList(noDateTasks, '')}
            </div>
          )}

          {/* Completed/Cancelled tasks */}
          {tasks.filter(t => t.status === 'DONE' || t.status === 'CANCELLED').length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs font-medium text-muted-foreground">تکمیل شده / لغو شده</span>
              </div>
              {renderTaskList(
                tasks.filter(t => t.status === 'DONE' || t.status === 'CANCELLED'),
                ''
              )}
            </div>
          )}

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
      )}

      {/* Task Form */}
      <TaskForm
        mode={editTask ? 'edit' : 'create'}
        task={editTask}
        open={formOpen}
        onOpenChange={setFormOpen}
        onSubmit={handleCreate}
        users={users}
      />

      {/* Delete Confirmation */}
      {deleteConfirm && (
        <div role="alertdialog" aria-modal="true" aria-label="حذف وظیفه" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setDeleteConfirm(null)}>
          <div className="bg-card rounded-xl p-6 max-w-sm w-full border border-border shadow-xl" onClick={(e) => e.stopPropagation()} dir="rtl">
            <h3 className="text-sm font-bold crm-text-primary mb-2">حذف وظیفه</h3>
            <p className="text-xs text-muted-foreground mb-4">آیا از حذف این وظیفه مطمئن هستید؟</p>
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
