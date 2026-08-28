'use client';

// DealForm — Create / Edit deal form with react-hook-form + zod

import { useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { z } from 'zod';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2 } from 'lucide-react';
import type { Deal, DealStage, DealFormData } from '@/types/crm-v11';
import type { DealFormMode } from '../types/deal-ui';
import { DEAL_STAGE_CONFIG, ALL_DEAL_STAGES } from '../types/deal-ui';

const dealSchema = z.object({
  title: z.string().min(1, 'عنوان الزامی است').max(200, 'عنوان خیلی طولانی است'),
  stage: z.string().min(1, 'مرحله الزامی است'),
  value: z.string().min(1, 'ارزش الزامی است'),
  probability: z.string().min(1, 'احتمال الزامی است'),
  leadId: z.string().optional(),
  customerId: z.string().optional(),
  propertyId: z.string().optional(),
  assignedUserId: z.string().optional(),
  expectedCloseDate: z.string().optional(),
  notes: z.string().optional(),
});

type DealFormValues = z.infer<typeof dealSchema>;

interface DealFormProps {
  mode: DealFormMode;
  deal?: Deal | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: DealFormData) => Promise<void>;
  leads?: { id: string; fullName: string }[];
  customers?: { id: string; fullName: string }[];
  properties?: { id: string; title: string }[];
  users?: { id: string; name: string }[];
}

export function DealForm({
  mode,
  deal,
  open,
  onOpenChange,
  onSubmit,
  leads = [],
  customers = [],
  properties = [],
  users = [],
}: DealFormProps) {
  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<DealFormValues>({
    defaultValues: {
      title: '',
      stage: 'QUALIFICATION',
      value: '0',
      probability: '50',
      leadId: '',
      customerId: '',
      propertyId: '',
      assignedUserId: '',
      expectedCloseDate: '',
      notes: '',
    },
  });

  useEffect(() => {
    if (open && mode === 'edit' && deal) {
      reset({
        title: deal.title || '',
        stage: deal.stage || 'QUALIFICATION',
        value: String(deal.value || 0),
        probability: String(deal.probability || 0),
        leadId: deal.leadId || '',
        customerId: deal.customerId || '',
        propertyId: deal.propertyId || '',
        assignedUserId: deal.assignedUserId || '',
        expectedCloseDate: deal.expectedCloseDate ? deal.expectedCloseDate.split('T')[0] : '',
        notes: deal.notes || '',
      });
    } else if (open && mode === 'create') {
      reset({
        title: '',
        stage: 'QUALIFICATION',
        value: '0',
        probability: '50',
        leadId: '',
        customerId: '',
        propertyId: '',
        assignedUserId: '',
        expectedCloseDate: '',
        notes: '',
      });
    }
  }, [open, mode, deal, reset]);

  const handleFormSubmit = async (values: DealFormValues) => {
    const parsedValue = parseInt(values.value.replace(/,/g, ''), 10) || 0;
    const parsedProbability = parseInt(values.probability, 10);

    if (parsedProbability < 0 || parsedProbability > 100) return;

    const data: DealFormData = {
      title: values.title,
      stage: values.stage as DealStage,
      value: parsedValue,
      probability: parsedProbability,
      leadId: values.leadId || undefined,
      customerId: values.customerId || undefined,
      propertyId: values.propertyId || undefined,
      assignedUserId: values.assignedUserId || undefined,
      expectedCloseDate: values.expectedCloseDate || undefined,
      notes: values.notes || undefined,
    };

    await onSubmit(data);
  };

  const title = mode === 'create' ? 'ایجاد معامله جدید' : 'ویرایش معامله';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby={undefined} className="max-w-2xl max-h-[90vh] overflow-y-auto crm-dialog" dir="rtl">
        <DialogHeader>
          <DialogTitle className="crm-dialog-title">{title}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4">
          {/* Title */}
          <div className="space-y-1.5">
            <Label className="text-sm">عنوان معامله *</Label>
            <Input {...register('title')} className="crm-input text-sm" dir="rtl" placeholder="عنوان معامله..." />
            {errors.title && <p className="text-xs text-red-400">{errors.title.message}</p>}
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* Stage */}
            <div className="space-y-1.5">
              <Label className="text-sm">مرحله *</Label>
              <Controller
                name="stage"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger className="crm-input text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ALL_DEAL_STAGES.map((stage) => (
                        <SelectItem key={stage} value={stage}>
                          {DEAL_STAGE_CONFIG[stage].label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            {/* Probability */}
            <div className="space-y-1.5">
              <Label className="text-sm">احتمال موفقیت (٪) *</Label>
              <Input {...register('probability')} type="number" min="0" max="100" className="crm-input text-sm" dir="ltr" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* Value */}
            <div className="space-y-1.5">
              <Label className="text-sm">ارزش معامله (تومان) *</Label>
              <Input {...register('value')} className="crm-input text-sm" dir="ltr" placeholder="0" />
            </div>

            {/* Expected Close Date */}
            <div className="space-y-1.5">
              <Label className="text-sm">تاریخ مورد انتظار</Label>
              <Input {...register('expectedCloseDate')} type="date" className="crm-input text-sm" dir="ltr" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* Customer */}
            <div className="space-y-1.5">
              <Label className="text-sm">مشتری</Label>
              <Controller
                name="customerId"
                control={control}
                render={({ field }) => (
                  <Select value={field.value || '_none'} onValueChange={(v) => field.onChange(v === '_none' ? '' : v)}>
                    <SelectTrigger className="crm-input text-sm">
                      <SelectValue placeholder="انتخاب مشتری" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="_none">بدون مشتری</SelectItem>
                      {customers.map((c) => (
                        <SelectItem key={c.id} value={c.id}>{c.fullName}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            {/* Lead */}
            <div className="space-y-1.5">
              <Label className="text-sm">لید</Label>
              <Controller
                name="leadId"
                control={control}
                render={({ field }) => (
                  <Select value={field.value || '_none'} onValueChange={(v) => field.onChange(v === '_none' ? '' : v)}>
                    <SelectTrigger className="crm-input text-sm">
                      <SelectValue placeholder="انتخاب لید" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="_none">بدون لید</SelectItem>
                      {leads.map((l) => (
                        <SelectItem key={l.id} value={l.id}>{l.fullName}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* Property */}
            <div className="space-y-1.5">
              <Label className="text-sm">ملک</Label>
              <Controller
                name="propertyId"
                control={control}
                render={({ field }) => (
                  <Select value={field.value || '_none'} onValueChange={(v) => field.onChange(v === '_none' ? '' : v)}>
                    <SelectTrigger className="crm-input text-sm">
                      <SelectValue placeholder="انتخاب ملک" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="_none">بدون ملک</SelectItem>
                      {properties.map((p) => (
                        <SelectItem key={p.id} value={p.id}>{p.title || p.id}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            {/* Assigned User */}
            <div className="space-y-1.5">
              <Label className="text-sm">مشاور مسئول</Label>
              <Controller
                name="assignedUserId"
                control={control}
                render={({ field }) => (
                  <Select value={field.value || '_none'} onValueChange={(v) => field.onChange(v === '_none' ? '' : v)}>
                    <SelectTrigger className="crm-input text-sm">
                      <SelectValue placeholder="انتخاب مشاور" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="_none">بدون مشاور</SelectItem>
                      {users.map((u) => (
                        <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <Label className="text-sm">توضیحات</Label>
            <Textarea {...register('notes')} className="crm-input min-h-[60px] text-sm" dir="rtl" placeholder="توضیحات..." />
          </div>

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting} className="rounded-lg">
              انصراف
            </Button>
            <Button type="submit" disabled={isSubmitting} className="crm-btn-primary rounded-lg">
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin ms-1" />}
              {mode === 'create' ? 'ایجاد معامله' : 'بروزرسانی'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
