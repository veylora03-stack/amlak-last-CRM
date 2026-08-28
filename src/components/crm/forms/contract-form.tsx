'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Loader2, Search, Check, AlertCircle, ChevronRight, ChevronLeft } from 'lucide-react';
import { crmToast, crmMessages } from '@/lib/crm-toast';
import { formatPhone, formatMoney, formatMoneyInput, parseMoneyInput } from '@/lib/utils-crm';
import { apiGet, apiPost, apiPut, handleApiResponse } from '@/lib/api-client';
import { motion } from 'framer-motion';
import { AnimatedInputWrapper } from '../animations-input';
import { JalaliDatePicker } from '../jalali-date-picker';
import type { Customer, CustomerRequirement, Property, User } from '@/types/crm-core';

interface ContractFormProps {
  onClose: () => void;
  userId?: string;
  editData?: any;
  onSaved?: () => void;
}

const STEPS = [
  { key: 1, label: 'ملک و مالک' },
  { key: 2, label: 'مستاجر و تاریخ' },
  { key: 3, label: 'مالی و ثبت' },
];

const PAYMENT_MAP: Record<string, string> = {
  CASH: 'نقد', BANK_TRANSFER: 'کارت به کارت', CARD: 'کارت', CHECK: 'چک', BANK_DRAFT: 'سفته', OTHER: 'دیگر'
};

export function ContractForm({ onClose, userId, editData, onSaved }: ContractFormProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [tenantSearch, setTenantSearch] = useState('');
  const [tenantResults, setTenantResults] = useState<Customer[]>([]);
  const [requirementSearch, setRequirementSearch] = useState('');
  const [requirementResults, setRequirementResults] = useState<CustomerRequirement[]>([]);
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [form, setForm] = useState({
    propertyId: '', propertyTitle: '',
    landlordId: '', landlordName: '',
    tenantId: '', tenantName: '',
    consultantId: '', requirementId: '',
    startDate: '', durationMonths: '12',
    endDate: '',
    mortgageAmount: '', rentAmount: '',
    paymentMethod: '', conditions: '', description: '',
  });

  useEffect(() => {
    if (editData) {
      const end = new Date(editData.endDate);
      const start = new Date(editData.startDate);
      setForm({
        propertyId: editData.propertyId || '', propertyTitle: editData.property?.title || '',
        landlordId: editData.landlordId || '', landlordName: editData.landlord?.fullName || '',
        tenantId: editData.tenantId || '', tenantName: editData.tenant?.fullName || '',
        consultantId: editData.consultantId || '', requirementId: editData.requirementId || '',
        startDate: start.toISOString().slice(0,10), durationMonths: editData.durationMonths?.toString() || '12',
        endDate: end.toISOString().slice(0,10),
        mortgageAmount: editData.mortgageAmount?.toString() || '', rentAmount: editData.rentAmount?.toString() || '',
        paymentMethod: editData.paymentMethod || '', conditions: editData.conditions || '',
        description: editData.description || '',
      });
    }
  }, [editData]);

  useEffect(() => {
    apiGet('/api/users').then(handleApiResponse).then((d) => setUsers((Array.isArray(d) ? d : d.data || [] as User[]))).catch(() => { crmToast.error(crmMessages.fetchFailed); });
    apiGet('/api/properties?pageSize=100&listingType=rental').then(handleApiResponse).then((d) => {
      const props = d.data || [];
      setProperties((props as Property[]));
      if (editData?.propertyId) {
        const prop = (props as any[]).find((p: any) => p.id === editData.propertyId);
        if (prop) setSelectedProperty(prop);
      }
    }).catch(() => { crmToast.error(crmMessages.fetchFailed); });
  }, []);

  // Auto-calculate end date
  useEffect(() => {
    if (form.startDate && form.durationMonths) {
      const start = new Date(form.startDate);
      start.setMonth(start.getMonth() + parseInt(form.durationMonths));
      setForm(prev => ({ ...prev, endDate: start.toISOString().slice(0,10) }));
    }
  }, [form.startDate, form.durationMonths]);

  const searchTenant = useCallback(async () => {
    if (!tenantSearch) return;
    try {
      const data = await handleApiResponse(await apiGet(`/api/customers?search=${tenantSearch}&pageSize=10`));
      setTenantResults((data.data || [] as Customer[]));
    } catch (err) { console.error('Tenant search error:', err); }
  }, [tenantSearch]);

  useEffect(() => {
    if (tenantSearch.length >= 2) { const t = setTimeout(searchTenant, 300); return () => clearTimeout(t); }
    setTenantResults([]);
  }, [tenantSearch, searchTenant]);

  const searchRequirement = useCallback(async () => {
    if (!requirementSearch) return;
    try {
      const data = await handleApiResponse(await apiGet(`/api/requirements?search=${requirementSearch}&pageSize=10`));
      setRequirementResults((data.data || [] as CustomerRequirement[]));
    } catch (err) { console.error('Requirement search error:', err); }
  }, [requirementSearch]);

  useEffect(() => {
    if (requirementSearch.length >= 2) { const t = setTimeout(searchRequirement, 300); return () => clearTimeout(t); }
    setRequirementResults([]);
  }, [requirementSearch, searchRequirement]);

  const setField = (field: string, value: any) => setForm(prev => ({ ...prev, [field]: value }));
  const clearError = (field: string) => { if (fieldErrors[field]) setFieldErrors(prev => ({ ...prev, [field]: '' })); };

  const handlePropertySelect = (prop: any) => {
    setSelectedProperty(prop);
    setField('propertyId', prop.id);
    setField('propertyTitle', prop.title || prop.code);
    if (prop.landlordId) {
      setField('landlordId', prop.landlordId);
      setField('landlordName', (prop.landlord)?.fullName || prop.landlordName || '');
    } else if (prop.landlord) {
      setField('landlordId', prop.landlord.id);
      setField('landlordName', prop.landlord.fullName);
    }
    if (prop.rentalInfo) {
      if (prop.rentalInfo.mortgageAmount) setField('mortgageAmount', prop.rentalInfo.mortgageAmount.toString());
      if (prop.rentalInfo.rentAmount) setField('rentAmount', prop.rentalInfo.rentAmount.toString());
    }
    clearError('propertyId');
  };

  /* ── Step Validation ── */
  const validateStep = (step: number) => {
    const errors: Record<string, string> = {};
    if (step === 1) {
      if (!form.propertyId) errors.propertyId = 'ملک الزامی است';
    }
    if (step === 2) {
      if (!form.tenantId) errors.tenantId = 'مستاجر الزامی است';
      if (!form.startDate) errors.startDate = 'تاریخ شروع الزامی است';
    }
    // ── F7 FIX: Step 3 financial validation ──
    if (step === 3) {
      if (!form.mortgageAmount && !form.rentAmount) errors.mortgageAmount = 'مبلغ رهن یا اجاره الزامی است';
      if (form.mortgageAmount && Number(form.mortgageAmount) < 0) errors.mortgageAmount = 'مبلغ رهن نمی‌تواند منفی باشد';
      if (form.rentAmount && Number(form.rentAmount) < 0) errors.rentAmount = 'مبلغ اجاره نمی‌تواند منفی باشد';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const goNext = () => { if (validateStep(currentStep)) setCurrentStep(Math.min(currentStep + 1, 3)); };
  const goPrev = () => setCurrentStep(Math.max(currentStep - 1, 1));

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && currentStep < 3) {
      e.preventDefault();
      goNext();
    }
  };

  const handleSubmit = async () => {
    if (!validateStep(1)) { setCurrentStep(1); return; }
    if (!validateStep(2)) { setCurrentStep(2); return; }
    // ── F7 FIX: Also validate step 3 before submit ──
    if (!validateStep(3)) { setCurrentStep(3); return; }
    setLoading(true);
    try {
      const payload = {
        propertyId: form.propertyId, landlordId: form.landlordId, tenantId: form.tenantId,
        consultantId: form.consultantId || null, requirementId: form.requirementId || null,
        startDate: form.startDate, endDate: form.endDate,
        durationMonths: parseInt(form.durationMonths),
        mortgageAmount: parseMoneyInput(form.mortgageAmount) || '0',
        rentAmount: parseMoneyInput(form.rentAmount) || '0',
        paymentMethod: form.paymentMethod || null,
        conditions: form.conditions || null, description: form.description || null,
        createdById: userId,
      };
      const url = editData ? `/api/contracts/${editData.id}` : '/api/contracts';
      const res = editData ? await apiPut(url, payload) : await apiPost(url, payload);
      await handleApiResponse(res);
      crmToast.success(editData ? crmMessages.updated(crmMessages.entities.contract) : crmMessages.created(crmMessages.entities.contract));
      if (onSaved) onSaved(); else onClose();
    } catch(e: any) { crmToast.error(e.message || crmMessages.serverError); } finally { setLoading(false); }
  };

  /* ── Step Wizard ── */
  const renderWizard = () => (
    <div className="crm-step-wizard" role="progressbar" aria-valuenow={currentStep} aria-valuemin={1} aria-valuemax={3} aria-label="مراحل ثبت قرارداد">
      {STEPS.map((s) => (
        <div key={s.key}
          className={`crm-step-wizard-item ${
            currentStep === s.key ? 'crm-step-wizard-item-active' :
            currentStep > s.key ? 'crm-step-wizard-item-completed' : ''
          }`}
          aria-current={currentStep === s.key ? 'step' : undefined}
        >
          <div className={`crm-step-circle ${
            currentStep === s.key ? 'crm-step-circle-active' :
            currentStep > s.key ? 'crm-step-circle-completed' : ''
          }`}>
            {currentStep > s.key ? <Check className="w-4 h-4" /> : s.key}
          </div>
          <span className={`crm-step-label ${
            currentStep === s.key ? 'crm-step-label-active' :
            currentStep > s.key ? 'crm-step-label-completed' : ''
          }`}>{s.label}</span>
        </div>
      ))}
    </div>
  );

  /* ── Step 1: Property & Landlord ── */
  const renderStep1 = () => (
    <div className="crm-step-content space-y-5">
      <div className="crm-section-header">
        <div className="crm-section-header-dot" />
        <span className="crm-section-header-title">ملک</span>
      </div>
      <div className="crm-field-group">
        <Label className="crm-field-label crm-required" aria-required="true">ملک</Label>
        <Select value={form.propertyId} onValueChange={async (v) => {
          const prop = properties.find(p => p.id === v);
          if (prop) handlePropertySelect(prop);
        }}>
          <SelectTrigger id="contract-property" className={`crm-select-trigger ${fieldErrors.propertyId ? 'crm-input-error' : ''}`} aria-describedby={fieldErrors.propertyId ? 'contract-property-error' : undefined} aria-invalid={!!fieldErrors.propertyId}><SelectValue placeholder="انتخاب ملک" /></SelectTrigger>
          <SelectContent className="bg-crm-surface border border-crm-border max-h-60">
            {properties.map(p => (
              <SelectItem key={p.id} value={p.id}>{p.code} - {p.title || p.address || 'بدون عنوان'}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {form.propertyTitle && (
          <div className="flex items-center gap-2 p-2.5 bg-crm-primary/5 rounded-lg mt-2">
            <Check className="w-4 h-4 text-crm-primary" aria-hidden="true" />
            <span className="text-sm font-medium">{form.propertyTitle}</span>
          </div>
        )}
        {fieldErrors.propertyId && <p id="contract-property-error" className="crm-field-error-text" role="alert"><AlertCircle className="w-3.5 h-3.5" />{fieldErrors.propertyId}</p>}
      </div>

      {/* Landlord - auto from property */}
      <div className="crm-field-group">
        <Label className="crm-field-label">مالک (از ملک)</Label>
        {form.landlordName ? (
          <div className="flex items-center gap-2 p-2.5 bg-crm-surface/80 rounded-lg border border-crm-border/30">
            <Check className="w-4 h-4 text-crm-primary" aria-hidden="true" />
            <span className="text-sm font-medium">{form.landlordName}</span>
          </div>
        ) : (
          <p className="crm-field-hint">ابتدا ملک را انتخاب کنید</p>
        )}
      </div>

      {/* Consultant */}
      <div className="crm-field-group">
        <Label className="crm-field-label">مشاور</Label>
        <Select value={form.consultantId} onValueChange={v => setField('consultantId', v)}>
          <SelectTrigger className="crm-select-trigger" aria-label="مشاور مسئول"><SelectValue placeholder="—" /></SelectTrigger>
          <SelectContent className="bg-crm-surface border border-crm-border">{users.filter(u => u.role === 'CONSULTANT' || u.role === 'MANAGER').map(u => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}</SelectContent>
        </Select>
      </div>

      {/* Requirement (optional) */}
      <div className="crm-field-group">
        <Label className="crm-field-label">درخواست مرتبط (اختیاری)</Label>
        <div className="relative">
          <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input value={requirementSearch} onChange={e => setRequirementSearch(e.target.value)} placeholder="جستجو درخواست..." className="crm-input pr-10" aria-label="جستجو درخواست" />
        </div>
        {requirementResults.length > 0 && (
          <div className="mt-2 border border-crm-border rounded-lg max-h-40 overflow-y-auto" role="listbox" aria-label="نتایج جست‌وجوی درخواست">
            {requirementResults.map(r => (
              <div key={r.id} className="p-2.5 hover:bg-crm-primary/10 cursor-pointer border-b border-crm-border/50 transition-colors"
                role="option" aria-selected={false} aria-label={`${r.code || r.id} — ${r.customer?.fullName || ''}`}
                onClick={() => { setField('requirementId', r.id); setRequirementSearch(r.code || r.id); setRequirementResults([]); }}>
                <span className="text-sm">{r.code || r.id} — {r.customer?.fullName || ''}</span>
              </div>
            ))}
          </div>
        )}
        {form.requirementId && (
          <div className="flex items-center gap-2 p-2 bg-crm-surface/80 rounded-lg border border-crm-border/30 mt-2">
            <Badge variant="outline">درخواست: {form.requirementId}</Badge>
            <Button variant="ghost" size="sm" onClick={() => { setField('requirementId', ''); setRequirementSearch(''); }} aria-label="حذف درخواست">حذف</Button>
          </div>
        )}
      </div>
    </div>
  );

  /* ── Step 2: Tenant & Dates ── */
  const renderStep2 = () => (
    <div className="crm-step-content space-y-5">
      <div className="crm-section-header">
        <div className="crm-section-header-dot" />
        <span className="crm-section-header-title">مستاجر</span>
      </div>
      <div className="crm-field-group">
        <Label className="crm-field-label crm-required" aria-required="true">مستاجر</Label>
        <div className="relative">
          <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input id="contract-tenant" value={tenantSearch} onChange={e => { setTenantSearch(e.target.value); if (form.tenantId) { setField('tenantId', ''); setField('tenantName', ''); } }} placeholder="نام یا تلفن مستاجر..." className={`crm-input pr-10 ${fieldErrors.tenantId ? 'crm-input-error' : ''}`} aria-describedby={fieldErrors.tenantId ? 'contract-tenant-error' : undefined} aria-invalid={!!fieldErrors.tenantId} aria-label="جست‌وجوی مستاجر" />
        </div>
        {tenantResults.length > 0 && (
          <div className="mt-2 border border-crm-border rounded-lg max-h-40 overflow-y-auto" role="listbox" aria-label="نتایج جست‌وجوی مستاجر">
            {tenantResults.map(c => (
              <div key={c.id} className="p-2.5 hover:bg-crm-primary/10 cursor-pointer border-b border-crm-border/50 flex justify-between transition-colors"
                role="option" aria-selected={false} aria-label={`${c.fullName} - ${c.phonePrimary}`}
                onClick={() => { setField('tenantId', c.id); setField('tenantName', c.fullName); setTenantSearch(c.fullName); setTenantResults([]); clearError('tenantId'); }}>
                <span className="text-sm font-medium">{c.fullName}</span>
                <span className="text-muted-foreground text-sm" dir="ltr">{formatPhone(c.phonePrimary)}</span>
              </div>
            ))}
          </div>
        )}
        {form.tenantName && (
          <div className="flex items-center gap-2 p-2.5 bg-crm-primary/5 rounded-lg mt-2">
            <Check className="w-4 h-4 text-crm-primary" aria-hidden="true" />
            <span className="text-sm font-medium">{form.tenantName}</span>
            <Button variant="ghost" size="sm" onClick={() => { setField('tenantId', ''); setField('tenantName', ''); setTenantSearch(''); }} aria-label="حذف مستاجر">حذف</Button>
          </div>
        )}
        {fieldErrors.tenantId && <p id="contract-tenant-error" className="crm-field-error-text" role="alert"><AlertCircle className="w-3.5 h-3.5" />{fieldErrors.tenantId}</p>}
      </div>

      <div className="crm-section-header">
        <div className="crm-section-header-dot" />
        <span className="crm-section-header-title">تاریخ‌ها</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
        <div className="crm-field-group">
          <Label className="crm-field-label crm-required" aria-required="true">تاریخ شروع</Label>
          <JalaliDatePicker value={form.startDate} onChange={(v) => { setField('startDate', v); clearError('startDate'); }} />
          {fieldErrors.startDate && <p id="contract-start-error" className="crm-field-error-text" role="alert"><AlertCircle className="w-3.5 h-3.5" />{fieldErrors.startDate}</p>}
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">مدت (ماه)</Label>
          <Input type="number" value={form.durationMonths} onChange={e => setField('durationMonths', e.target.value)} min="1" max="36" className="crm-input" aria-label="مدت اجاره بر حسب ماه" />
          <p className="crm-field-hint">مدت اجاره بر حسب ماه</p>
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">تاریخ پایان (محاسبه)</Label>
          <JalaliDatePicker value={form.endDate} readOnly />
          <p className="crm-field-hint">بر اساس مدت و تاریخ شروع محاسبه می‌شود</p>
        </div>
      </div>
    </div>
  );

  /* ── Step 3: Financial & Description ── */
  const renderStep3 = () => (
    <div className="crm-step-content space-y-5">
      <div className="crm-section-header">
        <div className="crm-section-header-dot" />
        <span className="crm-section-header-title">اطلاعات مالی</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="crm-field-group">
          <Label className="crm-field-label">مبلغ رهن (تومان)</Label>
          <Input value={formatMoneyInput(form.mortgageAmount)} onChange={e => setField('mortgageAmount', parseMoneyInput(e.target.value))} dir="ltr" className="crm-input" aria-label="مبلغ رهن" />
          <p className="crm-field-hint">فقط عدد وارد کنید، جداکننده خودکار است</p>
          {selectedProperty?.rentalInfo?.mortgageAmount && !form.mortgageAmount && (
            <p className="crm-field-hint">پیش‌فرض از ملک: {formatMoney(selectedProperty.rentalInfo.mortgageAmount)}</p>
          )}
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">مبلغ اجاره ماهانه (تومان)</Label>
          <Input value={formatMoneyInput(form.rentAmount)} onChange={e => setField('rentAmount', parseMoneyInput(e.target.value))} dir="ltr" className="crm-input" aria-label="مبلغ اجاره ماهانه" />
          <p className="crm-field-hint">فقط عدد وارد کنید، جداکننده خودکار است</p>
          {selectedProperty?.rentalInfo?.rentAmount && !form.rentAmount && (
            <p className="crm-field-hint">پیش‌فرض از ملک: {formatMoney(selectedProperty.rentalInfo.rentAmount)}</p>
          )}
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">روش پرداخت</Label>
          <Select value={form.paymentMethod} onValueChange={v => setField('paymentMethod', v)}>
            <SelectTrigger className="crm-select-trigger" aria-label="روش پرداخت"><SelectValue placeholder="—" /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border">{Object.entries(PAYMENT_MAP).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>

      <div className="crm-section-header">
        <div className="crm-section-header-dot" />
        <span className="crm-section-header-title">توضیحات</span>
      </div>
      <div className="crm-field-group">
        <Label className="crm-field-label">شرایط</Label>
        <AnimatedInputWrapper><Textarea value={form.conditions} onChange={e => setField('conditions', e.target.value)} placeholder="شرایط خاص قرارداد..." className="crm-input min-h-[80px]" aria-label="شرایط قرارداد" /></AnimatedInputWrapper>
      </div>
      <div className="crm-field-group">
        <Label className="crm-field-label">توضیحات</Label>
        <AnimatedInputWrapper><Textarea value={form.description} onChange={e => setField('description', e.target.value)} placeholder="توضیحات..." className="crm-input min-h-[80px]" aria-label="توضیحات قرارداد" /></AnimatedInputWrapper>
      </div>

      {/* Summary card */}
      <div className="p-4 bg-crm-surface/60 rounded-lg border border-crm-border/30 space-y-2">
        <h4 className="text-sm font-semibold crm-text-primary">خلاصه قرارداد</h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-1 text-xs">
          <div><span className="text-muted-foreground">ملک: </span><b>{form.propertyTitle || '—'}</b></div>
          <div><span className="text-muted-foreground">مالک: </span><b>{form.landlordName || '—'}</b></div>
          <div><span className="text-muted-foreground">مستاجر: </span><b>{form.tenantName || '—'}</b></div>
          <div><span className="text-muted-foreground">مدت: </span><b>{form.durationMonths} ماه</b></div>
          <div><span className="text-muted-foreground">رهن: </span><b>{form.mortgageAmount ? formatMoneyInput(form.mortgageAmount) : '—'}</b></div>
          <div><span className="text-muted-foreground">اجاره: </span><b>{form.rentAmount ? formatMoneyInput(form.rentAmount) : '—'}</b></div>
        </div>
      </div>
    </div>
  );

  return (
    <motion.div className="space-y-5" dir="rtl" initial={{ opacity: 0, scale: 0.96, filter: 'blur(4px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }} transition={{ type: 'spring', stiffness: 350, damping: 25 }} onKeyDown={handleKeyDown}>
      {renderWizard()}

      {currentStep === 1 && renderStep1()}
      {currentStep === 2 && renderStep2()}
      {currentStep === 3 && renderStep3()}

      {/* Step navigation */}
      <div className="crm-step-nav">
        {currentStep > 1 ? (
          <Button variant="outline" onClick={goPrev} className="border-crm-border bg-crm-surface text-muted-foreground hover:bg-crm-primary/5" aria-label="مرحله قبل">
            <ChevronRight className="w-4 h-4 ml-1" />قبل
          </Button>
        ) : <div />}
        {currentStep < 3 ? (
          <Button onClick={goNext} className="crm-btn-primary" aria-label="مرحله بعد">
            بعد<ChevronLeft className="w-4 h-4 mr-1" />
          </Button>
        ) : (
          <Button onClick={handleSubmit} disabled={loading} className="crm-btn-primary" aria-label={editData ? 'به‌روزرسانی قرارداد' : 'ایجاد قرارداد'}>
            {loading && <Loader2 className="animate-spin h-4 w-4 mr-2" />}
            {editData ? 'به‌روزرسانی قرارداد' : 'ایجاد قرارداد'}
          </Button>
        )}
      </div>
    </motion.div>
  );
}
