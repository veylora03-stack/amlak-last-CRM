'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Slider } from '@/components/ui/slider';
import { Loader2, Search, Check, AlertCircle, ChevronRight, ChevronLeft } from 'lucide-react';
import { crmToast, crmMessages } from '@/lib/crm-toast';
import { REQUIREMENT_TYPE_MAP, PROPERTY_TYPE_MAP, BATHROOM_TYPES, FLOOR_TYPES, DIRECTION_MAP, formatPhone, formatMoneyInput, parseMoneyInput, normalizeDigits } from '@/lib/utils-crm';
import { apiGet, apiPost, apiPut, handleApiResponse } from '@/lib/api-client';
import { motion } from 'framer-motion';
import { AnimatedInputWrapper } from '../animations-input';
import { JalaliDatePicker } from '../jalali-date-picker';
import type { Customer, Region, User } from '@/types/crm-core';

interface RequirementFormProps {
  onClose: () => void;
  userId?: string;
  editData?: any;
  onSaved?: () => void;
}

const STEPS = [
  { key: 1, label: 'مشتری و نوع' },
  { key: 2, label: 'موقعیت و مشخصات' },
  { key: 3, label: 'بودجه و امکانات' },
  { key: 4, label: 'فوریت و ثبت' },
];

const DEADLINE_OPTIONS: Record<string, string> = {
  '3d': '۳ روز', '1w': '۱ هفته', '2w': '۲ هفته', '1m': '۱ ماه',
  '2m': '۲ ماه', '3m': '۳ ماه', 'custom': 'دلخواه',
};

/* Numeric input that accepts Persian/Arabic digits (keyboard-safe) and stores
   plain Latin digits — a plain type="number" silently rejects Persian digits
   and the field appears "broken" on Persian keyboards. */
function NumInput({ value, onChange, ariaLabel, placeholder }: {
  value: string; onChange: (v: string) => void; ariaLabel?: string; placeholder?: string;
}) {
  return (
    <Input
      type="text"
      inputMode="numeric"
      dir="ltr"
      value={value}
      placeholder={placeholder}
      className="crm-input"
      aria-label={ariaLabel}
      onChange={(e) => onChange(normalizeDigits(e.target.value).replace(/[^0-9]/g, ''))}
    />
  );
}

const FAMILY_TYPE_MAP: Record<string, string> = {
  FAMILY: 'خانواده', SINGLE: 'مجرد', BOTH: 'هر دو',
};

// Map a stored floorType to form state: standard keys pass through; any
// non-standard (manual) value becomes floorType='OTHER' + floorTypeCustom=متن.
function mapFloorTypeForEdit(stored?: string | null): { floorType: string; floorTypeCustom: string } {
  if (!stored) return { floorType: '', floorTypeCustom: '' };
  if (Object.prototype.hasOwnProperty.call(FLOOR_TYPES, stored)) return { floorType: stored, floorTypeCustom: '' };
  return { floorType: 'OTHER', floorTypeCustom: stored };
}

const AMENITY_ITEMS: [string, string][] = [
  ['convertible', 'قابل تبدیل'],
  ['parkingRequired', 'پارکینگ'],
  ['elevatorRequired', 'آسانسور'],
  ['storageRequired', 'انباری'],
  ['balconyRequired', 'بالکن'],
  ['petAllowed', 'حیوان خانگی'],
];

export function RequirementForm({ onClose, userId, editData, onSaved }: RequirementFormProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [regions, setRegions] = useState<Region[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerResults, setCustomerResults] = useState<Customer[]>([]);
  const [deadlineMode, setDeadlineMode] = useState<'absolute' | 'relative'>('absolute');
  const [relativeDeadline, setRelativeDeadline] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [form, setForm] = useState({
    customerId: '', customerName: '',
    requirementType: 'RENT', propertyType: '',
    selectedRegions: [] as string[], selectedNeighborhoods: [] as string[],
    minArea: '', maxArea: '', preferredArea: '',
    minBedrooms: '', maxBedrooms: '', preferredBedrooms: '',
    allowedFloors: '', disallowedFloors: '',
    minFloor: '', maxFloor: '', minUnitsPerFloor: '', maxUnitsPerFloor: '',
    minYearBuilt: '', maxYearBuilt: '', preferredDirections: [] as string[],
    minBuyBudget: '', maxBuyBudget: '',
    minMortgage: '', maxMortgage: '', minRent: '', maxRent: '',
    convertible: false, parkingRequired: false, elevatorRequired: false,
    storageRequired: false, balconyRequired: false, renovatedRequired: false,
    minStorageCount: '', minStorageArea: '', maxStorageArea: '',
    minBalconyArea: '', maxBalconyArea: '', minBalconyCount: '',
    bathroomType: '', floorType: '', floorTypeCustom: '',
    minPassageWidth: '', maxPassageWidth: '', totalUnits: '',
    requiredFeatures: '', preferredFeatures: '', unacceptableItems: '',
    occupantCount: '', familyOrSingle: '', petAllowed: false,
    description: '', urgency: [2], deadline: '', deadlineReason: '',
    consultantId: '',
  });

  useEffect(() => {
    if (editData) {
      setForm({
        customerId: editData.customerId || '', customerName: editData.customer?.fullName || '',
        requirementType: editData.requirementType || 'RENT', propertyType: editData.propertyType || '',
        selectedRegions: editData.regions?.map((r: any) => r.regionId) || [],
        selectedNeighborhoods: editData.neighborhoods?.map((n: any) => n.neighborhoodId) || [],
        minArea: editData.minArea?.toString() || '', maxArea: editData.maxArea?.toString() || '',
        preferredArea: editData.preferredArea?.toString() || '',
        minBedrooms: editData.minBedrooms?.toString() || '', maxBedrooms: editData.maxBedrooms?.toString() || '',
        preferredBedrooms: editData.preferredBedrooms?.toString() || '',
        allowedFloors: editData.allowedFloors || '', disallowedFloors: editData.disallowedFloors || '',
        minFloor: editData.minFloor?.toString() || '', maxFloor: editData.maxFloor?.toString() || '',
        minUnitsPerFloor: editData.minUnitsPerFloor?.toString() || '', maxUnitsPerFloor: editData.maxUnitsPerFloor?.toString() || '',
        minYearBuilt: editData.minYearBuilt?.toString() || '', maxYearBuilt: editData.maxYearBuilt?.toString() || '',
        preferredDirections: editData.preferredDirections
          ? String(editData.preferredDirections).split(',').map((d: string) => d.trim()).filter(Boolean)
          : [],
        minBuyBudget: editData.minBuyBudget?.toString() || '', maxBuyBudget: editData.maxBuyBudget?.toString() || '',
        minMortgage: editData.minMortgage?.toString() || '', maxMortgage: editData.maxMortgage?.toString() || '',
        minRent: editData.minRent?.toString() || '', maxRent: editData.maxRent?.toString() || '',
        convertible: editData.convertible || false, parkingRequired: editData.parkingRequired || false,
        elevatorRequired: editData.elevatorRequired || false, storageRequired: editData.storageRequired || false,
        balconyRequired: editData.balconyRequired || false, renovatedRequired: editData.renovatedRequired || false,
        minStorageCount: editData.minStorageCount?.toString() || '',
        minStorageArea: editData.minStorageArea?.toString() || '', maxStorageArea: editData.maxStorageArea?.toString() || '',
        minBalconyArea: editData.minBalconyArea?.toString() || '', maxBalconyArea: editData.maxBalconyArea?.toString() || '',
        minBalconyCount: editData.minBalconyCount?.toString() || '',
        bathroomType: editData.bathroomType || '',
        ...mapFloorTypeForEdit(editData.floorType),
        minPassageWidth: editData.minPassageWidth?.toString() || '', maxPassageWidth: editData.maxPassageWidth?.toString() || '',
        totalUnits: editData.totalUnits?.toString() || '',
        requiredFeatures: editData.requiredFeatures || '', preferredFeatures: editData.preferredFeatures || '',
        unacceptableItems: editData.unacceptableItems || '',
        occupantCount: editData.occupantCount?.toString() || '', familyOrSingle: editData.familyOrSingle || '',
        petAllowed: editData.petAllowed || false, description: editData.description || '',
        urgency: [editData.urgency || 2], deadline: editData.deadline ? new Date(editData.deadline).toISOString().slice(0,10) : '',
        deadlineReason: editData.deadlineReason || '', consultantId: editData.consultantId || '',
      });
    }
  }, [editData]);

  useEffect(() => {
    apiGet('/api/regions').then(r => handleApiResponse(r)).then((d) => { const regionArr = Array.isArray(d) ? d : (d as any)?.data || []; setRegions(regionArr as Region[]); }).catch(() => { crmToast.error(crmMessages.fetchFailed); });
    apiGet('/api/users').then(handleApiResponse).then((d) => setUsers((Array.isArray(d) ? d : d.data || [] as User[]))).catch(() => { crmToast.error(crmMessages.fetchFailed); });
  }, []);

  // Relative deadline calculation
  useEffect(() => {
    if (deadlineMode === 'relative' && relativeDeadline && relativeDeadline !== 'custom') {
      const now = new Date();
      const multipliers: Record<string, number> = { '3d': 3, '1w': 7, '2w': 14, '1m': 30, '2m': 60, '3m': 90 };
      const days = multipliers[relativeDeadline] || 0;
      if (days > 0) {
        now.setDate(now.getDate() + days);
        setForm(prev => ({ ...prev, deadline: now.toISOString().slice(0, 10) }));
      }
    }
  }, [deadlineMode, relativeDeadline]);

  const searchCustomer = useCallback(async () => {
    if (!customerSearch) return;
    try {
      const data = await handleApiResponse(await apiGet(`/api/customers?search=${customerSearch}&pageSize=10`));
      setCustomerResults((data.data || [] as Customer[]));
    } catch (err) { console.error('Customer search error:', err); }
  }, [customerSearch]);

  useEffect(() => {
    if (customerSearch.length >= 2) { const t = setTimeout(searchCustomer, 300); return () => clearTimeout(t); }
    setCustomerResults([]);
  }, [customerSearch, searchCustomer]);

  const setField = (field: string, value: any) => setForm(prev => ({ ...prev, [field]: value }));
  const clearError = (field: string) => { if (fieldErrors[field]) setFieldErrors(prev => ({ ...prev, [field]: '' })); };

  /* ── Step Validation ── */
  const validateStep = (step: number) => {
    const errors: Record<string, string> = {};
    if (step === 1) {
      if (!form.customerId) errors.customerId = 'مشتری الزامی است';
      if (!form.requirementType) errors.requirementType = 'نوع درخواست الزامی است';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const goNext = () => { if (validateStep(currentStep)) setCurrentStep(Math.min(currentStep + 1, 4)); };
  const goPrev = () => setCurrentStep(Math.max(currentStep - 1, 1));

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && currentStep < 4) {
      e.preventDefault();
      goNext();
    }
  };

  const handleSubmit = async () => {
    if (!validateStep(1)) { setCurrentStep(1); return; }
    setLoading(true);
    try {
      const payload = {
        customerId: form.customerId,
        requirementType: form.requirementType,
        propertyType: form.propertyType || null,
        minArea: form.minArea ? parseInt(form.minArea) : null,
        maxArea: form.maxArea ? parseInt(form.maxArea) : null,
        preferredArea: form.preferredArea ? parseInt(form.preferredArea) : null,
        minBedrooms: form.minBedrooms ? parseInt(form.minBedrooms) : null,
        maxBedrooms: form.maxBedrooms ? parseInt(form.maxBedrooms) : null,
        preferredBedrooms: form.preferredBedrooms ? parseInt(form.preferredBedrooms) : null,
        allowedFloors: form.allowedFloors || null,
        disallowedFloors: form.disallowedFloors || null,
        minFloor: form.minFloor ? parseInt(form.minFloor) : null,
        maxFloor: form.maxFloor ? parseInt(form.maxFloor) : null,
        minUnitsPerFloor: form.minUnitsPerFloor ? parseInt(form.minUnitsPerFloor) : null,
        maxUnitsPerFloor: form.maxUnitsPerFloor ? parseInt(form.maxUnitsPerFloor) : null,
        minYearBuilt: form.minYearBuilt ? parseInt(form.minYearBuilt) : null,
        maxYearBuilt: form.maxYearBuilt ? parseInt(form.maxYearBuilt) : null,
        preferredDirections: form.preferredDirections.length > 0 ? form.preferredDirections.join(',') : null,
        minBuyBudget: parseMoneyInput(form.minBuyBudget) || null,
        maxBuyBudget: parseMoneyInput(form.maxBuyBudget) || null,
        minMortgage: parseMoneyInput(form.minMortgage) || null,
        maxMortgage: parseMoneyInput(form.maxMortgage) || null,
        minRent: parseMoneyInput(form.minRent) || null,
        maxRent: parseMoneyInput(form.maxRent) || null,
        convertible: form.convertible,
        parkingRequired: form.parkingRequired, elevatorRequired: form.elevatorRequired,
        storageRequired: form.storageRequired, balconyRequired: form.balconyRequired,
        renovatedRequired: form.renovatedRequired,
        minStorageCount: form.minStorageCount ? parseInt(form.minStorageCount) : null,
        minStorageArea: form.minStorageArea ? parseInt(form.minStorageArea) : null,
        maxStorageArea: form.maxStorageArea ? parseInt(form.maxStorageArea) : null,
        minBalconyArea: form.minBalconyArea ? parseInt(form.minBalconyArea) : null,
        maxBalconyArea: form.maxBalconyArea ? parseInt(form.maxBalconyArea) : null,
        minBalconyCount: form.minBalconyCount ? parseInt(form.minBalconyCount) : null,
        totalUnits: form.totalUnits ? parseInt(form.totalUnits) : null,
        bathroomType: form.bathroomType || null,
        floorType: form.floorType === 'OTHER' ? ((form.floorTypeCustom || '').trim() || 'OTHER') : (form.floorType || null),
        minPassageWidth: form.minPassageWidth ? parseInt(form.minPassageWidth) : null,
        maxPassageWidth: form.maxPassageWidth ? parseInt(form.maxPassageWidth) : null,
        requiredFeatures: form.requiredFeatures || null,
        preferredFeatures: form.preferredFeatures || null,
        unacceptableItems: form.unacceptableItems || null,
        occupantCount: form.occupantCount ? parseInt(form.occupantCount) : null,
        familyOrSingle: form.familyOrSingle || null,
        petAllowed: form.petAllowed,
        description: form.description || null,
        urgency: form.urgency[0] || 2,
        deadline: form.deadline || null,
        deadlineReason: form.deadlineReason || null,
        consultantId: form.consultantId || null,
        regions: form.selectedRegions,
        neighborhoods: form.selectedNeighborhoods,
      };

      const url = editData ? `/api/requirements/${editData.id}` : '/api/requirements';
      const res = editData ? await apiPut(url, payload) : await apiPost(url, payload);
      await handleApiResponse(res);
      crmToast.success(editData ? crmMessages.updated(crmMessages.entities.requirement) : crmMessages.created(crmMessages.entities.requirement));
      if (onSaved) onSaved(); else onClose();
    } catch(e: any) { crmToast.error(e.message || crmMessages.serverError); } finally { setLoading(false); }
  };

  /* ── Step Wizard with Accessibility ── */
  const renderWizard = () => (
    <div className="crm-step-wizard" role="progressbar" aria-valuenow={currentStep} aria-valuemin={1} aria-valuemax={4} aria-label="مراحل ثبت درخواست">
      {STEPS.map((s) => (
        <div
          key={s.key}
          className={`crm-step-wizard-item ${
            currentStep === s.key ? 'crm-step-wizard-item-active' :
            currentStep > s.key ? 'crm-step-wizard-item-completed' : ''
          }`}
          aria-current={currentStep === s.key ? 'step' : undefined}
        >
          <div
            className={`crm-step-circle ${
              currentStep === s.key ? 'crm-step-circle-active' :
              currentStep > s.key ? 'crm-step-circle-completed' : ''
            }`}
          >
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

  /* ── Step 1: Customer & Type ── */
  const renderStep1 = () => (
    <div className="crm-step-content space-y-5">
      <div className="crm-section-header">
        <div className="crm-section-header-dot" />
        <span className="crm-section-header-title">مشتری</span>
      </div>
      <div className="crm-field-group">
        <Label className="crm-field-label crm-required" aria-required="true">جست‌وجوی مشتری</Label>
        <div className="relative">
          <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input id="req-customer-search" value={customerSearch} onChange={e => setCustomerSearch(e.target.value)} placeholder="نام یا تلفن مشتری..." className="crm-input pr-10" aria-label="جست‌وجوی مشتری" aria-describedby={fieldErrors.customerId ? 'req-customer-error' : undefined} aria-invalid={!!fieldErrors.customerId} />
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
            <Button variant="ghost" size="sm" onClick={() => { setField('customerId', ''); setField('customerName', ''); setCustomerSearch(''); }} aria-label="حذف مشتری انتخاب شده">حذف</Button>
          </div>
        )}
        {fieldErrors.customerId && <p id="req-customer-error" className="crm-field-error-text" role="alert"><AlertCircle className="w-3.5 h-3.5" />{fieldErrors.customerId}</p>}
      </div>

      <div className="crm-section-header">
        <div className="crm-section-header-dot" />
        <span className="crm-section-header-title">نوع درخواست</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="crm-field-group">
          <Label className="crm-field-label crm-required" aria-required="true">نوع درخواست</Label>
          <Select value={form.requirementType} onValueChange={v => { setField('requirementType', v); clearError('requirementType'); }}>
            <SelectTrigger className="crm-select-trigger" aria-label="نوع درخواست"><SelectValue /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border">{Object.entries(REQUIREMENT_TYPE_MAP).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">نوع ملک</Label>
          <Select value={form.propertyType} onValueChange={v => setField('propertyType', v)}>
            <SelectTrigger className="crm-select-trigger" aria-label="نوع ملک"><SelectValue placeholder="—" /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border">{Object.entries(PROPERTY_TYPE_MAP).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">مشاور مسئول</Label>
          <Select value={form.consultantId} onValueChange={v => setField('consultantId', v)}>
            <SelectTrigger className="crm-select-trigger" aria-label="مشاور مسئول"><SelectValue placeholder="انتخاب مشاور" /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border">{users.filter(u => u.role === 'CONSULTANT' || u.role === 'MANAGER').map(u => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );

  /* ── Step 2: Location & Specs ── */
  const renderStep2 = () => (
    <div className="crm-step-content space-y-5">
      <div className="crm-section-header">
        <div className="crm-section-header-dot" />
        <span className="crm-section-header-title">مناطق و محلات</span>
      </div>
      <div className="crm-field-group">
        <Label className="crm-field-label mb-2 block">مناطق مورد نظر</Label>
        <div className="flex flex-wrap gap-2">
          {regions.map(r => (
            <Badge key={r.id} variant={form.selectedRegions.includes(r.id) ? 'default' : 'outline'}
              className={`cursor-pointer transition-colors ${form.selectedRegions.includes(r.id) ? 'crm-badge-active border-crm-primary/30' : 'border-crm-border text-muted-foreground hover:text-crm-primary hover:border-crm-primary/30'}`}
              aria-pressed={form.selectedRegions.includes(r.id)} aria-label={r.name}
              onClick={() => setField('selectedRegions', form.selectedRegions.includes(r.id) ? form.selectedRegions.filter(x => x !== r.id) : [...form.selectedRegions, r.id])}>
              {r.name}
            </Badge>
          ))}
        </div>
      </div>

      <div className="crm-field-group">
        <Label className="crm-field-label mb-2 block">محلات مورد نظر</Label>
        {form.selectedRegions.length === 0 ? (
          <p className="text-xs text-muted-foreground">ابتدا مناطق را انتخاب کنید</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {regions.filter(r => form.selectedRegions.includes(r.id)).flatMap(r => r.neighborhoods || []).map(n => (
              <Badge key={n.id} variant={form.selectedNeighborhoods.includes(n.id) ? 'default' : 'outline'}
                className={`cursor-pointer transition-colors ${form.selectedNeighborhoods.includes(n.id) ? 'crm-badge-active border-crm-primary/30' : 'border-crm-border text-muted-foreground hover:text-crm-primary hover:border-crm-primary/30'}`}
                aria-pressed={form.selectedNeighborhoods.includes(n.id)} aria-label={n.name}
                onClick={() => setField('selectedNeighborhoods', form.selectedNeighborhoods.includes(n.id) ? form.selectedNeighborhoods.filter(x => x !== n.id) : [...form.selectedNeighborhoods, n.id])}>
                {n.name}
              </Badge>
            ))}
          </div>
        )}
      </div>

      <div className="crm-section-header">
        <div className="crm-section-header-dot" />
        <span className="crm-section-header-title">متراژ و خواب</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
        <div className="crm-field-group"><Label className="crm-field-label">حداقل متراژ</Label><NumInput value={form.minArea} onChange={v => setField('minArea', v)} ariaLabel="حداقل متراژ" placeholder="متر" /></div>
        <div className="crm-field-group"><Label className="crm-field-label">حداکثر متراژ</Label><NumInput value={form.maxArea} onChange={v => setField('maxArea', v)} ariaLabel="حداکثر متراژ" placeholder="متر" /></div>
        <div className="crm-field-group"><Label className="crm-field-label">متراژ ترجیحی</Label><NumInput value={form.preferredArea} onChange={v => setField('preferredArea', v)} ariaLabel="متراژ ترجیحی" placeholder="متر" /></div>
        <div className="crm-field-group"><Label className="crm-field-label">حداقل خواب</Label><NumInput value={form.minBedrooms} onChange={v => setField('minBedrooms', v)} ariaLabel="حداقل خواب" /></div>
        <div className="crm-field-group"><Label className="crm-field-label">حداکثر خواب</Label><NumInput value={form.maxBedrooms} onChange={v => setField('maxBedrooms', v)} ariaLabel="حداکثر خواب" /></div>
        <div className="crm-field-group"><Label className="crm-field-label">خواب ترجیحی</Label><NumInput value={form.preferredBedrooms} onChange={v => setField('preferredBedrooms', v)} ariaLabel="خواب ترجیحی" /></div>
      </div>

      <div className="crm-section-header">
        <div className="crm-section-header-dot" />
        <span className="crm-section-header-title">طبقه و سال ساخت</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        <div className="crm-field-group"><Label className="crm-field-label">طبقات مجاز</Label><Input value={form.allowedFloors} onChange={e => setField('allowedFloors', e.target.value)} placeholder="1,2,3" className="crm-input" aria-label="طبقات مجاز" /></div>
        <div className="crm-field-group"><Label className="crm-field-label">طبقات ممنوع</Label><Input value={form.disallowedFloors} onChange={e => setField('disallowedFloors', e.target.value)} placeholder="4,5" className="crm-input" aria-label="طبقات ممنوع" /></div>
        <div className="crm-field-group"><Label className="crm-field-label">حداقل سال ساخت</Label><NumInput value={form.minYearBuilt} onChange={v => setField('minYearBuilt', v)} ariaLabel="حداقل سال ساخت" /></div>
        <div className="crm-field-group"><Label className="crm-field-label">حداکثر سال ساخت</Label><NumInput value={form.maxYearBuilt} onChange={v => setField('maxYearBuilt', v)} ariaLabel="حداکثر سال ساخت" /></div>
        <div className="crm-field-group"><Label className="crm-field-label">طبقه از</Label><NumInput value={form.minFloor} onChange={v => setField('minFloor', v)} ariaLabel="طبقه از" /></div>
        <div className="crm-field-group"><Label className="crm-field-label">طبقه تا</Label><NumInput value={form.maxFloor} onChange={v => setField('maxFloor', v)} ariaLabel="طبقه تا" /></div>
        <div className="crm-field-group"><Label className="crm-field-label">تعداد واحد در طبقه از</Label><NumInput value={form.minUnitsPerFloor} onChange={v => setField('minUnitsPerFloor', v)} ariaLabel="تعداد واحد در طبقه از" /></div>
        <div className="crm-field-group"><Label className="crm-field-label">تعداد واحد در طبقه تا</Label><NumInput value={form.maxUnitsPerFloor} onChange={v => setField('maxUnitsPerFloor', v)} ariaLabel="تعداد واحد در طبقه تا" /></div>
      </div>

      {/* ── مشخصات ملک: موقعیت/چند واحدی/معبر/سرویس/انباری/تراس/جنس کف/بازسازی ── */}
      <div className="crm-section-header">
        <div className="crm-section-header-dot" />
        <span className="crm-section-header-title">مشخصات ملک</span>
      </div>
      <div className="crm-field-group">
        <Label className="crm-field-label mb-2 block">موقعیت</Label>
        <div className="flex flex-wrap gap-2">
          {Object.entries(DIRECTION_MAP).map(([k, l]) => (
            <Badge key={k} variant={form.preferredDirections.includes(k) ? 'default' : 'outline'}
              className={`cursor-pointer transition-colors ${form.preferredDirections.includes(k) ? 'crm-badge-active border-crm-primary/30' : 'border-crm-border text-muted-foreground hover:text-crm-primary hover:border-crm-primary/30'}`}
              aria-pressed={form.preferredDirections.includes(k)} aria-label={l}
              onClick={() => setField('preferredDirections', form.preferredDirections.includes(k) ? form.preferredDirections.filter(x => x !== k) : [...form.preferredDirections, k])}>
              {l}
            </Badge>
          ))}
        </div>
        <p className="crm-field-hint">می‌توانید چند جهت را همزمان انتخاب کنید</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
        <div className="crm-field-group"><Label className="crm-field-label">چند واحدی</Label><NumInput value={form.totalUnits} onChange={v => setField('totalUnits', v)} ariaLabel="چند واحدی" placeholder="تعداد کل واحدها" /></div>
        <div className="crm-field-group"><Label className="crm-field-label">معبر (متر)</Label><NumInput value={form.minPassageWidth} onChange={v => setField('minPassageWidth', v)} ariaLabel="معبر (متر)" placeholder="عرض معبر به متر" /></div>
        <div className="crm-field-group">
          <Label className="crm-field-label">نوع سرویس بهداشت</Label>
          <Select value={form.bathroomType} onValueChange={v => setField('bathroomType', v)}>
            <SelectTrigger className="crm-select-trigger" aria-label="نوع سرویس بهداشت"><SelectValue placeholder="—" /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border">{Object.entries(BATHROOM_TYPES).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="crm-field-group"><Label className="crm-field-label">تعداد انباری</Label><NumInput value={form.minStorageCount} onChange={v => setField('minStorageCount', v)} ariaLabel="تعداد انباری" placeholder="تعداد" /></div>
        <div className="crm-field-group"><Label className="crm-field-label">متراژ انباری از</Label><NumInput value={form.minStorageArea} onChange={v => setField('minStorageArea', v)} ariaLabel="متراژ انباری از" placeholder="متر" /></div>
        <div className="crm-field-group"><Label className="crm-field-label">متراژ انباری تا</Label><NumInput value={form.maxStorageArea} onChange={v => setField('maxStorageArea', v)} ariaLabel="متراژ انباری تا" placeholder="متر" /></div>
        <div className="crm-field-group"><Label className="crm-field-label">تعداد تراس</Label><NumInput value={form.minBalconyCount} onChange={v => setField('minBalconyCount', v)} ariaLabel="تعداد تراس" placeholder="تعداد" /></div>
        <div className="crm-field-group"><Label className="crm-field-label">متراژ تراس از</Label><NumInput value={form.minBalconyArea} onChange={v => setField('minBalconyArea', v)} ariaLabel="متراژ تراس از" placeholder="متر" /></div>
        <div className="crm-field-group"><Label className="crm-field-label">متراژ تراس تا</Label><NumInput value={form.maxBalconyArea} onChange={v => setField('maxBalconyArea', v)} ariaLabel="متراژ تراس تا" placeholder="متر" /></div>
        <div className="crm-field-group">
          <Label className="crm-field-label">جنس کف</Label>
          <Select value={form.floorType} onValueChange={v => setField('floorType', v)}>
            <SelectTrigger className="crm-select-trigger" aria-label="جنس کف"><SelectValue placeholder="—" /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border">{Object.entries(FLOOR_TYPES).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        {form.floorType === 'OTHER' && (
          <div className="crm-field-group">
            <Label className="crm-field-label">جنس کف (دستی)</Label>
            <Input value={form.floorTypeCustom} onChange={e => setField('floorTypeCustom', e.target.value)} placeholder="جنس کف دلخواه را وارد کنید" className="crm-input" aria-label="جنس کف دستی" />
          </div>
        )}
        <div className="crm-field-group">
          <Label className="crm-field-label mb-2 block">بازسازی‌شده</Label>
          <button type="button"
            className={`crm-switch-toggle ${form.renovatedRequired ? 'crm-switch-toggle-active' : ''}`}
            aria-pressed={form.renovatedRequired} aria-label="بازسازی‌شده"
            onClick={() => setField('renovatedRequired', !form.renovatedRequired)}>
            <Check className="w-3.5 h-3.5" aria-hidden="true" style={{ opacity: form.renovatedRequired ? 1 : 0 }} />
            بازسازی‌شده
          </button>
        </div>
      </div>
    </div>
  );

  /* ── Step 3: Budget & Features ── */
  const renderStep3 = () => (
    <div className="crm-step-content space-y-5">
      {/* Budget */}
      <div className="crm-section-header">
        <div className="crm-section-header-dot" />
        <span className="crm-section-header-title">بودجه</span>
      </div>
      {form.requirementType === 'BUY' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="crm-field-group"><Label className="crm-field-label">حداقل بودجه خرید (تومان)</Label><Input value={formatMoneyInput(form.minBuyBudget)} onChange={e => setField('minBuyBudget', parseMoneyInput(e.target.value))} dir="ltr" className="crm-input" aria-label="حداقل بودجه خرید" /><p className="crm-field-hint">فقط عدد وارد کنید، جداکننده خودکار</p></div>
          <div className="crm-field-group"><Label className="crm-field-label">حداکثر بودجه خرید (تومان)</Label><Input value={formatMoneyInput(form.maxBuyBudget)} onChange={e => setField('maxBuyBudget', parseMoneyInput(e.target.value))} dir="ltr" className="crm-input" aria-label="حداکثر بودجه خرید" /><p className="crm-field-hint">فقط عدد وارد کنید، جداکننده خودکار</p></div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          <div className="crm-field-group"><Label className="crm-field-label">حداقل رهن (تومان)</Label><Input value={formatMoneyInput(form.minMortgage)} onChange={e => setField('minMortgage', parseMoneyInput(e.target.value))} dir="ltr" className="crm-input" aria-label="حداقل رهن" /></div>
          <div className="crm-field-group"><Label className="crm-field-label">حداکثر رهن (تومان)</Label><Input value={formatMoneyInput(form.maxMortgage)} onChange={e => setField('maxMortgage', parseMoneyInput(e.target.value))} dir="ltr" className="crm-input" aria-label="حداکثر رهن" /></div>
          <div className="crm-field-group"><Label className="crm-field-label">حداقل اجاره (تومان)</Label><Input value={formatMoneyInput(form.minRent)} onChange={e => setField('minRent', parseMoneyInput(e.target.value))} dir="ltr" className="crm-input" aria-label="حداقل اجاره" /></div>
          <div className="crm-field-group"><Label className="crm-field-label">حداکثر اجاره (تومان)</Label><Input value={formatMoneyInput(form.maxRent)} onChange={e => setField('maxRent', parseMoneyInput(e.target.value))} dir="ltr" className="crm-input" aria-label="حداکثر اجاره" /></div>
        </div>
      )}

      {/* Amenity toggles */}
      <div className="crm-section-header">
        <div className="crm-section-header-dot" />
        <span className="crm-section-header-title">امکانات ضروری</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {AMENITY_ITEMS.map(([k, l]) => (
          <button key={k} type="button"
            className={`crm-switch-toggle ${(form as any)[k] ? 'crm-switch-toggle-active' : ''}`}
            aria-pressed={(form as any)[k]} aria-label={l}
            onClick={() => setField(k, !(form as any)[k])}>
            <Check className="w-3.5 h-3.5" aria-hidden="true" style={{ opacity: (form as any)[k] ? 1 : 0 }} />
            {l}
          </button>
        ))}
      </div>
      {/* مشخصات جزئی (انباری/تراس/سرویس/جنس کف/معبر/بازسازی) به مرحله ۲ منتقل شد */}

      {/* Features text areas */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="crm-field-group">
          <Label className="crm-field-label">امکانات ضروری</Label>
          <AnimatedInputWrapper><Textarea value={form.requiredFeatures} onChange={e => setField('requiredFeatures', e.target.value)} placeholder="امکانات ضروری..." className="crm-input min-h-[80px]" aria-label="امکانات ضروری" /></AnimatedInputWrapper>
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">امکانات ترجیحی</Label>
          <AnimatedInputWrapper><Textarea value={form.preferredFeatures} onChange={e => setField('preferredFeatures', e.target.value)} placeholder="امکانات ترجیحی..." className="crm-input min-h-[80px]" aria-label="امکانات ترجیحی" /></AnimatedInputWrapper>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="crm-field-group">
          <Label className="crm-field-label">موارد نامطلوب</Label>
          <AnimatedInputWrapper><Textarea value={form.unacceptableItems} onChange={e => setField('unacceptableItems', e.target.value)} className="crm-input min-h-[80px]" aria-label="موارد نامطلوب" /></AnimatedInputWrapper>
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">خانواده/مجرد</Label>
          <Select value={form.familyOrSingle} onValueChange={v => setField('familyOrSingle', v)}>
            <SelectTrigger className="crm-select-trigger" aria-label="خانواده یا مجرد"><SelectValue placeholder="—" /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border">{Object.entries(FAMILY_TYPE_MAP).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
        <div className="crm-field-group"><Label className="crm-field-label">تعداد ساکن</Label><NumInput value={form.occupantCount} onChange={v => setField('occupantCount', v)} ariaLabel="تعداد ساکن" /></div>
      </div>
    </div>
  );

  /* ── Step 4: Urgency & Submit ── */
  const renderStep4 = () => (
    <div className="crm-step-content space-y-5">
      <div className="crm-section-header">
        <div className="crm-section-header-dot" />
        <span className="crm-section-header-title">فوریت و مهلت</span>
      </div>
      <div className="crm-field-group">
        <Label className="crm-field-label">فوریت (۱=کم، ۵=اضطراری)</Label>
        <div className="flex items-center gap-4">
          <Slider value={form.urgency} onValueChange={v => setField('urgency', v)} min={1} max={5} step={1} className="flex-1" aria-label="فوریت درخواست" />
          <Badge className="w-10 text-center" aria-label={`فوریت: ${form.urgency[0]}`}>{form.urgency[0]}</Badge>
        </div>
      </div>

      {/* Deadline */}
      <div className="crm-field-group">
        <Label className="crm-field-label">مهلت</Label>
        <div className="flex items-center gap-2 mb-2">
          <Button size="sm" variant={deadlineMode === 'relative' ? 'default' : 'outline'} onClick={() => setDeadlineMode('relative')} aria-label="مهلت نسبی">دوره نسبی</Button>
          <Button size="sm" variant={deadlineMode === 'absolute' ? 'default' : 'outline'} onClick={() => setDeadlineMode('absolute')} aria-label="مهلت دقیق">تاریخ دقیق</Button>
        </div>
        {deadlineMode === 'relative' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Select value={relativeDeadline} onValueChange={setRelativeDeadline}>
                <SelectTrigger className="crm-select-trigger" aria-label="انتخاب دوره نسبی"><SelectValue placeholder="انتخاب دوره" /></SelectTrigger>
                <SelectContent className="bg-crm-surface border border-crm-border">{Object.entries(DEADLINE_OPTIONS).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            {relativeDeadline === 'custom' && (
              <div><Label className="crm-field-label">تاریخ دقیق</Label><JalaliDatePicker value={form.deadline} onChange={(v) => setField('deadline', v)} /></div>
            )}
          </div>
        ) : (
          <JalaliDatePicker value={form.deadline} onChange={(v) => setField('deadline', v)} />
        )}
        {form.deadline && <p className="text-xs text-muted-foreground mt-1">مهلت محاسبه: {form.deadline}</p>}
      </div>

      <div className="crm-field-group"><Label className="crm-field-label">علت مهلت</Label><Input value={form.deadlineReason} onChange={e => setField('deadlineReason', e.target.value)} className="crm-input" aria-label="علت مهلت" /></div>

      <div className="crm-section-header">
        <div className="crm-section-header-dot" />
        <span className="crm-section-header-title">توضیحات</span>
      </div>
      <div className="crm-field-group"><Label className="crm-field-label">توضیحات</Label><AnimatedInputWrapper><Textarea value={form.description} onChange={e => setField('description', e.target.value)} className="crm-input min-h-[80px]" aria-label="توضیحات درخواست" /></AnimatedInputWrapper></div>

      {/* Summary card */}
      <div className="p-4 bg-crm-surface/60 rounded-lg border border-crm-border/30 space-y-2">
        <h4 className="text-sm font-semibold crm-text-primary">خلاصه درخواست</h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-1 text-xs">
          <div><span className="text-muted-foreground">نوع: </span><b>{REQUIREMENT_TYPE_MAP[form.requirementType] || '—'}</b></div>
          <div><span className="text-muted-foreground">مشتری: </span><b>{form.customerName || '—'}</b></div>
          <div><span className="text-muted-foreground">فوریت: </span><b>{form.urgency[0]}</b></div>
          <div><span className="text-muted-foreground">مهلت: </span><b>{form.deadline || '—'}</b></div>
          {form.requirementType !== 'BUY' ? (
            <>
              <div><span className="text-muted-foreground">رهن: </span><b>{form.minMortgage ? formatMoneyInput(form.minMortgage) : '—'} — {form.maxMortgage ? formatMoneyInput(form.maxMortgage) : '—'}</b></div>
              <div><span className="text-muted-foreground">اجاره: </span><b>{form.minRent ? formatMoneyInput(form.minRent) : '—'} — {form.maxRent ? formatMoneyInput(form.maxRent) : '—'}</b></div>
            </>
          ) : (
            <div><span className="text-muted-foreground">بودجه: </span><b>{form.minBuyBudget ? formatMoneyInput(form.minBuyBudget) : '—'} — {form.maxBuyBudget ? formatMoneyInput(form.maxBuyBudget) : '—'}</b></div>
          )}
          <div><span className="text-muted-foreground">متراژ: </span><b>{form.minArea || '—'} — {form.maxArea || '—'}</b></div>
          <div><span className="text-muted-foreground">خواب: </span><b>{form.minBedrooms || '—'} — {form.maxBedrooms || '—'}</b></div>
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
      {currentStep === 4 && renderStep4()}

      {/* Step navigation */}
      <div className="crm-step-nav">
        {currentStep > 1 ? (
          <Button variant="outline" onClick={goPrev} className="border-crm-border bg-crm-surface text-muted-foreground hover:bg-crm-primary/5" aria-label="مرحله قبل">
            <ChevronRight className="w-4 h-4 ml-1" />قبل
          </Button>
        ) : <div />}
        {currentStep < 4 ? (
          <Button onClick={goNext} className="crm-btn-primary" aria-label="مرحله بعد">
            بعد<ChevronLeft className="w-4 h-4 mr-1" />
          </Button>
        ) : (
          <Button onClick={handleSubmit} disabled={loading} className="crm-btn-primary" aria-label={editData ? 'به‌روزرسانی درخواست' : 'ایجاد درخواست'}>
            {loading && <Loader2 className="animate-spin h-4 w-4 mr-2" />}
            {editData ? 'به‌روزرسانی' : 'ایجاد درخواست'}
          </Button>
        )}
      </div>
    </motion.div>
  );
}
