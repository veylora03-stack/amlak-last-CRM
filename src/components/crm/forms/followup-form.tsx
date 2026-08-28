'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Loader2, Search, Check, AlertCircle } from 'lucide-react';
import { crmToast, crmMessages } from '@/lib/crm-toast';
import { formatPhone } from '@/lib/utils-crm';
import { apiGet, apiPost, apiPut, handleApiResponse } from '@/lib/api-client';
import { motion } from 'framer-motion';
import { AnimatedInputWrapper } from '../animations-input';
import { JalaliDatePicker } from '../jalali-date-picker';
import type { Customer, RentalContract } from '@/types/crm-core';

interface FollowupFormProps {
  onClose: () => void;
  userId?: string;
  customerId?: string;
  contractId?: string;
  propertyId?: string;
  editData?: any;
}

const FOLLOWUP_TYPES: Record<string, string> = {
  CALL: 'تماس', VISIT: 'بازدید', REMINDER: 'یادآوری', CONTRACT_RENEWAL: 'تمدید قرارداد',
  EVACUATION: 'تخلیه', GENERAL: 'عمومی', OTHER: 'دیگر'
};

const RENEWAL_RESULT_MAP: Record<string, string> = {
  WILL_RENEW: 'تمدید می‌شود', WILL_NOT_RENEW: 'تمدید نمی‌شود',
  TENANT_EVACUATING: 'مستأجر تخلیه می‌کند', OWNER_SELLING: 'موجر قصد فروش دارد',
  NEW_PRICE_PROPOSED: 'مبلغ جدید پیشنهاد شد', AWAITING_DECISION: 'در انتظار تصمیم',
  NO_RESPONSE: 'پاسخ نداد', NEEDS_FOLLOWUP: 'نیاز به پیگیری مجدد',
};

const CONTACTED_PERSON_MAP: Record<string, string> = {
  LANDLORD: 'موجر', TENANT: 'مستأجر', BOTH: 'هر دو', OTHER: 'دیگر',
};

export function FollowupForm({ onClose, userId, customerId, contractId, propertyId, editData }: FollowupFormProps) {
  const [loading, setLoading] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerResults, setCustomerResults] = useState<Customer[]>([]);
  const [contractSearch, setContractSearch] = useState('');
  const [contractResults, setContractResults] = useState<RentalContract[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [targetType, setTargetType] = useState<'customer' | 'contract'>('customer');

  const [form, setForm] = useState({
    customerId: customerId || '', customerName: '',
    contractId: contractId || '', contractTitle: '',
    type: contractId ? 'CONTRACT_RENEWAL' : 'CALL', description: '', dueDate: '',
    userId: userId || '',
    contactedPerson: '', wasAnswered: false, callResult: '', callSummary: '',
  });

  useEffect(() => {
    if (customerId) {
      apiGet(`/api/customers/${customerId}`).then(handleApiResponse).then((d) => {
        setForm(prev => ({ ...prev, customerName: d.fullName || d.firstName || '' }));
        setCustomerSearch((d.fullName || d.firstName || '' as string));
      }).catch(() => { crmToast.error(crmMessages.fetchFailed); });
    }
    if (contractId) {
      apiGet(`/api/contracts/${contractId}`).then(handleApiResponse).then((d) => {
        setForm(prev => ({ ...prev, contractTitle: d.code || (d.property)?.title || '' }));
        setContractSearch(d.code || (d.property)?.title || '');
      }).catch(() => { crmToast.error(crmMessages.fetchFailed); });
    }
    if (editData) {
      setForm({
        customerId: editData.customerId || '', customerName: editData.customer?.fullName || '',
        contractId: editData.contractId || '', contractTitle: editData.contract?.code || '',
        type: editData.type || 'CALL', description: editData.description || '',
        dueDate: editData.dueDate ? new Date(editData.dueDate).toISOString().slice(0,10) : '',
        userId: editData.userId || userId || '',
        contactedPerson: editData.contactedPerson || '',
        wasAnswered: editData.wasAnswered || false,
        callResult: editData.callResult || '',
        callSummary: editData.callSummary || '',
      });
      if (editData.customer) setCustomerSearch(editData.customer.fullName || '');
      if (editData.contract) setContractSearch(editData.contract.code || '');
    }
  }, [customerId, contractId, editData, userId]);

  const searchCustomer = useCallback(async () => {
    if (!customerSearch) return;
    try {
      const data = await handleApiResponse(await apiGet(`/api/customers?search=${customerSearch}&pageSize=10`));
      setCustomerResults((data.data || [] as Customer[]));
    } catch (err) { console.error('Customer search error:', err); }
  }, [customerSearch]);

  const searchContract = useCallback(async () => {
    if (!contractSearch) return;
    try {
      const data = await handleApiResponse(await apiGet(`/api/contracts?search=${contractSearch}&pageSize=10`));
      setContractResults((data.data || [] as RentalContract[]));
    } catch(e) { console.error(e); }
  }, [contractSearch]);

  useEffect(() => {
    if (customerSearch.length >= 2 && !form.customerId) {
      const t = setTimeout(searchCustomer, 300);
      return () => clearTimeout(t);
    }
    setCustomerResults([]);
  }, [customerSearch, searchCustomer, form.customerId]);

  useEffect(() => {
    if (contractSearch.length >= 2 && !form.contractId) {
      const t = setTimeout(searchContract, 300);
      return () => clearTimeout(t);
    }
    setContractResults([]);
  }, [contractSearch, searchContract, form.contractId]);

  const setField = (field: string, value: any) => setForm(prev => ({ ...prev, [field]: value }));
  const clearError = (field: string) => { if (fieldErrors[field]) setFieldErrors(prev => ({ ...prev, [field]: '' })); };

  const isContractFollowup = form.contractId || targetType === 'contract' || form.type === 'CONTRACT_RENEWAL';

  const validateForm = () => {
    const errors: Record<string, string> = {};
    if (!form.customerId && !form.contractId) errors.customerId = 'مشتری یا قرارداد الزامی است';
    if (!form.dueDate) errors.dueDate = 'تاریخ الزامی است';
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validateForm()) return;
    setLoading(true);
    try {
      const payload = {
        customerId: form.customerId || null, contractId: form.contractId || null,
        propertyId: propertyId || null,
        type: form.type, description: form.description || null,
        dueDate: form.dueDate, userId: form.userId || userId || null,
        contactedPerson: isContractFollowup ? form.contactedPerson || null : null,
        wasAnswered: isContractFollowup ? form.wasAnswered : false,
        callResult: isContractFollowup ? form.callResult || null : null,
        callSummary: isContractFollowup ? form.callSummary || null : null,
      };
      const url = editData ? `/api/followups/${editData.id}` : '/api/followups';
      const res = editData ? await apiPut(url, payload) : await apiPost(url, payload);
      await handleApiResponse(res);
      crmToast.success(editData ? crmMessages.updated(crmMessages.entities.followUp) : crmMessages.created(crmMessages.entities.followUp));
      onClose();
    } catch(e: any) { crmToast.error(e.message || crmMessages.serverError); } finally { setLoading(false); }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') { e.preventDefault(); handleSubmit(); }
  };

  return (
    <motion.div className="space-y-5" dir="rtl" initial={{ opacity: 0, scale: 0.96, filter: 'blur(4px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }} transition={{ type: 'spring', stiffness: 350, damping: 25 }} onKeyDown={handleKeyDown}>
      <div className="crm-section-header"><div className="crm-section-header-dot"/><span className="crm-section-header-title">اطلاعات پیگیری</span></div>

      {/* Target type selector */}
      {!customerId && !contractId && (
        <div className="flex items-center gap-2">
          <Label className="crm-field-label">نوع هدف:</Label>
          <Button size="sm" variant={targetType === 'customer' ? 'default' : 'outline'} onClick={() => setTargetType('customer')} aria-pressed={targetType === 'customer'} aria-label="پیگیری مشتری">مشتری</Button>
          <Button size="sm" variant={targetType === 'contract' ? 'default' : 'outline'} onClick={() => setTargetType('contract')} aria-pressed={targetType === 'contract'} aria-label="پیگیری قرارداد">قرارداد</Button>
        </div>
      )}

      {/* Customer search */}
      {targetType === 'customer' && (
        <div className="crm-field-group">
          <Label className="crm-field-label">مشتری</Label>
          <div className="relative">
            <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input value={customerSearch} onChange={e => { setCustomerSearch(e.target.value); if (form.customerId) { setField('customerId', ''); setField('customerName', ''); } }} placeholder="نام یا تلفن مشتری..." className="crm-input pr-10" aria-label="جست‌وجوی مشتری" />
          </div>
          {customerResults.length > 0 && (
            <div className="mt-2 border border-crm-border rounded-lg max-h-40 overflow-y-auto" role="listbox" aria-label="نتایج جست‌وجوی مشتری">
              {customerResults.map(c => (
                <div key={c.id} className="p-2.5 hover:bg-crm-primary/10 cursor-pointer border-b border-crm-border/50 flex justify-between transition-colors"
                  role="option" aria-selected={false} aria-label={`${c.fullName} - ${c.phonePrimary}`}
                  onClick={() => { setField('customerId', c.id); setField('customerName', c.fullName); setCustomerSearch(c.fullName); setCustomerResults([]); }}>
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
        </div>
      )}

      {/* Contract search */}
      {targetType === 'contract' && (
        <div className="crm-field-group">
          <Label className="crm-field-label">قرارداد</Label>
          <div className="relative">
            <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input value={contractSearch} onChange={e => { setContractSearch(e.target.value); if (form.contractId) { setField('contractId', ''); setField('contractTitle', ''); } }} placeholder="جستجو قرارداد..." className="crm-input pr-10" aria-label="جست‌وجوی قرارداد" />
          </div>
          {contractResults.length > 0 && (
            <div className="mt-2 border border-crm-border rounded-lg max-h-40 overflow-y-auto" role="listbox" aria-label="نتایج جست‌وجوی قرارداد">
              {contractResults.map(c => (
                <div key={c.id} className="p-2.5 hover:bg-crm-primary/10 cursor-pointer border-b border-crm-border/50 transition-colors"
                  role="option" aria-selected={false} aria-label={`${c.code || c.id} — ${c.tenant?.fullName || ''}`}
                  onClick={() => { setField('contractId', c.id); setField('contractTitle', c.code || c.property?.title || ''); setContractSearch(c.code || c.property?.title || ''); setContractResults([]); }}>
                  <span className="text-sm">{c.code || c.id} — {c.tenant?.fullName || ''}</span>
                </div>
              ))}
            </div>
          )}
          {form.contractTitle && (
            <div className="flex items-center gap-2 p-2.5 bg-crm-primary/5 rounded-lg mt-2">
              <Check className="w-4 h-4 text-crm-primary" aria-hidden="true" />
              <span className="text-sm font-medium">{form.contractTitle}</span>
              {!contractId && <Button variant="ghost" size="sm" onClick={() => { setField('contractId', ''); setField('contractTitle', ''); setContractSearch(''); }} aria-label="حذف قرارداد">حذف</Button>}
            </div>
          )}
        </div>
      )}

      <div className="crm-field-group">
        <Label className="crm-field-label crm-required" aria-required="true">نوع پیگیری</Label>
        <Select value={form.type} onValueChange={v => setField('type', v)}>
          <SelectTrigger className="crm-select-trigger" aria-label="نوع پیگیری"><SelectValue /></SelectTrigger>
          <SelectContent className="bg-crm-surface border border-crm-border">{Object.entries(FOLLOWUP_TYPES).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
        </Select>
      </div>

      {/* Contract follow-up specific fields */}
      {isContractFollowup && (
        <div className="border border-crm-border/30 rounded-lg p-4 space-y-5 bg-crm-primary/5">
          <h3 className="font-medium text-sm flex items-center gap-2">اطلاعات پیگیری قرارداد</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="crm-field-group">
              <Label className="crm-field-label">شخص تماس‌گرفته</Label>
              <Select value={form.contactedPerson} onValueChange={v => setField('contactedPerson', v)}>
                <SelectTrigger className="crm-select-trigger" aria-label="شخص تماس‌گرفته"><SelectValue placeholder="موجر/مستأجر..." /></SelectTrigger>
                <SelectContent className="bg-crm-surface border border-crm-border">{Object.entries(CONTACTED_PERSON_MAP).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="crm-field-group">
              <Label className="crm-field-label">نتیجه تماس (تمدید)</Label>
              <Select value={form.callResult} onValueChange={v => setField('callResult', v)}>
                <SelectTrigger className="crm-select-trigger" aria-label="نتیجه تماس تمدید"><SelectValue placeholder="نتیجه تماس..." /></SelectTrigger>
                <SelectContent className="bg-crm-surface border border-crm-border">{Object.entries(RENEWAL_RESULT_MAP).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Switch className="data-[state=checked]:bg-crm-primary" checked={form.wasAnswered} onCheckedChange={v => setField('wasAnswered', v)} aria-label="پاسخ داده شد" />
            <Label className="crm-field-label">پاسخ داده شد</Label>
          </div>
          <div className="crm-field-group">
            <Label className="crm-field-label">خلاصه تماس</Label>
            <AnimatedInputWrapper><Textarea value={form.callSummary} onChange={e => setField('callSummary', e.target.value)} placeholder="خلاصه مکالمه..." rows={3} className="crm-input min-h-[80px]" aria-label="خلاصه تماس" /></AnimatedInputWrapper>
          </div>
        </div>
      )}

      <div className="crm-field-group">
        <Label className="crm-field-label crm-required" aria-required="true">تاریخ پیگیری</Label>
        <JalaliDatePicker value={form.dueDate} onChange={(v) => { setField('dueDate', v); clearError('dueDate'); }} placeholder="انتخاب تاریخ پیگیری" />
        <p className="crm-field-hint">تاریخ به شمسی</p>
        {fieldErrors.dueDate && <p id="followup-date-error" className="crm-field-error-text" role="alert"><AlertCircle className="w-3.5 h-3.5"/>{fieldErrors.dueDate}</p>}
      </div>

      <div className="crm-section-header"><div className="crm-section-header-dot"/><span className="crm-section-header-title">توضیحات</span></div>
      <div className="crm-field-group"><Label className="crm-field-label">توضیحات</Label><AnimatedInputWrapper><Textarea value={form.description} onChange={e => setField('description', e.target.value)} placeholder="توضیحات پیگیری..." rows={3} className="crm-input min-h-[80px]" aria-label="توضیحات پیگیری" /></AnimatedInputWrapper></div>

      <div className="flex gap-2 justify-end">
        <Button className="bg-crm-surface border border-crm-border text-muted-foreground hover:bg-crm-primary/5" onClick={onClose}>انصراف</Button>
        <Button onClick={handleSubmit} disabled={loading} className="crm-btn-primary" aria-label={editData ? 'به‌روزرسانی پیگیری' : 'ایجاد پیگیری'}>
          {loading && <Loader2 className="animate-spin h-4 w-4 mr-2" />}
          {editData ? 'به‌روزرسانی پیگیری' : 'ایجاد پیگیری'}
        </Button>
      </div>
    </motion.div>
  );
}
