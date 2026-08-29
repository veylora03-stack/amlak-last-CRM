'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, Loader2, AlertCircle, ChevronRight, ChevronLeft, Check } from 'lucide-react';
import { crmToast, crmMessages } from '@/lib/crm-toast';
import { CUSTOMER_SOURCE_MAP, CUSTOMER_ROLE_OPTIONS, getCustomerRoleLabel, COOPERATION_STATUS_MAP, normalizePhone, formatPhone } from '@/lib/utils-crm';
import { apiGet, apiPost, apiPut, apiFetch, handleApiResponse, isAuthError, isPermissionError } from '@/lib/api-client';
import { useCRMStore } from '@/lib/store';
import { motion } from 'framer-motion';
import { AnimatedInputWrapper } from '../animations-input';
import { JalaliDatePicker } from '../jalali-date-picker';
import type { Region } from '@/types/crm-core';

interface CustomerFormProps {
  onClose: () => void;
  userId?: string;
  editData?: any;
  defaultSource?: string;
}

const STEPS = [
  { key: 1, label: 'نام و تماس' },
  { key: 2, label: 'مشخصات و منبع' },
  { key: 3, label: 'توضیحات و ثبت' },
];

const FIRST_CONTACT_METHOD_MAP: Record<string, string> = {
  CALL: 'تماس', SMS: 'پیامک', VISIT: 'بازدید حضوری', MESSENGER: 'پیام‌رسان', OTHER: 'دیگر',
};

const COOPERATION_TYPE_MAP: Record<string, string> = {
  RENTAL: 'اجاره', SALE: 'فروش', BOTH: 'اجاره و فروش', CONSULTATION: 'مشاوره',
};

const COOPERATION_RESULT_MAP: Record<string, string> = {
  SUCCESSFUL: 'موفق', FAILED: 'ناموفق', PENDING: 'در انتظار', CANCELLED: 'لغو شده',
};

export function CustomerForm({ onClose, userId, editData, defaultSource }: CustomerFormProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [regions, setRegions] = useState<Region[]>([]);
  const [phoneWarning, setPhoneWarning] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [form, setForm] = useState({
    firstName: '', lastName: '', phonePrimary: '', phoneSecondary: '', phoneFixed: '',
    nationalId: '', address: '', regionId: '', birthDate: '', gender: '',
    description: '', importance: '1', cooperationStatus: '', source: defaultSource || '',
    roles: [] as string[], tags: [] as string[], tagInput: '', roleInput: '',
    // Divar specific
    divarAdCode: '', divarAdLink: '', divarAdTitle: '',
    divarViewDate: '', contacted: false, smsSent: false,
    firstContactMethod: '', cooperationOffered: false,
    cooperationResult: '', cooperationType: '',
    // In-person / other sources
    visitReason: '', visitDate: '',
  });

  useEffect(() => {
    if (editData) {
      setForm({
        firstName: editData.firstName || '', lastName: editData.lastName || '',
        phonePrimary: editData.phonePrimary || '', phoneSecondary: editData.phoneSecondary || '',
        phoneFixed: editData.phoneFixed || '', nationalId: editData.nationalId || '',
        address: editData.address || '', regionId: editData.regionId || '',
        birthDate: editData.birthDate || '', gender: editData.gender || '',
        description: editData.description || '', importance: editData.importance?.toString() || '1',
        cooperationStatus: editData.cooperationStatus || '',
        source: editData.source?.source || editData.source || '',
        roles: editData.roles?.map((r: any) => r.role) || [], tags: editData.tags?.map((t: any) => t.tag) || [], tagInput: '', roleInput: '',
        divarAdCode: editData.divarInfo?.divarAdCode || editData.divarAdCode || '',
        divarAdLink: editData.divarInfo?.divarAdLink || editData.divarAdLink || '',
        divarAdTitle: editData.divarInfo?.divarAdTitle || editData.divarAdTitle || '',
        divarViewDate: editData.divarInfo?.divarViewDate || editData.divarViewDate || '',
        contacted: editData.divarInfo?.contacted || editData.contacted || false,
        smsSent: editData.divarInfo?.smsSent || editData.smsSent || false,
        firstContactMethod: editData.divarInfo?.firstContactMethod || editData.firstContactMethod || '',
        cooperationOffered: editData.divarInfo?.cooperationOffered || editData.cooperationOffered || false,
        cooperationResult: editData.divarInfo?.cooperationResult || editData.cooperationResult || '',
        cooperationType: editData.divarInfo?.cooperationType || editData.cooperationType || '',
        visitReason: editData.internalInfo?.visitReason || editData.visitReason || '',
        visitDate: editData.internalInfo?.visitDate || editData.visitDate || '',
      });
    }
  }, [editData]);

  useEffect(() => { apiGet('/api/regions').then(r => handleApiResponse(r)).then((d) => setRegions((Array.isArray(d) ? d : d.data || [] as Region[]))).catch(() => { crmToast.error(crmMessages.fetchFailed); }); }, []);

  // Phone duplicate check
  const checkPhoneDuplicate = useCallback(async (phone: string) => {
    if (!phone || phone.length < 8) { setPhoneWarning(null); return; }
    try {
      const data = await handleApiResponse(await apiGet(`/api/customers?search=${normalizePhone(phone)}&pageSize=5`));
      const existing = (data.data || []).filter((c: any) =>
        normalizePhone((c.phonePrimary as string)) === normalizePhone(phone) ||
        normalizePhone((c.phoneSecondary as string)) === normalizePhone(phone)
      );
      if (existing.length > 0 && (!editData || existing[0].id !== editData.id)) {
        setPhoneWarning(existing[0]);
      } else { setPhoneWarning(null); }
    } catch (err) { console.error('Phone duplicate check error:', err); }
  }, [editData]);

  useEffect(() => {
    if (form.phonePrimary.length >= 8) {
      const t = setTimeout(() => checkPhoneDuplicate(form.phonePrimary), 500);
      return () => clearTimeout(t);
    }
    setPhoneWarning(null);
  }, [form.phonePrimary, checkPhoneDuplicate]);

  const setField = (field: string, value: any) => setForm(prev => ({ ...prev, [field]: value }));
  const clearError = (field: string) => { if (fieldErrors[field]) setFieldErrors(prev => ({ ...prev, [field]: '' })); };
  const fullName = `${form.firstName} ${form.lastName}`.trim();

  /* ── نقش دستی (سفارشی): افزودن نقش جدید خارج از ۴ نقش استاندارد ── */
  const addCustomRole = () => {
    const v = form.roleInput.trim();
    if (!v) return;
    if (form.roles.includes(v)) { crmToast.warning('این نقش قبلاً اضافه شده است'); return; }
    if (v.length > 50) { crmToast.error('نقش حداکثر ۵۰ کاراکتر می‌تواند باشد'); return; }
    setField('roles', [...form.roles, v]);
    setField('roleInput', '');
  };
  const handleRoleInputKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation(); // جلوگیری از رفتن به مرحله بعد هنگام Enter در ورودی نقش
      addCustomRole();
    }
  };

  /* ── Step Validation ── */
  const validateStep = (step: number) => {
    const errors: Record<string, string> = {};
    if (step === 1) {
      if (!form.firstName && !form.lastName) errors.firstName = 'نام یا نام خانوادگی الزامی است';
      if (!form.phonePrimary) errors.phonePrimary = 'تلفن اصلی الزامی است';
      // ── F5 FIX: Phone format validation ──
      if (form.phonePrimary && !/^09[0-9]{9}$/.test(form.phonePrimary.replace(/\s/g, ''))) errors.phonePrimary = 'شماره موبایل باید ۱۱ رقمی و با ۰۹ شروع شود';
      if (form.phoneSecondary && form.phoneSecondary.trim() && !/^09[0-9]{9}$/.test(form.phoneSecondary.replace(/\s/g, ''))) errors.phoneSecondary = 'شماره موبایل باید ۱۱ رقمی و با ۰۹ شروع شود';
      // ── F6 FIX: nationalId format validation (10 digits) ──
      if (form.nationalId && form.nationalId.trim() && !/^[0-9]{10}$/.test(form.nationalId.trim())) errors.nationalId = 'کد ملی باید دقیقاً ۱۰ رقم باشد';
    }
    if (step === 2) {
      if (!form.source) errors.source = 'منبع ورود الزامی است';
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
    setLoading(true);
    try {
      const payload = {
        firstName: form.firstName, lastName: form.lastName, fullName,
        phonePrimary: normalizePhone(form.phonePrimary),
        phoneSecondary: form.phoneSecondary ? normalizePhone(form.phoneSecondary) : null,
        phoneFixed: form.phoneFixed || null, nationalId: form.nationalId || null,
        address: form.address || null, regionId: form.regionId || null,
        birthDate: form.birthDate || null, gender: form.gender || null,
        description: form.description || null, importance: parseInt(form.importance),
        cooperationStatus: form.cooperationStatus || null, source: form.source,
        roles: form.roles, tags: form.tags, createdById: userId,
        divarInfo: form.source === 'DIVAR' ? {
          divarAdCode: form.divarAdCode, divarAdLink: form.divarAdLink,
          divarAdTitle: form.divarAdTitle, divarViewDate: form.divarViewDate,
          contacted: form.contacted, smsSent: form.smsSent,
          firstContactMethod: form.firstContactMethod,
          cooperationOffered: form.cooperationOffered,
          cooperationResult: form.cooperationResult,
          cooperationType: form.cooperationType,
        } : null,
        internalInfo: (form.source === 'IN_PERSON' || (form.source && form.source !== 'DIVAR')) ? {
          visitReason: form.visitReason || null, visitDate: form.visitDate || null,
        } : null,
      };

      const url = editData ? `/api/customers/${editData.id}` : '/api/customers';
      const method = editData ? 'PUT' : 'POST';
      const res = await apiFetch(url, { method, body: JSON.stringify(payload) });
      if (isAuthError(res)) {
        useCRMStore.getState().logout();
        crmToast.error('نشست شما منقضی شده است. لطفاً مجدداً وارد سیستم شوید');
        return;
      }
      if (isPermissionError(res)) {
        const errData = await res.json();
        crmToast.error(errData.error || 'شما دسترسی لازم برای این عملیات را ندارید');
        return;
      }
      if (res.status === 409) {
        const d = await res.json();
        if (d.warning) {
          crmToast.warning(`شماره تلفن تکراری — مشتری ${d.existingCustomerCode || ''} قبلاً با این شماره ثبت شده`);
          return;
        }
        crmToast.error(d.error || crmMessages.genericError); return;
      }
      if (!res.ok) { const d = await res.json(); crmToast.error(d.error || crmMessages.genericError); return; }
      crmToast.success(editData ? crmMessages.updated(crmMessages.entities.customer) : crmMessages.created(crmMessages.entities.customer));
      onClose();
    } catch { crmToast.error(crmMessages.serverError); } finally { setLoading(false); }
  };

  const showDivarFields = form.source === 'DIVAR';
  const showVisitFields = form.source === 'IN_PERSON' || (form.source && form.source !== 'DIVAR');

  /* ── Step Wizard ── */
  const renderWizard = () => (
    <div className="crm-step-wizard" role="progressbar" aria-valuenow={currentStep} aria-valuemin={1} aria-valuemax={3} aria-label="مراحل ثبت مشتری">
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

  /* ── Step 1: Name & Contact ── */
  const renderStep1 = () => (
    <div className="crm-step-content space-y-5">
      <div className="crm-section-header">
        <div className="crm-section-header-dot" />
        <span className="crm-section-header-title">اطلاعات پایه</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="crm-field-group">
          <Label className="crm-field-label crm-required" aria-required="true">نام</Label>
          <Input id="cust-firstname" value={form.firstName} onChange={e => { setField('firstName', e.target.value); clearError('firstName'); }} placeholder="نام مشتری" className={`crm-input ${fieldErrors.firstName ? 'crm-input-error' : ''}`} aria-describedby={fieldErrors.firstName ? 'cust-firstname-error' : undefined} aria-invalid={!!fieldErrors.firstName} />
          {fieldErrors.firstName && <p id="cust-firstname-error" className="crm-field-error-text" role="alert"><AlertCircle className="w-3.5 h-3.5" />{fieldErrors.firstName}</p>}
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">نام خانوادگی</Label>
          <Input value={form.lastName} onChange={e => setField('lastName', e.target.value)} placeholder="نام خانوادگی" className="crm-input" aria-label="نام خانوادگی" />
        </div>
      </div>
      {fullName && <div className="p-2.5 bg-crm-surface/60 rounded-lg border border-crm-border/30 text-sm"><span className="text-muted-foreground">نام کامل: </span><b className="crm-text-primary">{fullName}</b></div>}

      <div className="crm-section-header">
        <div className="crm-section-header-dot" />
        <span className="crm-section-header-title">اطلاعات تماس</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="crm-field-group">
          <Label className="crm-field-label crm-required" aria-required="true">تلفن اصلی</Label>
          <Input id="cust-phone" value={form.phonePrimary} onChange={e => { setField('phonePrimary', e.target.value); clearError('phonePrimary'); }} dir="ltr" placeholder="09121234567" className={`crm-input ${fieldErrors.phonePrimary ? 'crm-input-error' : ''}`} aria-describedby={fieldErrors.phonePrimary ? 'cust-phone-error' : undefined} aria-invalid={!!fieldErrors.phonePrimary} />
          {fieldErrors.phonePrimary && <p id="cust-phone-error" className="crm-field-error-text" role="alert"><AlertCircle className="w-3.5 h-3.5" />{fieldErrors.phonePrimary}</p>}
          {!fieldErrors.phonePrimary && <p className="crm-field-hint" id="cust-phone-hint">شماره موبایل ۱۱ رقمی بدون فاصله وارد کنید</p>}
          {phoneWarning && (
            <div className="mt-2 p-2.5 bg-crm-primary/5 border border-crm-primary/20 rounded-lg flex items-start gap-2" role="alert">
              <AlertTriangle className="w-4 h-4 text-crm-primary mt-0.5 shrink-0" aria-hidden="true" />
              <div className="text-xs">
                <p className="text-crm-primary font-medium">تلفن تکراری! مشتری با این شماره ثبت شده:</p>
                <p className="text-muted-foreground/80">{(phoneWarning as any).fullName || (phoneWarning as any).firstName} — {formatPhone((phoneWarning as any).phonePrimary)} — {(phoneWarning as any).code || ''}</p>
              </div>
            </div>
          )}
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">تلفن دوم</Label>
          <Input value={form.phoneSecondary} onChange={e => setField('phoneSecondary', e.target.value)} dir="ltr" placeholder="09121234567" className="crm-input" aria-label="تلفن دوم" />
          <p className="crm-field-hint">شماره تماس اضافی (اختیاری)</p>
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">تلفن ثابت</Label>
          <Input value={form.phoneFixed} onChange={e => setField('phoneFixed', e.target.value)} dir="ltr" placeholder="02112345678" className="crm-input" aria-label="تلفن ثابت" />
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">کد ملی</Label>
          <Input value={form.nationalId} onChange={e => setField('nationalId', e.target.value)} dir="ltr" placeholder="0012345678" maxLength={10} className="crm-input" aria-label="کد ملی" />
          <p className="crm-field-hint">۱۰ رقم بدون فاصله (اختیاری)</p>
        </div>
      </div>

      <div className="crm-field-group">
        <Label className="crm-field-label">آدرس</Label>
        <AnimatedInputWrapper><Textarea value={form.address} onChange={e => setField('address', e.target.value)} placeholder="آدرس کامل مشتری..." className="crm-input min-h-[80px]" aria-label="آدرس مشتری" /></AnimatedInputWrapper>
      </div>
    </div>
  );

  /* ── Step 2: Demographics & Source ── */
  const renderStep2 = () => (
    <div className="crm-step-content space-y-5">
      <div className="crm-section-header">
        <div className="crm-section-header-dot" />
        <span className="crm-section-header-title">مشخصات و منبع</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="crm-field-group">
          <Label className="crm-field-label">منطقه</Label>
          <Select value={form.regionId} onValueChange={v => setField('regionId', v)}>
            <SelectTrigger className="crm-select-trigger" aria-label="منطقه"><SelectValue placeholder="انتخاب منطقه" /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border">{regions.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">تاریخ تولد (شمسی)</Label>
          <JalaliDatePicker value={form.birthDate} onChange={(v) => setField('birthDate', v)} />
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">جنسیت</Label>
          <Select value={form.gender} onValueChange={v => setField('gender', v)}>
            <SelectTrigger className="crm-select-trigger" aria-label="جنسیت"><SelectValue placeholder="—" /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border">
              <SelectItem value="male">مرد</SelectItem>
              <SelectItem value="female">زن</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label crm-required" aria-required="true">منبع ورود</Label>
          <Select value={form.source} onValueChange={v => { setField('source', v); clearError('source'); }}>
            <SelectTrigger id="cust-source" className={`crm-select-trigger ${fieldErrors.source ? 'crm-input-error' : ''}`} aria-describedby={fieldErrors.source ? 'cust-source-error' : undefined} aria-invalid={!!fieldErrors.source}><SelectValue placeholder="—" /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border">{Object.entries(CUSTOMER_SOURCE_MAP).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select>
          {fieldErrors.source && <p id="cust-source-error" className="crm-field-error-text" role="alert"><AlertCircle className="w-3.5 h-3.5" />{fieldErrors.source}</p>}
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">اهمیت (۱-۵)</Label>
          <Select value={form.importance} onValueChange={v => setField('importance', v)}>
            <SelectTrigger className="crm-select-trigger" aria-label="اهمیت مشتری"><SelectValue /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border">
              <SelectItem value="1">۱ - کم اهمیت</SelectItem>
              <SelectItem value="2">۲ - عادی</SelectItem>
              <SelectItem value="3">۳ - مهم</SelectItem>
              <SelectItem value="4">۴ - بسیار مهم</SelectItem>
              <SelectItem value="5">۵ - حیاتی</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">وضعیت همکاری</Label>
          <Select value={form.cooperationStatus} onValueChange={v => setField('cooperationStatus', v)}>
            <SelectTrigger className="crm-select-trigger" aria-label="وضعیت همکاری"><SelectValue placeholder="—" /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border">{Object.entries(COOPERATION_STATUS_MAP).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>

      {/* Roles — فقط ۴ نقش استاندارد + امکان افزودن دستی */}
      <div className="crm-field-group">
        <Label className="crm-field-label mb-2 block">نقش‌ها</Label>
        <div className="flex flex-wrap gap-2">
          {Object.entries(CUSTOMER_ROLE_OPTIONS).map(([k,v]) => (
            <Badge key={k} variant="outline"
              className={`cursor-pointer transition-all duration-200 ${form.roles.includes(k) ? 'crm-badge-active border-crm-primary/30' : 'border-crm-border text-muted-foreground hover:text-crm-primary hover:border-crm-primary/30'}`}
              aria-pressed={form.roles.includes(k)} aria-label={v}
              onClick={() => setField('roles', form.roles.includes(k) ? form.roles.filter(r => r !== k) : [...form.roles, k])}>
              {v}
            </Badge>
          ))}
          {/* نقش‌های دستی (سفارشی) — قابل حذف با کلیک */}
          {form.roles.filter(r => !(r in CUSTOMER_ROLE_OPTIONS)).map(cr => (
            <Badge key={cr} variant="secondary"
              className="cursor-pointer hover:bg-crm-danger/10 transition-colors"
              onClick={() => setField('roles', form.roles.filter(r => r !== cr))}
              aria-label={`حذف نقش ${cr}`}>
              {cr} ✕
            </Badge>
          ))}
        </div>
        <div className="flex gap-2 items-center mt-2">
          <Input value={form.roleInput} onChange={e => setField('roleInput', e.target.value)} onKeyDown={handleRoleInputKeyDown} placeholder="نقش جدید (دستی)..." className="crm-input flex-1" aria-label="افزودن نقش دستی" maxLength={50} />
          <Button size="sm" variant="outline" className="border-crm-border bg-crm-surface text-muted-foreground hover:text-crm-primary hover:border-crm-primary/30" onClick={addCustomRole} aria-label="افزودن نقش">افزودن</Button>
        </div>
        <p className="crm-field-hint">اگر نقش موردنظر در لیست نیست، دستی وارد کنید و «افزودن» را بزنید</p>
      </div>

      {/* Tags */}
      <div className="crm-field-group">
        <Label className="crm-field-label mb-2 block">تگ‌ها</Label>
        <div className="flex gap-2 items-center">
          <Input value={form.tagInput} onChange={e => setField('tagInput', e.target.value)} placeholder="تگ جدید..." className="crm-input flex-1" aria-label="تگ جدید" />
          <Button size="sm" variant="outline" className="border-crm-border bg-crm-surface text-muted-foreground hover:text-crm-primary hover:border-crm-primary/30" onClick={() => {
            if (form.tagInput && !form.tags.includes(form.tagInput)) {
              setField('tags', [...form.tags, form.tagInput]);
              setField('tagInput', '');
            }
          }} aria-label="افزودن تگ">افزودن</Button>
        </div>
        {form.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-2">
            {form.tags.map(t => (
              <Badge key={t} variant="secondary" className="cursor-pointer hover:bg-crm-danger/10 transition-colors" onClick={() => setField('tags', form.tags.filter(x => x !== t))} aria-label={`حذف تگ ${t}`}>
                {t} ✕
              </Badge>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  /* ── Step 3: Source-specific + Description ── */
  const renderStep3 = () => (
    <div className="crm-step-content space-y-5">
      {/* Divar specific fields */}
      {showDivarFields && (
        <div className="border border-crm-border/30 rounded-lg p-4 space-y-5 bg-crm-primary/5">
          <div className="crm-section-header">
            <div className="crm-section-header-dot bg-crm-brand" />
            <span className="crm-section-header-title text-crm-brand">اطلاعات دیوار</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="crm-field-group">
              <Label className="crm-field-label">کد آگهی دیوار</Label>
              <Input value={form.divarAdCode} onChange={e => setField('divarAdCode', e.target.value)} dir="ltr" placeholder="A1234" className="crm-input" aria-label="کد آگهی دیوار" />
            </div>
            <div className="crm-field-group">
              <Label className="crm-field-label">عنوان آگهی دیوار</Label>
              <Input value={form.divarAdTitle} onChange={e => setField('divarAdTitle', e.target.value)} placeholder="آپارتمان ۲ خواب..." className="crm-input" aria-label="عنوان آگهی دیوار" />
            </div>
            <div className="md:col-span-2 crm-field-group">
              <Label className="crm-field-label">لینک آگهی دیوار</Label>
              <Input value={form.divarAdLink} onChange={e => setField('divarAdLink', e.target.value)} dir="ltr" placeholder="https://divar.ir/v/..." className="crm-input" aria-label="لینک آگهی دیوار" />
            </div>
            <div className="crm-field-group">
              <Label className="crm-field-label">تاریخ مشاهده آگهی</Label>
              <JalaliDatePicker value={form.divarViewDate} onChange={(v) => setField('divarViewDate', v)} />
            </div>
            <div className="crm-field-group">
              <Label className="crm-field-label">روش اولین تماس</Label>
              <Select value={form.firstContactMethod} onValueChange={v => setField('firstContactMethod', v)}>
                <SelectTrigger className="crm-select-trigger" aria-label="روش اولین تماس"><SelectValue placeholder="—" /></SelectTrigger>
                <SelectContent className="bg-crm-surface border border-crm-border">{Object.entries(FIRST_CONTACT_METHOD_MAP).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            <div className="flex items-center gap-2"><Switch className="data-[state=checked]:bg-crm-primary" checked={form.contacted} onCheckedChange={v => setField('contacted', v)} aria-label="تماس گرفته شد" /><Label className="crm-field-label">تماس گرفته شد</Label></div>
            <div className="flex items-center gap-2"><Switch className="data-[state=checked]:bg-crm-primary" checked={form.smsSent} onCheckedChange={v => setField('smsSent', v)} aria-label="پیامک ارسال شد" /><Label className="crm-field-label">پیامک ارسال شد</Label></div>
            <div className="flex items-center gap-2"><Switch className="data-[state=checked]:bg-crm-primary" checked={form.cooperationOffered} onCheckedChange={v => setField('cooperationOffered', v)} aria-label="همکاری پیشنهاد شد" /><Label className="crm-field-label">همکاری پیشنهاد شد</Label></div>
          </div>
          {form.cooperationOffered && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="crm-field-group">
                <Label className="crm-field-label">نتیجه همکاری</Label>
                <Select value={form.cooperationResult} onValueChange={v => setField('cooperationResult', v)}>
                  <SelectTrigger className="crm-select-trigger" aria-label="نتیجه همکاری"><SelectValue placeholder="—" /></SelectTrigger>
                  <SelectContent className="bg-crm-surface border border-crm-border">{Object.entries(COOPERATION_RESULT_MAP).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="crm-field-group">
                <Label className="crm-field-label">نوع همکاری</Label>
                <Select value={form.cooperationType} onValueChange={v => setField('cooperationType', v)}>
                  <SelectTrigger className="crm-select-trigger" aria-label="نوع همکاری"><SelectValue placeholder="—" /></SelectTrigger>
                  <SelectContent className="bg-crm-surface border border-crm-border">{Object.entries(COOPERATION_TYPE_MAP).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
          )}
        </div>
      )}

      {/* In-person / Other source specific fields */}
      {showVisitFields && (
        <div className="border border-crm-border/30 rounded-lg p-4 space-y-5 bg-crm-primary/8">
          <div className="crm-section-header">
            <div className="crm-section-header-dot bg-crm-success" />
            <span className="crm-section-header-title text-crm-success">اطلاعات مراجعه / تماس</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="crm-field-group">
              <Label className="crm-field-label">علت مراجعه / تماس</Label>
              <Input value={form.visitReason} onChange={e => setField('visitReason', e.target.value)} placeholder="جستجو ملک اجاره..." className="crm-input" aria-label="علت مراجعه" />
            </div>
            <div className="crm-field-group">
              <Label className="crm-field-label">تاریخ مراجعه</Label>
              <JalaliDatePicker value={form.visitDate} onChange={(v) => setField('visitDate', v)} />
            </div>
          </div>
        </div>
      )}

      {/* Description */}
      <div className="crm-section-header">
        <div className="crm-section-header-dot" />
        <span className="crm-section-header-title">توضیحات</span>
      </div>
      <div className="crm-field-group">
        <AnimatedInputWrapper><Textarea value={form.description} onChange={e => setField('description', e.target.value)} placeholder="توضیحات درباره مشتری..." rows={3} className="crm-input min-h-[80px]" aria-label="توضیحات مشتری" /></AnimatedInputWrapper>
      </div>

      {/* Summary card */}
      <div className="p-4 bg-crm-surface/60 rounded-lg border border-crm-border/30 space-y-2">
        <h4 className="text-sm font-semibold crm-text-primary">خلاصه مشتری</h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-1 text-xs">
          <div><span className="text-muted-foreground">نام: </span><b>{fullName || '—'}</b></div>
          <div><span className="text-muted-foreground">تلفن: </span><b dir="ltr">{form.phonePrimary || '—'}</b></div>
          <div><span className="text-muted-foreground">منبع: </span><b>{CUSTOMER_SOURCE_MAP[form.source] || '—'}</b></div>
          <div><span className="text-muted-foreground">اهمیت: </span><b>{form.importance}</b></div>
          {form.cooperationStatus && <div><span className="text-muted-foreground">همکاری: </span><b>{COOPERATION_STATUS_MAP[form.cooperationStatus] || '—'}</b></div>}
          {form.roles.length > 0 && <div><span className="text-muted-foreground">نقش‌ها: </span><b>{form.roles.map(r => getCustomerRoleLabel(r)).join(', ')}</b></div>}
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
          <Button onClick={handleSubmit} disabled={loading} className="crm-btn-primary" aria-label={editData ? 'به‌روزرسانی مشتری' : 'ایجاد مشتری'}>
            {loading && <Loader2 className="animate-spin h-4 w-4 mr-2" />}
            {editData ? 'به‌روزرسانی مشتری' : 'ایجاد مشتری'}
          </Button>
        )}
      </div>
    </motion.div>
  );
}
