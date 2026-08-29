'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { crmToast, crmMessages } from '@/lib/crm-toast';
import { PROPERTY_TYPE_MAP, DIRECTION_MAP, SALE_STATUS_MAP, BATHROOM_TYPES, FLOOR_TYPES, formatPhone, formatMoneyInput, parseMoneyInput } from '@/lib/utils-crm';
import { apiGet, apiPost, apiPut, handleApiResponse } from '@/lib/api-client';
import { Loader2, Search, AlertCircle, Check, ChevronRight, ChevronLeft, Plus, Pencil, Trash2, StickyNote, X } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { parseJsonField, type CustomNamedItem, type CustomSpec, type CustomFinancial, type AmenityNotes } from '@/lib/custom-fields';
import { motion } from 'framer-motion';
import { AnimatedInputWrapper } from '../animations-input';
import { JalaliDatePicker } from '../jalali-date-picker';
import type { Customer, Neighborhood, Region, User } from '@/types/crm-core';

interface SalePropertyFormProps {
  onClose: () => void;
  userId?: string;
  editData?: any;
  onSaved?: () => void;
}

const STEPS = [
  { key: 1, label: 'مالک و پایه' },
  { key: 2, label: 'موقعیت' },
  { key: 3, label: 'مشخصات' },
  { key: 4, label: 'قیمت و ثبت' },
];

const DEED_TYPE_MAP: Record<string, string> = {
  SINGLE_PAGE_UNIQUE: 'تک‌برگ دارای شماره یکتا',
  SINGLE_PAGE_NO_UNIQUE: 'تک‌برگ فاقد شماره یکتا',
  BOOKLET: 'دفترچه‌ای',
  SALE_CONTRACT: 'مبایعه‌نامه',
  POWER_OF_ATTORNEY: 'وکالتی',
  PROMISSORY: 'قولنامه‌ای',
  SIX_DANG: 'شش‌دانگ',
  JOINT: 'مشاع',
  OTHER: 'سایر',
};
const SOURCE_MAP: Record<string, string> = {
  DIVAR: 'دیوار', IN_PERSON: 'حضوری', DIRECT_CALL: 'تماس مستقیم', CUSTOMER_REFERRAL: 'معرفی مشتری', OTHER: 'دیگر'
};
const HEATING_TYPES: Record<string, string> = { CENTRAL_HEATING: 'شوف مرکزی', PACKAGE: 'پکیج', RADIATOR: 'رادیاتور', OTHER: 'دیگر' };
const COOLING_TYPES: Record<string, string> = { CENTRAL_AC: 'کولر مرکزی', SPLIT: 'اسپلیت', FAN: 'کولر آبی', OTHER: 'دیگر' };
const KITCHEN_TYPES: Record<string, string> = { OPEN: 'مدرن باز', CLOSED: 'مدرن بسته', OLD: 'قدیمی', OTHER: 'دیگر' };
const OCCUPANCY_MAP: Record<string, string> = { EMPTY: 'خالی', OWNER_OCCUPIED: 'سکونت مالک', TENANT_OCCUPIED: 'سکونت مستاجر', BEING_EVACUATED: 'در حال تخلیه', UNKNOWN: 'نامشخص' };

// Map a stored floorType to form state: standard keys pass through; any
// non-standard (manual) value becomes floorType='OTHER' + floorTypeCustom=متن.
function mapFloorTypeForEdit(stored?: string | null): { floorType: string; floorTypeCustom: string } {
  if (!stored) return { floorType: '', floorTypeCustom: '' };
  if (Object.prototype.hasOwnProperty.call(FLOOR_TYPES, stored)) return { floorType: stored, floorTypeCustom: '' };
  return { floorType: 'OTHER', floorTypeCustom: stored };
}

export function SalePropertyForm({ onClose, userId, editData, onSaved }: SalePropertyFormProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [regions, setRegions] = useState<Region[]>([]);
  const [neighborhoods, setNeighborhoods] = useState<Neighborhood[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [landlordSearch, setLandlordSearch] = useState('');
  const [landlordResults, setLandlordResults] = useState<Customer[]>([]);

  // ── Custom manual entries (هم‌سان با فرم اجاره) ──
  const [customAmenities, setCustomAmenities] = useState<CustomNamedItem[]>([]);
  const [amenityNotes, setAmenityNotes] = useState<AmenityNotes>({});
  const [customSpecs, setCustomSpecs] = useState<CustomSpec[]>([]);
  const [customFeatures, setCustomFeatures] = useState<CustomNamedItem[]>([]);
  const [customFinancials, setCustomFinancials] = useState<CustomFinancial[]>([]);
  const [customRestrictions, setCustomRestrictions] = useState<string[]>([]);
  const [newAmenityName, setNewAmenityName] = useState('');
  const [specDraft, setSpecDraft] = useState({ name: '', value: '' });
  const [editingSpecIdx, setEditingSpecIdx] = useState<number | null>(null);
  const [featureDraft, setFeatureDraft] = useState({ name: '', description: '' });
  const [editingFeatureIdx, setEditingFeatureIdx] = useState<number | null>(null);
  const [finDraft, setFinDraft] = useState({ name: '', amount: '' });
  const [editingFinIdx, setEditingFinIdx] = useState<number | null>(null);
  const [restrictionDraft, setRestrictionDraft] = useState('');
  // Which amenity description editor is open: 'std:<key>' | 'custom:<idx>' | null
  const [notePopoverKey, setNotePopoverKey] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  const [form, setForm] = useState({
    landlordId: '', landlordName: '',
    title: '', propertyType: 'APARTMENT', source: '', consultantId: '', divarLink: '',
    regionId: '', neighborhoodId: '', address: '', direction: '',
    yearBuilt: '', buildingArea: '', landArea: '', receptionArea: '',
    bedrooms: '', floor: '', totalFloors: '', unitsPerFloor: '', unitNumber: '',
    passageWidth: '', storageCount: '', landDimensions: '', hasBasement: false, occupancyStatus: '',
    hasParking: false, hasElevator: false, hasStorage: false, hasBalcony: false, hasPhone: false,
    heatingType: '', coolingType: '', bathroomType: '', kitchenType: '',
    hasCabinet: false, hasFaucets: false, floorType: '', floorTypeCustom: '', hasCurtain: false, hasWallpaper: false,
    hasWallCloset: false, hasVideoIntercom: false, isRenovated: false, otherFeatures: '',
    // Deed info
    deedType: '', hasLoan: false, loanAmount: '',
    exchangeable: false, exchangeConditions: '',
    // Price
    totalPrice: '', pricePerSqm: '', manualPricePerSqm: false,
    evacuationDate: '',
    // Status & notes
    fileStatus: 'AVAILABLE',
    saleOccupancyStatus: '',
    internalNotes: '', publicDescription: '',
  });

  useEffect(() => {
    if (editData) {
      setForm({
        landlordId: editData.landlordId || '', landlordName: editData.landlord?.fullName || '',
        title: editData.title || '', propertyType: editData.propertyType || 'APARTMENT',
        source: editData.source || '', consultantId: editData.consultantId || '', divarLink: editData.divarLink || '',
        regionId: editData.regionId || '', neighborhoodId: editData.neighborhoodId || '',
        address: editData.address || '', direction: editData.direction || '',
        yearBuilt: editData.yearBuilt?.toString() || '', buildingArea: editData.buildingArea?.toString() || '',
        landArea: editData.landArea?.toString() || '', receptionArea: editData.receptionArea?.toString() || '',
        bedrooms: editData.bedrooms?.toString() || '', floor: editData.floor?.toString() || '',
        totalFloors: editData.totalFloors?.toString() || '', unitsPerFloor: editData.unitsPerFloor?.toString() || '',
        unitNumber: editData.unitNumber || '', passageWidth: editData.passageWidth || '',
        storageCount: editData.storageCount?.toString() || '',
        landDimensions: editData.landDimensions || '', hasBasement: editData.hasBasement || false,
        occupancyStatus: editData.occupancyStatus || '',
        hasParking: editData.hasParking || false, hasElevator: editData.hasElevator || false,
        hasStorage: editData.hasStorage || false, hasBalcony: editData.hasBalcony || false, hasPhone: editData.hasPhone || false,
        heatingType: editData.heatingType || '', coolingType: editData.coolingType || '',
        bathroomType: editData.bathroomType || '', kitchenType: editData.kitchenType || '',
        hasCabinet: editData.hasCabinet || false, hasFaucets: editData.hasFaucets || false,
        ...mapFloorTypeForEdit(editData.floorType), hasCurtain: editData.hasCurtain || false,
        hasWallpaper: editData.hasWallpaper || false, hasWallCloset: editData.hasWallCloset || false,
        hasVideoIntercom: editData.hasVideoIntercom || false, isRenovated: editData.isRenovated || false,
        otherFeatures: editData.otherFeatures || '',
        deedType: editData.saleInfo?.deedType || editData.deedType || '',
        hasLoan: editData.saleInfo?.hasLoan ?? editData.hasLoan ?? false,
        loanAmount: editData.saleInfo?.loanAmount?.toString() || editData.loanAmount?.toString() || '',
        exchangeable: editData.saleInfo?.exchangeable ?? editData.exchangeable ?? false,
        exchangeConditions: editData.saleInfo?.exchangeConditions || editData.exchangeConditions || '',
        totalPrice: editData.saleInfo?.totalPrice?.toString() || editData.totalPrice?.toString() || '',
        pricePerSqm: editData.saleInfo?.pricePerSqm?.toString() || editData.pricePerSqm?.toString() || '',
        manualPricePerSqm: editData.saleInfo?.manualPricePerSqm ?? editData.manualPricePerSqm ?? false,
        evacuationDate: editData.saleInfo?.evacuationDate ? String(editData.saleInfo.evacuationDate).slice(0, 10) : (editData.evacuationDate ? String(editData.evacuationDate).slice(0, 10) : ''),
        fileStatus: editData.saleInfo?.fileStatus || editData.fileStatus || 'AVAILABLE',
        // SaleInfo occupancyStatus — specific to sale (separate from Property.occupancyStatus)
        saleOccupancyStatus: editData.saleInfo?.occupancyStatus || '',
        internalNotes: editData.internalNotes || '', publicDescription: editData.publicDescription || '',
      });
      // ── Custom manual entries (edit mode) ──
      setCustomAmenities(parseJsonField<CustomNamedItem[]>(editData.customAmenities, []));
      setAmenityNotes(parseJsonField<AmenityNotes>(editData.amenityNotes, {}));
      setCustomSpecs(parseJsonField<CustomSpec[]>(editData.customSpecs, []));
      setCustomFeatures(parseJsonField<CustomNamedItem[]>(editData.customFeatures, []));
      setCustomFinancials(parseJsonField<CustomFinancial[]>(editData.customFinancials, []));
      setCustomRestrictions(parseJsonField<string[]>(editData.customRestrictions, []));
    } else {
      setCustomAmenities([]); setAmenityNotes({}); setCustomSpecs([]); setCustomFeatures([]);
      setCustomFinancials([]); setCustomRestrictions([]);
      setNotePopoverKey(null); setNoteDraft('');
    }
  }, [editData]);

  useEffect(() => {
    apiGet('/api/regions').then(r => handleApiResponse(r)).then((d) => setRegions((Array.isArray(d) ? d : d.data || [] as Region[]))).catch(() => { crmToast.error(crmMessages.fetchFailed); });
    apiGet('/api/users').then(handleApiResponse).then((d) => setUsers((Array.isArray(d) ? d : d.data || [] as User[]))).catch(() => { crmToast.error(crmMessages.fetchFailed); });
  }, []);

  useEffect(() => {
    if (form.regionId) {
      const region = regions.find(r => r.id === form.regionId);
      if (region) setNeighborhoods(region.neighborhoods || []);
    } else { setNeighborhoods([]); }
  }, [form.regionId, regions]);

  // Auto-calculate pricePerSqm
  useEffect(() => {
    if (!form.manualPricePerSqm && form.totalPrice && form.buildingArea) {
      const price = parseInt(parseMoneyInput(form.totalPrice));
      const area = parseInt(form.buildingArea);
      if (price > 0 && area > 0) {
        setForm(prev => ({ ...prev, pricePerSqm: Math.round(price / area).toString() }));
      }
    }
  }, [form.totalPrice, form.buildingArea, form.manualPricePerSqm]);

  const searchLandlord = useCallback(async () => {
    if (!landlordSearch) return;
    try {
      const data = await handleApiResponse(await apiGet(`/api/customers?search=${landlordSearch}&pageSize=10`));
      setLandlordResults((data.data || [] as Customer[]));
    } catch (err) { console.error('Landlord search error:', err); }
  }, [landlordSearch]);

  useEffect(() => {
    if (landlordSearch.length >= 2) { const t = setTimeout(searchLandlord, 300); return () => clearTimeout(t); }
    setLandlordResults([]);
  }, [landlordSearch, searchLandlord]);

  const setField = (field: string, value: any) => setForm(prev => ({ ...prev, [field]: value }));

  const clearError = (field: string) => { if (fieldErrors[field]) setFieldErrors(prev => ({ ...prev, [field]: '' })); };

  // Step validation — only validate fields visible on the current step
  const validateStep = (step: number) => {
    const errors: Record<string, string> = {};
    if (step === 1) {
      if (!form.title) errors.title = 'عنوان ملک الزامی است';
    }
    if (step === 2) {
      if (!form.regionId) errors.regionId = 'منطقه الزامی است';
    }
    if (step === 3) {
      if (!form.buildingArea) errors.buildingArea = 'متراژ بنا الزامی است';
    }
    if (step === 4) {
      if (!form.totalPrice) errors.totalPrice = 'قیمت کل الزامی است';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const goNext = () => {
    if (validateStep(currentStep)) setCurrentStep(Math.min(currentStep + 1, 4));
  };
  const goPrev = () => setCurrentStep(Math.max(currentStep - 1, 1));

  const handleSubmit = async () => {
    if (!validateStep(1)) { setCurrentStep(1); return; }
    if (!validateStep(2)) { setCurrentStep(2); return; }
    if (!validateStep(3)) { setCurrentStep(3); return; }
    if (!validateStep(4)) { setCurrentStep(4); return; }
    setLoading(true);
    try {
      // ── Build clean payload: strip UI-only fields, convert empty strings to null ──
      const toNull = (v: string | undefined | null) => (!v || v === '') ? null : v;
      const toIntOrNull = (v: string) => v ? parseInt(v) : null;

      const payload = {
        listingType: 'sale',
        title: form.title,
        propertyType: form.propertyType,
        landlordId: toNull(form.landlordId),
        source: toNull(form.source),
        consultantId: toNull(form.consultantId),
        divarLink: toNull(form.divarLink),
        regionId: form.regionId,
        neighborhoodId: toNull(form.neighborhoodId),
        address: toNull(form.address),
        direction: toNull(form.direction),
        yearBuilt: toIntOrNull(form.yearBuilt),
        buildingArea: toIntOrNull(form.buildingArea),
        landArea: toIntOrNull(form.landArea),
        receptionArea: toIntOrNull(form.receptionArea),
        bedrooms: toIntOrNull(form.bedrooms),
        floor: toIntOrNull(form.floor),
        totalFloors: toIntOrNull(form.totalFloors),
        unitsPerFloor: toIntOrNull(form.unitsPerFloor),
        unitNumber: toNull(form.unitNumber),
        passageWidth: toNull(form.passageWidth),
        // Numeric mirror of passageWidth for filtering (backend derives filters on this)
        passageWidthMeters: form.passageWidth && /^\d+$/.test(form.passageWidth.trim()) ? parseInt(form.passageWidth.trim()) : undefined,
        landDimensions: toNull(form.landDimensions),
        hasBasement: form.hasBasement,
        occupancyStatus: toNull(form.occupancyStatus),
        hasParking: form.hasParking,
        hasElevator: form.hasElevator,
        hasStorage: form.hasStorage,
        storageCount: toIntOrNull(form.storageCount),
        hasBalcony: form.hasBalcony,
        hasPhone: form.hasPhone,
        heatingType: toNull(form.heatingType),
        coolingType: toNull(form.coolingType),
        bathroomType: toNull(form.bathroomType),
        kitchenType: toNull(form.kitchenType),
        hasCabinet: form.hasCabinet,
        hasFaucets: form.hasFaucets,
        floorType: form.floorType === 'OTHER' ? ((form.floorTypeCustom || '').trim() || 'OTHER') : toNull(form.floorType),
        hasCurtain: form.hasCurtain,
        hasWallpaper: form.hasWallpaper,
        hasWallCloset: form.hasWallCloset,
        hasVideoIntercom: form.hasVideoIntercom,
        isRenovated: form.isRenovated,
        otherFeatures: toNull(form.otherFeatures),
        internalNotes: toNull(form.internalNotes),
        publicDescription: toNull(form.publicDescription),
        customAmenities: customAmenities.filter(a => a.name.trim()),
        amenityNotes,
        customSpecs: customSpecs.filter(s => s.name.trim() && s.value.trim()),
        customFeatures: customFeatures.filter(f => f.name.trim()),
        customFinancials: customFinancials.filter(f => f.name.trim()),
        customRestrictions: customRestrictions.map(r => r.trim()).filter(Boolean),
        createdById: userId,
        saleInfo: {
          totalPrice: parseMoneyInput(form.totalPrice) || '0',
          pricePerSqm: parseMoneyInput(form.pricePerSqm) || '0',
          manualPricePerSqm: form.manualPricePerSqm,
          deedType: toNull(form.deedType),
          hasLoan: form.hasLoan,
          loanAmount: parseMoneyInput(form.loanAmount) || null,
          exchangeable: form.exchangeable,
          exchangeConditions: toNull(form.exchangeConditions),
          evacuationDate: toNull(form.evacuationDate),
          occupancyStatus: toNull(form.saleOccupancyStatus),
          fileStatus: form.fileStatus,
        },
      };
      const url = editData ? `/api/properties/${editData.id}` : '/api/properties';
      const res = editData ? await apiPut(url, payload) : await apiPost(url, payload);
      await handleApiResponse(res);
      crmToast.success(editData ? crmMessages.updated(crmMessages.entities.saleProperty) : crmMessages.created(crmMessages.entities.saleProperty));
      if (onSaved) onSaved(); else onClose();
    } catch(e: any) { crmToast.error(e.message || crmMessages.serverError); } finally { setLoading(false); }
  };

  const amenityItems = [
    ['hasParking', 'پارکینگ'], ['hasElevator', 'آسانسور'], ['hasStorage', 'انباری'],
    ['hasBalcony', 'بالکن'], ['hasCabinet', 'کابینت'], ['hasFaucets', 'شیرآلات'],
    ['hasCurtain', 'پرده'], ['hasWallCloset', 'کمد دیواری'], ['hasVideoIntercom', 'تصویری'],
    ['hasPhone', 'تلفن'], ['isRenovated', 'بازسازی شده'], ['hasBasement', 'زیرزمین'], ['hasWallpaper', 'کاغذ دیواری'],
  ];

  // ── Custom manual entries helpers (هم‌سان با فرم اجاره) ──
  const stopKey = (e: React.KeyboardEvent) => { e.stopPropagation(); };

  const addCustomAmenity = () => {
    const name = newAmenityName.trim();
    if (!name) { crmToast.warning('نام امکان را وارد کنید'); return; }
    const dup = customAmenities.some(a => a.name === name) || amenityItems.some(([, l]) => l === name);
    if (dup) { crmToast.warning('این امکان قبلاً اضافه شده است'); return; }
    // New amenities start active + open their description editor right away
    setCustomAmenities(prev => [...prev, { name, description: '' }]);
    setNewAmenityName('');
    setNoteDraft('');
    setNotePopoverKey(`custom:${customAmenities.length}`);
  };

  const submitSpec = () => {
    const name = specDraft.name.trim();
    const value = specDraft.value.trim();
    if (!name || !value) { crmToast.warning('نام و مقدار مشخصه را وارد کنید'); return; }
    if (editingSpecIdx !== null) {
      setCustomSpecs(prev => prev.map((s, i) => i === editingSpecIdx ? { name, value } : s));
      setEditingSpecIdx(null);
    } else {
      if (customSpecs.some(s => s.name === name)) { crmToast.warning('مشخصه‌ای با این نام قبلاً اضافه شده است'); return; }
      setCustomSpecs(prev => [...prev, { name, value }]);
    }
    setSpecDraft({ name: '', value: '' });
  };

  const startEditSpec = (i: number) => {
    setEditingSpecIdx(i);
    setSpecDraft({ name: customSpecs[i].name, value: customSpecs[i].value });
  };

  const submitFeature = () => {
    const name = featureDraft.name.trim();
    if (!name) { crmToast.warning('نام ویژگی را وارد کنید'); return; }
    const description = featureDraft.description.trim();
    if (editingFeatureIdx !== null) {
      setCustomFeatures(prev => prev.map((f, i) => i === editingFeatureIdx ? { name, description } : f));
      setEditingFeatureIdx(null);
    } else {
      if (customFeatures.some(f => f.name === name)) { crmToast.warning('ویژگی‌ای با این نام قبلاً اضافه شده است'); return; }
      setCustomFeatures(prev => [...prev, { name, description }]);
    }
    setFeatureDraft({ name: '', description: '' });
  };

  const startEditFeature = (i: number) => {
    setEditingFeatureIdx(i);
    setFeatureDraft({ name: customFeatures[i].name, description: customFeatures[i].description || '' });
  };

  const submitFinancial = () => {
    const name = finDraft.name.trim();
    if (!name) { crmToast.warning('نام مورد مالی را وارد کنید'); return; }
    const amount = finDraft.amount.trim();
    if (editingFinIdx !== null) {
      setCustomFinancials(prev => prev.map((f, i) => i === editingFinIdx ? { name, amount } : f));
      setEditingFinIdx(null);
    } else {
      if (customFinancials.some(f => f.name === name)) { crmToast.warning('موردی با این نام قبلاً اضافه شده است'); return; }
      setCustomFinancials(prev => [...prev, { name, amount }]);
    }
    setFinDraft({ name: '', amount: '' });
  };

  const startEditFinancial = (i: number) => {
    setEditingFinIdx(i);
    setFinDraft({ name: customFinancials[i].name, amount: customFinancials[i].amount || '' });
  };

  const addRestriction = () => {
    const text = restrictionDraft.trim();
    if (!text) { crmToast.warning('متن محدودیت را وارد کنید'); return; }
    if (customRestrictions.includes(text)) { crmToast.warning('این محدودیت قبلاً اضافه شده است'); return; }
    setCustomRestrictions(prev => [...prev, text]);
    setRestrictionDraft('');
  };

  /* ── Step Wizard with Accessibility ── */
  const renderWizard = () => (
    <div className="crm-step-wizard" role="progressbar" aria-valuenow={currentStep} aria-valuemin={1} aria-valuemax={4} aria-label="مراحل ثبت ملک فروش">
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

  /* ── Step 1: Seller + Basic Specs ── */
  const renderStep1 = () => (
    <div className="crm-step-content space-y-5">
      {/* Landlord search */}
      <div className="crm-section-header">
        <div className="crm-section-header-dot" />
        <span className="crm-section-header-title">مالک / فروشنده</span>
      </div>
      <div className="crm-field-group">
        <Label className="crm-field-label">جستجو فروشنده</Label>
        <div className="relative">
          <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input value={landlordSearch} onChange={e => setLandlordSearch(e.target.value)} placeholder="نام یا تلفن..." className="crm-input pr-10" />
        </div>
        {landlordResults.length > 0 && (
          <div className="mt-2 border border-crm-border rounded-lg max-h-40 overflow-y-auto">
            {landlordResults.map(c => (
              <div key={c.id} className="p-2.5 hover:bg-crm-primary/10 cursor-pointer border-b border-crm-border/50 flex justify-between transition-colors"
                onClick={() => { setField('landlordId', c.id); setField('landlordName', c.fullName); setLandlordSearch(c.fullName); setLandlordResults([]); }}>
                <span className="text-sm font-medium">{c.fullName}</span>
                <span className="text-xs text-muted-foreground" dir="ltr">{formatPhone(c.phonePrimary)}</span>
              </div>
            ))}
          </div>
        )}
        {form.landlordName && (
          <div className="flex items-center gap-2 p-2 bg-crm-primary/5 rounded-lg mt-2">
            <Check className="w-4 h-4 text-crm-primary" />
            <span className="text-sm font-medium">{form.landlordName}</span>
            <Button variant="ghost" size="sm" onClick={() => { setField('landlordId', ''); setField('landlordName', ''); setLandlordSearch(''); }}>حذف</Button>
          </div>
        )}
      </div>

      {/* Basic specs */}
      <div className="crm-section-header">
        <div className="crm-section-header-dot" />
        <span className="crm-section-header-title">مشخصات پایه</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="crm-field-group">
          <Label className="crm-field-label crm-required" aria-required="true">عنوان ملک</Label>
          <Input id="sale-title" value={form.title} onChange={e => { setField('title', e.target.value); clearError('title'); }} placeholder="آپارتمان ۲ خواب..." className={`crm-input ${fieldErrors.title ? 'crm-input-error' : ''}`} aria-describedby={fieldErrors.title ? 'sale-title-error' : undefined} aria-invalid={!!fieldErrors.title} />
          {fieldErrors.title && <p id="sale-title-error" className="crm-field-error-text" role="alert"><AlertCircle className="w-3.5 h-3.5" />{fieldErrors.title}</p>}
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">نوع ملک</Label>
          <Select value={form.propertyType} onValueChange={v => setField('propertyType', v)}>
            <SelectTrigger className="crm-select-trigger"><SelectValue /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border">{Object.entries(PROPERTY_TYPE_MAP).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">منبع</Label>
          <Select value={form.source || "_placeholder"} onValueChange={v => { if (v !== "_placeholder") setField('source', v); }}>
            <SelectTrigger className="crm-select-trigger"><SelectValue placeholder="—" /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border"><SelectItem value="_placeholder" className="hidden" disabled>—</SelectItem>{Object.entries(SOURCE_MAP).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        {form.source === 'DIVAR' && (
          <div className="crm-field-group">
            <Label className="crm-field-label">لینک دیوار</Label>
            <Input value={form.divarLink} onChange={e => setField('divarLink', e.target.value)} dir="ltr" placeholder="https://divar.ir/v/..." className="crm-input" />
          </div>
        )}
        <div className="crm-field-group">
          <Label className="crm-field-label">مشاور</Label>
          <Select value={form.consultantId || "_placeholder"} onValueChange={v => { if (v !== "_placeholder") setField('consultantId', v); }}>
            <SelectTrigger className="crm-select-trigger"><SelectValue placeholder="—" /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border"><SelectItem value="_placeholder" className="hidden" disabled>—</SelectItem>{users.map(u => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );

  /* ── Step 2: Location + Address ── */
  const renderStep2 = () => (
    <div className="crm-step-content space-y-5">
      <div className="crm-section-header">
        <div className="crm-section-header-dot" />
        <span className="crm-section-header-title">موقعیت و آدرس</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="crm-field-group">
          <Label className="crm-field-label crm-required" aria-required="true">منطقه</Label>
          <Select value={form.regionId || "_placeholder"} onValueChange={v => { if (v !== "_placeholder") { setField('regionId', v); setField('neighborhoodId', ''); clearError('regionId'); } }}>
            <SelectTrigger className={`crm-select-trigger ${fieldErrors.regionId ? 'crm-input-error' : ''}`} aria-describedby={fieldErrors.regionId ? 'sale-region-error' : undefined} aria-invalid={!!fieldErrors.regionId}><SelectValue placeholder="—" /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border"><SelectItem value="_placeholder" className="hidden" disabled>—</SelectItem>{regions.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent>
          </Select>
          {fieldErrors.regionId && <p id="sale-region-error" className="crm-field-error-text" role="alert"><AlertCircle className="w-3.5 h-3.5" />{fieldErrors.regionId}</p>}
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">محله</Label>
          <Select value={form.neighborhoodId || "_placeholder"} onValueChange={v => { if (v !== "_placeholder") setField('neighborhoodId', v); }}>
            <SelectTrigger className="crm-select-trigger"><SelectValue placeholder="—" /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border"><SelectItem value="_placeholder" className="hidden" disabled>—</SelectItem>{neighborhoods.map(n => <SelectItem key={n.id} value={n.id}>{n.name}</SelectItem>)}</SelectContent>
          </Select>
          <p className="crm-field-hint">ابتدا منطقه را انتخاب کنید</p>
        </div>
        <div className="md:col-span-2 crm-field-group">
          <Label className="crm-field-label">آدرس</Label>
          <Textarea value={form.address} onChange={e => setField('address', e.target.value)} placeholder="آدرس کامل..." className="crm-input min-h-[80px]" />
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">جهت</Label>
          <Select value={form.direction || "_placeholder"} onValueChange={v => { if (v !== "_placeholder") setField('direction', v); }}>
            <SelectTrigger className="crm-select-trigger"><SelectValue placeholder="—" /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border"><SelectItem value="_placeholder" className="hidden" disabled>—</SelectItem>{Object.entries(DIRECTION_MAP).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">عرض معبر (متر)</Label>
          <Input type="number" value={form.passageWidth} onChange={e => setField('passageWidth', e.target.value)} className="crm-input" />
        </div>
      </div>
    </div>
  );

  /* ── Step 3: Building Specs + Amenities + Deed Info ── */
  const renderStep3 = () => (
    <div className="crm-step-content space-y-5">
      {/* Building specs */}
      <div className="crm-section-header">
        <div className="crm-section-header-dot" />
        <span className="crm-section-header-title">مشخصات ساختمان</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
        <div className="crm-field-group">
          <Label className="crm-field-label">سال ساخت</Label>
          <Input type="number" value={form.yearBuilt} onChange={e => setField('yearBuilt', e.target.value)} placeholder="1400" className="crm-input" />
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label crm-required" aria-required="true">متراژ بنا (متر)</Label>
          <Input id="sale-area" type="number" value={form.buildingArea} onChange={e => { setField('buildingArea', e.target.value); clearError('buildingArea'); }} className={`crm-input ${fieldErrors.buildingArea ? 'crm-input-error' : ''}`} aria-describedby={fieldErrors.buildingArea ? 'sale-area-error' : undefined} aria-invalid={!!fieldErrors.buildingArea} />
          {fieldErrors.buildingArea && <p id="sale-area-error" className="crm-field-error-text" role="alert"><AlertCircle className="w-3.5 h-3.5" />{fieldErrors.buildingArea}</p>}
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">متراژ زمین (متر)</Label>
          <Input type="number" value={form.landArea} onChange={e => setField('landArea', e.target.value)} className="crm-input" />
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">متراژ پذیرایی</Label>
          <Input type="number" value={form.receptionArea} onChange={e => setField('receptionArea', e.target.value)} className="crm-input" />
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">تعداد خواب</Label>
          <Input type="number" value={form.bedrooms} onChange={e => setField('bedrooms', e.target.value)} className="crm-input" />
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">طبقه</Label>
          <Input type="number" value={form.floor} onChange={e => setField('floor', e.target.value)} className="crm-input" />
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">تعداد طبقات</Label>
          <Input type="number" value={form.totalFloors} onChange={e => setField('totalFloors', e.target.value)} className="crm-input" />
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">واحد در طبقه</Label>
          <Input type="number" value={form.unitsPerFloor} onChange={e => setField('unitsPerFloor', e.target.value)} className="crm-input" />
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">شماره واحد</Label>
          <Input value={form.unitNumber} onChange={e => setField('unitNumber', e.target.value)} className="crm-input" />
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">وضعیت سکونت</Label>
          <Select value={form.occupancyStatus || "_placeholder"} onValueChange={v => { if (v !== "_placeholder") setField('occupancyStatus', v); }}>
            <SelectTrigger className="crm-select-trigger"><SelectValue placeholder="—" /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border"><SelectItem value="_placeholder" className="hidden" disabled>—</SelectItem>{Object.entries(OCCUPANCY_MAP).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">ابعاد زمین</Label>
          <Input value={form.landDimensions} onChange={e => setField('landDimensions', e.target.value)} placeholder="10x20" dir="ltr" className="crm-input" />
        </div>

        {/* ── Custom manual building specs ── */}
        <div className="md:col-span-full crm-field-group">
          <Label className="crm-field-label">افزودن مشخصه دستی</Label>
          <div className="flex flex-col sm:flex-row gap-2">
            <Input value={specDraft.name} onChange={e => setSpecDraft(d => ({ ...d, name: e.target.value }))} onKeyDown={e => { stopKey(e); if (e.key === 'Enter') { e.preventDefault(); submitSpec(); } }} placeholder="نام مشخصه (مثلاً: تعداد واحد)" className="crm-input" aria-label="نام مشخصه" />
            <Input value={specDraft.value} onChange={e => setSpecDraft(d => ({ ...d, value: e.target.value }))} onKeyDown={e => { stopKey(e); if (e.key === 'Enter') { e.preventDefault(); submitSpec(); } }} placeholder="مقدار (مثلاً: ۴ واحد)" className="crm-input" aria-label="مقدار مشخصه" />
            <Button type="button" className="crm-btn-primary shrink-0" onClick={submitSpec} aria-label={editingSpecIdx !== null ? 'به‌روزرسانی مشخصه' : 'افزودن مشخصه'}>
              {editingSpecIdx !== null ? 'به‌روزرسانی' : <><Plus className="w-4 h-4 ms-1" />افزودن</>}
            </Button>
            {editingSpecIdx !== null && (
              <Button type="button" variant="outline" className="border-crm-border shrink-0" onClick={() => { setEditingSpecIdx(null); setSpecDraft({ name: '', value: '' }); }} aria-label="انصراف از ویرایش مشخصه">انصراف</Button>
            )}
          </div>
          {customSpecs.length > 0 && (
            <div className="space-y-1.5 mt-2">
              {customSpecs.map((s, i) => (
                <div key={`${s.name}-${i}`} className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm ${editingSpecIdx === i ? 'border-crm-primary/50 bg-crm-primary/5' : 'border-crm-border/40 bg-crm-surface/50'}`}>
                  <span className="font-medium text-crm-primary shrink-0">{s.name}:</span>
                  <span className="flex-1">{s.value}</span>
                  <button type="button" onClick={() => startEditSpec(i)} className="text-muted-foreground hover:text-crm-primary p-1 rounded" aria-label={`ویرایش ${s.name}`}><Pencil className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => { setCustomSpecs(prev => prev.filter((_, idx) => idx !== i)); if (editingSpecIdx === i) { setEditingSpecIdx(null); setSpecDraft({ name: '', value: '' }); } }} className="text-crm-danger hover:bg-crm-danger/10 p-1 rounded" aria-label={`حذف ${s.name}`}><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Amenities */}
      <div className="crm-section-header">
        <div className="crm-section-header-dot" />
        <span className="crm-section-header-title">امکانات</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
        {amenityItems.map(([k, l]) => {
          const active = form[k as keyof typeof form] as boolean;
          const note = amenityNotes[k as string] || '';
          // UX: first click activates the amenity; clicking the ACTIVE chip again
          // opens the description editor (popover) — deactivation lives there too.
          if (!active) {
            return (
              <button key={k} type="button" className="crm-switch-toggle" onClick={() => setField(k, true)} aria-pressed={false} aria-label={l as string}>
                {l as string}
              </button>
            );
          }
          return (
            <Popover key={k} open={notePopoverKey === `std:${k}`} onOpenChange={(o) => {
              if (o) { setNoteDraft(amenityNotes[k as string] || ''); setNotePopoverKey(`std:${k}`); }
              else { setAmenityNotes(prev => ({ ...prev, [k as string]: noteDraft.trim() })); setNotePopoverKey(null); }
            }}>
              <PopoverTrigger asChild>
                <button type="button" className="crm-switch-toggle crm-switch-toggle-active" aria-pressed={true} aria-label={`توضیحات ${l as string}`}>
                  {note ? <StickyNote className="w-3 h-3 shrink-0" /> : null}
                  <Check className="w-3.5 h-3.5" />
                  {l as string}
                </button>
              </PopoverTrigger>
              <PopoverContent dir="rtl" align="start" className="w-80 bg-crm-surface border border-crm-border p-3 space-y-2">
                <p className="text-sm font-medium text-crm-primary">توضیحات «{l as string}»</p>
                <Textarea value={noteDraft} onChange={e => setNoteDraft(e.target.value)} onKeyDown={stopKey} placeholder="توضیحی درباره این امکان بنویسید (اختیاری)..." className="crm-input min-h-[70px]" aria-label={`توضیحات ${l as string}`} />
                <div className="flex gap-2">
                  <Button size="sm" className="crm-btn-primary" onClick={() => { setAmenityNotes(prev => ({ ...prev, [k as string]: noteDraft.trim() })); setNotePopoverKey(null); crmToast.success('توضیحات ذخیره شد'); }}>ذخیره</Button>
                  <Button size="sm" variant="outline" className="border-crm-border" onClick={() => setNotePopoverKey(null)}>بستن</Button>
                  <Button size="sm" variant="ghost" className="ms-auto text-crm-danger hover:bg-crm-danger/10" onClick={() => { setNotePopoverKey(null); setField(k, false); }}>غیرفعال کن</Button>
                </div>
              </PopoverContent>
            </Popover>
          );
        })}
      </div>
      <p className="crm-field-hint">روی هر امکانِ فعال دوباره کلیک کنید تا توضیحات آن را وارد یا ویرایش کنید</p>
      {form.hasStorage && <div className="crm-field-group"><Label className="crm-field-label">تعداد انباری</Label><Input type="number" value={form.storageCount} onChange={e => setField('storageCount', e.target.value)} dir="ltr" className="crm-input w-24" /></div>}

      {/* ── Custom manual amenities ── */}
      <div className="crm-field-group">
        <Label className="crm-field-label">افزودن امکان جدید (دستی)</Label>
        <div className="flex flex-col sm:flex-row gap-2">
          <Input value={newAmenityName} onChange={e => setNewAmenityName(e.target.value)} onKeyDown={e => { stopKey(e); if (e.key === 'Enter') { e.preventDefault(); addCustomAmenity(); } }} placeholder="نام امکان (مثلاً: استخر، جکوزی، سونا...)" className="crm-input" aria-label="نام امکان جدید" />
          <Button type="button" className="crm-btn-primary shrink-0" onClick={addCustomAmenity} aria-label="افزودن امکان">
            <Plus className="w-4 h-4 ms-1" />افزودن
          </Button>
        </div>
        {customAmenities.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-2">
            {customAmenities.map((a, i) => (
              <Popover key={`${a.name}-${i}`} open={notePopoverKey === `custom:${i}`} onOpenChange={(o) => {
                if (o) { setNoteDraft(a.description || ''); setNotePopoverKey(`custom:${i}`); }
                else { setCustomAmenities(prev => prev.map((it, idx) => idx === i ? { ...it, description: noteDraft.trim() } : it)); setNotePopoverKey(null); }
              }}>
                <PopoverTrigger asChild>
                  <button type="button" className="crm-switch-toggle crm-switch-toggle-active" aria-pressed={true} aria-label={`امکان ${a.name}`}>
                    {a.description ? <StickyNote className="w-3 h-3 shrink-0" /> : null}
                    {a.name}
                  </button>
                </PopoverTrigger>
                <PopoverContent dir="rtl" align="start" className="w-80 bg-crm-surface border border-crm-border p-3 space-y-2">
                  <p className="text-sm font-medium text-crm-primary">امکان «{a.name}»</p>
                  <Textarea value={noteDraft} onChange={e => setNoteDraft(e.target.value)} onKeyDown={stopKey} placeholder="توضیحی درباره این امکان بنویسید (اختیاری)..." className="crm-input min-h-[70px]" aria-label={`توضیحات ${a.name}`} />
                  <div className="flex gap-2">
                    <Button size="sm" className="crm-btn-primary" onClick={() => { setCustomAmenities(prev => prev.map((it, idx) => idx === i ? { ...it, description: noteDraft.trim() } : it)); setNotePopoverKey(null); crmToast.success('توضیحات ذخیره شد'); }}>ذخیره</Button>
                    <Button size="sm" variant="outline" className="border-crm-border" onClick={() => setNotePopoverKey(null)}>بستن</Button>
                    <Button size="sm" variant="ghost" className="ms-auto text-crm-danger hover:bg-crm-danger/10" onClick={() => { setCustomAmenities(prev => prev.filter((_, idx) => idx !== i)); setNotePopoverKey(null); }}>
                      <Trash2 className="w-3.5 h-3.5 ms-1" />حذف امکان
                    </Button>
                  </div>
                </PopoverContent>
              </Popover>
            ))}
          </div>
        )}
        <p className="crm-field-hint">روی امکانِ دستی کلیک کنید تا توضیحات آن را وارد کنید یا حذفش کنید</p>
      </div>

      {/* Heating/Cooling details — جزئیات تجهیزات */}
      <div className="crm-section-header">
        <div className="crm-section-header-dot" />
        <span className="crm-section-header-title">جزئیات تجهیزات</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="crm-field-group">
          <Label className="crm-field-label">گرمایش</Label>
          <Select value={form.heatingType || "_placeholder"} onValueChange={v => { if (v !== "_placeholder") setField('heatingType', v); }}>
            <SelectTrigger className="crm-select-trigger"><SelectValue placeholder="—" /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border"><SelectItem value="_placeholder" className="hidden" disabled>—</SelectItem>{Object.entries(HEATING_TYPES).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">سرمایش</Label>
          <Select value={form.coolingType || "_placeholder"} onValueChange={v => { if (v !== "_placeholder") setField('coolingType', v); }}>
            <SelectTrigger className="crm-select-trigger"><SelectValue placeholder="—" /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border"><SelectItem value="_placeholder" className="hidden" disabled>—</SelectItem>{Object.entries(COOLING_TYPES).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">حمام/توال</Label>
          <Select value={form.bathroomType || "_placeholder"} onValueChange={v => { if (v !== "_placeholder") setField('bathroomType', v); }}>
            <SelectTrigger className="crm-select-trigger"><SelectValue placeholder="—" /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border"><SelectItem value="_placeholder" className="hidden" disabled>—</SelectItem>{Object.entries(BATHROOM_TYPES).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">آشپزخانه</Label>
          <Select value={form.kitchenType || "_placeholder"} onValueChange={v => { if (v !== "_placeholder") setField('kitchenType', v); }}>
            <SelectTrigger className="crm-select-trigger"><SelectValue placeholder="—" /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border"><SelectItem value="_placeholder" className="hidden" disabled>—</SelectItem>{Object.entries(KITCHEN_TYPES).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">نوع کف</Label>
          <Select value={form.floorType || "_placeholder"} onValueChange={v => { if (v !== "_placeholder") setField('floorType', v); }}>
            <SelectTrigger className="crm-select-trigger"><SelectValue placeholder="—" /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border"><SelectItem value="_placeholder" className="hidden" disabled>—</SelectItem>{Object.entries(FLOOR_TYPES).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        {form.floorType === 'OTHER' && (
          <div className="crm-field-group">
            <Label className="crm-field-label">نوع کف‌پوش دستی</Label>
            <Input value={form.floorTypeCustom} onChange={e => setField('floorTypeCustom', e.target.value)} placeholder="نوع کف‌پوش را دستی وارد کنید" className="crm-input" aria-label="نوع کف‌پوش دستی" />
          </div>
        )}

        {/* ── Custom manual equipment features ── */}
        <div className="md:col-span-full crm-field-group">
          <Label className="crm-field-label">افزودن ویژگی دستی (تجهیزات)</Label>
          <div className="flex flex-col sm:flex-row gap-2">
            <Input value={featureDraft.name} onChange={e => setFeatureDraft(d => ({ ...d, name: e.target.value }))} onKeyDown={e => { stopKey(e); if (e.key === 'Enter') { e.preventDefault(); submitFeature(); } }} placeholder="نام ویژگی (مثلاً: جکوزی، آبگرمکن خورشیدی...)" className="crm-input" aria-label="نام ویژگی جدید" />
            <Input value={featureDraft.description} onChange={e => setFeatureDraft(d => ({ ...d, description: e.target.value }))} onKeyDown={e => { stopKey(e); if (e.key === 'Enter') { e.preventDefault(); submitFeature(); } }} placeholder="توضیحات ویژگی (اختیاری)..." className="crm-input" aria-label="توضیحات ویژگی" />
            <Button type="button" className="crm-btn-primary shrink-0" onClick={submitFeature} aria-label={editingFeatureIdx !== null ? 'به‌روزرسانی ویژگی' : 'افزودن ویژگی'}>
              {editingFeatureIdx !== null ? 'به‌روزرسانی' : <><Plus className="w-4 h-4 ms-1" />افزودن</>}
            </Button>
            {editingFeatureIdx !== null && (
              <Button type="button" variant="outline" className="border-crm-border shrink-0" onClick={() => { setEditingFeatureIdx(null); setFeatureDraft({ name: '', description: '' }); }} aria-label="انصراف از ویرایش ویژگی">انصراف</Button>
            )}
          </div>
          {customFeatures.length > 0 && (
            <div className="space-y-1.5 mt-2">
              {customFeatures.map((f, i) => (
                <div key={`${f.name}-${i}`} className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm ${editingFeatureIdx === i ? 'border-crm-primary/50 bg-crm-primary/5' : 'border-crm-border/40 bg-crm-surface/50'}`}>
                  <span className="font-medium text-crm-primary shrink-0">{f.name}</span>
                  <span className="flex-1 text-muted-foreground text-xs">{f.description || ''}</span>
                  <button type="button" onClick={() => startEditFeature(i)} className="text-muted-foreground hover:text-crm-primary p-1 rounded" aria-label={`ویرایش ${f.name}`}><Pencil className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => { setCustomFeatures(prev => prev.filter((_, idx) => idx !== i)); if (editingFeatureIdx === i) { setEditingFeatureIdx(null); setFeatureDraft({ name: '', description: '' }); } }} className="text-crm-danger hover:bg-crm-danger/10 p-1 rounded" aria-label={`حذف ${f.name}`}><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="crm-field-group">
        <Label className="crm-field-label">سایر امکانات</Label>
        <AnimatedInputWrapper><Textarea value={form.otherFeatures} onChange={e => setField('otherFeatures', e.target.value)} placeholder="سایر امکانات و ویژگی‌ها..." className="crm-input min-h-[80px]" /></AnimatedInputWrapper>
      </div>

      {/* Deed info */}
      <div className="crm-section-header">
        <div className="crm-section-header-dot" />
        <span className="crm-section-header-title">اطلاعات سند</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="crm-field-group">
          <Label className="crm-field-label">نوع سند</Label>
          <Select value={form.deedType || "_placeholder"} onValueChange={v => { if (v !== "_placeholder") setField('deedType', v); }}>
            <SelectTrigger className="crm-select-trigger"><SelectValue placeholder="—" /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border"><SelectItem value="_placeholder" className="hidden" disabled>—</SelectItem>{Object.entries(DEED_TYPE_MAP).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="crm-field-group">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Switch className="data-[state=checked]:bg-crm-primary" checked={form.hasLoan} onCheckedChange={v => setField('hasLoan', v)} />
              <Label className="crm-field-label">وام دارد</Label>
            </div>
            {form.hasLoan && (
              <div className="flex-1">
                <Label className="crm-field-label">مبلغ وام (تومان)</Label>
                <Input value={formatMoneyInput(form.loanAmount)} onChange={e => setField('loanAmount', parseMoneyInput(e.target.value))} dir="ltr" className="crm-input" />
              </div>
            )}
          </div>
        </div>
        <div className="crm-field-group">
          <div className="flex items-center gap-2">
            <Switch className="data-[state=checked]:bg-crm-primary" checked={form.exchangeable} onCheckedChange={v => setField('exchangeable', v)} />
            <Label className="crm-field-label">قابل معاوضه</Label>
          </div>
        </div>
        {form.exchangeable && (
          <div className="crm-field-group">
            <Label className="crm-field-label">شرایط معاوضه</Label>
            <Textarea value={form.exchangeConditions} onChange={e => setField('exchangeConditions', e.target.value)} placeholder="شرایط معاوضه..." className="crm-input min-h-[80px]" />
          </div>
        )}
      </div>
    </div>
  );

  /* ── Step 4: Price + Evacuation + Status + Notes ── */
  const renderStep4 = () => (
    <div className="crm-step-content space-y-5">
      {/* Price */}
      <div className="crm-section-header">
        <div className="crm-section-header-dot" />
        <span className="crm-section-header-title">قیمت و تخلیه</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="crm-field-group">
          <Label className="crm-field-label crm-required" aria-required="true">قیمت کل (تومان)</Label>
          <Input id="sale-price" value={formatMoneyInput(form.totalPrice)} onChange={e => { setField('totalPrice', parseMoneyInput(e.target.value)); clearError('totalPrice'); }} dir="ltr" placeholder="مبلغ به تومان" className={`crm-input ${fieldErrors.totalPrice ? 'crm-input-error' : ''}`} aria-describedby={fieldErrors.totalPrice ? 'sale-price-error' : undefined} aria-invalid={!!fieldErrors.totalPrice} />
          {fieldErrors.totalPrice && <p id="sale-price-error" className="crm-field-error-text" role="alert"><AlertCircle className="w-3.5 h-3.5" />{fieldErrors.totalPrice}</p>}
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">قیمت هر متر (تومان)</Label>
          <Input value={formatMoneyInput(form.pricePerSqm)} onChange={e => { setField('pricePerSqm', parseMoneyInput(e.target.value)); setField('manualPricePerSqm', true); }} dir="ltr" className="crm-input" />
          <div className="flex items-center gap-2 mt-1">
            <Switch className="data-[state=checked]:bg-crm-primary" checked={form.manualPricePerSqm} onCheckedChange={v => setField('manualPricePerSqm', v)} />
            <span className="text-xs text-muted-foreground">ورود دستی قیمت متر</span>
          </div>
          {!form.manualPricePerSqm && form.totalPrice && form.buildingArea && (
            <p className="crm-field-hint">محاسبه خودکار: قیمت کل ÷ متراژ بنا</p>
          )}
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">تاریخ تخلیه</Label>
          <JalaliDatePicker value={form.evacuationDate} onChange={v => setField('evacuationDate', v)} placeholder="انتخاب تاریخ تخلیه (اختیاری)" />
        </div>

        {/* ── Custom manual financial items ── */}
        <div className="md:col-span-full crm-field-group">
          <Label className="crm-field-label">افزودن مورد مالی جدید (دستی)</Label>
          <div className="flex flex-col sm:flex-row gap-2">
            <Input value={finDraft.name} onChange={e => setFinDraft(d => ({ ...d, name: e.target.value }))} onKeyDown={e => { stopKey(e); if (e.key === 'Enter') { e.preventDefault(); submitFinancial(); } }} placeholder="نام مورد (مثلاً: شارژ ماهانه، هزینه نگهبانی...)" className="crm-input" aria-label="نام مورد مالی" />
            <Input value={formatMoneyInput(finDraft.amount)} onChange={e => setFinDraft(d => ({ ...d, amount: parseMoneyInput(e.target.value) }))} onKeyDown={e => { stopKey(e); if (e.key === 'Enter') { e.preventDefault(); submitFinancial(); } }} placeholder="مبلغ به تومان (اختیاری)" dir="ltr" className="crm-input" aria-label="مبلغ مورد مالی" />
            <Button type="button" className="crm-btn-primary shrink-0" onClick={submitFinancial} aria-label={editingFinIdx !== null ? 'به‌روزرسانی مورد مالی' : 'افزودن مورد مالی'}>
              {editingFinIdx !== null ? 'به‌روزرسانی' : <><Plus className="w-4 h-4 ms-1" />افزودن</>}
            </Button>
            {editingFinIdx !== null && (
              <Button type="button" variant="outline" className="border-crm-border shrink-0" onClick={() => { setEditingFinIdx(null); setFinDraft({ name: '', amount: '' }); }} aria-label="انصراف از ویرایش مورد مالی">انصراف</Button>
            )}
          </div>
          {finDraft.amount && /^\d+$/.test(finDraft.amount) && <p className="crm-field-hint">{formatMoneyInput(finDraft.amount)} تومان</p>}
          {customFinancials.length > 0 && (
            <div className="space-y-1.5 mt-2">
              {customFinancials.map((f, i) => (
                <div key={`${f.name}-${i}`} className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm ${editingFinIdx === i ? 'border-crm-primary/50 bg-crm-primary/5' : 'border-crm-border/40 bg-crm-surface/50'}`}>
                  <span className="font-medium text-crm-primary shrink-0">{f.name}:</span>
                  <span className="flex-1">{f.amount ? formatMoneyInput(f.amount) + ' تومان' : '—'}</span>
                  <button type="button" onClick={() => startEditFinancial(i)} className="text-muted-foreground hover:text-crm-primary p-1 rounded" aria-label={`ویرایش ${f.name}`}><Pencil className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => { setCustomFinancials(prev => prev.filter((_, idx) => idx !== i)); if (editingFinIdx === i) { setEditingFinIdx(null); setFinDraft({ name: '', amount: '' }); } }} className="text-crm-danger hover:bg-crm-danger/10 p-1 rounded" aria-label={`حذف ${f.name}`}><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Restrictions (محدودیت‌های فروش — دستی) */}
      <div className="crm-section-header">
        <div className="crm-section-header-dot" />
        <span className="crm-section-header-title">محدودیت‌ها</span>
      </div>
      <div className="crm-field-group">
        <Label className="crm-field-label">افزودن محدودیت دستی</Label>
        <div className="flex flex-col sm:flex-row gap-2">
          <Input value={restrictionDraft} onChange={e => setRestrictionDraft(e.target.value)} onKeyDown={e => { stopKey(e); if (e.key === 'Enter') { e.preventDefault(); addRestriction(); } }} placeholder="مثلاً: فروش فقط به خانواده، بدون در برگیری وام..." className="crm-input" aria-label="متن محدودیت" />
          <Button type="button" className="crm-btn-primary shrink-0" onClick={addRestriction} aria-label="افزودن محدودیت">
            <Plus className="w-4 h-4 ms-1" />افزودن
          </Button>
        </div>
        {customRestrictions.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-2">
            {customRestrictions.map((r, i) => (
              <span key={`${r}-${i}`} className="inline-flex items-center gap-1.5 crm-switch-toggle crm-switch-toggle-active text-sm">
                {r}
                <button type="button" onClick={() => setCustomRestrictions(prev => prev.filter((_, idx) => idx !== i))} className="hover:text-crm-danger rounded" aria-label={`حذف محدودیت ${r}`}>
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Status & notes */}
      <div className="crm-section-header">
        <div className="crm-section-header-dot" />
        <span className="crm-section-header-title">وضعیت و توضیحات</span>
      </div>
      <div className="crm-field-group">
        <Label className="crm-field-label">وضعیت پرونده</Label>
        <Select value={form.fileStatus} onValueChange={v => setField('fileStatus', v)}>
          <SelectTrigger className="crm-select-trigger"><SelectValue /></SelectTrigger>
          <SelectContent className="bg-crm-surface border border-crm-border">{Object.entries(SALE_STATUS_MAP).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="crm-field-group">
        <Label className="crm-field-label">وضعیت سکونت (فروش)</Label>
        <Select value={form.saleOccupancyStatus || "_placeholder"} onValueChange={v => { if (v !== "_placeholder") setField('saleOccupancyStatus', v); }}>
          <SelectTrigger className="crm-select-trigger"><SelectValue placeholder="—" /></SelectTrigger>
          <SelectContent className="bg-crm-surface border border-crm-border"><SelectItem value="_placeholder" className="hidden" disabled>—</SelectItem>{Object.entries(OCCUPANCY_MAP).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
        </Select>
        <p className="crm-field-hint">وضعیت سکونت مختص فروش (مختلف از وضعیت سکونت ملک)</p>
      </div>
      <div className="crm-field-group">
        <Label className="crm-field-label">یادداشت داخلی</Label>
        <AnimatedInputWrapper><Textarea value={form.internalNotes} onChange={e => setField('internalNotes', e.target.value)} placeholder="یادداشت برای مشاوران..." className="crm-input min-h-[80px]" /></AnimatedInputWrapper>
      </div>
      <div className="crm-field-group">
        <Label className="crm-field-label">توضیحات عمومی</Label>
        <AnimatedInputWrapper><Textarea value={form.publicDescription} onChange={e => setField('publicDescription', e.target.value)} placeholder="توضیحات قابل نمایش..." className="crm-input min-h-[80px]" /></AnimatedInputWrapper>
      </div>

      {/* Summary */}
      <div className="bg-crm-surface/50 p-4 rounded-lg border border-crm-border/30">
        <p className="crm-field-label mb-2">خلاصه:</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 text-sm">
          <div><span className="text-muted-foreground">عنوان:</span> <span className="font-medium">{form.title || '—'}</span></div>
          <div><span className="text-muted-foreground">قیمت:</span> <span className="font-medium">{form.totalPrice ? formatMoneyInput(form.totalPrice) + ' تومان' : '—'}</span></div>
          <div><span className="text-muted-foreground">متراژ:</span> <span className="font-medium">{form.buildingArea ? form.buildingArea + ' متر' : '—'}</span></div>
          <div><span className="text-muted-foreground">نوع سند:</span> <span className="font-medium">{DEED_TYPE_MAP[form.deedType] || '—'}</span></div>
          <div><span className="text-muted-foreground">نوع ملک:</span> <span className="font-medium">{PROPERTY_TYPE_MAP[form.propertyType] || '—'}</span></div>
          <div><span className="text-muted-foreground">وضعیت:</span> <span className="font-medium">{SALE_STATUS_MAP[form.fileStatus]}</span></div>
        </div>
      </div>
    </div>
  );

  // Keyboard handler: Enter to go next
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey && currentStep < 4) {
      e.preventDefault();
      goNext();
    }
  };

  return (
    <motion.div className="space-y-0" dir="rtl" initial={{ opacity: 0, scale: 0.96, filter: 'blur(4px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }} transition={{ type: 'spring', stiffness: 350, damping: 25 }} onKeyDown={handleKeyDown}>
      {renderWizard()}

      {currentStep === 1 && renderStep1()}
      {currentStep === 2 && renderStep2()}
      {currentStep === 3 && renderStep3()}
      {currentStep === 4 && renderStep4()}

      {/* Navigation buttons */}
      <div className="crm-step-nav">
        <div>
          {currentStep > 1 && (
            <Button variant="outline" className="border-crm-border bg-crm-surface text-muted-foreground hover:bg-crm-primary/5" onClick={goPrev}>
              <ChevronRight className="w-4 h-4 ms-1" />
              مرحله قبل
            </Button>
          )}
        </div>
        <div className="flex gap-3">
          <Button className="bg-crm-surface border border-crm-border text-muted-foreground hover:bg-crm-primary/5" onClick={onClose}>انصراف</Button>
          {currentStep < 4 ? (
            <Button className="crm-btn-primary" onClick={goNext}>
              مرحله بعد
              <ChevronLeft className="w-4 h-4 me-1" />
            </Button>
          ) : (
            <Button className="crm-btn-primary" onClick={handleSubmit} disabled={loading}>
              {loading && <Loader2 className="animate-spin h-4 w-4 mr-2" />}
              {editData ? 'به‌روزرسانی ملک فروش' : 'ایجاد ملک فروش'}
            </Button>
          )}
        </div>
      </div>
    </motion.div>
  );
}
