'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { X, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Task, TaskStatus, TaskPriority, TaskFormData } from '@/types/crm-v11';
import type { TaskFormMode } from '../types/task-ui';
import { ALL_TASK_STATUSES, ALL_TASK_PRIORITIES } from '../types/task-ui';
import { TASK_STATUS_MAP, TASK_PRIORITY_MAP } from '@/lib/utils-crm';

interface TaskFormValues {
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string;
  assignedUserId: string;
  leadId: string;
  dealId: string;
  customerId: string;
  propertyId: string;
}

interface TaskFormProps {
  mode: TaskFormMode;
  task?: Task | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: TaskFormData) => Promise<Task | null>;
  defaultLeadId?: string;
  defaultDealId?: string;
  defaultCustomerId?: string;
  defaultPropertyId?: string;
  users?: { id: string; name: string }[];
}

export function TaskForm({
  mode,
  task,
  open,
  onOpenChange,
  onSubmit,
  defaultLeadId,
  defaultDealId,
  defaultCustomerId,
  defaultPropertyId,
  users,
}: TaskFormProps) {
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<TaskFormValues>({
    defaultValues: {
      title: '',
      description: '',
      status: 'TODO',
      priority: 'MEDIUM',
      dueDate: '',
      assignedUserId: '',
      leadId: defaultLeadId || '',
      dealId: defaultDealId || '',
      customerId: defaultCustomerId || '',
      propertyId: defaultPropertyId || '',
    },
  });

  // Reset form when dialog opens
  useEffect(() => {
    if (open) {
      if (mode === 'edit' && task) {
        reset({
          title: task.title,
          description: task.description || '',
          status: task.status,
          priority: task.priority,
          dueDate: task.dueDate ? task.dueDate.slice(0, 16) : '',
          assignedUserId: task.assignedUserId || '',
          leadId: task.leadId || '',
          dealId: task.dealId || '',
          customerId: task.customerId || '',
          propertyId: task.propertyId || '',
        });
      } else {
        reset({
          title: '',
          description: '',
          status: 'TODO',
          priority: 'MEDIUM',
          dueDate: '',
          assignedUserId: '',
          leadId: defaultLeadId || '',
          dealId: defaultDealId || '',
          customerId: defaultCustomerId || '',
          propertyId: defaultPropertyId || '',
        });
      }
    }
  }, [open, mode, task, defaultLeadId, defaultDealId, defaultCustomerId, defaultPropertyId, reset]);

  const handleFormSubmit = async (data: TaskFormValues) => {
    if (!data.title.trim()) return;
    setSubmitting(true);
    try {
      const formData: TaskFormData = {
        title: data.title.trim(),
        description: data.description.trim() || undefined,
        status: data.status,
        priority: data.priority,
        dueDate: data.dueDate || undefined,
        assignedUserId: data.assignedUserId || undefined,
        leadId: data.leadId || undefined,
        dealId: data.dealId || undefined,
        customerId: data.customerId || undefined,
        propertyId: data.propertyId || undefined,
      };
      await onSubmit(formData);
      onOpenChange(false);
    } catch {
      // Error handled by parent
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  return (
    <div role="dialog" aria-modal="true" aria-label="ثبت وظیفه جدید" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => onOpenChange(false)}>
      <div
        className="bg-card rounded-xl p-6 max-w-lg w-full border border-border shadow-xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
        dir="rtl"
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold crm-text-primary">
            {mode === 'create' ? 'ثبت وظیفه جدید' : 'ویرایش وظیفه'}
          </h3>
          <button onClick={() => onOpenChange(false)} className="text-muted-foreground hover:text-crm-primary">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4">
          {/* Title */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">عنوان *</label>
            <input
              {...register('title', { required: 'عنوان الزامی است' })}
              type="text"
              className="w-full h-9 rounded-lg border border-crm-border bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-crm-primary"
              placeholder="عنوان وظیفه را وارد کنید"
            />
            {errors.title && <p className="text-[10px] text-red-400">{errors.title.message}</p>}
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">توضیحات</label>
            <textarea
              {...register('description')}
              rows={3}
              className="w-full rounded-lg border border-crm-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-crm-primary resize-none"
              placeholder="توضیحات وظیفه..."
            />
          </div>

          {/* Status + Priority */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">وضعیت *</label>
              <select
                {...register('status')}
                className="w-full h-9 rounded-lg border border-crm-border bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-crm-primary"
              >
                {ALL_TASK_STATUSES.map(s => (
                  <option key={s} value={s}>{TASK_STATUS_MAP[s]}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">اولویت *</label>
              <select
                {...register('priority')}
                className="w-full h-9 rounded-lg border border-crm-border bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-crm-primary"
              >
                {ALL_TASK_PRIORITIES.map(p => (
                  <option key={p} value={p}>{TASK_PRIORITY_MAP[p]}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Due Date + Assigned User */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">تاریخ سررسید</label>
              <input
                {...register('dueDate')}
                type="datetime-local"
                className="w-full h-9 rounded-lg border border-crm-border bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-crm-primary"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">واگذار به</label>
              <select
                {...register('assignedUserId')}
                className="w-full h-9 rounded-lg border border-crm-border bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-crm-primary"
              >
                <option value="">انتخاب کاربر</option>
                {users?.map(u => (
                  <option key={u.id} value={u.id}>{u.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Target ID (shown only if not pre-filled) */}
          {(!defaultLeadId && !defaultDealId && !defaultCustomerId && !defaultPropertyId) && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">شناسه هدف (لید/معامله/مشتری/ملک)</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  {...register('leadId')}
                  type="text"
                  className="w-full h-9 rounded-lg border border-crm-border bg-background px-3 text-xs focus:outline-none focus:ring-1 focus:ring-crm-primary"
                  placeholder="شناسه لید"
                />
                <input
                  {...register('dealId')}
                  type="text"
                  className="w-full h-9 rounded-lg border border-crm-border bg-background px-3 text-xs focus:outline-none focus:ring-1 focus:ring-crm-primary"
                  placeholder="شناسه معامله"
                />
                <input
                  {...register('customerId')}
                  type="text"
                  className="w-full h-9 rounded-lg border border-crm-border bg-background px-3 text-xs focus:outline-none focus:ring-1 focus:ring-crm-primary"
                  placeholder="شناسه مشتری"
                />
                <input
                  {...register('propertyId')}
                  type="text"
                  className="w-full h-9 rounded-lg border border-crm-border bg-background px-3 text-xs focus:outline-none focus:ring-1 focus:ring-crm-primary"
                  placeholder="شناسه ملک"
                />
              </div>
            </div>
          )}

          {/* Hidden pre-fill fields */}
          {defaultLeadId && <input type="hidden" {...register('leadId')} />}
          {defaultDealId && <input type="hidden" {...register('dealId')} />}
          {defaultCustomerId && <input type="hidden" {...register('customerId')} />}
          {defaultPropertyId && <input type="hidden" {...register('propertyId')} />}

          {/* Actions */}
          <div className="flex gap-2 justify-end pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="rounded-lg text-xs"
              disabled={submitting}
            >
              انصراف
            </Button>
            <Button
              type="submit"
              size="sm"
              className="rounded-lg text-xs gap-1"
              disabled={submitting}
            >
              {submitting && <Loader2 className="w-3 h-3 animate-spin" />}
              {mode === 'create' ? 'ثبت وظیفه' : 'بروزرسانی'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
