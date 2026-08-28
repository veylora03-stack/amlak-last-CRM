// ==================== LeadForm ====================
// Form for creating and editing leads
// Uses react-hook-form + zod validation
// Fields: firstName, lastName, phonePrimary, phoneSecondary, email, company, source, notes, assignedUserId

'use client';

import React, { useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Loader2, UserPlus, Save } from 'lucide-react';
import { LEAD_SOURCE_MAP } from '@/lib/utils-crm';
import type { Lead, LeadSource, LeadFormData } from '@/types/crm-v11';
import type { LeadFormMode } from '../types/lead-ui';

// ── Zod validation schema ──

const leadFormSchema = z.object({
  firstName: z.string().min(1, 'نام الزامی است').max(50, 'نام حداکثر ۵۰ کاراکتر'),
  lastName: z.string().min(1, 'نام خانوادگی الزامی است').max(50, 'نام خانوادگی حداکثر ۵۰ کاراکتر'),
  phonePrimary: z.string().min(1, 'شماره تلفن اصلی الزامی است')
    .regex(/^(0|98|\+98)?9\d{9}$/, 'شماره موبایل معتبر نیست (مثال: 09121234567)')
    .or(z.string().regex(/^0\d{3,}\d{4,}$/, 'شماره تلفن معتبر نیست')),
  phoneSecondary: z.string().optional().refine(
    (val) => !val || /^(0|98|\+98)?9\d{9}$/.test(val) || /^0\d{3,}\d{4,}$/.test(val),
    'شماره تلفن دوم معتبر نیست'
  ),
  email: z.string().optional().refine(
    (val) => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
    'ایمیل معتبر نیست'
  ),
  company: z.string().optional(),
  source: z.enum(['WEBSITE', 'REFERRAL', 'DIVAR', 'SOCIAL_MEDIA', 'DIRECT_CALL', 'IN_PERSON', 'COLD_CALL', 'EMAIL', 'ADVERTISEMENT', 'OTHER']),
  estimatedValue: z.string().optional().refine(
    (val) => !val || !isNaN(Number(val)) && Number(val) >= 0,
    'مقدار باید عدد مثبت باشد'
  ),
  notes: z.string().optional(),
  regionId: z.string().optional(),
  assignedUserId: z.string().optional(),
});

type LeadFormValues = z.infer<typeof leadFormSchema>;

// Source options
const SOURCE_OPTIONS: { value: LeadSource; label: string }[] = [
  { value: 'WEBSITE', label: LEAD_SOURCE_MAP['WEBSITE'] },
  { value: 'REFERRAL', label: LEAD_SOURCE_MAP['REFERRAL'] },
  { value: 'DIVAR', label: LEAD_SOURCE_MAP['DIVAR'] },
  { value: 'SOCIAL_MEDIA', label: LEAD_SOURCE_MAP['SOCIAL_MEDIA'] },
  { value: 'DIRECT_CALL', label: LEAD_SOURCE_MAP['DIRECT_CALL'] },
  { value: 'IN_PERSON', label: LEAD_SOURCE_MAP['IN_PERSON'] },
  { value: 'COLD_CALL', label: LEAD_SOURCE_MAP['COLD_CALL'] },
  { value: 'EMAIL', label: LEAD_SOURCE_MAP['EMAIL'] },
  { value: 'ADVERTISEMENT', label: LEAD_SOURCE_MAP['ADVERTISEMENT'] },
  { value: 'OTHER', label: LEAD_SOURCE_MAP['OTHER'] },
];

interface LeadFormProps {
  mode: LeadFormMode;
  open: boolean;
  onClose: () => void;
  onSubmit: (data: LeadFormData) => Promise<Lead | null>;
  lead?: Lead | null;
  users: { id: string; name: string }[];
  regions: { id: string; name: string }[];
}

export function LeadForm({ mode, open, onClose, onSubmit, lead, users, regions }: LeadFormProps) {
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<LeadFormValues>({
    resolver: zodResolver(leadFormSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      phonePrimary: '',
      phoneSecondary: '',
      email: '',
      company: '',
      source: 'DIRECT_CALL',
      estimatedValue: '',
      notes: '',
      regionId: '',
      assignedUserId: '',
    },
  });

  // Populate form when editing
  useEffect(() => {
    if (open && mode === 'edit' && lead) {
      reset({
        firstName: lead.firstName || '',
        lastName: lead.lastName || '',
        phonePrimary: lead.phonePrimary || '',
        phoneSecondary: lead.phoneSecondary || '',
        email: lead.email || '',
        company: lead.company || '',
        source: lead.source || 'DIRECT_CALL',
        estimatedValue: lead.estimatedValue ? String(lead.estimatedValue) : '',
        notes: lead.notes || '',
        regionId: lead.regionId || '',
        assignedUserId: lead.assignedUserId || '',
      });
    } else if (open && mode === 'create') {
      reset({
        firstName: '',
        lastName: '',
        phonePrimary: '',
        phoneSecondary: '',
        email: '',
        company: '',
        source: 'DIRECT_CALL',
        estimatedValue: '',
        notes: '',
        regionId: '',
        assignedUserId: '',
      });
    }
  }, [open, mode, lead, reset]);

  const onFormSubmit = async (values: LeadFormValues) => {
    const data: LeadFormData = {
      firstName: values.firstName,
      lastName: values.lastName,
      phonePrimary: values.phonePrimary,
      phoneSecondary: values.phoneSecondary || undefined,
      email: values.email || undefined,
      company: values.company || undefined,
      source: values.source,
      estimatedValue: values.estimatedValue ? Number(values.estimatedValue) : undefined,
      notes: values.notes || undefined,
      regionId: values.regionId || undefined,
      assignedUserId: values.assignedUserId || undefined,
    };
    const result = await onSubmit(data);
    if (result) {
      onClose();
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent aria-describedby={undefined} className="max-w-lg max-h-[90vh] overflow-y-auto" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {mode === 'create' ? (
              <>
                <UserPlus className="w-5 h-5 text-crm-primary" />
                ایجاد لید جدید
              </>
            ) : (
              <>
                <Save className="w-5 h-5 text-crm-primary" />
                ویرایش لید
              </>
            )}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onFormSubmit)} className="space-y-4 mt-4">
          {/* Name row */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-sm font-medium crm-text-primary">نام <span className="text-crm-danger">*</span></label>
              <Input
                {...register('firstName')}
                placeholder="نام"
                className="bg-crm-surface border-crm-border"
              />
              {errors.firstName && <p className="text-xs text-crm-danger">{errors.firstName.message}</p>}
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium crm-text-primary">نام خانوادگی <span className="text-crm-danger">*</span></label>
              <Input
                {...register('lastName')}
                placeholder="نام خانوادگی"
                className="bg-crm-surface border-crm-border"
              />
              {errors.lastName && <p className="text-xs text-crm-danger">{errors.lastName.message}</p>}
            </div>
          </div>

          {/* Phone row */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-sm font-medium crm-text-primary">شماره تماس اصلی <span className="text-crm-danger">*</span></label>
              <Input
                {...register('phonePrimary')}
                placeholder="09121234567"
                className="bg-crm-surface border-crm-border"
                dir="ltr"
              />
              {errors.phonePrimary && <p className="text-xs text-crm-danger">{errors.phonePrimary.message}</p>}
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium crm-text-primary">شماره دوم</label>
              <Input
                {...register('phoneSecondary')}
                placeholder="09121234567"
                className="bg-crm-surface border-crm-border"
                dir="ltr"
              />
              {errors.phoneSecondary && <p className="text-xs text-crm-danger">{errors.phoneSecondary.message}</p>}
            </div>
          </div>

          {/* Email + Company */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-sm font-medium crm-text-primary">ایمیل</label>
              <Input
                {...register('email')}
                placeholder="email@example.com"
                className="bg-crm-surface border-crm-border"
                dir="ltr"
              />
              {errors.email && <p className="text-xs text-crm-danger">{errors.email.message}</p>}
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium crm-text-primary">شرکت</label>
              <Input
                {...register('company')}
                placeholder="نام شرکت"
                className="bg-crm-surface border-crm-border"
              />
            </div>
          </div>

          {/* Source */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium crm-text-primary">منبع لید <span className="text-crm-danger">*</span></label>
            <Controller
              name="source"
              control={control}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger className="bg-crm-surface border-crm-border text-sm">
                    <SelectValue placeholder="انتخاب منبع" />
                  </SelectTrigger>
                  <SelectContent>
                    {SOURCE_OPTIONS.map(opt => (
                      <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {errors.source && <p className="text-xs text-crm-danger">{errors.source.message}</p>}
          </div>

          {/* Estimated Value */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium crm-text-primary">ارزش تخمینی (تومان)</label>
            <Input
              {...register('estimatedValue')}
              placeholder="مثال: 500000000"
              className="bg-crm-surface border-crm-border"
              dir="ltr"
              type="text"
            />
            {errors.estimatedValue && <p className="text-xs text-crm-danger">{errors.estimatedValue.message}</p>}
          </div>

          {/* Assigned User */}
          {users.length > 0 && (
            <div className="space-y-1.5">
              <label className="text-sm font-medium crm-text-primary">مشاور مسئول</label>
              <Controller
                name="assignedUserId"
                control={control}
                render={({ field }) => (
                  <Select value={field.value || '_none'} onValueChange={(v) => field.onChange(v === '_none' ? '' : v)}>
                    <SelectTrigger className="bg-crm-surface border-crm-border text-sm">
                      <SelectValue placeholder="انتخاب مشاور" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="_none">بدون مشاور</SelectItem>
                      {users.map(u => (
                        <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          )}

          {/* Region */}
          {regions.length > 0 && (
            <div className="space-y-1.5">
              <label className="text-sm font-medium crm-text-primary">منطقه</label>
              <Controller
                name="regionId"
                control={control}
                render={({ field }) => (
                  <Select value={field.value || '_none'} onValueChange={(v) => field.onChange(v === '_none' ? '' : v)}>
                    <SelectTrigger className="bg-crm-surface border-crm-border text-sm">
                      <SelectValue placeholder="انتخاب منطقه" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="_none">بدون منطقه</SelectItem>
                      {regions.map(r => (
                        <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          )}

          {/* Notes */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium crm-text-primary">توضیحات</label>
            <textarea
              {...register('notes')}
              placeholder="توضیحات اختیاری..."
              className="w-full min-h-[80px] rounded-md border border-crm-border bg-crm-surface px-3 py-2 text-sm crm-text-primary placeholder:text-muted-foreground resize-y"
            />
          </div>

          {/* Submit */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              انصراف
            </Button>
            <Button type="submit" disabled={isSubmitting} className="crm-btn-primary gap-2">
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {mode === 'create' ? 'ایجاد لید' : 'بروزرسانی'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
