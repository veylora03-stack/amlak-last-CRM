'use client';

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Loader2, AlertCircle, ChevronRight, ChevronLeft, Check, Plus, Pencil, Trash2, StickyNote, X } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { parseJsonField, type CustomNamedItem, type CustomSpec, type CustomFinancial, type AmenityNotes } from '@/lib/custom-fields';
import { JalaliDatePicker } from '../jalali-date-picker';
import { PROPERTY_TYPE_MAP, DIRECTION_MAP, RENTAL_STATUS_MAP, BATHROOM_TYPES, FLOOR_TYPES, formatMoney, formatMoneyInput, parseMoneyInput } from '@/lib/utils-crm';
import { crmToast, crmMessages } from '@/lib/crm-toast';
import { apiGet, apiPost, apiPut, handleApiResponse } from '@/lib/api-client';
import { motion } from 'framer-motion';
import { AnimatedInputWrapper } from '../animations-input';
import type { Customer, Neighborhood, Region, User } from '@/types/crm-core';

interface Props { onClose: () => void; editData?: any; userId?: string; onSaved?: () => void; }

const STEPS = [
  { key: 1, label: 'مالک و پایه' },
  { key: 2, label: 'موقعیت' },
  { key: 3, label: 'مشخصات' },
  { key: 4, label: 'مالی و ثبت' },
];

const HEATING_TYPES: Record<string, string> = { CENTRAL_HEATING: 'شوف مرکزی', PACKAGE: 'پکیج', RADIATOR: 'رادیاتور', OTHER: 'دیگر' };
const COOLING_TYPES: Record<string, string> = { CENTRAL_AC: 'کولر مرکزی', SPLIT: 'اسپلیت', FAN: 'کولر آبی', OTHER: 'دیگر' };
const KITCHEN_TYPES: Record<string, string> = { OPEN: 'مدرن باز', CLOSED: 'مدرن بسته', OLD: 'قدیمی', OTHER: 'دیگر' };
const OCCUPANCY_MAP: Record<string, string> = { EMPTY: 'خالی', OWNER_OCCUPIED: 'مالک ساکن', TENANT_OCCUPIED: 'مستأجر ساکن', BEING_EVACUATED: 'در حال تخلیه', UNKNOWN: 'نامشخص' };

// Map a stored floorType to form state: standard keys pass through; any
// non-standard (manual) value becomes floorType='OTHER' + floorTypeCustom=متن.
function mapFloorTypeForEdit(stored?: string | null): { floorType: string; floorTypeCustom: string } {
  if (!stored) return { floorType: '', floorTypeCustom: '' };
  if (Object.prototype.hasOwnProperty.call(FLOOR_TYPES, stored)) return { floorType: stored, floorTypeCustom: '' };
  return { floorType: 'OTHER', floorTypeCustom: stored };
}

export function RentalPropertyForm({ onClose, editData, userId, onSaved }: Props) {
  const [currentStep, setCurrentStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [regions, setRegions] = useState<Region[]>([]);
  const [neighborhoods, setNeighborhoods] = useState<Neighborhood[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [users, setUsers] = useState<User[]>([]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [customers, setCustomers] = useState<Customer[]>([]);

  // ── Custom manual entries (Task 7) ──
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
    title: '',
    propertyType: 'APARTMENT',
    direction: '',
    source: 'IN_PERSON',
    divarLink: '',
    consultantId: '',
    landlordId: '',
    // Location
    regionId: '',
    neighborhoodId: '',
    address: '',
    // Building specs
    yearBuilt: '',
    buildingArea: '',
    landArea: '',
    receptionArea: '',
    bedrooms: '',
    floor: '',
    totalFloors: '',
    passageWidth: '',
    buildingFacade: '',
    occupancyStatus: 'EMPTY',
    maxOccupants: '',
    storageArea: '',
    storageCount: '',
    balconyArea: '',
    lengthBr: '',
    // Amenities
    hasParking: false, parkingCount: 0,
    hasElevator: false, hasStorage: false, hasBalcony: false, hasPhone: false,
    hasWesternToilet: false, hasIranianToilet: false, hasCabinet: false, hasFaucets: false,
    hasVideoIntercom: false, isRenovated: false, hasCurtain: false, hasWallpaper: false, hasWallCloset: false,
    heatingType: '',
    coolingType: '',
    kitchenType: '',
    floorType: '',
    floorTypeCustom: '',
    dishwasherPlace: '',
    bathroomType: '',
    utilities: '',
    otherFeatures: '',
    // Financial (rental)
    transferType: 'MORTGAGE_AND_RENT',
    mortgageAmount: '',
    rentAmount: '',
    evacuationDate: '',
    convertible: false,
    paymentMethod: '',
    onlyFamily: false, singlesAllowed: false, petAllowed: false,
    fileStatus: 'AVAILABLE',
    // Notes
    internalNotes: '',
    publicDescription: '',
  });

  // Populate form from editData
  useEffect(() => {
    if (editData) {
      setForm({
        title: editData.title || '',
        propertyType: editData.propertyType || 'APARTMENT',
        direction: editData.direction || '',
        source: editData.source || 'IN_PERSON',
        divarLink: editData.divarLink || '',
        consultantId: editData.consultantId || '',
        landlordId: editData.landlordId || '',
        regionId: editData.regionId || '',
        neighborhoodId: editData.neighborhoodId || '',
        address: editData.address || '',
        yearBuilt: editData.yearBuilt?.toString() || '',
        buildingArea: editData.buildingArea?.toString() || '',
        landArea: editData.landArea?.toString() || '',
        receptionArea: editData.receptionArea?.toString() || '',
        bedrooms: editData.bedrooms?.toString() || '',
        floor: editData.floor?.toString() || '',
        totalFloors: editData.totalFloors?.toString() || '',
        passageWidth: editData.passageWidth || '',
        buildingFacade: editData.buildingFacade || '',
        occupancyStatus: editData.occupancyStatus || 'EMPTY',
        maxOccupants: editData.maxOccupants?.toString() || '',
        storageArea: editData.storageArea?.toString() || '',
        storageCount: editData.storageCount?.toString() || '',
        balconyArea: editData.balconyArea?.toString() || '',
        lengthBr: editData.lengthBr || '',
        hasParking: editData.hasParking || false, parkingCount: editData.parkingCount || 0,
        hasElevator: editData.hasElevator || false, hasStorage: editData.hasStorage || false,
        hasBalcony: editData.hasBalcony || false, hasPhone: editData.hasPhone || false,
        hasWesternToilet: editData.hasWesternToilet || false, hasIranianToilet: editData.hasIranianToilet || false,
        hasCabinet: editData.hasCabinet || false, hasFaucets: editData.hasFaucets || false,
        hasVideoIntercom: editData.hasVideoIntercom || false, isRenovated: editData.isRenovated || false,
        hasCurtain: editData.hasCurtain || false, hasWallpaper: editData.hasWallpaper || false,
        hasWallCloset: editData.hasWallCloset || false,
        heatingType: editData.heatingType || '',
        coolingType: editData.coolingType || '',
        kitchenType: editData.kitchenType || '',
        ...mapFloorTypeForEdit(editData.floorType),
        dishwasherPlace: editData.dishwasherPlace || '',
        bathroomType: editData.bathroomType || '',
        utilities: editData.utilities || '',
        otherFeatures: editData.otherFeatures || '',
        transferType: editData.rentalInfo?.transferType || 'MORTGAGE_AND_RENT',
        mortgageAmount: editData.rentalInfo?.mortgageAmount?.toString() || '',
        rentAmount: editData.rentalInfo?.rentAmount?.toString() || '',
        evacuationDate: editData.rentalInfo?.evacuationDate ? String(editData.rentalInfo.evacuationDate).slice(0, 10) : '',
        convertible: editData.rentalInfo?.convertible || false,
        paymentMethod: editData.rentalInfo?.paymentMethod || '',
        onlyFamily: editData.rentalInfo?.onlyFamily || false,
        singlesAllowed: editData.rentalInfo?.singlesAllowed || false,
        petAllowed: editData.rentalInfo?.petAllowed || false,
        fileStatus: editData.rentalInfo?.fileStatus || 'AVAILABLE',
        internalNotes: editData.internalNotes || '',
        publicDescription: editData.publicDescription || '',
      });
      // Custom manual entries (JSON strings → parsed)
      setCustomAmenities(parseJsonField<CustomNamedItem[]>(editData.customAmenities, []));
      setAmenityNotes(parseJsonField<AmenityNotes>(editData.amenityNotes, {}));
      setCustomSpecs(parseJsonField<CustomSpec[]>(editData.customSpecs, []));
      setCustomFeatures(parseJsonField<CustomNamedItem[]>(editData.customFeatures, []));
      setCustomFinancials(parseJsonField<CustomFinancial[]>(editData.customFinancials, []));
      setCustomRestrictions(parseJsonField<string[]>(editData.customRestrictions, []));
    } else {
      // Fresh form — clear any leftover custom entries from a previous edit session
      setCustomAmenities([]); setAmenityNotes({}); setCustomSpecs([]); setCustomFeatures([]);
      setCustomFinancials([]); setCustomRestrictions([]);
      setNewAmenityName(''); setSpecDraft({ name: '', value: '' }); setEditingSpecIdx(null);
      setFeatureDraft({ name: '', description: '' }); setEditingFeatureIdx(null);
      setFinDraft({ name: '', amount: '' }); setEditingFinIdx(null);
      setRestrictionDraft(''); setNotePopoverKey(null); setNoteDraft('');
    }
  }, [editData]);

  useEffect(() => {
    apiGet('/api/regions').then(r => handleApiResponse(r)).then((d) => { const regionArr = Array.isArray(d) ? d : d.data || []; setRegions((regionArr as Region[])); }).catch(() => { crmToast.error(crmMessages.fetchFailed); });
    apiGet('/api/users').then(handleApiResponse).then((d) => setUsers((Array.isArray(d) ? d : d.data || [] as User[]))).catch(() => { crmToast.error(crmMessages.fetchFailed); });
  }, []);

  useEffect(() => {
    if (form.regionId) {
      const region = regions.find(r => r.id === form.regionId);
      if (region?.neighborhoods) setNeighborhoods(region.neighborhoods || []);
      else setNeighborhoods([]);
    } else { setNeighborhoods([]); }
  }, [form.regionId, regions]);

  useEffect(() => {
    if (customerSearch.length >= 2) {
      apiGet(`/api/customers?search=${encodeURIComponent(customerSearch)}&pageSize=20`).then(handleApiResponse).then((d) => setCustomers((d.data || [] as Customer[]))).catch(() => { crmToast.error(crmMessages.fetchFailed); });
    } else { setCustomers([]); }
  }, [customerSearch]);

  const setField = (field: string, value: any) => setForm(prev => ({ ...prev, [field]: value }));
  const clearError = (field: string) => { if (fieldErrors[field]) setFieldErrors(prev => ({ ...prev, [field]: '' })); };

  // Full validation for all steps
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
      if (!form.mortgageAmount) errors.mortgageAmount = 'مبلغ رهن الزامی است';
      if (form.transferType === 'MORTGAGE_AND_RENT' && !form.rentAmount) errors.rentAmount = 'مبلغ اجاره الزامی است';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const goNext = () => {
    if (validateStep(currentStep)) setCurrentStep(Math.min(currentStep + 1, 4));
  };
  const goPrev = () => setCurrentStep(Math.max(currentStep - 1, 1));

  const handleSave = async () => {
    if (!validateStep(1)) { setCurrentStep(1); return; }
    if (!validateStep(2)) { setCurrentStep(2); return; }
    if (!validateStep(3)) { setCurrentStep(3); return; }
    if (!validateStep(4)) { setCurrentStep(4); return; }
    setSaving(true);
    try {
      // ── SANITIZE: Convert empty strings to undefined to avoid 500 enum errors ──
      const sanitize = (val: string | boolean | number | undefined): any => {
        if (typeof val === 'string' && val.trim() === '') return undefined;
        return val;
      };
      const body = {
        title: form.title,
        propertyType: form.propertyType,
        direction: sanitize(form.direction),
        source: sanitize(form.source),
        divarLink: sanitize(form.divarLink),
        consultantId: sanitize(form.consultantId),
        landlordId: sanitize(form.landlordId),
        regionId: form.regionId,
        neighborhoodId: sanitize(form.neighborhoodId),
        address: sanitize(form.address),
        listingType: 'rental',
        yearBuilt: form.yearBuilt ? parseInt(form.yearBuilt) : undefined,
        buildingArea: form.buildingArea ? parseInt(form.buildingArea) : undefined,
        landArea: form.landArea ? parseInt(form.landArea) : undefined,
        receptionArea: form.receptionArea ? parseInt(form.receptionArea) : undefined,
        bedrooms: form.bedrooms ? parseInt(form.bedrooms) : undefined,
        floor: form.floor ? parseInt(form.floor) : undefined,
        totalFloors: form.totalFloors ? parseInt(form.totalFloors) : undefined,
        maxOccupants: form.maxOccupants ? parseInt(form.maxOccupants) : undefined,
        storageArea: form.storageArea ? parseInt(form.storageArea) : undefined,
        storageCount: form.storageCount ? parseInt(form.storageCount) : undefined,
        balconyArea: form.balconyArea ? parseInt(form.balconyArea) : undefined,
        buildingFacade: sanitize(form.buildingFacade),
        occupancyStatus: sanitize(form.occupancyStatus),
        passageWidth: sanitize(form.passageWidth),
        // Numeric mirror of passageWidth for filtering (backend derives filters on this)
        passageWidthMeters: form.passageWidth && /^\d+$/.test(form.passageWidth.trim()) ? parseInt(form.passageWidth.trim()) : undefined,
        heatingType: sanitize(form.heatingType),
        coolingType: sanitize(form.coolingType),
        kitchenType: sanitize(form.kitchenType),
        floorType: form.floorType === 'OTHER' ? ((form.floorTypeCustom || '').trim() || 'OTHER') : sanitize(form.floorType),
        dishwasherPlace: sanitize(form.dishwasherPlace),
        bathroomType: sanitize(form.bathroomType),
        utilities: sanitize(form.utilities),
        otherFeatures: sanitize(form.otherFeatures),
        // ── Custom manual entries (server sanitizes + stores as JSON strings) ──
        customAmenities: customAmenities.filter(a => a.name.trim()),
        amenityNotes: amenityNotes,
        customSpecs: customSpecs.filter(s => s.name.trim() && s.value.trim()),
        customFeatures: customFeatures.filter(f => f.name.trim()),
        customFinancials: customFinancials.filter(f => f.name.trim()),
        customRestrictions: customRestrictions.map(r => r.trim()).filter(Boolean),
        // Boolean fields
        hasParking: form.hasParking, parkingCount: form.parkingCount,
        hasElevator: form.hasElevator, hasStorage: form.hasStorage, hasBalcony: form.hasBalcony,
        hasPhone: form.hasPhone, hasWesternToilet: form.hasWesternToilet, hasIranianToilet: form.hasIranianToilet,
        hasCabinet: form.hasCabinet, hasFaucets: form.hasFaucets, hasVideoIntercom: form.hasVideoIntercom,
        isRenovated: form.isRenovated, hasCurtain: form.hasCurtain, hasWallpaper: form.hasWallpaper,
        hasWallCloset: form.hasWallCloset,
        internalNotes: sanitize(form.internalNotes),
        publicDescription: sanitize(form.publicDescription),
        rentalInfo: {
          transferType: form.transferType,
          mortgageAmount: parseMoneyInput(form.mortgageAmount) || '0',
          rentAmount: parseMoneyInput(form.rentAmount) || '0',
          evacuationDate: form.evacuationDate || null,
          convertible: form.convertible,
          paymentMethod: sanitize(form.paymentMethod),
          onlyFamily: form.onlyFamily,
          singlesAllowed: form.singlesAllowed,
          petAllowed: form.petAllowed,
          fileStatus: form.fileStatus,
        },
        createdById: userId || undefined,
      };
      const res = editData ? await apiPut(`/api/properties/${editData.id}`, body) : await apiPost('/api/properties', body);
      await handleApiResponse(res);
      crmToast.success(editData ? crmMessages.updated(crmMessages.entities.rentalProperty) : crmMessages.created(crmMessages.entities.rentalProperty));
      // onSaved lets the host distinguish a successful save from a cancel
      // (e.g. close the detail view after saving instead of reopening it).
      if (onSaved) onSaved(); else onClose();
    } catch (e: any) { crmToast.error(e.message || crmMessages.saveFailed); }
    finally { setSaving(false); }
  };

  const amenityItems = [
    ['hasParking', 'پارکینگ'],
    ['hasElevator', 'آسانسور'],
    ['hasStorage', 'انباری'],
    ['hasBalcony', 'تراس/بالکن'],
    ['hasPhone', 'تلفن'],
    ['hasWesternToilet', 'سرویس فرنگی'],
    ['hasIranianToilet', 'سرویس ایرانی'],
    ['hasCabinet', 'کابینت'],
    ['hasFaucets', 'شیرآلات'],
    ['hasVideoIntercom', 'آیفون تصویری'],
    ['isRenovated', 'بازسازی شده'],
    ['hasCurtain', 'پرده'],
    ['hasWallpaper', 'کاغذ دیواری'],
    ['hasWallCloset', 'کمد دیواری'],
  ];

  // ── Custom manual entries helpers (Task 7) ──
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
    <div className="crm-step-wizard" role="progressbar" aria-valuenow={currentStep} aria-valuemin={1} aria-valuemax={4} aria-label="مراحل ثبت ملک اجاره">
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

  /* ── Step 1: Landlord + Basic Info ── */
  const renderStep1 = () => (
    <div className="crm-step-content space-y-5">
      {/* Landlord search */}
      <div className="crm-section-header">
        <div className="crm-section-header-dot" />
        <span className="crm-section-header-title">مالک / موجر</span>
      </div>
      <div className="crm-field-group">
        <Label className="crm-field-label">جست‌وجوی مشتری موجود</Label>
        <Input placeholder="نام یا تلفن موجر..." value={customerSearch} onChange={e => setCustomerSearch(e.target.value)} className="crm-input text-right" aria-label="جست‌وجوی موجر" />
        {customers.length > 0 && (
          <div className="border border-crm-border rounded-lg max-h-40 overflow-y-auto" role="listbox" aria-label="نتایج جست‌وجو">
            {customers.map(c => (
              <div key={c.id} className="p-2.5 hover:bg-crm-primary/10 cursor-pointer border-b border-crm-border/50 flex justify-between transition-colors"
                role="option" aria-selected={false} aria-label={`${c.fullName} - ${c.phonePrimary}`}
                onClick={() => { setField('landlordId', c.id); setCustomerSearch(c.fullName); setCustomers([]); }}>
                <span className="text-sm font-medium">{c.fullName}</span>
                <span className="text-muted-foreground text-sm" dir="ltr">{c.phonePrimary}</span>
              </div>
            ))}
          </div>
        )}
        {form.landlordId && <Badge variant="secondary" className="crm-badge-active">موجر انتخاب شد ✓</Badge>}
      </div>

      {/* Basic info */}
      <div className="crm-section-header">
        <div className="crm-section-header-dot" />
        <span className="crm-section-header-title">مشخصات پایه</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="crm-field-group">
          <Label className="crm-field-label crm-required" aria-required="true">عنوان ملک</Label>
          <Input id="rental-title" value={form.title} onChange={e => { setField('title', e.target.value); clearError('title'); }} placeholder="اجاره آپارتمان..." className={`crm-input ${fieldErrors.title ? 'crm-input-error' : ''}`} aria-describedby={fieldErrors.title ? 'rental-title-error' : undefined} aria-invalid={!!fieldErrors.title} />
          {fieldErrors.title && <p id="rental-title-error" className="crm-field-error-text" role="alert"><AlertCircle className="w-3.5 h-3.5" />{fieldErrors.title}</p>}
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">نوع ملک</Label>
          <Select value={form.propertyType} onValueChange={v => setField('propertyType', v)}>
            <SelectTrigger className="crm-select-trigger" aria-label="نوع ملک"><SelectValue /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border">{Object.entries(PROPERTY_TYPE_MAP).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">منبع فایل</Label>
          <Select value={form.source} onValueChange={v => setField('source', v)}>
            <SelectTrigger className="crm-select-trigger" aria-label="منبع فایل"><SelectValue /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border">
              <SelectItem value="IN_PERSON">مراجعه حضوری</SelectItem>
              <SelectItem value="DIVAR">دیوار</SelectItem>
              <SelectItem value="PREVIOUS_CUSTOMER">مشتری قدیمی</SelectItem>
              <SelectItem value="DIRECT_CALL">تماس مستقیم</SelectItem>
              <SelectItem value="COLLEAGUE_REFERRAL">معرفی همکار</SelectItem>
              <SelectItem value="OTHER">سایر</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {form.source === 'DIVAR' && <div className="crm-field-group">
          <Label className="crm-field-label">لینک آگهی دیوار</Label>
          <Input value={form.divarLink} onChange={e => setField('divarLink', e.target.value)} dir="ltr" placeholder="https://divar.ir/v/..." className="crm-input" aria-label="لینک آگهی دیوار" />
        </div>}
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

  /* ── Step 2: Location ── */
  const renderStep2 = () => (
    <div className="crm-step-content space-y-5">
      <div className="crm-section-header">
        <div className="crm-section-header-dot" />
        <span className="crm-section-header-title">موقعیت و آدرس</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="crm-field-group">
          <Label className="crm-field-label crm-required" aria-required="true">منطقه</Label>
          <Select value={form.regionId} onValueChange={v => { setField('regionId', v); setField('neighborhoodId', ''); clearError('regionId'); }}>
            <SelectTrigger className={`crm-select-trigger ${fieldErrors.regionId ? 'crm-input-error' : ''}`} aria-describedby={fieldErrors.regionId ? 'rental-region-error' : undefined} aria-invalid={!!fieldErrors.regionId}><SelectValue placeholder="انتخاب منطقه" /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border">{regions.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent>
          </Select>
          {fieldErrors.regionId && <p id="rental-region-error" className="crm-field-error-text" role="alert"><AlertCircle className="w-3.5 h-3.5" />{fieldErrors.regionId}</p>}
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">محله</Label>
          <Select value={form.neighborhoodId} onValueChange={v => setField('neighborhoodId', v)}>
            <SelectTrigger className="crm-select-trigger" aria-label="محله"><SelectValue placeholder="ابتدا منطقه را انتخاب کنید" /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border">{neighborhoods.map(n => <SelectItem key={n.id} value={n.id}>{n.name}</SelectItem>)}</SelectContent>
          </Select>
          <p className="crm-field-hint">ابتدا منطقه را انتخاب کنید</p>
        </div>
        <div className="md:col-span-2 crm-field-group">
          <Label className="crm-field-label">آدرس کامل</Label>
          <Textarea value={form.address} onChange={e => setField('address', e.target.value)} placeholder="آدرس کامل ملک..." className="crm-input min-h-[80px]" aria-label="آدرس کامل" />
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">جهت</Label>
          <Select value={form.direction} onValueChange={v => setField('direction', v)}>
            <SelectTrigger className="crm-select-trigger" aria-label="جهت ملک"><SelectValue placeholder="جهت ملک" /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border">{Object.entries(DIRECTION_MAP).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );

  /* ── Step 3: Building Specs + Amenities ── */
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
          <Input type="number" value={form.yearBuilt} onChange={e => setField('yearBuilt', e.target.value)} placeholder="1370" dir="ltr" className="crm-input" />
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label crm-required" aria-required="true">متراژ بنا (متر)</Label>
          <Input id="rental-area" type="number" value={form.buildingArea} onChange={e => { setField('buildingArea', e.target.value); clearError('buildingArea'); }} placeholder="100" dir="ltr" className={`crm-input ${fieldErrors.buildingArea ? 'crm-input-error' : ''}`} aria-describedby={fieldErrors.buildingArea ? 'rental-area-error' : undefined} aria-invalid={!!fieldErrors.buildingArea} />
          {fieldErrors.buildingArea && <p id="rental-area-error" className="crm-field-error-text" role="alert"><AlertCircle className="w-3.5 h-3.5" />{fieldErrors.buildingArea}</p>}
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">متراژ زمین</Label>
          <Input type="number" value={form.landArea} onChange={e => setField('landArea', e.target.value)} placeholder="200" dir="ltr" className="crm-input" />
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">متراژ پذیرایی</Label>
          <Input type="number" value={form.receptionArea} onChange={e => setField('receptionArea', e.target.value)} placeholder="30" dir="ltr" className="crm-input" />
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">تعداد اتاق خواب</Label>
          <Input type="number" value={form.bedrooms} onChange={e => setField('bedrooms', e.target.value)} placeholder="2" dir="ltr" className="crm-input" />
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">طبقه</Label>
          <Input type="number" value={form.floor} onChange={e => setField('floor', e.target.value)} placeholder="3" dir="ltr" className="crm-input" />
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">تعداد کل طبقات</Label>
          <Input type="number" value={form.totalFloors} onChange={e => setField('totalFloors', e.target.value)} placeholder="5" dir="ltr" className="crm-input" />
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">نما ساختمان</Label>
          <Input value={form.buildingFacade} onChange={e => setField('buildingFacade', e.target.value)} placeholder="سنگ، کامپوزیت..." className="crm-input" />
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">وضعیت سکونت</Label>
          <Select value={form.occupancyStatus} onValueChange={v => setField('occupancyStatus', v)}>
            <SelectTrigger className="crm-select-trigger" aria-label="وضعیت سکونت"><SelectValue /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border">{Object.entries(OCCUPANCY_MAP).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">عرض معبر (متر)</Label>
          <Input type="number" value={form.passageWidth} onChange={e => setField('passageWidth', e.target.value)} dir="ltr" className="crm-input" />
        </div>

        {/* ── Custom manual building specs (Task 7) ── */}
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
      {form.hasParking && <div className="crm-field-group"><Label className="crm-field-label">تعداد پارکینگ</Label><Input type="number" value={form.parkingCount} onChange={e => setField('parkingCount', parseInt(e.target.value) || 0)} className="crm-input w-24" /></div>}
      {form.hasStorage && <div className="crm-field-group"><Label className="crm-field-label">تعداد انباری</Label><Input type="number" value={form.storageCount} onChange={e => setField('storageCount', e.target.value)} dir="ltr" className="crm-input w-24" /></div>}
      {form.hasStorage && <div className="crm-field-group"><Label className="crm-field-label">متراژ انباری</Label><Input type="number" value={form.storageArea} onChange={e => setField('storageArea', e.target.value)} className="crm-input w-24" /></div>}
      {form.hasBalcony && <div className="crm-field-group"><Label className="crm-field-label">متراژ بالکن</Label><Input type="number" value={form.balconyArea} onChange={e => setField('balconyArea', e.target.value)} className="crm-input w-24" /></div>}

      {/* ── Custom manual amenities (Task 7) ── */}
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

      {/* Heating/Cooling/Kitchen/Bath details */}
      <div className="crm-section-header">
        <div className="crm-section-header-dot" />
        <span className="crm-section-header-title">جزئیات تجهیزات</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="crm-field-group">
          <Label className="crm-field-label">نوع گرمایش</Label>
          <Select value={form.heatingType} onValueChange={v => setField('heatingType', v)}>
            <SelectTrigger className="crm-select-trigger" aria-label="نوع گرمایش"><SelectValue placeholder="—" /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border">{Object.entries(HEATING_TYPES).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">نوع سرمایش</Label>
          <Select value={form.coolingType} onValueChange={v => setField('coolingType', v)}>
            <SelectTrigger className="crm-select-trigger" aria-label="نوع سرمایش"><SelectValue placeholder="—" /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border">{Object.entries(COOLING_TYPES).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">نوع آشپزخانه</Label>
          <Select value={form.kitchenType} onValueChange={v => setField('kitchenType', v)}>
            <SelectTrigger className="crm-select-trigger" aria-label="نوع آشپزخانه"><SelectValue placeholder="—" /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border">{Object.entries(KITCHEN_TYPES).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">نوع کف‌پوش</Label>
          <Select value={form.floorType} onValueChange={v => setField('floorType', v)}>
            <SelectTrigger className="crm-select-trigger" aria-label="نوع کف‌پوش"><SelectValue placeholder="—" /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border">{Object.entries(FLOOR_TYPES).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        {form.floorType === 'OTHER' && (
          <div className="crm-field-group">
            <Label className="crm-field-label">نوع کف‌پوش دستی</Label>
            <Input value={form.floorTypeCustom} onChange={e => setField('floorTypeCustom', e.target.value)} placeholder="نوع کف‌پوش را دستی وارد کنید" className="crm-input" aria-label="نوع کف‌پوش دستی" />
          </div>
        )}
        <div className="crm-field-group">
          <Label className="crm-field-label">نوع حمام/توال</Label>
          <Select value={form.bathroomType} onValueChange={v => setField('bathroomType', v)}>
            <SelectTrigger className="crm-select-trigger" aria-label="نوع حمام"><SelectValue placeholder="—" /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border">{Object.entries(BATHROOM_TYPES).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>

      {/* ── Custom manual equipment features (Task 7) ── */}
      <div className="crm-field-group">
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

      <div className="crm-field-group">
        <Label className="crm-field-label">سایر امکانات</Label>
        <AnimatedInputWrapper><Textarea value={form.otherFeatures} onChange={e => setField('otherFeatures', e.target.value)} placeholder="سایر امکانات ملک..." className="crm-input min-h-[80px]" /></AnimatedInputWrapper>
      </div>
    </div>
  );

  /* ── Step 4: Financial + Restrictions + Status ── */
  const renderStep4 = () => (
    <div className="crm-step-content space-y-5">
      {/* Financial */}
      <div className="crm-section-header">
        <div className="crm-section-header-dot" />
        <span className="crm-section-header-title">اطلاعات مالی</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="crm-field-group">
          <Label className="crm-field-label">نوع واگذاری</Label>
          <Select value={form.transferType} onValueChange={v => setField('transferType', v)}>
            <SelectTrigger className="crm-select-trigger" aria-label="نوع واگذاری"><SelectValue /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border">
              <SelectItem value="FULL_MORTGAGE">رهن کامل</SelectItem>
              <SelectItem value="MORTGAGE_AND_RENT">رهن و اجاره</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label crm-required" aria-required="true">مبلغ رهن (تومان)</Label>
          <Input id="rental-mortgage" type="text" value={formatMoneyInput(form.mortgageAmount)} onChange={e => { setField('mortgageAmount', parseMoneyInput(e.target.value)); clearError('mortgageAmount'); }} placeholder="500,000,000" dir="ltr" className={`crm-input ${fieldErrors.mortgageAmount ? 'crm-input-error' : ''}`} aria-describedby={fieldErrors.mortgageAmount ? 'rental-mortgage-error' : undefined} aria-invalid={!!fieldErrors.mortgageAmount} />
          {form.mortgageAmount && <p className="crm-field-hint">{formatMoney(parseInt(parseMoneyInput(form.mortgageAmount)))}</p>}
          {fieldErrors.mortgageAmount && <p id="rental-mortgage-error" className="crm-field-error-text" role="alert"><AlertCircle className="w-3.5 h-3.5" />{fieldErrors.mortgageAmount}</p>}
        </div>
        {form.transferType === 'MORTGAGE_AND_RENT' && <div className="crm-field-group">
          <Label className="crm-field-label crm-required" aria-required="true">مبلغ اجاره ماهانه (تومان)</Label>
          <Input id="rental-rent" type="text" value={formatMoneyInput(form.rentAmount)} onChange={e => { setField('rentAmount', parseMoneyInput(e.target.value)); clearError('rentAmount'); }} placeholder="20,000,000" dir="ltr" className={`crm-input ${fieldErrors.rentAmount ? 'crm-input-error' : ''}`} aria-describedby={fieldErrors.rentAmount ? 'rental-rent-error' : undefined} aria-invalid={!!fieldErrors.rentAmount} />
          {form.rentAmount && <p className="crm-field-hint">{formatMoney(parseInt(parseMoneyInput(form.rentAmount)))} ماهانه</p>}
          {fieldErrors.rentAmount && <p id="rental-rent-error" className="crm-field-error-text" role="alert"><AlertCircle className="w-3.5 h-3.5" />{fieldErrors.rentAmount}</p>}
        </div>}
        <div className="crm-field-group">
          <Label className="crm-field-label">قابل تبدیل</Label>
          <Switch className="data-[state=checked]:bg-crm-primary" checked={form.convertible} onCheckedChange={v => setField('convertible', v)} aria-label="قابل تبدیل" />
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">روش پرداخت</Label>
          <Select value={form.paymentMethod} onValueChange={v => setField('paymentMethod', v)}>
            <SelectTrigger className="crm-select-trigger" aria-label="روش پرداخت"><SelectValue placeholder="روش پرداخت" /></SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border">
              <SelectItem value="CARD">کارت</SelectItem>
              <SelectItem value="CASH">نقدی</SelectItem>
              <SelectItem value="BANK_TRANSFER">واریز شبا</SelectItem>
              <SelectItem value="CHECK">چک</SelectItem>
              <SelectItem value="OTHER">سایر</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="crm-field-group">
          <Label className="crm-field-label">تاریخ تخلیه</Label>
          <JalaliDatePicker value={form.evacuationDate} onChange={v => setField('evacuationDate', v)} placeholder="انتخاب تاریخ تخلیه (اختیاری)" />
          <p className="crm-field-hint">برای فیلتر «چه ملک‌هایی در بازه فلان تخلیه می‌کنند» استفاده می‌شود</p>
        </div>

        {/* ── Custom manual financial items (Task 7) ── */}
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
          {finDraft.amount && /^\d+$/.test(finDraft.amount) && <p className="crm-field-hint">{formatMoney(parseInt(parseMoneyInput(finDraft.amount)))}</p>}
          {customFinancials.length > 0 && (
            <div className="space-y-1.5 mt-2">
              {customFinancials.map((f, i) => (
                <div key={`${f.name}-${i}`} className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm ${editingFinIdx === i ? 'border-crm-primary/50 bg-crm-primary/5' : 'border-crm-border/40 bg-crm-surface/50'}`}>
                  <span className="font-medium text-crm-primary shrink-0">{f.name}:</span>
                  <span className="flex-1">{f.amount ? formatMoney(parseInt(f.amount)) : '—'}</span>
                  <button type="button" onClick={() => startEditFinancial(i)} className="text-muted-foreground hover:text-crm-primary p-1 rounded" aria-label={`ویرایش ${f.name}`}><Pencil className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => { setCustomFinancials(prev => prev.filter((_, idx) => idx !== i)); if (editingFinIdx === i) { setEditingFinIdx(null); setFinDraft({ name: '', amount: '' }); } }} className="text-crm-danger hover:bg-crm-danger/10 p-1 rounded" aria-label={`حذف ${f.name}`}><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Restrictions */}
      <div className="crm-section-header">
        <div className="crm-section-header-dot" />
        <span className="crm-section-header-title">محدودیت‌ها</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
        {[
          ['onlyFamily', 'فقط خانواده'],
          ['singlesAllowed', 'مجرد مجاز'],
          ['petAllowed', 'حیوان خانگی'],
        ].map(([k, l]) => (
          <button key={k} type="button" className={`crm-switch-toggle ${(form[k as keyof typeof form] as boolean) ? 'crm-switch-toggle-active' : ''}`} onClick={() => setField(k, !(form[k as keyof typeof form] as boolean))} aria-pressed={form[k as keyof typeof form] as boolean} aria-label={l as string}>
            {(form[k as keyof typeof form] as boolean) ? <Check className="w-3.5 h-3.5" /> : null}
            {l as string}
          </button>
        ))}
      </div>

      {/* ── Custom manual restrictions (Task 7) ── */}
      <div className="crm-field-group">
        <Label className="crm-field-label">افزودن محدودیت دستی</Label>
        <div className="flex flex-col sm:flex-row gap-2">
          <Input value={restrictionDraft} onChange={e => setRestrictionDraft(e.target.value)} onKeyDown={e => { stopKey(e); if (e.key === 'Enter') { e.preventDefault(); addRestriction(); } }} placeholder="مثلاً: فقط خانواده‌های دو نفره، بدون مهمان..." className="crm-input" aria-label="متن محدودیت" />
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

      {/* Status & Notes */}
      <div className="crm-section-header">
        <div className="crm-section-header-dot" />
        <span className="crm-section-header-title">وضعیت و توضیحات</span>
      </div>
      <div className="crm-field-group">
        <Label className="crm-field-label">وضعیت فایل</Label>
        <Select value={form.fileStatus} onValueChange={v => setField('fileStatus', v)}>
          <SelectTrigger className="crm-select-trigger" aria-label="وضعیت فایل"><SelectValue /></SelectTrigger>
          <SelectContent className="bg-crm-surface border border-crm-border">{Object.entries(RENTAL_STATUS_MAP).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="crm-field-group">
        <Label className="crm-field-label">توضیحات داخلی</Label>
        <AnimatedInputWrapper><Textarea value={form.internalNotes} onChange={e => setField('internalNotes', e.target.value)} placeholder="اطلاعات داخلی..." className="crm-input min-h-[80px]" /></AnimatedInputWrapper>
      </div>
      <div className="crm-field-group">
        <Label className="crm-field-label">توضیحات قابل نمایش</Label>
        <AnimatedInputWrapper><Textarea value={form.publicDescription} onChange={e => setField('publicDescription', e.target.value)} placeholder="توضیحات برای نمایش..." className="crm-input min-h-[80px]" /></AnimatedInputWrapper>
      </div>

      {/* Summary */}
      <div className="bg-crm-surface/50 p-4 rounded-lg border border-crm-border/30">
        <p className="crm-field-label mb-2">خلاصه ثبت ملک:</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 text-sm">
          <div><span className="text-muted-foreground">نوع:</span> <span className="font-medium">{PROPERTY_TYPE_MAP[form.propertyType]}</span></div>
          <div><span className="text-muted-foreground">رهن:</span> <span className="font-medium">{form.mortgageAmount ? formatMoney(parseInt(parseMoneyInput(form.mortgageAmount))) : '—'}</span></div>
          <div><span className="text-muted-foreground">اجاره:</span> <span className="font-medium">{form.rentAmount ? formatMoney(parseInt(parseMoneyInput(form.rentAmount))) : '—'}</span></div>
          <div><span className="text-muted-foreground">متراژ:</span> <span className="font-medium">{form.buildingArea || '—'} متر</span></div>
          <div><span className="text-muted-foreground">اتاق:</span> <span className="font-medium">{form.bedrooms || '—'}</span></div>
          <div><span className="text-muted-foreground">وضعیت:</span> <span className="font-medium">{RENTAL_STATUS_MAP[form.fileStatus]}</span></div>
        </div>
      </div>
    </div>
  );

  // Keyboard handler: Enter to go next, Escape to go prev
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
            <Button variant="outline" className="border-crm-border bg-crm-surface text-muted-foreground hover:bg-crm-primary/5" onClick={goPrev} aria-label="مرحله قبل">
              <ChevronRight className="w-4 h-4 ms-1" />
              مرحله قبل
            </Button>
          )}
        </div>
        <div className="flex gap-3">
          <Button className="bg-crm-surface border border-crm-border text-muted-foreground hover:bg-crm-primary/5" onClick={onClose} aria-label="انصراف">انصراف</Button>
          {currentStep < 4 ? (
            <Button className="crm-btn-primary" onClick={goNext} aria-label="مرحله بعد">
              مرحله بعد
              <ChevronLeft className="w-4 h-4 me-1" />
            </Button>
          ) : (
            <Button className="crm-btn-primary" onClick={handleSave} disabled={saving || !form.title || !form.regionId} aria-label={editData ? 'به‌روزرسانی' : 'ثبت ملک'}>
              {saving && <Loader2 className="animate-spin h-4 w-4 mr-2" />}
              {editData ? 'به‌روزرسانی' : 'ثبت ملک'}
            </Button>
          )}
        </div>
      </div>
    </motion.div>
  );
}
