'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { X, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Activity, ActivityType, ActivityFormData } from '@/types/crm-v11';
import type { ActivityFormMode } from '../types/activity-ui';
import { ALL_ACTIVITY_TYPES } from '../types/activity-ui';
import { ACTIVITY_TYPE_MAP } from '@/lib/utils-crm';

interface ActivityFormValues {
  type: ActivityType;
  subject: string;
  description: string;
  startDate: string;
  endDate: string;
  duration: string;
  location: string;
  leadId: string;
  dealId: string;
  customerId: string;
  propertyId: string;
}

interface ActivityFormProps {
  mode: ActivityFormMode;
  activity?: Activity | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: ActivityFormData) => Promise<Activity | null>;
  defaultLeadId?: string;
  defaultDealId?: string;
  defaultCustomerId?: string;
  defaultPropertyId?: string;
  users?: { id: string; name: string }[];
}

export function ActivityForm({
  mode,
  activity,
  open,
  onOpenChange,
  onSubmit,
  defaultLeadId,
  defaultDealId,
  defaultCustomerId,
  defaultPropertyId,
  users,
}: ActivityFormProps) {
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ActivityFormValues>({
    defaultValues: {
      type: 'CALL',
      subject: '',
      description: '',
      startDate: '',
      endDate: '',
      duration: '',
      location: '',
      leadId: defaultLeadId || '',
      dealId: defaultDealId || '',
      customerId: defaultCustomerId || '',
      propertyId: defaultPropertyId || '',
    },
  });

  // Reset form when dialog opens
  useEffect(() => {
    if (open) {
      if (mode === 'edit' && activity) {
        reset({
          type: activity.type,
          subject: activity.subject,
          description: activity.description || '',
          startDate: activity.startDate ? activity.startDate.slice(0, 16) : '',
          endDate: activity.endDate ? activity.endDate.slice(0, 16) : '',
          duration: activity.duration != null ? String(activity.duration) : '',
          location: activity.location || '',
          leadId: activity.leadId || '',
          dealId: activity.dealId || '',
          customerId: activity.customerId || '',
          propertyId: activity.propertyId || '',
        });
      } else {
        reset({
          type: 'CALL',
          subject: '',
          description: '',
          startDate: '',
          endDate: '',
          duration: '',
          location: '',
          leadId: defaultLeadId || '',
          dealId: defaultDealId || '',
          customerId: defaultCustomerId || '',
          propertyId: defaultPropertyId || '',
        });
      }
    }
  }, [open, mode, activity, defaultLeadId, defaultDealId, defaultCustomerId, defaultPropertyId, reset]);

  const handleFormSubmit = async (data: ActivityFormValues) => {
    // Manual validation
    if (!data.subject.trim()) {
      return;
    }
    setSubmitting(true);
    try {
      const formData: ActivityFormData = {
        type: data.type,
        subject: data.subject.trim(),
        description: data.description.trim() || undefined,
        startDate: data.startDate || undefined,
        endDate: data.endDate || undefined,
        duration: data.duration ? parseInt(data.duration, 10) : undefined,
        location: data.location.trim() || undefined,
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
    <div role="dialog" aria-modal="true" aria-label="ثبت فعالیت" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => onOpenChange(false)}>
      <div
        className="bg-card rounded-xl p-6 max-w-lg w-full border border-border shadow-xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
        dir="rtl"
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold crm-text-primary">
            {mode === 'create' ? 'ثبت فعالیت جدید' : 'ویرایش فعالیت'}
          </h3>
          <button onClick={() => onOpenChange(false)} className="text-muted-foreground hover:text-crm-primary">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4">
          {/* Type */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">نوع فعالیت *</label>
            <select
              {...register('type')}
              className="w-full h-9 rounded-lg border border-crm-border bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-crm-primary"
            >
              {ALL_ACTIVITY_TYPES.map(t => (
                <option key={t} value={t}>{ACTIVITY_TYPE_MAP[t] || t}</option>
              ))}
            </select>
          </div>

          {/* Subject */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">موضوع *</label>
            <input
              {...register('subject', { required: 'موضوع الزامی است' })}
              type="text"
              className="w-full h-9 rounded-lg border border-crm-border bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-crm-primary"
              placeholder="موضوع فعالیت را وارد کنید"
            />
            {errors.subject && <p className="text-[10px] text-red-400">{errors.subject.message}</p>}
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">توضیحات</label>
            <textarea
              {...register('description')}
              rows={3}
              className="w-full rounded-lg border border-crm-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-crm-primary resize-none"
              placeholder="توضیحات فعالیت..."
            />
          </div>

          {/* Date row */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">تاریخ شروع</label>
              <input
                {...register('startDate')}
                type="datetime-local"
                className="w-full h-9 rounded-lg border border-crm-border bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-crm-primary"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">تاریخ پایان</label>
              <input
                {...register('endDate')}
                type="datetime-local"
                className="w-full h-9 rounded-lg border border-crm-border bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-crm-primary"
              />
            </div>
          </div>

          {/* Duration + Location */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">مدت (دقیقه)</label>
              <input
                {...register('duration')}
                type="number"
                min={0}
                className="w-full h-9 rounded-lg border border-crm-border bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-crm-primary"
                placeholder="0"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">مکان</label>
              <input
                {...register('location')}
                type="text"
                className="w-full h-9 rounded-lg border border-crm-border bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-crm-primary"
                placeholder="مکان فعالیت"
              />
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
              {mode === 'create' ? 'ثبت فعالیت' : 'بروزرسانی'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
