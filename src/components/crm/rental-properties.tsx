'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { crmToast, crmMessages } from '@/lib/crm-toast';
import { apiGet, apiDelete, handleApiResponse } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { useCRMStore } from '@/lib/store';
import { useShallow } from 'zustand/react/shallow';
import { GroupActions } from './group-actions';
import { RentalPropertyForm } from './forms/rental-property-form';
import { PropertyDetail } from './property-detail';
import { formatMoney, formatMoneyShort, formatDate, PROPERTY_TYPE_MAP, DIRECTION_MAP, RENTAL_STATUS_MAP, FEATURE_LABELS, formatPhone, toPersianDigits, getRentalBadge, canCreate, canEdit, canDelete, canExport, isViewerOnly, countActiveFilters } from '@/lib/utils-crm';
import { Plus, Search, Filter, LayoutGrid, List, ChevronLeft, ChevronRight, Loader2, X, Home, Printer, Download, Pencil, Trash2, ArrowUpDown, CalendarClock } from 'lucide-react';
import { useIsMobile } from '@/hooks/use-mobile';
import { SortableHeader } from './sortable-header';
import { PropertyAttributeFilters } from './filters/property-attribute-filters';
import { BedroomsFilter } from './filters/bedrooms-filter';
import { JalaliDatePicker } from './jalali-date-picker';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { StaggerContainer, StaggerItem, ScrollReveal } from './animations-stagger';
import type { Neighborhood, Property, PropertyFilters, Region, User } from '@/types/crm-core';

export function RentalProperties() {
  const [properties, setProperties] = useState<Property[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const isMobile = useIsMobile();

  // Debounce search input to avoid rapid API calls
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 400);
    return () => clearTimeout(timer);
  }, [search]);
  const [viewMode, setViewMode] = useState<'table' | 'card'>(isMobile ? 'card' : 'table');
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState<PropertyFilters>({});
  const [selectedProperty, setSelectedProperty] = useState<string | null>(null);
  const [editProperty, setEditProperty] = useState<Property | null>(null);
  const [deleteProperty, setDeleteProperty] = useState<Property | null>(null);
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');
  const [regions, setRegions] = useState<Region[]>([]);
  const [neighborhoods, setNeighborhoods] = useState<Neighborhood[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const { selectedItems, toggleSelected, clearSelected, activeDialog, setActiveDialog, searchFilters, currentUser } = useCRMStore(useShallow((s) => ({ selectedItems: s.selectedItems, toggleSelected: s.toggleSelected, clearSelected: s.clearSelected, activeDialog: s.activeDialog, setActiveDialog: s.setActiveDialog, searchFilters: s.searchFilters, currentUser: s.currentUser })));

  // UX: live count of active filters — shown as a badge on the toolbar button + panel header
  const activeFilterCount = countActiveFilters(filters as Record<string, any>);

  useEffect(() => {
    apiGet('/api/regions').then(r => handleApiResponse(r)).then((d) => { const regionArr = Array.isArray(d) ? d : d.data || []; setRegions((regionArr as Region[])); }).catch(() => { crmToast.error(crmMessages.fetchFailed); });
    apiGet('/api/users').then(r => handleApiResponse(r)).then((d) => setUsers((Array.isArray(d) ? d : d.data || [] as User[]))).catch(() => { crmToast.error(crmMessages.fetchFailed); });
  }, []);

  // Apply searchFilters from smart search — reset page to 1 on filter change
  useEffect(() => {
    if (searchFilters.length === 0) {
      // When smart-search is cleared, also clear local filters to keep card/table consistent
      setFilters({});
      setSearch('');
      setDebouncedSearch('');
      setPage(1);
      return;
    }
    const newFilters: any = {};
    searchFilters.forEach((f: any) => {
      if (f.key === 'regionId') newFilters.regionId = String(f.value);
      if (f.key === 'neighborhoodId') newFilters.neighborhoodId = String(f.value);
      if (f.key === 'bedrooms') newFilters.bedrooms = String(f.value);
      if (f.key === 'direction') newFilters.direction = String(f.value);
      if (f.key === 'propertyType') newFilters.propertyType = String(f.value);
      if (f.key === 'status') newFilters.status = String(f.value);
      if (f.key === 'minArea') newFilters.minArea = String(f.value);
      if (f.key === 'maxArea') newFilters.maxArea = String(f.value);
      if (f.key === 'minMortgage') newFilters.minMortgage = String(f.value);
      if (f.key === 'maxMortgage') newFilters.maxMortgage = String(f.value);
      if (f.key === 'minRent') newFilters.minRent = String(f.value);
      if (f.key === 'maxRent') newFilters.maxRent = String(f.value);
      if (f.key === 'hasParking') newFilters.hasParking = true;
      if (f.key === 'hasElevator') newFilters.hasElevator = true;
      if (f.key === 'hasStorage') newFilters.hasStorage = true;
      if (f.key === 'hasBalcony') newFilters.hasBalcony = true;
      if (f.key === 'code') { setSearch(String(f.value)); setDebouncedSearch(String(f.value)); }
    });
    setFilters(newFilters);
    setPage(1);
  }, [searchFilters]);

  useEffect(() => {
    if (filters.regionId) {
      const region = regions.find(r => r.id === filters.regionId);
      setNeighborhoods(region?.neighborhoods || []);
    } else { setNeighborhoods([]); }
  }, [filters.regionId, regions]);

  const fetchProperties = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('listingType', 'rental');
      params.set('page', page.toString());
      params.set('pageSize', pageSize.toString());
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (filters.regionId) params.set('regionId', filters.regionId);
      if (filters.neighborhoodId) params.set('neighborhoodId', filters.neighborhoodId);
      if (filters.propertyType) params.set('propertyType', filters.propertyType);
      if (filters.bedrooms) params.set('bedrooms', filters.bedrooms);
      if (filters.status) params.set('status', filters.status);
      if (filters.direction) params.set('direction', filters.direction);
      if (filters.hasParking) params.set('hasParking', 'true');
      if (filters.hasElevator) params.set('hasElevator', 'true');
      if (filters.hasStorage) params.set('hasStorage', 'true');
      if (filters.hasBalcony) params.set('hasBalcony', 'true');
      if (filters.minArea) params.set('minArea', filters.minArea);
      if (filters.maxArea) params.set('maxArea', filters.maxArea);
      if (filters.minMortgage) params.set('minMortgage', filters.minMortgage);
      if (filters.maxMortgage) params.set('maxMortgage', filters.maxMortgage);
      if (filters.minRent) params.set('minRent', filters.minRent);
      if (filters.maxRent) params.set('maxRent', filters.maxRent);
      // ── Evacuation date range (بازه تاریخ تخلیه) ──
      if (filters.evacFrom) params.set('evacFrom', filters.evacFrom);
      if (filters.evacTo) params.set('evacTo', filters.evacTo);
      // ── Advanced attribute filters (empty strings stripped; direction/hasStorage/hasBalcony already mapped above) ──
      (['minFloor', 'maxFloor', 'minUnitsPerFloor', 'maxUnitsPerFloor', 'minStorageCount', 'maxStorageCount', 'minStorageArea', 'maxStorageArea', 'minBalconyArea', 'maxBalconyArea', 'minPassageWidth', 'maxPassageWidth', 'minYearBuilt', 'maxYearBuilt', 'bathroomType', 'floorType', 'isRenovated'] as const).forEach(key => {
        if (filters[key]) params.set(key, String(filters[key]));
      });
      params.set('sortBy', sortBy);
      params.set('sortOrder', sortOrder);
      const data = await handleApiResponse(await apiGet(`/api/properties?${params.toString()}`));
      setProperties((data.data || [] as Property[]));
      setTotal((data.total || 0 as number));
    } catch { crmToast.error(crmMessages.fetchFailed); } finally { setLoading(false); }
  }, [page, pageSize, debouncedSearch, filters, sortBy, sortOrder]);

  useEffect(() => { fetchProperties(); }, [fetchProperties]);

  // Refresh when the global quick-add dialog (add-rental) closes so a newly
  // created property appears immediately instead of requiring a re-navigation.
  const prevActiveDialog = useRef(activeDialog);
  useEffect(() => {
    const prev = prevActiveDialog.current;
    prevActiveDialog.current = activeDialog;
    if (prev === 'add-rental' && activeDialog === null) {
      setPage(1);
      fetchProperties();
    }
  }, [activeDialog, fetchProperties]);

  const totalPages = Math.ceil(total / pageSize);

  // ── Print handler: professional popup with RTL HTML, Vazirmatn font, header ──
  const handlePrint = () => {
    const tabLabel = 'املاک اجاره';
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

  // ── Print single rental property receipt ──
  const printPropertyReceipt = (p: any) => {
    const receiptWindow = window.open('', '_blank', 'width=900,height=700');
    if (!receiptWindow) { crmToast.error('پنجره چاپ باز نشد'); return; }
    const features = [
      p.parking && 'پارکینگ', p.elevator && 'آسانسور', p.storage && 'انباری',
      p.balcony && 'بالکن', p.petsAllowed && 'حیوان خانگی'
    ].filter(Boolean).join('، ') || '—';
    receiptWindow.document.write(`<!DOCTYPE html>
<html dir="rtl" lang="fa">
<head>
<meta charset="utf-8">
<title>رسید ملک اجاره‌ای ${p.code}</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700&display=swap');
  @page { size: A4; margin: 15mm; }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: 'Vazirmatn', sans-serif; direction: rtl; padding: 24px; background: #fff; color: #1e293b; line-height: 1.8; }
  .header { text-align: center; border-bottom: 3px double #3b82f6; padding-bottom: 15px; margin-bottom: 20px; }
  .header h1 { font-size: 20px; font-weight: 700; color: #1e3a5f; }
  .header .subtitle { font-size: 12px; color: #64748b; margin-top: 4px; }
  .header .date { font-size: 11px; color: #94a3b8; }
  table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 13px; }
  th { background: #f0f4f8; font-weight: 600; padding: 10px 14px; border: 1px solid #d1d5db; text-align: right; width: 30%; }
  td { padding: 10px 14px; border: 1px solid #e5e7eb; text-align: right; }
  .badge { display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 11px; font-weight: 500; }
  .footer { text-align: center; margin-top: 30px; padding-top: 12px; border-top: 1px solid #e5e7eb; font-size: 11px; color: #94a3b8; }
  @media print { body { padding: 12px; } }
</style>
</head><body>
<div class="header">
  <h1>رسید ملک اجاره‌ای</h1>
  <div class="subtitle">سیستم مدیریت املاک</div>
  <div class="date">تاریخ چاپ: ${formatDate(new Date())}</div>
</div>
<table>
  <tr><th>کد ملک</th><td>${p.code || '—'}</td></tr>
  <tr><th>عنوان</th><td>${p.title || '—'}</td></tr>
  <tr><th>نوع ملک</th><td>${PROPERTY_TYPE_MAP[(p.propertyType as string)] || p.propertyType || '—'}</td></tr>
  <tr><th>منطقه</th><td>${(p.region)?.name || '—'}</td></tr>
  <tr><th>محله</th><td>${(p.neighborhood)?.name || '—'}</td></tr>
  <tr><th>متراژ</th><td>${p.area ? toPersianDigits((p.area as string | number)) + ' متر' : '—'}</td></tr>
  <tr><th>تعداد اتاق خواب</th><td>${p.bedrooms ? toPersianDigits((p.bedrooms as string | number)) : '—'}</td></tr>
  <tr><th>طبقه</th><td>${p.floor ? toPersianDigits((p.floor as string | number)) : '—'}</td></tr>
  <tr><th>جهت</th><td>${DIRECTION_MAP[(p.direction as string)] || p.direction || '—'}</td></tr>
  <tr><th>مبلغ رهن</th><td>${formatMoneyShort((p.rentalInfo)?.mortgageAmount) || '—'}</td></tr>
  <tr><th>مبلغ اجاره</th><td>${formatMoneyShort((p.rentalInfo)?.rentAmount) || '—'}</td></tr>
  <tr><th>وضعیت پرونده</th><td>${RENTAL_STATUS_MAP[(p.rentalInfo)?.fileStatus] || '—'}</td></tr>
  <tr><th>امکانات</th><td>${features}</td></tr>
  <tr><th>آدرس</th><td>${p.address || '—'}</td></tr>
  <tr><th>توضیحات</th><td>${p.description || '—'}</td></tr>
</table>
<div class="footer">این رسید به صورت خودکار تولید شده و فاقد امضای دیجیتال است.</div>
<script>setTimeout(()=>{window.print();},500);</script>
</body></html>`);
    receiptWindow.document.close();
  };

  // ── Excel export handler: correct module name + current filters ──
  const exportExcel = () => {
    const moduleName = 'properties-rental'; // API uses this name, not 'rental-properties'
    const params = new URLSearchParams();
    params.set('module', moduleName);
    params.set('pageSize', '1000');
    params.set('format', 'full');
    // Apply current filters to export
    if (search) params.set('searchQuery', search);
    if (filters.regionId) params.set('regionId', filters.regionId);
    if (filters.neighborhoodId) params.set('neighborhoodId', filters.neighborhoodId);
    if (filters.propertyType) params.set('propertyType', filters.propertyType);
    if (filters.bedrooms) params.set('bedroomsMin', filters.bedrooms);
    if (filters.bedrooms) params.set('bedroomsMax', filters.bedrooms);
    if (filters.status) params.set('status', filters.status);
    if (filters.direction) params.set('direction', filters.direction);
    if (filters.minArea) params.set('areaMin', filters.minArea);
    if (filters.maxArea) params.set('areaMax', filters.maxArea);
    if (filters.minMortgage) params.set('mortgageMin', filters.minMortgage);
    if (filters.maxMortgage) params.set('mortgageMax', filters.maxMortgage);
    if (filters.minRent) params.set('rentMin', filters.minRent);
    if (filters.maxRent) params.set('rentMax', filters.maxRent);
    if (filters.hasParking) params.set('hasParking', 'true');
    if (filters.hasElevator) params.set('hasElevator', 'true');
    if (filters.hasStorage) params.set('hasStorage', 'true');
    if (filters.hasBalcony) params.set('hasBalcony', 'true');

    apiGet(`/api/excel?${params.toString()}`).then(r => {
      if (!r.ok) { crmToast.error(crmMessages.exportFailed); return null; }
      return r.blob();
    }).then(blob => {
      if (!blob) return;
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `rental-properties-export.xlsx`;
      a.click();
      window.URL.revokeObjectURL(url);
      crmToast.success('خروجی اکسل با موفقیت تولید شد');
    }).catch(() => { crmToast.error(crmMessages.exportFailed); });
  };

  return (
    <motion.div initial={{ opacity: 0, x: -24, scale: 0.98, filter: 'blur(6px)' }} animate={{ opacity: 1, x: 0, scale: 1, filter: 'blur(0px)' }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }} className="space-y-6" dir="rtl">

      {/* ===== PAGE HEADER ===== */}
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="flex items-center gap-4"
      >
        <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 shadow-lg shadow-emerald-500/20">
          <Home className="w-6 h-6 text-white" />
        </div>
        <div className="flex-1">
          <h1 className="text-2xl font-extrabold text-foreground tracking-tight">ملک‌های اجاره‌ای</h1>
          <p className="text-sm text-muted-foreground mt-0.5">مدیریت و پیگیری ملک‌های رهن و اجاره</p>
        </div>
        <div className="flex items-center gap-2">
          {canExport(currentUser?.role) && (
            <motion.button
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => handlePrint()}
              className="hidden sm:flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-crm-surface border border-crm-border text-muted-foreground hover:text-crm-primary hover:border-crm-primary/30 hover:bg-crm-primary/5 transition-all duration-300 shadow-sm"
            >
              <Printer className="w-4 h-4" />
              چاپ
            </motion.button>
          )}
          {canExport(currentUser?.role) && (
            <motion.button
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => exportExcel()}
              className="hidden sm:flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-crm-surface border border-crm-border text-muted-foreground hover:text-emerald-600 hover:border-emerald-500/30 hover:bg-emerald-500/5 transition-all duration-300 shadow-sm"
            >
              <Download className="w-4 h-4" />
              خروجی
            </motion.button>
          )}
          {canCreate(currentUser?.role) && (
            <motion.button
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => setActiveDialog('add-rental')}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold bg-gradient-to-l from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/25 hover:shadow-emerald-500/40 transition-all duration-300"
            >
              <Plus className="w-4 h-4" />
              ملک جدید
            </motion.button>
          )}
        </div>
      </motion.div>

      {/* ===== TOOLBAR ===== */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.1 }}
        className="crm-toolbar"
      >
        {/* Search */}
        <div className="flex-1 max-w-md relative">
          <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center justify-center w-8 h-8 rounded-lg bg-emerald-500/10">
            <Search className="w-4 h-4 text-emerald-600" />
          </div>
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="جستجو بر اساس کد ملک... مثال: 18 یا P-00018"
            className="crm-input w-full pr-14 rounded-xl border-crm-border bg-crm-bg/50 focus:border-emerald-500/50 focus:ring-emerald-500/20"
          />
          {search && (
            <button
              onClick={() => { setSearch(''); setDebouncedSearch(''); }}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground/70 hover:text-red-500 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Filter toggle — badge shows how many filters are active even when the panel is closed */}
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => setShowFilters(!showFilters)}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${ showFilters ? 'bg-gradient-to-l from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/25' : 'bg-crm-surface border border-crm-border text-muted-foreground hover:border-emerald-500/30 hover:text-emerald-600 shadow-sm' }`}
        >
          <Filter className="w-4 h-4" />
          فیلتر
          {activeFilterCount > 0 && (
            <span className={`inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full text-[11px] font-bold tabular-nums ${showFilters ? 'bg-white/25 text-white' : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'}`}>
              {toPersianDigits(activeFilterCount)}
            </span>
          )}
        </motion.button>

        {/* View mode toggle */}
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => setViewMode(viewMode === 'table' ? 'card' : 'table')}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-crm-surface border border-crm-border text-muted-foreground hover:border-emerald-500/30 hover:text-emerald-600 transition-all shadow-sm"
        >
          {viewMode === 'table' ? <LayoutGrid className="w-4 h-4" /> : <List className="w-4 h-4" />}
          {viewMode === 'table' ? 'کارت' : 'جدول'}
        </motion.button>

        {/* Add new */}
        {canCreate(currentUser?.role) && <motion.button
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => setActiveDialog('add-rental')}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold bg-gradient-to-l from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/25 hover:shadow-emerald-500/40 transition-all duration-300"
        >
          <Plus className="w-4 h-4" />
          ملک جدید
        </motion.button>}

        {canExport(currentUser?.role) && <Button variant="outline" size="sm" onClick={() => handlePrint()} className="hidden sm:flex border-crm-border bg-crm-surface text-muted-foreground hover:text-crm-primary hover:border-crm-primary/30 hover:bg-crm-primary/5 px-4 py-2.5 rounded-xl transition-all duration-300 shadow-sm">
          <Printer className="w-4 h-4 ms-2" />چاپ
        </Button>}

        {/* Excel export */}
        {canExport(currentUser?.role) && <Button variant="outline" size="sm" onClick={() => exportExcel()} className="hidden sm:flex border-crm-border bg-crm-surface text-muted-foreground hover:text-emerald-600 hover:border-emerald-500/30 hover:bg-emerald-500/5 px-4 py-2.5 rounded-xl transition-all duration-300 shadow-sm">
          <Download className="w-4 h-4 ms-2" />خروجی
        </Button>}
      </motion.div>

      {/* ===== FILTER PANEL ===== */}
      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ opacity: 0, y: -10, height: 0 }}
            animate={{ opacity: 1, y: 0, height: 'auto' }}
            exit={{ opacity: 0, y: -10, height: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="p-6 rounded-2xl bg-crm-surface border border-crm-border shadow-sm space-y-5">
              {/* Filter header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-500/10 to-teal-500/10 border border-emerald-500/20">
                    <Filter className="w-4 h-4 text-emerald-600" />
                  </div>
                  <h3 className="text-foreground font-bold text-sm tracking-wide">فیلتر پیشرفته</h3>
                  {activeFilterCount > 0 && (
                    <span className="inline-flex items-center rounded-full bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-0.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                      {toPersianDigits(activeFilterCount)} فیلتر فعال
                    </span>
                  )}
                </div>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => { setFilters({}); setPage(1); }}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium bg-red-500/10 border border-red-500/20 text-red-500 hover:bg-red-500/20 transition-all"
                >
                  <X className="w-3 h-3" />
                  پاک کردن
                </motion.button>
              </div>

              {/* Filter grid */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {/* Region */}
                <Select value={filters.regionId} onValueChange={v => { setFilters({...filters, regionId: v, neighborhoodId: ''}); setPage(1); }}>
                  <SelectTrigger className="crm-select-trigger rounded-xl px-4 py-2.5 border-crm-border bg-crm-bg/50">
                    <SelectValue placeholder="منطقه" />
                  </SelectTrigger>
                  <SelectContent className="bg-crm-surface border border-crm-border">
                    {regions.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
                  </SelectContent>
                </Select>

                {/* Neighborhood */}
                <Select value={filters.neighborhoodId} onValueChange={v => { setFilters({...filters, neighborhoodId: v}); setPage(1); }}>
                  <SelectTrigger className="crm-select-trigger rounded-xl px-4 py-2.5 border-crm-border bg-crm-bg/50">
                    <SelectValue placeholder="محله" />
                  </SelectTrigger>
                  <SelectContent className="bg-crm-surface border border-crm-border">
                    {neighborhoods.map(n => <SelectItem key={n.id} value={n.id}>{n.name}</SelectItem>)}
                  </SelectContent>
                </Select>

                {/* Property type */}
                <Select value={filters.propertyType} onValueChange={v => { setFilters({...filters, propertyType: v}); setPage(1); }}>
                  <SelectTrigger className="crm-select-trigger rounded-xl px-4 py-2.5 border-crm-border bg-crm-bg/50">
                    <SelectValue placeholder="نوع ملک" />
                  </SelectTrigger>
                  <SelectContent className="bg-crm-surface border border-crm-border">
                    {Object.entries(PROPERTY_TYPE_MAP).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                  </SelectContent>
                </Select>

                {/* Bedrooms — quick select ۱-۴ + typed custom number for ۵+ */}
                <BedroomsFilter
                  value={filters.bedrooms || ''}
                  onChange={v => { setFilters({ ...filters, bedrooms: v }); setPage(1); }}
                />

                {/* Status */}
                <Select value={filters.status} onValueChange={v => { setFilters({...filters, status: v}); setPage(1); }}>
                  <SelectTrigger className="crm-select-trigger rounded-xl px-4 py-2.5 border-crm-border bg-crm-bg/50">
                    <SelectValue placeholder="وضعیت فایل" />
                  </SelectTrigger>
                  <SelectContent className="bg-crm-surface border border-crm-border">
                    {Object.entries(RENTAL_STATUS_MAP).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                  </SelectContent>
                </Select>

                {/* Mortgage range */}
                <input
                  type="number"
                  value={filters.minMortgage || ''}
                  onChange={e => { setFilters({...filters, minMortgage: e.target.value}); setPage(1); }}
                  placeholder="رهن از (تومان)"
                  className="crm-input rounded-xl bg-crm-bg/50 border-crm-border"
                />

                <input
                  type="number"
                  value={filters.maxMortgage || ''}
                  onChange={e => { setFilters({...filters, maxMortgage: e.target.value}); setPage(1); }}
                  placeholder="رهن تا (تومان)"
                  className="crm-input rounded-xl bg-crm-bg/50 border-crm-border"
                />

                {/* Rent range */}
                <input
                  type="number"
                  value={filters.minRent || ''}
                  onChange={e => { setFilters({...filters, minRent: e.target.value}); setPage(1); }}
                  placeholder="اجاره از (تومان)"
                  className="crm-input rounded-xl bg-crm-bg/50 border-crm-border"
                />

                <input
                  type="number"
                  value={filters.maxRent || ''}
                  onChange={e => { setFilters({...filters, maxRent: e.target.value}); setPage(1); }}
                  placeholder="اجاره تا (تومان)"
                  className="crm-input rounded-xl bg-crm-bg/50 border-crm-border"
                />

                {/* Evacuation date range (بازه تاریخ تخلیه) — which properties will be vacated between two dates */}
                <div className="col-span-2 md:col-span-2">
                  <div className="flex items-center gap-2 mb-1.5">
                    <CalendarClock className="w-3.5 h-3.5 text-crm-primary" />
                    <span className="text-[11px] font-semibold text-muted-foreground">بازه تاریخ تخلیه (چه ملک‌هایی در این بازه تخلیه می‌کنند)</span>
                    {(filters.evacFrom || filters.evacTo) && (
                      <button type="button" onClick={() => { setFilters({ ...filters, evacFrom: '', evacTo: '' }); setPage(1); }} className="text-[11px] text-red-500 hover:underline mr-auto">پاک کردن</button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <JalaliDatePicker value={filters.evacFrom || ''} onChange={v => { setFilters({ ...filters, evacFrom: v }); setPage(1); }} placeholder="تخلیه از تاریخ" />
                    <JalaliDatePicker value={filters.evacTo || ''} onChange={v => { setFilters({ ...filters, evacTo: v }); setPage(1); }} placeholder="تخلیه تا تاریخ" />
                  </div>
                </div>

                {/* Parking switch */}
                <div className="flex items-center gap-3 px-4 py-2.5 rounded-xl bg-crm-bg/50 border border-crm-border">
                  <Switch checked={filters.hasParking || false} onCheckedChange={v => { setFilters({...filters, hasParking: v}); setPage(1); }} />
                  <span className="text-sm text-muted-foreground font-medium">پارکینگ</span>
                </div>

                {/* Elevator switch */}
                <div className="flex items-center gap-3 px-4 py-2.5 rounded-xl bg-crm-bg/50 border border-crm-border">
                  <Switch checked={filters.hasElevator || false} onCheckedChange={v => { setFilters({...filters, hasElevator: v}); setPage(1); }} />
                  <span className="text-sm text-muted-foreground font-medium">آسانسور</span>
                </div>

                {/* Advanced property attribute filters */}
                <div className="col-span-full space-y-3 border-t border-crm-border pt-3">
                  <PropertyAttributeFilters mode="property" values={filters} onChange={(patch) => { setFilters({...filters, ...patch}); setPage(1); }} />
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ===== GROUP ACTIONS ===== */}
      <GroupActions selectedItems={selectedItems} moduleType="rental-properties" onActionComplete={fetchProperties} disabledActions={isViewerOnly(currentUser?.role) ? ['status', 'consultant', 'archive', 'tag', 'followup', 'activate', 'delete'] : !canDelete(currentUser?.role) ? ['archive', 'delete'] : []} />

      {/* ===== CONTENT ===== */}
      {loading ? (
        <div className="space-y-3 p-5">
          {Array.from({length: 5}).map((_, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: i * 0.1 }}
              className="crm-card crm-card-accent p-5"
            >
              <div className="flex items-center gap-4">
                <div className="crm-skeleton w-8 h-8 rounded" />
                <div className="crm-skeleton flex-1 h-6 rounded" />
                <div className="crm-skeleton w-24 h-6 rounded" />
              </div>
            </motion.div>
          ))}
        </div>
      ) : properties.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col items-center justify-center py-20 px-6"
        >
          <div className="flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-br from-emerald-100 to-teal-100 dark:from-emerald-900/30 dark:to-teal-900/30 mb-6 shadow-inner">
            <Home className="w-10 h-10 text-emerald-500/70" />
          </div>
          <h3 className="text-xl font-bold text-foreground mb-2">ملک اجاره‌ای یافت نشد</h3>
          <p className="text-muted-foreground text-sm text-center max-w-sm mb-6">فیلترها را تغییر دهید یا ملک جدید ثبت کنید تا در اینجا نمایش داده شود</p>
          {canCreate(currentUser?.role) && (
            <motion.button
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => setActiveDialog('add-rental')}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold bg-gradient-to-l from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/25 hover:shadow-emerald-500/40 transition-all duration-300"
            >
              <Plus className="w-4 h-4" />
              ثبت ملک جدید
            </motion.button>
          )}
        </motion.div>
      ) : viewMode === 'table' ? (

        /* ===== TABLE VIEW ===== */
        <StaggerContainer>
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4 }}
          className="bg-crm-surface border border-crm-border rounded-2xl overflow-x-auto print-area shadow-sm" id="printable-content"
        >
          <table className="crm-table w-full min-w-[1100px]">
            <thead>
              <tr className="bg-gradient-to-l from-emerald-50/50 to-teal-50/50 dark:from-emerald-900/10 dark:to-teal-900/10">
                <th className="text-right w-10 px-4 py-3.5">
                  <input
                    type="checkbox"
                    checked={selectedItems.length === properties.length && properties.length > 0}
                    onChange={e => {
                      if (e.target.checked) properties.forEach(p => { if (!selectedItems.includes(p.id)) toggleSelected(p.id); });
                      else clearSelected();
                    }}
                    className="w-4 h-4 rounded crm-checkbox"
                  />
                </th>
                <SortableHeader label="کد" field="code" currentSort={sortBy} currentOrder={sortOrder} onSort={(f, o) => { setSortBy(f); setSortOrder(o); }} />
                <SortableHeader label="عنوان" field="title" currentSort={sortBy} currentOrder={sortOrder} onSort={(f, o) => { setSortBy(f); setSortOrder(o); }} />
                <th className="text-right px-4 py-3.5">نوع</th>
                <th className="text-right px-4 py-3.5">منطقه</th>
                <SortableHeader label="خواب" field="bedrooms" currentSort={sortBy} currentOrder={sortOrder} onSort={(f, o) => { setSortBy(f); setSortOrder(o); }} />
                <SortableHeader label="رهن" field="mortgageAmount" currentSort={sortBy} currentOrder={sortOrder} onSort={(f, o) => { setSortBy(f); setSortOrder(o); }} />
                <SortableHeader label="اجاره" field="rentAmount" currentSort={sortBy} currentOrder={sortOrder} onSort={(f, o) => { setSortBy(f); setSortOrder(o); }} />
                <th className="text-right px-4 py-3.5">متراژ</th>
                <th className="text-right px-4 py-3.5">وضعیت</th>
                <th className="text-right px-4 py-3.5">مالک</th>
                <th className="text-right px-4 py-3.5">مشاور</th>
                <th className="text-right px-4 py-3.5">عملیات</th>
              </tr>
            </thead>
            <tbody>
              {properties.map((p, idx) => (
                <tr
                  key={p.id}
                  className="border-b border-crm-border/60 hover:bg-emerald-50/40 dark:hover:bg-emerald-900/10 cursor-pointer transition-all duration-200 group"
                  onClick={() => setSelectedProperty(p.id)}
                >
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={selectedItems.includes(p.id)}
                      onChange={() => toggleSelected(p.id)}
                      onClick={e => e.stopPropagation()}
                      className="w-4 h-4 rounded crm-checkbox"
                    />
                  </td>
                  <td className="px-4 py-3 font-extrabold text-crm-primary whitespace-nowrap" dir="ltr">{p.code}</td>
                  <td className="px-4 py-3 text-foreground font-medium group-hover:text-emerald-600 transition-colors">{p.title}</td>
                  <td className="px-4 py-3 text-muted-foreground">{PROPERTY_TYPE_MAP[p.propertyType]}</td>
                  <td className="px-4 py-3 text-muted-foreground">{p.region?.name}</td>
                  <td className="px-4 py-3 text-muted-foreground">{p.bedrooms || '—'}</td>
                  <td className="px-4 py-3"><span className="text-emerald-600 dark:text-emerald-400 font-bold tabular-nums">{formatMoneyShort(p.rentalInfo?.mortgageAmount)}</span></td>
                  <td className="px-4 py-3"><span className="text-amber-600 dark:text-amber-400 font-bold tabular-nums">{formatMoneyShort(p.rentalInfo?.rentAmount)}</span></td>
                  <td className="px-4 py-3 text-muted-foreground">{p.buildingArea ? toPersianDigits(p.buildingArea) + ' متر' : '—'}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold shadow-sm ${getRentalBadge(p.rentalInfo?.fileStatus ?? "")}`}>
                      {RENTAL_STATUS_MAP[p.rentalInfo?.fileStatus as string] || '—'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{p.landlord?.fullName || '—'}</td>
                  <td className="px-4 py-3 text-muted-foreground">{p.consultant?.name || '—'}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1.5">
                      {canEdit(currentUser?.role) && <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={e => { e.stopPropagation(); setEditProperty(p); }} className="p-1.5 rounded-lg text-xs border border-crm-primary/20 text-crm-primary hover:bg-crm-primary/10 transition-all"><Pencil className="w-3.5 h-3.5" /></motion.button>}
                      {canDelete(currentUser?.role) && <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={e => { e.stopPropagation(); setDeleteProperty(p); }} className="p-1.5 rounded-lg text-xs border border-red-500/20 text-red-500 hover:bg-red-500/10 transition-all"><Trash2 className="w-3.5 h-3.5" /></motion.button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </motion.div>
        </StaggerContainer>

      ) : (

        /* ===== CARD VIEW ===== */
        <StaggerContainer key={`card-${viewMode}`} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {properties.map((p, idx) => (
            <StaggerItem key={p.id}>
            <motion.div
              whileHover={{ y: -6, boxShadow: '0 12px 32px rgba(16, 185, 129, 0.12)' }}
              className="bg-crm-surface border border-crm-border rounded-2xl p-5 cursor-pointer transition-all duration-300 hover:border-emerald-500/30 group"
              onClick={() => setSelectedProperty(p.id)}
            >
              {/* Card header */}
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-gradient-to-br from-emerald-500/10 to-teal-500/10 border border-emerald-500/20">
                    <Home className="w-4 h-4 text-emerald-600" />
                  </div>
                  <span className="text-crm-primary font-extrabold text-lg tracking-tight">{p.code}</span>
                </div>
                <span className={`inline-flex items-center px-3 py-1.5 rounded-full text-xs font-bold shadow-sm ${getRentalBadge(p.rentalInfo?.fileStatus ?? "")}`}>
                  {RENTAL_STATUS_MAP[p.rentalInfo?.fileStatus as string] || '—'}
                </span>
              </div>

              {/* Title */}
              <h3 className="text-foreground font-bold text-sm mb-3 group-hover:text-emerald-600 transition-colors duration-300 line-clamp-1">
                {p.title}
              </h3>

              {/* Property info tags */}
              <div className="flex flex-wrap items-center gap-1.5 mb-4">
                <span className="inline-flex items-center gap-1 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200/60 dark:border-emerald-800/40 rounded-lg px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">{p.region?.name || '—'}</span>
                <span className="inline-flex items-center gap-1 bg-crm-primary/5 border border-crm-primary/15 rounded-lg px-2.5 py-1 text-xs font-medium text-crm-primary/80">{PROPERTY_TYPE_MAP[p.propertyType]}</span>
                {p.bedrooms && <span className="inline-flex items-center gap-1 bg-violet-50 dark:bg-violet-900/20 border border-violet-200/60 dark:border-violet-800/40 rounded-lg px-2.5 py-1 text-xs font-medium text-violet-700 dark:text-violet-400">{p.bedrooms} خواب</span>}
                {p.buildingArea && <span className="inline-flex items-center gap-1 bg-amber-50 dark:bg-amber-900/20 border border-amber-200/60 dark:border-amber-800/40 rounded-lg px-2.5 py-1 text-xs font-medium text-amber-700 dark:text-amber-400">{toPersianDigits(p.buildingArea)} متر</span>}
                {p.direction && <span className="inline-flex items-center gap-1 bg-rose-50 dark:bg-rose-900/20 border border-rose-200/60 dark:border-rose-800/40 rounded-lg px-2.5 py-1 text-xs font-medium text-rose-700 dark:text-rose-400">{DIRECTION_MAP[p.direction]}</span>}
              </div>

              {/* Financial info */}
              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-crm-border/60">
                <div className="bg-emerald-50/60 dark:bg-emerald-900/15 rounded-xl px-3 py-2.5 text-center">
                  <span className="text-muted-foreground/70 text-[11px] block mb-1 font-medium">رهن</span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-extrabold text-sm">{formatMoneyShort(p.rentalInfo?.mortgageAmount)}</span>
                </div>
                <div className="bg-amber-50/60 dark:bg-amber-900/15 rounded-xl px-3 py-2.5 text-center">
                  <span className="text-muted-foreground/70 text-[11px] block mb-1 font-medium">اجاره</span>
                  <span className="text-amber-600 dark:text-amber-400 font-extrabold text-sm">{formatMoneyShort(p.rentalInfo?.rentAmount)}</span>
                </div>
              </div>

              {/* People */}
              <div className="flex gap-4 text-xs text-muted-foreground mt-3">
                <span className="flex items-center gap-1">مالک: <span className="font-medium text-foreground/80">{p.landlord?.fullName || '—'}</span></span>
                <span className="flex items-center gap-1">مشاور: <span className="font-medium text-foreground/80">{p.consultant?.name || '—'}</span></span>
              </div>

              {/* Action buttons */}
              <div className="flex gap-2 mt-3 pt-3 border-t border-crm-border/60">
                {canEdit(currentUser?.role) && <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={e => { e.stopPropagation(); setEditProperty(p); }} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-crm-primary/10 border border-crm-primary/20 text-crm-primary hover:bg-crm-primary/20 transition-all"><Pencil className="w-3 h-3" />ویرایش</motion.button>}
                {canDelete(currentUser?.role) && <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={e => { e.stopPropagation(); setDeleteProperty(p); }} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-red-500/10 border border-red-500/20 text-red-500 hover:bg-red-500/20 transition-all"><Trash2 className="w-3 h-3" />حذف</motion.button>}
              </div>
            </motion.div>
            </StaggerItem>
          ))}
        </StaggerContainer>
      )}

      {/* ===== PAGINATION ===== */}
      <motion.div
        initial={{ opacity: 0, x: 30 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.5 }}
        className="flex items-center justify-between p-4 rounded-lg bg-crm-surface border border-crm-border crm-hover-glow crm-pagination-item"
      >
        <div className="text-sm text-muted-foreground">
          <span className="text-crm-primary font-bold">{toPersianDigits(total)}</span> ملک
        </div>
        <div className="flex items-center gap-3">
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
            className="crm-btn-primary px-3 py-2 rounded-lg disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <ChevronRight className="w-4 h-4" />
          </motion.button>
          <span className="text-sm text-muted-foreground font-medium px-2">
            {toPersianDigits(page)} / {toPersianDigits(totalPages || 1)}
          </span>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            disabled={page >= totalPages}
            onClick={() => setPage(page + 1)}
            className="crm-btn-primary px-3 py-2 rounded-lg disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-4 h-4" />
          </motion.button>
          <Select value={pageSize.toString()} onValueChange={v => { setPageSize(parseInt(v)); setPage(1); }}>
            <SelectTrigger className="crm-select-trigger rounded-lg w-24 px-3 py-2">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-crm-surface border border-crm-border">
              <SelectItem value="10">۱۰</SelectItem>
              <SelectItem value="20">۲۰</SelectItem>
              <SelectItem value="50">۵۰</SelectItem>
              <SelectItem value="100">۱۰۰</SelectItem>
              <SelectItem value="200">۲۰۰</SelectItem>
              <SelectItem value="500">۵۰۰</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </motion.div>

      {/* ===== PROPERTY DETAIL DIALOG ===== */}
      <Dialog open={selectedProperty !== null && !editProperty} onOpenChange={open => { if (!open) setSelectedProperty(null); }}>
        <DialogContent className="crm-dialog max-w-[95vw] md:max-w-4xl max-h-[90vh] overflow-y-auto" >
          <DialogHeader>
            <DialogTitle className="crm-text-primary text-lg font-bold flex items-center gap-3">
              جزئیات ملک اجاره‌ای
              {selectedProperty && (() => { const prop = properties.find(pp => pp.id === selectedProperty); return prop && canExport(currentUser?.role) ? <Button variant="outline" size="sm" onClick={() => printPropertyReceipt(prop)} className="text-xs px-3 py-1 border-blue-400/30 text-blue-600 hover:bg-blue-400/10"><Printer className="w-3 h-3 ms-1" />رسید</Button> : null; })()}
            </DialogTitle>
          </DialogHeader>
          {selectedProperty && <PropertyDetail propertyId={selectedProperty} onClose={() => setSelectedProperty(null)} onEdit={() => { const prop = properties.find(p => p.id === selectedProperty); if (prop) setEditProperty(prop); }} onDeleted={() => { setSelectedProperty(null); fetchProperties(); }} />}
        </DialogContent>
      </Dialog>

      {/* ===== EDIT PROPERTY DIALOG ===== */}
      <Dialog open={editProperty !== null} onOpenChange={open => { if (!open) setEditProperty(null); }}>
        <DialogContent className="crm-dialog max-w-[95vw] md:max-w-3xl max-h-[90vh] overflow-y-auto" >
          <DialogHeader>
            <DialogTitle className="crm-text-primary text-lg font-bold">ویرایش ملک اجاره‌ای</DialogTitle>
          </DialogHeader>
          {editProperty && <RentalPropertyForm onClose={() => { setEditProperty(null); fetchProperties(); }} onSaved={() => { setEditProperty(null); setSelectedProperty(null); fetchProperties(); }} editData={editProperty} />}
        </DialogContent>
      </Dialog>

      {/* ===== DELETE PROPERTY ALERT ===== */}
      <AlertDialog open={deleteProperty !== null} onOpenChange={open => { if (!open) setDeleteProperty(null); }}>
        <AlertDialogContent className="crm-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle className="crm-text-primary">حذف ملک</AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground">آیا مطمئن هستید که ملک «{deleteProperty?.title}» حذف شود؟ این عمل برگشت‌ناپذیر است.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-crm-border bg-crm-surface text-muted-foreground">انصراف</AlertDialogCancel>
            <AlertDialogAction className="crm-btn-danger" onClick={async () => {
              try {
                await handleApiResponse(await apiDelete(`/api/properties/${deleteProperty!.id}`));
                crmToast.success(crmMessages.deleted(crmMessages.entities.rentalProperty));
                setDeleteProperty(null);
                fetchProperties();
              } catch { crmToast.error(crmMessages.deleteFailed); }
            }}>حذف</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ===== TABLE ROW EDIT/DELETE BUTTONS ===== */}
      {/* Added in table rows above */}
    </motion.div>
  );
}

