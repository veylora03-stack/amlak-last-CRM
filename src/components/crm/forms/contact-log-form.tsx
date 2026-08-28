'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Loader2, Search, Check, AlertCircle } from 'lucide-react';
import { crmToast, crmMessages } from '@/lib/crm-toast';
import { formatPhone } from '@/lib/utils-crm';
import { apiGet, apiPost, apiPut, handleApiResponse } from '@/lib/api-client';
import { motion } from 'framer-motion';
import { AnimatedInputWrapper } from '../animations-input';
import { JalaliDatePicker } from '../jalali-date-picker';
import type { Customer } from '@/types/crm-core';

interface ContactLogFormProps {
  onClose: () => void;
  userId?: string;
  customerId?: string;
  editData?: any;
}

const CONTACT_TYPE_MAP: Record<string, string> = {
  INBOUND_CALL: 'تماس ورودی', OUTBOUND_CALL: 'تماس خروجی', SMS: 'پیامک',
  IN_PERSON: 'حضوری', MESSENGER: 'پیام‌رسان', OTHER: 'دیگر'
};

const COOPERATION_STATUS_MAP: Record<string, string> = {
  COOPERATIVE: 'همکار', NEUTRAL: 'خنثی', UNCOOPERATIVE: 'غیرهمکار', PENDING: 'در انتظار',
};

export function ContactLogForm({ onClose, userId, customerId, editData }: ContactLogFormProps) {
  const [loading, setLoading] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerResults, setCustomerResults] = useState<Customer[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [form, setForm] = useState({
    customerId: customerId || '', customerName: '',
    contactType: 'OUTBOUND_CALL', answered: false,
    contactedPerson: '', summary: '', customerResponse: '',
    result: '', cooperationStatus: '', nextAction: '',
    nextFollowUpDate: '', userId: userId || '',
  });

  useEffect(() => {
    if (customerId) {
      apiGet(`/api/customers/${customerId}`).then(handleApiResponse).then((d) => {
        setForm(prev => ({ ...prev, customerName: d.fullName || d.firstName || '' }));
        setCustomerSearch((d.fullName || d.firstName || '' as string));
      }).catch(() => { crmToast.error(crmMessages.fetchFailed); });
    }
    if (editData) {
      setForm({
        customerId: editData.customerId || '', customerName: editData.customer?.fullName || '',
        contactType: editData.contactType || 'OUTBOUND_CALL', answered: editData.answered || false,
        contactedPerson: editData.contactedPerson || '', summary: editData.summary || '',
        customerResponse: editData.customerResponse || '', result: editData.result || '',
        cooperationStatus: editData.cooperationStatus || '', nextAction: editData.nextAction || '',
        nextFollowUpDate: editData.nextFollowUpDate ? new Date(editData.nextFollowUpDate).toISOString().slice(0,10) : '',
        userId: editData.userId || userId || '',
      });
      if (editData.customer) setCustomerSearch(editData.customer.fullName || '');
    }
  }, [customerId, editData, userId]);

  const searchCustomer = useCallback(async () => {
    if (!customerSearch) return;
    try {
      const data = await handleApiResponse(await apiGet(`/api/customers?search=${customerSearch}&pageSize=10`));
      setCustomerResults((data.data || [] as Customer[]));
    } catch (err) { console.error('Customer search error:', err); }
  }, [customerSearch]);

  useEffect(() => {
    if (customerSearch.length >= 2 && !form.customerId) {
      const t = setTimeout(searchCustomer, 300);
      return () => clearTimeout(t);
    }
    setCustomerResults([]);
  }, [customerSearch, searchCustomer, form.customerId]);

  const setField = (field: string, value: any) => setForm(prev => ({ ...prev, [field]: value }));
  const clearError = (field: string) => { if (fieldErrors[field]) setFieldErrors(prev => ({ ...prev, [field]: '' })); };

  const validateForm = () => {
    const errors: Record<string, string> = {};
    if (!form.customerId) errors.customerId = 'مشتری الزامی است';
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validateForm()) return;
    setLoading(true);
    try {
      const payload = {
        customerId: form.customerId, contactType: form.contactType,
        answered: form.answered, contactedPerson: form.contactedPerson || null,
        summary: form.summary || null, customerResponse: form.customerResponse || null,
        result: form.result || null, cooperationStatus: form.cooperationStatus || null,
        nextAction: form.nextAction || null,
        nextFollowUpDate: form.nextFollowUpDate || null, userId: form.userId || userId || null,
      };
      const url = editData ? `/api/contact-logs/${editData.id}` : '/api/contact-logs';
      const res = editData ? await apiPut(url, payload) : await apiPost(url, payload);
      await handleApiResponse(res);
      crmToast.success(editData ? crmMessages.updated(crmMessages.entities.contactLog) : crmMessages.created(crmMessages.entities.contactLog));
      onClose();
    } catch(e: any) { crmToast.error(e.message || crmMessages.serverError); } finally { setLoading(false); }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') { e.preventDefault(); handleSubmit(); }
  };

  return (
    <motion.div className="space-y-4" dir="rtl" initial={{ opacity: 0, scale: 0.96, filter: 'blur(4px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }} transition={{ type: 'spring', stiffness: 350, damping: 25 }} onKeyDown={handleKeyDown}>
      {/* Customer search */}
      <div>
        <Label className="crm-field-label crm-required" aria-required="true">مشتری</Label>
        <div className="relative">
          <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input id="contactlog-customer" value={customerSearch} onChange={e => { setCustomerSearch(e.target.value); if (form.customerId) { setField('customerId', ''); setField('customerName', ''); } }} placeholder="نام یا تلفن مشتری..." className={`crm-input pr-10 ${fieldErrors.customerId ? 'crm-input-error' : ''}`} aria-label="جست‌وجوی مشتری" aria-describedby={fieldErrors.customerId ? 'contactlog-customer-error' : undefined} aria-invalid={!!fieldErrors.customerId} />
        </div>
        {customerResults.length > 0 && (
          <div className="mt-2 border border-crm-border rounded-lg max-h-40 overflow-y-auto" role="listbox" aria-label="نتایج جست‌وجوی مشتری">
            {customerResults.map(c => (
              <div key={c.id} className="p-2.5 hover:bg-crm-primary/10 cursor-pointer border-b border-crm-border/50 flex justify-between transition-colors"
                role="option" aria-selected={false} aria-label={`${c.fullName} - ${c.phonePrimary}`}
                onClick={() => { setField('customerId', c.id); setField('customerName', c.fullName); setCustomerSearch(c.fullName); setCustomerResults([]); clearError('customerId'); }}>
                <span className="text-sm font-medium">{c.fullName}</span>
                <span className="text-muted-foreground text-sm" dir="ltr">{formatPhone(c.phonePrimary)}</span>
              </div>
            ))}
          </div>
        )}
        {form.customerName && (
          <div className="flex items-center gap-2 p-2.5 bg-crm-primary/5 rounded-lg mt-2">
            <Check className="w-4 h-4 text-crm-primary" aria-hidden="true" />
            <span className="text-sm font-medium">{form.customerName}</span>
            {!customerId && <Button variant="ghost" size="sm" onClick={() => { setField('customerId', ''); setField('customerName', ''); setCustomerSearch(''); }} aria-label="حذف مشتری">حذف</Button>}
          </div>
        )}
        {fieldErrors.customerId && <p id="contactlog-customer-error" className="crm-field-error-text" role="alert"><AlertCircle className="w-3.5 h-3.5" />{fieldErrors.customerId}</p>}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <Label className="crm-field-label">نوع تماس</Label>
          <Select value={form.contactType} onValueChange={v => setField('contactType', v)}>
            <SelectTrigger className="crm-select-trigger" aria-label="نوع تماس"><SelectValue /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border">{Object.entries(CONTACT_TYPE_MAP).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-2 mt-6">
          <Switch className="data-[state=checked]:bg-crm-primary" checked={form.answered} onCheckedChange={v => setField('answered', v)} aria-label="پاسخ داده شد" />
          <Label className="crm-field-label">پاسخ داده شد</Label>
        </div>
      </div>

      <div><Label className="crm-field-label">شخص تماس گرفته</Label><AnimatedInputWrapper><Input value={form.contactedPerson} onChange={e => setField('contactedPerson', e.target.value)} placeholder="نام شخصی که تماس گرفته..." className="crm-input" aria-label="شخص تماس گرفته" /></AnimatedInputWrapper></div>

      <div><Label className="crm-field-label">خلاصه تماس</Label><AnimatedInputWrapper><Textarea value={form.summary} onChange={e => setField('summary', e.target.value)} placeholder="خلاصه مکالمه..." rows={3} className="crm-input min-h-[80px]" aria-label="خلاصه تماس" /></AnimatedInputWrapper></div>

      <div><Label className="crm-field-label">پاسخ مشتری</Label><AnimatedInputWrapper><Textarea value={form.customerResponse} onChange={e => setField('customerResponse', e.target.value)} placeholder="پاسخ و واکنش مشتری..." rows={2} className="crm-input min-h-[80px]" aria-label="پاسخ مشتری" /></AnimatedInputWrapper></div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div><Label className="crm-field-label">نتیجه</Label><Input value={form.result} onChange={e => setField('result', e.target.value)} placeholder="نتیجه تماس..." className="crm-input" aria-label="نتیجه تماس" /></div>
        <div>
          <Label className="crm-field-label">وضعیت همکاری</Label>
          <Select value={form.cooperationStatus} onValueChange={v => setField('cooperationStatus', v)}>
            <SelectTrigger className="crm-select-trigger" aria-label="وضعیت همکاری"><SelectValue placeholder="—" /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border">{Object.entries(COOPERATION_STATUS_MAP).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>

      <div><Label className="crm-field-label">اقدام بعدی</Label><AnimatedInputWrapper><Input value={form.nextAction} onChange={e => setField('nextAction', e.target.value)} placeholder="اقدام بعدی که باید انجام شود..." className="crm-input" aria-label="اقدام بعدی" /></AnimatedInputWrapper></div>

      <div><Label className="crm-field-label">تاریخ پیگیری بعدی</Label><AnimatedInputWrapper><JalaliDatePicker value={form.nextFollowUpDate} onChange={(v) => setField('nextFollowUpDate', v)} /></AnimatedInputWrapper></div>

      <div className="flex gap-2 justify-end">
        <Button className="bg-crm-surface border border-crm-border text-muted-foreground hover:bg-crm-primary/5" onClick={onClose}>انصراف</Button>
        <Button onClick={handleSubmit} disabled={loading} className="crm-btn-primary" aria-label={editData ? 'به‌روزرسانی تماس' : 'ثبت تماس'}>
          {loading && <Loader2 className="animate-spin h-4 w-4 mr-2" />}
          {editData ? 'به‌روزرسانی تماس' : 'ثبت تماس'}
        </Button>
      </div>
    </motion.div>
  );
}
