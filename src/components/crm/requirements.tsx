'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { StaggerContainer, StaggerItem, ScrollReveal } from './animations-stagger';
import React, { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { Customer, CustomerRequirement, Neighborhood, Region, RequirementFilters } from '@/types/crm-core';

import { crmToast, crmMessages } from '@/lib/crm-toast';
import { apiGet, apiDelete, handleApiResponse } from '@/lib/api-client';
import { useCRMStore } from '@/lib/store';
import { useShallow } from 'zustand/react/shallow';
import { GroupActions } from './group-actions';
import { SortableHeader } from './sortable-header';
import { RequirementForm } from './forms/requirement-form';
import { PropertyAttributeFilters } from './filters/property-attribute-filters';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { formatMoneyShort, formatDate, formatRemainingTime, getRemainingDays, REQUIREMENT_TYPE_MAP, REQUIREMENT_STATUS_MAP, PROPERTY_TYPE_MAP, DIRECTION_MAP, BATHROOM_TYPES, FLOOR_TYPES, getUrgencyLabel, getUrgencyColor, toPersianDigits, getRequirementBadge, getUrgencyBadge, getMatchBadge, getRemainingColor, canCreate, canEdit, canDelete, canExport, isViewerOnly, countActiveFilters } from '@/lib/utils-crm';
import { Plus, Search, Filter, ClipboardList, ChevronLeft, ChevronRight, AlertTriangle, Printer, Download, Pencil, Trash2, LayoutGrid, List, Receipt } from 'lucide-react';
import { useIsMobile } from '@/hooks/use-mobile';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';

export function Requirements() {
  const [requirements, setRequirements] = useState<CustomerRequirement[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState<RequirementFilters>({});
  const [selectedReq, setSelectedReq] = useState<CustomerRequirement | null>(null);
  const [editReq, setEditReq] = useState<CustomerRequirement | null>(null);
  const [deleteReq, setDeleteReq] = useState<string | null>(null);
  const [regions, setRegions] = useState<Region[]>([]);
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');
  const isMobile = useIsMobile();
  const [viewMode, setViewMode] = useState<'table' | 'card'>(isMobile ? 'card' : 'table');
  const [neighborhoods, setNeighborhoods] = useState<Neighborhood[]>([]);
  const [searchBy, setSearchBy] = useState<'code' | 'customer' | 'description'>('code');
  const { selectedItems, toggleSelected, clearSelected, activeDialog, setActiveDialog, currentUser, searchFilters } = useCRMStore(useShallow((s) => ({ selectedItems: s.selectedItems, toggleSelected: s.toggleSelected, clearSelected: s.clearSelected, activeDialog: s.activeDialog, setActiveDialog: s.setActiveDialog, currentUser: s.currentUser, searchFilters: s.searchFilters })));

  // UX: live count of active filters — badge on the toolbar button + panel header
  const activeFilterCount = countActiveFilters(filters as Record<string, any>);

  // ─── Print Requirements Table (list) — professional popup with RTL HTML, Vazirmatn font, header ───
  const handlePrint = () => {
    const tabLabel = 'درخواست‌ها';
    const now = new Date();
    const dateStr = formatDate(now);
    const printContent = document.getElementById('printable-content');
    if (!printContent) { window.print(); return; }
    const win = window.open('', '_blank');
    if (!win) { window.print(); return; }
    win.document.write(`
    <html dir="rtl" lang="fa"><head><title>گزارش ${tabLabel}</title>
    <style>
      @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700&display=swap');
      *{margin:0;padding:0;box-sizing:border-box;}
      body{font-family:Vazirmatn,sans-serif;direction:rtl;padding:24px;background:#fff;color:#1e293b;line-height:1.8;}
      .print-header{display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #3b82f6;padding-bottom:12px;margin-bottom:20px;}
      .print-header h1{font-size:18px;font-weight:700;color:#1e3a5f;}
      .print-header .date{font-size:12px;color:#64748b;}
      .print-header .logo{font-size:14px;color:#3b82f6;font-weight:600;}
      table{width:100%;border-collapse:collapse;margin-top:16px;font-size:11px;}
      th{background:#f0f4f8;font-weight:600;padding:8px 10px;border:1px solid #d1d5db;text-align:right;white-space:nowrap;}
      td{padding:6px 10px;border:1px solid #e5e7eb;text-align:right;}
      tr:nth-child(even){background:#f9fafb;}
      .badge{display:inline-block;padding:2px 8px;border-radius:4px;font-size:10px;font-weight:500;}
      @media print{body{padding:12px;}}
    </style></head><body>
    <div class="print-header">
      <div><h1>گزارش ${tabLabel}</h1><div class="date">تاریخ چاپ: ${dateStr}</div></div>
      <div class="logo">سیستم مدیریت املاک</div>
    </div>
    ${printContent.innerHTML}
    <script>setTimeout(()=>{window.print();},500);</script>
    </body></html>`);
    win.document.close();
  };

  // ─── Print Single Requirement Receipt — comprehensive receipt with all fields ───
  const printRequirementReceipt = () => {
    if (!selectedReq) { crmToast.error('درخواستی انتخاب نشده'); return; }
    const r = selectedReq;
    const receiptWindow = window.open('', '_blank', 'width=900,height=700');
    if (!receiptWindow) { crmToast.error('پنجره چاپ باز نشد'); return; }
    const regions = (r.regions || []).map((rr: any) => (rr.region)?.name).filter(Boolean).join('، ') || '—';
    const neighborhoods = (r.neighborhoods || []).map((nn: any) => (nn.neighborhood)?.name).filter(Boolean).join('، ') || '—';
    const directions = r.preferredDirections ? r.preferredDirections.split(',').map((d: string) => DIRECTION_MAP[d.trim()] || d.trim()).join('، ') : '—';
    const amenities = [
      r.parkingRequired && 'پارکینگ', r.elevatorRequired && 'آسانسور', r.storageRequired && 'انباری',
      r.balconyRequired && 'بالکن', r.convertible && 'تبدیل', r.petAllowed && 'حیوان خانگی'
    ].filter(Boolean).join('، ') || '—';
    const customAmenities = (r.requiredAmenities || []).map((a: any) => a.amenity).filter(Boolean).join('، ');
    const budgetRows = r.requirementType === 'RENT'
      ? `<tr><th>حداقل رهن</th><td>${formatMoneyShort(r.minMortgage)}</td></tr>
         <tr><th>حداکثر رهن</th><td>${formatMoneyShort(r.maxMortgage)}</td></tr>
         <tr><th>حداقل اجاره</th><td>${formatMoneyShort(r.minRent)}</td></tr>
         <tr><th>حداکثر اجاره</th><td>${formatMoneyShort(r.maxRent)}</td></tr>`
      : `<tr><th>حداقل بودجه خرید</th><td>${formatMoneyShort(r.minBuyBudget)}</td></tr>
         <tr><th>حداکثر بودجه خرید</th><td>${formatMoneyShort(r.maxBuyBudget)}</td></tr>`;
    receiptWindow.document.write(`<!DOCTYPE html>
<html dir="rtl" lang="fa">
<head><meta charset="utf-8"><title>رسید درخواست ${r.code}</title>
<style>
  @page { size: A4; margin: 12mm; }
  body { font-family: 'Vazirmatn', 'B Nazanin', Tahoma, sans-serif; direction: rtl; margin: 0; padding: 20px; color: #333; }
  .header { text-align: center; border-bottom: 3px double #4472C4; padding-bottom: 12px; margin-bottom: 18px; }
  .header h1 { font-size: 20px; color: #4472C4; margin: 0; }
  .header .subtitle { font-size: 13px; color: #666; margin-top: 4px; }
  .section-title { font-size: 14px; font-weight: bold; color: #4472C4; margin: 18px 0 10px; padding-bottom: 4px; border-bottom: 2px solid #4472C4; }
  .receipt-table { width: 100%; border-collapse: collapse; margin-bottom: 15px; }
  .receipt-table th, .receipt-table td { border: 1px solid #aaa; padding: 8px 12px; text-align: right; font-size: 12px; }
  .receipt-table th { background: #4472C4; color: white; font-weight: bold; width: 30%; }
  .receipt-table td { background: #f9f9f9; }
  .receipt-table tr:nth-child(even) td { background: #f0f4fa; }
  .financial-table { width: 100%; border-collapse: collapse; margin-bottom: 15px; }
  .financial-table th, .financial-table td { border: 1px solid #aaa; padding: 8px 12px; text-align: right; font-size: 12px; }
  .financial-table th { background: #2E7D32; color: white; font-weight: bold; width: 30%; }
  .financial-table td { background: #f0faf0; font-weight: bold; color: #2E7D32; }
  .desc-box { border: 1px solid #999; padding: 12px; margin-bottom: 15px; font-size: 12px; background: #fffbf0; }
  .desc-box .label { font-weight: bold; color: #e65100; margin-bottom: 6px; }
  .footer { text-align: center; border-top: 2px solid #4472C4; padding-top: 12px; margin-top: 25px; }
  .footer .signatures { display: flex; justify-content: space-between; margin-top: 18px; }
  .footer .sig-box { width: 30%; text-align: center; border: 1px dashed #999; padding: 25px 10px 5px; font-size: 11px; color: #666; }
</style>
</head>
<body>
  <div class="header">
    <h1>رسید درخواست مشتری</h1>
    <div class="subtitle">کد درخواست: ${toPersianDigits(r.code)} | تاریخ صدور: ${formatDate(new Date())}</div>
  </div>

  <div class="section-title">مشخصات اصلی</div>
  <table class="receipt-table">
    <tr><th>کد درخواست</th><td>${toPersianDigits(r.code)}</td></tr>
    <tr><th>وضعیت</th><td>${REQUIREMENT_STATUS_MAP[r.status] || r.status}</td></tr>
    <tr><th>مشتری</th><td>${r.customer?.fullName || '—'}</td></tr>
    <tr><th>تلفن</th><td>${r.customer?.phonePrimary || '—'}</td></tr>
    <tr><th>نوع درخواست</th><td>${REQUIREMENT_TYPE_MAP[r.requirementType] || '—'}</td></tr>
    <tr><th>نوع ملک</th><td>${PROPERTY_TYPE_MAP[r.propertyType as string] || '—'}</td></tr>
    <tr><th>فوریت</th><td>${getUrgencyLabel(r.urgency)}</td></tr>
    <tr><th>مهلت</th><td>${r.deadline ? formatDate(r.deadline) : '—'}${r.deadlineReason ? ` (${r.deadlineReason})` : ''}</td></tr>
    <tr><th>مشاور</th><td>${r.consultant?.name || '—'}</td></tr>
  </table>

  <div class="section-title">موقعیت و متراژ</div>
  <table class="receipt-table">
    <tr><th>مناطق</th><td>${regions}</td></tr>
    <tr><th>محله‌ها</th><td>${neighborhoods}</td></tr>
    <tr><th>متراژ</th><td>${r.minArea || r.maxArea ? `${toPersianDigits(String(r.minArea || '—'))} تا ${toPersianDigits(String(r.maxArea || '—'))} متر` : '—'}</td></tr>
    <tr><th>تعداد اتاق خواب</th><td>${r.minBedrooms || r.maxBedrooms ? `${r.minBedrooms || '—'} تا ${r.maxBedrooms || '—'}` : '—'}</td></tr>
    <tr><th>جهت</th><td>${directions}</td></tr>
    <tr><th>طبقه مجاز</th><td>${r.allowedFloors || '—'}${r.disallowedFloors ? ` (غیرمجاز: ${r.disallowedFloors})` : ''}</td></tr>
    <tr><th>سال ساخت</th><td>${r.minYearBuilt || r.maxYearBuilt ? `${r.minYearBuilt || '—'} تا ${r.maxYearBuilt || '—'}` : '—'}</td></tr>
  </table>

  <div class="section-title">اطلاعات مالی</div>
  <table class="financial-table">
    ${budgetRows}
  </table>

  <div class="section-title">امکانات و ویژگی‌ها</div>
  <table class="receipt-table">
    <tr><th>امکانات اصلی</th><td>${amenities}</td></tr>
    ${customAmenities ? `<tr><th>امکانات درخواستی</th><td>${customAmenities}</td></tr>` : ''}
    <tr><th>نوع سکونت</th><td>${r.familyOrSingle === 'FAMILY' ? 'خانوادگی' : r.familyOrSingle === 'SINGLE' ? 'مجردی' : '—'}</td></tr>
    <tr><th>تعداد ساکنین</th><td>${r.occupantCount ? toPersianDigits(String(r.occupantCount)) : '—'}</td></tr>
    ${r.requiredFeatures ? `<tr><th>ویژگی‌های الزامی</th><td>${r.requiredFeatures}</td></tr>` : ''}
    ${r.preferredFeatures ? `<tr><th>ویژگی‌های ترجیحی</th><td>${r.preferredFeatures}</td></tr>` : ''}
    ${r.unacceptableItems ? `<tr><th>موارد غیرقابل قبول</th><td>${r.unacceptableItems}</td></tr>` : ''}
  </table>

  ${r.description ? `<div class="desc-box"><div class="label">توضیحات:</div>${r.description}</div>` : ''}

  <div class="footer">
    <div class="signatures">
      <div class="sig-box">امضاء مشتری<br/><br/><br/></div>
      <div class="sig-box">امضاء مشاور<br/><br/><br/></div>
      <div class="sig-box">مهر و امضاء مؤسسه<br/><br/><br/></div>
    </div>
  </div>
</body>
</html>`);
    receiptWindow.document.close();
    receiptWindow.focus();
    setTimeout(() => { receiptWindow.print(); receiptWindow.close(); }, 400);
  };

  useEffect(() => { apiGet('/api/regions?pageSize=100').then(r => handleApiResponse(r)).then((d: any) => { const list = Array.isArray(d) ? d : (d?.data || []); setRegions(list as any); }).catch(() => { crmToast.error(crmMessages.fetchFailed); }); }, []);

  // ─── Intercept Ctrl+P: if a requirement is selected, open receipt print instead of browser print ───
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'p') {
        if (selectedReq && !editReq) {
          e.preventDefault();
          printRequirementReceipt();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedReq, editReq]);

  // Apply searchFilters from smart search
  useEffect(() => {
    const newFilters: any = {};
    searchFilters.forEach((f: any) => {
      if (f.key === 'regionId') newFilters.regionId = String(f.value);
      if (f.key === 'neighborhoodId') newFilters.neighborhoodId = String(f.value);
      if (f.key === 'bedrooms') newFilters.bedrooms = String(f.value);
      if (f.key === 'direction') newFilters.direction = String(f.value);
      if (f.key === 'propertyType') newFilters.propertyType = String(f.value);
      if (f.key === 'minArea') newFilters.minArea = String(f.value);
      if (f.key === 'maxArea') newFilters.maxArea = String(f.value);
      if (f.key === 'maxMortgage') newFilters.maxBudget = String(f.value);
      if (f.key === 'maxRent') newFilters.maxBudget = String(f.value);
      if (f.key === 'maxTotalPrice') newFilters.maxBudget = String(f.value);
      if (f.key === 'listingType') newFilters.requirementType = f.value === 'rental' ? 'RENT' : 'BUY';
    });
    if (Object.keys(newFilters).length > 0) {
      setFilters(newFilters);
    }
  }, [searchFilters]);

  useEffect(() => {
    if (filters.regionId) { const r = regions.find(x => x.id === filters.regionId); setNeighborhoods(r?.neighborhoods || []); } else { setNeighborhoods([]); }
  }, [filters.regionId, regions]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page', page.toString());
      params.set('pageSize', pageSize.toString());
      if (search) { params.set('search', search); params.set('searchBy', searchBy); }
      if (filters.requirementType) params.set('requirementType', filters.requirementType);
      if (filters.propertyType) params.set('propertyType', filters.propertyType);
      if (filters.status) params.set('status', filters.status);
      if (filters.regionId) params.set('regionId', filters.regionId);
      if (filters.neighborhoodId) params.set('neighborhoodId', filters.neighborhoodId);
      if (filters.minUrgency) params.set('minUrgency', filters.minUrgency);
      if (filters.minArea) params.set('minArea', filters.minArea);
      if (filters.maxArea) params.set('maxArea', filters.maxArea);
      if (filters.minBudget) params.set('minBudget', filters.minBudget);
      if (filters.maxBudget) params.set('maxBudget', filters.maxBudget);
      if (filters.minBedrooms) params.set('minBedrooms', filters.minBedrooms);
      if (filters.maxBedrooms) params.set('maxBedrooms', filters.maxBedrooms);
      if (filters.direction) params.set('direction', filters.direction);
      // ── Advanced attribute filters (existing `if (filters.x)` style drops empty strings automatically) ──
      if (filters.minYearBuilt) params.set('minYearBuilt', filters.minYearBuilt);
      if (filters.maxYearBuilt) params.set('maxYearBuilt', filters.maxYearBuilt);
      if (filters.minFloor) params.set('minFloor', filters.minFloor);
      if (filters.maxFloor) params.set('maxFloor', filters.maxFloor);
      if (filters.minUnitsPerFloor) params.set('minUnitsPerFloor', filters.minUnitsPerFloor);
      if (filters.maxUnitsPerFloor) params.set('maxUnitsPerFloor', filters.maxUnitsPerFloor);
      if (filters.storageRequired) params.set('storageRequired', 'true');
      if (filters.minStorageCount) params.set('minStorageCount', filters.minStorageCount);
      if (filters.maxStorageCount) params.set('maxStorageCount', filters.maxStorageCount);
      if (filters.minStorageArea) params.set('minStorageArea', filters.minStorageArea);
      if (filters.maxStorageArea) params.set('maxStorageArea', filters.maxStorageArea);
      if (filters.balconyRequired) params.set('balconyRequired', 'true');
      if (filters.minBalconyArea) params.set('minBalconyArea', filters.minBalconyArea);
      if (filters.maxBalconyArea) params.set('maxBalconyArea', filters.maxBalconyArea);
      if (filters.bathroomType) params.set('bathroomType', filters.bathroomType);
      if (filters.floorType) params.set('floorType', filters.floorType);
      if (filters.renovatedRequired) params.set('renovatedRequired', 'true');
      if (filters.minPassageWidth) params.set('minPassageWidth', filters.minPassageWidth);
      if (filters.maxPassageWidth) params.set('maxPassageWidth', filters.maxPassageWidth);
      params.set('sortBy', sortBy);
      params.set('sortOrder', sortOrder);
      const data = await handleApiResponse(await apiGet(`/api/requirements?${params.toString()}`));
      setRequirements((data.data || [] as CustomerRequirement[]));
      setTotal((data.total || 0 as number));
    } catch(e) { console.error(e); crmToast.error(crmMessages.fetchFailed); } finally { setLoading(false); }
  }, [page, pageSize, search, filters, sortBy, sortOrder]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const totalPages = Math.ceil(total / pageSize);

  return (
    <motion.div initial={{ opacity: 0, x: -24, scale: 0.98, filter: 'blur(6px)' }} animate={{ opacity: 1, x: 0, scale: 1, filter: 'blur(0px)' }} transition={{ duration: 0.5 }} exit={{ opacity: 0, x: 24, scale: 0.98, filter: 'blur(3px)' }}>
    <div className="space-y-6" dir="rtl">
      {/* ═══ Header Section ═══ */}
      <div className="flex items-center gap-4 mb-2">
        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-amber-500 via-orange-500 to-red-500 flex items-center justify-center shadow-lg shadow-orange-500/25">
          <ClipboardList className="w-6 h-6 text-white" />
        </div>
        <div className="flex-1">
          <h1 className="text-2xl font-extrabold text-crm-primary tracking-tight">درخواست‌ها</h1>
          <p className="text-sm text-muted-foreground mt-0.5">مدیریت و پیگیری درخواست‌های مشتریان</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-1.5 bg-crm-surface border border-crm-border rounded-lg px-3 py-1.5 text-sm">
            <span className="text-muted-foreground">مجموع:</span>
            <span className="font-bold text-crm-primary">{toPersianDigits(total)}</span>
            <span className="text-muted-foreground">رکورد</span>
          </div>
          {canCreate(currentUser?.role) && (
            <Button
              size="sm"
              onClick={() => setActiveDialog('add-requirement')}
              className="bg-gradient-to-l from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white shadow-md shadow-orange-500/20 transition-all duration-300 hover:shadow-lg hover:shadow-orange-500/30 hover:-translate-y-0.5"
            >
              <Plus className="w-4 h-4 ms-2" />درخواست جدید
            </Button>
          )}
        </div>
      </div>

      {/* ═══ Toolbar ═══ */}
      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} className="crm-toolbar flex-wrap">
        <div className="flex-1 max-w-sm relative">
          <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-crm-primary/50" />
          <Input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder={searchBy === 'code' ? 'جستجو با کد درخواست...' : searchBy === 'customer' ? 'جستجو با نام مشتری...' : 'جستجو در توضیحات...'}
            className="crm-input pr-10 pl-4 h-10 bg-crm-surface border-crm-border/80 rounded-xl shadow-sm focus:shadow-md focus:border-crm-primary/40 transition-all duration-300"
          />
        </div>
        <Select value={searchBy} onValueChange={v => setSearchBy(v as any)}>
          <SelectTrigger className="crm-input w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-crm-surface border-crm-border">
            <SelectItem value="code" className="text-muted-foreground hover:bg-crm-primary/10">کد درخواست</SelectItem>
            <SelectItem value="customer" className="text-muted-foreground hover:bg-crm-primary/10">نام مشتری</SelectItem>
            <SelectItem value="description" className="text-muted-foreground hover:bg-crm-primary/10">توضیحات</SelectItem>
          </SelectContent>
        </Select>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setShowFilters(!showFilters)}
          className={`border-crm-border bg-crm-surface text-crm-primary hover:bg-crm-primary/10 hover:border-crm-primary/30 transition-all duration-300 ${showFilters ? 'bg-crm-primary/10 border-crm-primary/30' : ''}`}
        >
          <Filter className="w-4 h-4 ms-2" />فیلتر
          {activeFilterCount > 0 && (
            <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 ms-1 rounded-full text-[11px] font-bold tabular-nums bg-crm-primary/10 text-crm-primary border border-crm-primary/25">
              {toPersianDigits(activeFilterCount)}
            </span>
          )}
        </Button>
        {canExport(currentUser?.role) && <Button variant="outline" size="sm" onClick={handlePrint} className="hidden sm:flex border-crm-border bg-crm-surface text-muted-foreground hover:text-crm-primary hover:border-crm-primary/30 hover:bg-crm-primary/5 px-4 py-2.5 transition-all duration-300 rounded-xl">
          <Printer className="w-4 h-4 ms-2" />چاپ لیست
        </Button>}
        {canExport(currentUser?.role) && <Button variant="outline" size="sm" onClick={() => { const moduleName = 'requirements'; apiGet(`/api/excel?module=${moduleName}&pageSize=100`).then(r => { if (!r.ok) { crmToast.error(crmMessages.exportFailed); return null; } return r.blob(); }).then(blob => { if (!blob) return; const url = window.URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `${moduleName}-export.xlsx`; a.click(); window.URL.revokeObjectURL(url); }); }} className="hidden sm:flex border-crm-border bg-crm-surface text-muted-foreground hover:text-crm-success hover:border-crm-success/30 hover:bg-crm-success/5 px-4 py-2.5 transition-all duration-300 rounded-xl">
          <Download className="w-4 h-4 ms-2" />خروجی
        </Button>}
        <Button variant="ghost" size="icon" onClick={() => setViewMode(viewMode === 'table' ? 'card' : 'table')} className="hover:bg-crm-primary/5 rounded-xl transition-all duration-200" title={viewMode === 'table' ? 'نمایش کارد' : 'نمایش جدول'}>
          {viewMode === 'table' ? <LayoutGrid className="w-4 h-4" /> : <List className="w-4 h-4" />}
        </Button>
      </motion.div>

      {/* ═══ Filters Panel ═══ */}
      {showFilters && (
        <div className="crm-card crm-card-accent p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <h3 className="crm-text-primary font-bold text-sm">⟨ فیلتر ⟩</h3>
              {activeFilterCount > 0 && (
                <span className="inline-flex items-center rounded-full bg-crm-primary/10 border border-crm-primary/25 px-2.5 py-0.5 text-[11px] font-bold text-crm-primary">
                  {toPersianDigits(activeFilterCount)} فیلتر فعال
                </span>
              )}
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => { setFilters({}); }}
              className="text-crm-danger hover:bg-crm-danger/10 transition-all"
            >
              پاک کردن
            </Button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Select value={filters.requirementType || 'all'} onValueChange={v => setFilters({...filters, requirementType: v === 'all' ? undefined : v})}>
              <SelectTrigger className="crm-input"><SelectValue placeholder="نوع" /></SelectTrigger>
              <SelectContent className="bg-crm-surface border-crm-border">
                <SelectItem value="all" className="text-muted-foreground hover:bg-crm-primary/10">همه</SelectItem>
                {Object.entries(REQUIREMENT_TYPE_MAP).map(([k,v]) => <SelectItem key={k} value={k} className="text-muted-foreground hover:bg-crm-primary/10">{v}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filters.propertyType || 'all'} onValueChange={v => setFilters({...filters, propertyType: v === 'all' ? undefined : v})}>
              <SelectTrigger className="crm-input"><SelectValue placeholder="نوع ملک" /></SelectTrigger>
              <SelectContent className="bg-crm-surface border-crm-border">
                <SelectItem value="all" className="text-muted-foreground hover:bg-crm-primary/10">همه</SelectItem>
                {Object.entries(PROPERTY_TYPE_MAP).map(([k,v]) => <SelectItem key={k} value={k} className="text-muted-foreground hover:bg-crm-primary/10">{v}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filters.status || 'all'} onValueChange={v => setFilters({...filters, status: v === 'all' ? undefined : v})}>
              <SelectTrigger className="crm-input"><SelectValue placeholder="وضعیت" /></SelectTrigger>
              <SelectContent className="bg-crm-surface border-crm-border">
                <SelectItem value="all" className="text-muted-foreground hover:bg-crm-primary/10">همه</SelectItem>
                {Object.entries(REQUIREMENT_STATUS_MAP).map(([k,v]) => <SelectItem key={k} value={k} className="text-muted-foreground hover:bg-crm-primary/10">{v}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filters.regionId || 'all'} onValueChange={v => setFilters({...filters, regionId: v === 'all' ? undefined : v, neighborhoodId: undefined})}>
              <SelectTrigger className="crm-input"><SelectValue placeholder="منطقه" /></SelectTrigger>
              <SelectContent className="bg-crm-surface border-crm-border">
                <SelectItem value="all" className="text-muted-foreground hover:bg-crm-primary/10">همه مناطق</SelectItem>
                {regions.map(r => <SelectItem key={r.id} value={r.id} className="text-muted-foreground hover:bg-crm-primary/10">{r.name}</SelectItem>)}
              </SelectContent>
            </Select>
            {filters.regionId && <Select value={filters.neighborhoodId || 'all'} onValueChange={v => setFilters({...filters, neighborhoodId: v === 'all' ? undefined : v})}>
              <SelectTrigger className="crm-input"><SelectValue placeholder="محله" /></SelectTrigger>
              <SelectContent className="bg-crm-surface border-crm-border">
                <SelectItem value="all" className="text-muted-foreground hover:bg-crm-primary/10">همه محله‌ها</SelectItem>
                {neighborhoods.map(n => <SelectItem key={n.id} value={n.id} className="text-muted-foreground hover:bg-crm-primary/10">{n.name}</SelectItem>)}
              </SelectContent>
            </Select>}
            <Select value={filters.minUrgency || 'all'} onValueChange={v => setFilters({...filters, minUrgency: v === 'all' ? undefined : v})}>
              <SelectTrigger className="crm-input"><SelectValue placeholder="فوریت" /></SelectTrigger>
              <SelectContent className="bg-crm-surface border-crm-border">
                <SelectItem value="all" className="text-muted-foreground hover:bg-crm-primary/10">همه</SelectItem>
                <SelectItem value="1" className="text-muted-foreground hover:bg-crm-primary/10">عادی</SelectItem>
                <SelectItem value="2" className="text-muted-foreground hover:bg-crm-primary/10">مهم</SelectItem>
                <SelectItem value="3" className="text-muted-foreground hover:bg-crm-primary/10">فوری</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filters.direction || 'all'} onValueChange={v => setFilters({...filters, direction: v === 'all' ? undefined : v})}>
              <SelectTrigger className="crm-input"><SelectValue placeholder="جهت" /></SelectTrigger>
              <SelectContent className="bg-crm-surface border-crm-border">
                <SelectItem value="all" className="text-muted-foreground hover:bg-crm-primary/10">همه</SelectItem>
                {Object.entries(DIRECTION_MAP).map(([k,v]) => <SelectItem key={k} value={k} className="text-muted-foreground hover:bg-crm-primary/10">{v}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <Separator className="bg-crm-border" />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <Label className="text-xs text-crm-primary/80 mb-1 block">حداقل متراژ</Label>
              <Input type="number" value={filters.minArea || ''} onChange={e => setFilters({...filters, minArea: e.target.value})} placeholder="متر" className="crm-input" />
            </div>
            <div>
              <Label className="text-xs text-crm-primary/80 mb-1 block">حداکثر متراژ</Label>
              <Input type="number" value={filters.maxArea || ''} onChange={e => setFilters({...filters, maxArea: e.target.value})} placeholder="متر" className="crm-input" />
            </div>
            <div>
              <Label className="text-xs text-crm-primary/80 mb-1 block">حداقل بودجه (تومان)</Label>
              <Input type="number" value={filters.minBudget || ''} onChange={e => setFilters({...filters, minBudget: e.target.value})} placeholder="تومان" className="crm-input" />
            </div>
            <div>
              <Label className="text-xs text-crm-primary/80 mb-1 block">حداکثر بودجه (تومان)</Label>
              <Input type="number" value={filters.maxBudget || ''} onChange={e => setFilters({...filters, maxBudget: e.target.value})} placeholder="تومان" className="crm-input" />
            </div>
            <div>
              <Label className="text-xs text-crm-primary/80 mb-1 block">حداقل تعداد خواب</Label>
              <Input type="number" min={0} value={filters.minBedrooms || ''} onChange={e => setFilters({...filters, minBedrooms: e.target.value})} placeholder="مثلاً ۲" className="crm-input" />
            </div>
            <div>
              <Label className="text-xs text-crm-primary/80 mb-1 block">حداکثر تعداد خواب</Label>
              <Input type="number" min={0} value={filters.maxBedrooms || ''} onChange={e => setFilters({...filters, maxBedrooms: e.target.value})} placeholder="مثلاً ۵" className="crm-input" />
            </div>
          </div>
          {/* Advanced requirement attribute filters */}
          <div className="col-span-full space-y-3 border-t border-crm-border pt-4">
            <PropertyAttributeFilters mode="requirement" values={filters} onChange={(patch) => { setFilters({...filters, ...patch}); setPage(1); }} />
          </div>
        </div>
      )}

      {/* ═══ Group Actions ═══ */}
      <GroupActions selectedItems={selectedItems} moduleType="requirements" onActionComplete={fetchData} disabledActions={isViewerOnly(currentUser?.role) ? ['status', 'consultant', 'archive', 'tag', 'followup', 'activate', 'delete'] : !canDelete(currentUser?.role) ? ['archive', 'delete'] : []} />

      {/* ═══ Data Display ═══ */}
      {loading ? (
        <div className="space-y-3">{Array.from({length: 5}).map((_,i) => (
          <div key={i} className="crm-skeleton h-16" />
        ))}</div>
      ) : requirements.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-4">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-amber-100 to-orange-100 flex items-center justify-center mb-5 shadow-inner">
            <ClipboardList className="w-10 h-10 text-amber-500/60" />
          </div>
          <h3 className="text-lg font-bold text-crm-primary mb-2">درخواستی یافت نشد</h3>
          <p className="text-sm text-muted-foreground mb-6 text-center max-w-xs">هنوز درخواستی ثبت نشده یا با فیلترهای فعلی نتیجه‌ای پیدا نشده است.</p>
          {canCreate(currentUser?.role) && (
            <Button
              size="sm"
              onClick={() => setActiveDialog('add-requirement')}
              className="bg-gradient-to-l from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white shadow-md shadow-orange-500/20 transition-all duration-300 hover:shadow-lg hover:shadow-orange-500/30"
            >
              <Plus className="w-4 h-4 ms-2" />ثبت درخواست جدید
            </Button>
          )}
        </div>
      ) : viewMode === 'card' ? (
        /* ── CARD VIEW ── */
        <motion.div initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" id="printable-content">
          {requirements.map((r, idx) => (
            <motion.div
              key={r.id}
              className="group bg-crm-surface border border-crm-border rounded-2xl p-4 cursor-pointer transition-all duration-300 hover:shadow-lg hover:shadow-crm-primary/8 hover:border-crm-primary/25 hover:-translate-y-0.5"
              onClick={() => setSelectedReq(r)}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.04, duration: 0.3 }}
            >
              <div className="flex items-center gap-3 mb-3">
                <input type="checkbox" checked={selectedItems.includes(r.id)} onChange={() => toggleSelected(r.id)} onClick={e => e.stopPropagation()} className="crm-checkbox" />
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500/15 to-orange-500/15 flex items-center justify-center shrink-0 group-hover:from-amber-500/25 group-hover:to-orange-500/25 transition-colors duration-300">
                  <Receipt className="w-5 h-5 text-amber-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-crm-primary truncate text-sm">{r.customer?.fullName || r.code}</p>
                  <p className="text-xs text-muted-foreground font-mono">{toPersianDigits(r.code)}</p>
                </div>
                <Badge className={`${getRequirementBadge(r.status)} text-[11px] shrink-0 leading-4 px-2 py-0.5 rounded-full`}>{REQUIREMENT_STATUS_MAP[r.status]}</Badge>
              </div>
              <div className="space-y-1.5 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground text-xs">نوع درخواست</span>
                  <span className="font-medium text-crm-primary text-xs">{REQUIREMENT_TYPE_MAP[r.requirementType]}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground text-xs">نوع ملک</span>
                  <span className="font-medium text-xs">{PROPERTY_TYPE_MAP[r.propertyType as string] || '—'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground text-xs">مناطق</span>
                  <span className="font-medium text-crm-brand/80 text-xs truncate max-w-[60%]">{(r.regions || []).slice(0, 3).map((rr: any) => (rr.region)?.name).join('، ') || '—'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground text-xs">خواب</span>
                  <span className="font-medium text-xs">{toPersianDigits(r.minBedrooms || '—')} - {toPersianDigits(r.maxBedrooms || '—')}</span>
                </div>
                <Separator className="bg-crm-border/50 my-1" />
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground text-xs">فوریت</span>
                  <Badge className={`${getUrgencyBadge(r.urgency)} text-[11px] shrink-0 leading-4 px-2 py-0.5 rounded-full`}>{getUrgencyLabel(r.urgency)}</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground text-xs">مهلت</span>
                  <span className="font-medium text-xs">{r.deadline ? <span className={getRemainingColor(getRemainingDays(r.deadline))}>{formatRemainingTime(r.deadline)}</span> : '—'}</span>
                </div>
              </div>
            </motion.div>
          ))}
        </motion.div>
      ) : (
        /* ── TABLE VIEW ── */
        <motion.div initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} className="crm-card crm-card-accent overflow-x-auto p-0 requirements-print-area" id="printable-content">
          <table className="crm-table w-full text-sm min-w-[1100px]">
            <thead>
              <tr className="bg-crm-surface/80">
                <th className="p-4 text-right w-10"><input type="checkbox" className="crm-checkbox" checked={selectedItems.length === requirements.length && requirements.length > 0} onChange={e => { if (e.target.checked) requirements.forEach(r => { if (!selectedItems.includes(r.id)) toggleSelected(r.id); }); else clearSelected(); }} /></th>
                <SortableHeader label="کد" field="code" currentSort={sortBy} currentOrder={sortOrder} onSort={(f, o) => { setSortBy(f); setSortOrder(o); }} />
                <th className="p-4 text-right">مشتری</th>
                <th className="p-4 text-right">نوع</th>
                <th className="p-4 text-right">نوع ملک</th>
                <th className="p-4 text-right">مناطق</th>
                <th className="p-4 text-right">خواب</th>
                <SortableHeader label="فوریت" field="urgency" currentSort={sortBy} currentOrder={sortOrder} onSort={(f, o) => { setSortBy(f); setSortOrder(o); }} />
                <SortableHeader label="مهلت" field="deadline" currentSort={sortBy} currentOrder={sortOrder} onSort={(f, o) => { setSortBy(f); setSortOrder(o); }} />
                <SortableHeader label="وضعیت" field="status" currentSort={sortBy} currentOrder={sortOrder} onSort={(f, o) => { setSortBy(f); setSortOrder(o); }} />
              </tr>
            </thead>
            <tbody>
              {requirements.map(r => (
                <tr
                  key={r.id}
                  className="border-b border-crm-border/60 hover:bg-crm-primary/5 hover:border-crm-primary/15 cursor-pointer transition-all duration-200 group"
                  onClick={() => setSelectedReq(r)}
                >
                  <td className="p-4"><input type="checkbox" checked={selectedItems.includes(r.id)} onChange={() => toggleSelected(r.id)} onClick={e => e.stopPropagation()} className="crm-checkbox" /></td>
                  <td className="p-4 font-bold text-crm-primary font-mono whitespace-nowrap">{toPersianDigits(r.code)}</td>
                  <td className="p-4 text-muted-foreground">{r.customer?.fullName}</td>
                  <td className="p-4"><Badge className="bg-crm-primary/10 text-crm-primary border border-crm-primary/20 text-xs rounded-full px-2 py-0.5">{REQUIREMENT_TYPE_MAP[r.requirementType]}</Badge></td>
                  <td className="p-4 text-muted-foreground">{PROPERTY_TYPE_MAP[r.propertyType as string] || '—'}</td>
                  <td className="p-4 text-crm-brand/80">{(r.regions || []).map((rr: any) => (rr.region)?.name).join('، ') || '—'}</td>
                  <td className="p-4 text-muted-foreground">{toPersianDigits(r.minBedrooms || '—')} - {toPersianDigits(r.maxBedrooms || '—')}</td>
                  <td className="p-4"><Badge className={`${getUrgencyBadge(r.urgency)} rounded-full px-2 py-0.5 text-xs`}>{getUrgencyLabel(r.urgency)}</Badge></td>
                  <td className="p-4">{r.deadline ? <span className={getRemainingColor(getRemainingDays(r.deadline))}>{formatRemainingTime(r.deadline)}</span> : <span className="text-muted-foreground/75">—</span>}</td>
                  <td className="p-4"><Badge className={`${getRequirementBadge(r.status)} rounded-full px-2 py-0.5 text-xs`}>{REQUIREMENT_STATUS_MAP[r.status]}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </motion.div>
      )}

      {/* ═══ Pagination ═══ */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between flex-wrap gap-3 bg-crm-surface border border-crm-border rounded-xl px-4 py-3">
        <div className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">نمایش</span>
          <span className="font-bold text-crm-primary">{toPersianDigits((page - 1) * pageSize + 1)}</span>
          <span className="text-muted-foreground">تا</span>
          <span className="font-bold text-crm-primary">{toPersianDigits(Math.min(page * pageSize, total))}</span>
          <span className="text-muted-foreground">از</span>
          <span className="font-bold text-crm-primary">{toPersianDigits(total)}</span>
          <span className="text-muted-foreground">درخواست</span>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}
            className="border-crm-border bg-crm-surface hover:bg-crm-primary/10 hover:border-crm-primary/30 transition-all duration-200 disabled:opacity-40">
            <ChevronRight className="w-4 h-4" />
          </Button>
          <div className="flex items-center gap-1.5">
            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              let pageNum: number;
              if (totalPages <= 5) {
                pageNum = i + 1;
              } else if (page <= 3) {
                pageNum = i + 1;
              } else if (page >= totalPages - 2) {
                pageNum = totalPages - 4 + i;
              } else {
                pageNum = page - 2 + i;
              }
              return (
                <button
                  key={pageNum}
                  onClick={() => setPage(pageNum)}
                  className={`w-8 h-8 rounded-lg text-xs font-bold transition-all duration-200 ${
                    pageNum === page
                      ? 'bg-gradient-to-l from-amber-500 to-orange-500 text-white shadow-md shadow-orange-500/20'
                      : 'text-crm-primary hover:bg-crm-primary/10'
                  }`}
                >
                  {toPersianDigits(pageNum)}
                </button>
              );
            })}
          </div>
          <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}
            className="border-crm-border bg-crm-surface hover:bg-crm-primary/10 hover:border-crm-primary/30 transition-all duration-200 disabled:opacity-40">
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <Select value={pageSize.toString()} onValueChange={v => { setPageSize(parseInt(v)); setPage(1); }}>
            <SelectTrigger className="crm-select-trigger rounded-lg w-24 px-3 py-2">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border">
              <SelectItem value="10">{toPersianDigits('10')}</SelectItem>
              <SelectItem value="20">{toPersianDigits('20')}</SelectItem>
              <SelectItem value="50">{toPersianDigits('50')}</SelectItem>
              <SelectItem value="100">{toPersianDigits('100')}</SelectItem>
              <SelectItem value="200">{toPersianDigits('200')}</SelectItem>
              <SelectItem value="500">{toPersianDigits('500')}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </motion.div>

      {/* ═══ Requirement Detail Dialog ═══ */}
      <Dialog open={selectedReq !== null && !editReq} onOpenChange={open => { if (!open) setSelectedReq(null); }}>
        <DialogContent className="crm-dialog max-w-[95vw] md:max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="crm-text-primary text-xl font-bold">⟨ جزئیات درخواست ⟩</DialogTitle>
          </DialogHeader>
          {selectedReq && (
            <div className="space-y-6">
              {/* Header row */}
              <div className="flex items-center gap-4 bg-crm-surface p-4 rounded-lg border border-crm-border">
                <h2 className="crm-text-primary text-xl font-bold">{selectedReq.code}</h2>
                <Badge className={getRequirementBadge(selectedReq.status)}>{REQUIREMENT_STATUS_MAP[selectedReq.status]}</Badge>
                <Badge className={getUrgencyBadge(selectedReq.urgency)}>{getUrgencyLabel(selectedReq.urgency)}</Badge>
                <div className="flex gap-2 ms-auto">
                  {canExport(currentUser?.role) && <button onClick={printRequirementReceipt} className="px-4 py-2 rounded-lg text-sm flex items-center gap-2 bg-blue-600 text-white hover:bg-blue-700 font-bold shadow-md transition-all"><Printer className="w-4 h-4" />چاپ رسید</button>}
                  {canEdit(currentUser?.role) && <button onClick={() => { setEditReq(selectedReq); }} className="crm-btn-primary px-3 py-1.5 rounded-md text-sm flex items-center gap-1"><Pencil className="w-3 h-3" />ویرایش</button>}
                  {canDelete(currentUser?.role) && <button onClick={() => setDeleteReq(selectedReq.id)} className="crm-btn-danger px-3 py-1.5 rounded-md text-sm flex items-center gap-1"><Trash2 className="w-3 h-3" />حذف</button>}
                </div>
              </div>

              {/* Info grid */}
              <div className="grid grid-cols-2 gap-5 bg-crm-surface p-5 rounded-lg border border-crm-border text-sm">
                <div className="p-3 rounded-md bg-crm-bg border border-crm-border">
                  <span className="text-crm-primary/80">مشتری:</span> <b className="text-foreground">{selectedReq.customer?.fullName}</b>
                </div>
                <div className="p-3 rounded-md bg-crm-bg border border-crm-border">
                  <span className="text-crm-primary/80">تلفن:</span> <b className="text-foreground" dir="ltr">{selectedReq.customer?.phonePrimary || '—'}</b>
                </div>
                <div className="p-3 rounded-md bg-crm-bg border border-crm-border">
                  <span className="text-crm-primary/80">نوع:</span> <b className="text-crm-success">{REQUIREMENT_TYPE_MAP[selectedReq.requirementType]}</b>
                </div>
                <div className="p-3 rounded-md bg-crm-bg border border-crm-border">
                  <span className="text-crm-primary/80">نوع ملک:</span> <b className="text-foreground">{PROPERTY_TYPE_MAP[selectedReq.propertyType as string] || '—'}</b>
                </div>
                <div className="p-3 rounded-md bg-crm-bg border border-crm-border">
                  <span className="text-crm-primary/80">مناطق:</span> <b className="text-crm-brand">{(selectedReq.regions || []).map((rr: any) => (rr.region)?.name).join('، ') || '—'}</b>
                </div>
                <div className="p-3 rounded-md bg-crm-bg border border-crm-border">
                  <span className="text-crm-primary/80">محله‌ها:</span> <b className="text-crm-brand">{(selectedReq.neighborhoods || []).map((nn: any) => (nn.neighborhood)?.name).join('، ') || '—'}</b>
                </div>
                <div className="p-3 rounded-md bg-crm-bg border border-crm-border">
                  <span className="text-crm-primary/80">متراژ:</span> <b className="text-foreground">{selectedReq.minArea || '—'} تا {selectedReq.maxArea || '—'} متر</b>
                </div>
                <div className="p-3 rounded-md bg-crm-bg border border-crm-border">
                  <span className="text-crm-primary/80">خواب:</span> <b className="text-foreground">{selectedReq.minBedrooms || '—'} تا {selectedReq.maxBedrooms || '—'}</b>
                </div>
                <div className="p-3 rounded-md bg-crm-bg border border-crm-border">
                  <span className="text-crm-primary/80">جهت:</span> <b className="text-foreground">{selectedReq.preferredDirections ? selectedReq.preferredDirections.split(',').map((d: string) => DIRECTION_MAP[d.trim()] || d.trim()).join('، ') : '—'}</b>
                </div>
                <div className="p-3 rounded-md bg-crm-bg border border-crm-border">
                  <span className="text-crm-primary/80">طبقه:</span> <b className="text-foreground">{selectedReq.allowedFloors || '—'}{selectedReq.disallowedFloors ? ` (غیرمجاز: ${selectedReq.disallowedFloors})` : ''}</b>
                </div>
                {selectedReq.totalUnits != null && (
                  <div className="p-3 rounded-md bg-crm-bg border border-crm-border">
                    <span className="text-crm-primary/80">چند واحدی:</span> <b className="text-foreground">{toPersianDigits(selectedReq.totalUnits)} واحد</b>
                  </div>
                )}
                {selectedReq.minPassageWidth != null && (
                  <div className="p-3 rounded-md bg-crm-bg border border-crm-border">
                    <span className="text-crm-primary/80">معبر:</span> <b className="text-foreground">{toPersianDigits(selectedReq.minPassageWidth)} متر{selectedReq.maxPassageWidth != null ? ` تا ${toPersianDigits(selectedReq.maxPassageWidth)} متر` : ''}</b>
                  </div>
                )}
                {selectedReq.bathroomType && (
                  <div className="p-3 rounded-md bg-crm-bg border border-crm-border">
                    <span className="text-crm-primary/80">سرویس بهداشتی:</span> <b className="text-foreground">{BATHROOM_TYPES[selectedReq.bathroomType] || selectedReq.bathroomType}</b>
                  </div>
                )}
                {selectedReq.floorType && (
                  <div className="p-3 rounded-md bg-crm-bg border border-crm-border">
                    <span className="text-crm-primary/80">جنس کف:</span> <b className="text-foreground">{FLOOR_TYPES[selectedReq.floorType] || selectedReq.floorType}</b>
                  </div>
                )}
                {(selectedReq.minStorageCount != null || selectedReq.minStorageArea != null || selectedReq.maxStorageArea != null) && (
                  <div className="p-3 rounded-md bg-crm-bg border border-crm-border">
                    <span className="text-crm-primary/80">انباری:</span> <b className="text-foreground">{[
                      selectedReq.minStorageCount != null ? `${toPersianDigits(selectedReq.minStorageCount)} عدد` : '',
                      (selectedReq.minStorageArea != null || selectedReq.maxStorageArea != null) ? `${selectedReq.minStorageArea != null ? toPersianDigits(selectedReq.minStorageArea) : '—'} تا ${selectedReq.maxStorageArea != null ? toPersianDigits(selectedReq.maxStorageArea) : '—'} متر` : '',
                    ].filter(Boolean).join(' — ')}</b>
                  </div>
                )}
                {(selectedReq.minBalconyCount != null || selectedReq.minBalconyArea != null || selectedReq.maxBalconyArea != null) && (
                  <div className="p-3 rounded-md bg-crm-bg border border-crm-border">
                    <span className="text-crm-primary/80">تراس:</span> <b className="text-foreground">{[
                      selectedReq.minBalconyCount != null ? `${toPersianDigits(selectedReq.minBalconyCount)} عدد` : '',
                      (selectedReq.minBalconyArea != null || selectedReq.maxBalconyArea != null) ? `${selectedReq.minBalconyArea != null ? toPersianDigits(selectedReq.minBalconyArea) : '—'} تا ${selectedReq.maxBalconyArea != null ? toPersianDigits(selectedReq.maxBalconyArea) : '—'} متر` : '',
                    ].filter(Boolean).join(' — ')}</b>
                  </div>
                )}
                {selectedReq.renovatedRequired && (
                  <div className="p-3 rounded-md bg-crm-bg border border-crm-border">
                    <span className="text-crm-primary/80">بازسازی‌شده:</span> <b className="text-crm-success">بله</b>
                  </div>
                )}
                {selectedReq.requirementType === 'RENT' ? (
                  <>
                    <div className="p-3 rounded-md bg-crm-bg border border-crm-border">
                      <span className="text-crm-primary/80">رهن:</span> <b className="text-crm-success">{formatMoneyShort(selectedReq.minMortgage)} - {formatMoneyShort(selectedReq.maxMortgage)}</b>
                    </div>
                    <div className="p-3 rounded-md bg-crm-bg border border-crm-border">
                      <span className="text-crm-primary/80">اجاره:</span> <b className="text-crm-success">{formatMoneyShort(selectedReq.minRent)} - {formatMoneyShort(selectedReq.maxRent)}</b>
                    </div>
                  </>
                ) : (
                  <div className="p-3 rounded-md bg-crm-bg border border-crm-border">
                    <span className="text-crm-primary/80">بودجه خرید:</span> <b className="text-crm-success">{formatMoneyShort(selectedReq.minBuyBudget)} - {formatMoneyShort(selectedReq.maxBuyBudget)}</b>
                  </div>
                )}
                <div className="p-3 rounded-md bg-crm-bg border border-crm-border">
                  <span className="text-crm-primary/80">مهلت:</span> <b className={selectedReq.deadline ? getRemainingColor(getRemainingDays(selectedReq.deadline)) : 'text-muted-foreground'}>{selectedReq.deadline ? formatRemainingTime(selectedReq.deadline) : '—'}</b>
                </div>
                <div className="p-3 rounded-md bg-crm-bg border border-crm-border">
                  <span className="text-crm-primary/80">مشاور:</span> <b className="text-foreground">{selectedReq.consultant?.name || '—'}</b>
                </div>
                <div className="p-3 rounded-md bg-crm-bg border border-crm-border">
                  <span className="text-crm-primary/80">امکانات:</span> <b className="text-foreground">{[
                    selectedReq.parkingRequired && 'پارکینگ', selectedReq.elevatorRequired && 'آسانسور', selectedReq.storageRequired && 'انباری', selectedReq.balconyRequired && 'بالکن', selectedReq.convertible && 'تبدیل', selectedReq.petAllowed && 'حیوان خانگی'
                  ].filter(Boolean).join('، ') || '—'}</b>
                </div>
                {(selectedReq.requiredAmenities || []).length > 0 && (
                  <div className="p-3 rounded-md bg-crm-bg border border-crm-border col-span-2">
                    <span className="text-crm-primary/80">امکانات درخواستی:</span> <b className="text-foreground">{(selectedReq.requiredAmenities || []).map((a: any) => a.amenity).join('، ')}</b>
                  </div>
                )}
              </div>

              {/* Description */}
              {selectedReq.description && (
                <div className="crm-card crm-card-accent p-5">
                  <p className="crm-text-primary text-sm font-bold mb-2">⟨ توضیحات ⟩</p>
                  <p className="text-sm text-muted-foreground leading-relaxed">{selectedReq.description}</p>
                </div>
              )}

              {/* Matches section */}
              {(selectedReq?.matches?.length ?? 0) > 0 && (
                <div className="space-y-3">
                  <h3 className="crm-text-primary font-bold text-sm">⟨ تطبیق‌ها ⟩</h3>
                  {(selectedReq?.matches ?? []).map((m: any) => (
                    <div
                      key={m.id}
                      className="bg-crm-surface p-4 rounded-lg border border-crm-border flex items-center justify-between hover:border-crm-primary/30 transition-all"
                    >
                      <div className="text-muted-foreground">
                        <span className="text-crm-primary font-bold">{(m.property)?.code}</span>
                        <span className="mx-2 text-crm-primary/65">—</span>
                        {(m.property)?.title}
                      </div>
                      <Badge className={getMatchBadge((m.matchScore as number))}>
                        {toPersianDigits(Math.round((m.matchScore as number)))}٪
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ═══ Add Requirement Dialog ═══ */}
      <Dialog open={activeDialog === 'add-requirement'} onOpenChange={open => { if (!open) setActiveDialog(null); }}>
        <DialogContent className="crm-dialog max-w-[95vw] md:max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="crm-text-primary text-lg font-bold">⟨ درخواست جدید ⟩</DialogTitle>
          </DialogHeader>
          <RequirementForm onClose={() => { setActiveDialog(null); fetchData(); }} userId={currentUser?.id} />
        </DialogContent>
      </Dialog>

      {/* ═══ Edit Requirement Dialog ═══ */}
      <Dialog open={editReq !== null} onOpenChange={open => { if (!open) setEditReq(null); }}>
        <DialogContent className="crm-dialog max-w-[95vw] md:max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="crm-text-primary text-lg font-bold">⟨ ویرایش درخواست ⟩</DialogTitle>
          </DialogHeader>
          {editReq && <RequirementForm onClose={() => { setEditReq(null); fetchData(); }} onSaved={() => { setEditReq(null); setSelectedReq(null); fetchData(); }} userId={currentUser?.id} editData={editReq} />}
        </DialogContent>
      </Dialog>

      {/* ═══ Delete Requirement Alert ═══ */}
      <AlertDialog open={deleteReq !== null} onOpenChange={open => { if (!open) setDeleteReq(null); }}>
        <AlertDialogContent className="crm-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle className="crm-text-primary">حذف درخواست</AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground">آیا مطمئن هستید که این درخواست حذف شود؟ این درخواست به حالت بایگانی درمی‌آید و قابل بازیابی است.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-crm-border bg-crm-surface text-muted-foreground">انصراف</AlertDialogCancel>
            <AlertDialogAction className="crm-btn-danger" onClick={async () => {
              try {
                await handleApiResponse(await apiDelete(`/api/requirements/${deleteReq}`));
                crmToast.success(crmMessages.deleted(crmMessages.entities.requirement));
                setDeleteReq(null);
                setSelectedReq(null);
                fetchData();
              } catch { crmToast.error(crmMessages.deleteFailed); }
            }}>حذف</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  </motion.div>
  );
}


