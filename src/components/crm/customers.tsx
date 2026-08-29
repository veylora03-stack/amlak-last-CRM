'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { CustomerFilters, Region, Customer } from '@/types/crm-core';

import { crmToast, crmMessages } from '@/lib/crm-toast';
import { apiGet, handleApiResponse } from '@/lib/api-client';
import { useCRMStore } from '@/lib/store';
import { GroupActions } from './group-actions';
import { SortableHeader } from './sortable-header';
import { CustomerForm } from './forms/customer-form';
import { PropertyAttributeFilters } from './filters/property-attribute-filters';
import { CustomerProfile } from './customer-profile';
import { formatPhone, formatDate, CUSTOMER_SOURCE_MAP, CUSTOMER_ROLE_MAP, CUSTOMER_ROLE_OPTIONS, getCustomerRoleLabel, getImportanceLabel, toPersianDigits, getImportanceColor, canCreate, canDelete, canExport, isViewerOnly, countActiveFilters } from '@/lib/utils-crm';
import { Search, Filter, ChevronLeft, ChevronRight, Users, Printer, Download, LayoutGrid, List, UserPlus, FileText } from 'lucide-react';
import { useIsMobile } from '@/hooks/use-mobile';

interface CustomersProps {
  defaultSource?: string;
}

export function Customers({ defaultSource }: CustomersProps) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState('');
  const [sourceTab, setSourceTab] = useState<string>(defaultSource === 'divar' ? 'divar' : defaultSource === 'internal' ? 'internal' : 'all');
  const [selectedCustomer, setSelectedCustomer] = useState<string | null>(null);
  const [regions, setRegions] = useState<Region[]>([]);
  const [filterRegion, setFilterRegion] = useState('');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');
  const [searchBy, setSearchBy] = useState<'code' | 'name' | 'phone'>('code');
  const [advFilters, setAdvFilters] = useState<CustomerFilters>({});
  // UX: live count of active advanced filters — badge on the toolbar button + panel header
  const advFilterCount = countActiveFilters(advFilters as Record<string, any>);
  const isMobile = useIsMobile();
  const [viewMode, setViewMode] = useState<'table' | 'card'>(isMobile ? 'card' : 'table');
  const selectedItems = useCRMStore((s) => s.selectedItems);
  const toggleSelected = useCRMStore((s) => s.toggleSelected);
  const clearSelected = useCRMStore((s) => s.clearSelected);
  const activeDialog = useCRMStore((s) => s.activeDialog);
  const setActiveDialog = useCRMStore((s) => s.setActiveDialog);
  const currentUser = useCRMStore((s) => s.currentUser);
  const role = currentUser?.role;

  const updateAdvFilter = (key: string, value: string) => {
    setAdvFilters((prev: any) => ({ ...prev, [key]: value }));
  };

  // ── Page title based on current tab ──
  const pageTitle = sourceTab === 'divar' ? 'مشتریان دیوار' : sourceTab === 'internal' ? 'مشتریان داخلی' : 'مشتریان';

  // ── Print handler: professional popup with RTL HTML, Vazirmatn font, header ──
  const handlePrint = () => {
    const tabLabel = 'مشتریان';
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

  // ── Print single customer receipt ──
  const printCustomerReceipt = (c: any) => {
    const receiptWindow = window.open('', '_blank', 'width=900,height=700');
    if (!receiptWindow) { crmToast.error('پنجره چاپ باز نشد'); return; }
    receiptWindow.document.write(`<!DOCTYPE html>
<html dir="rtl" lang="fa">
<head>
<meta charset="utf-8">
<title>رسید مشتری ${c.code}</title>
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
  <h1>رسید مشتری</h1>
  <div class="subtitle">سیستم مدیریت املاک</div>
  <div class="date">تاریخ چاپ: ${formatDate(new Date())}</div>
</div>
<table>
  <tr><th>کد مشتری</th><td>${c.code || '—'}</td></tr>
  <tr><th>نام و نام خانوادگی</th><td>${c.fullName || '—'}</td></tr>
  <tr><th>تلفن اصلی</th><td>${formatPhone((c.phonePrimary as string | null)) || '—'}</td></tr>
  <tr><th>تلفن ثانویه</th><td>${formatPhone((c.phoneSecondary as string | null)) || '—'}</td></tr>
  <tr><th>منبع</th><td>${CUSTOMER_SOURCE_MAP[(c.source as string)] || c.source || '—'}</td></tr>
  <tr><th>نقش</th><td>${CUSTOMER_ROLE_MAP[(c.role as string)] || c.role || '—'}</td></tr>
  <tr><th>اهمیت</th><td>${getImportanceLabel((c.importance as number)) || '—'}</td></tr>
  <tr><th>وضعیت</th><td><span class="badge" style="background:${c.isActive ? '#dcfce7;color:#166534' : '#fee2e2;color:#991b1b'}">${c.isActive ? 'فعال' : 'غیرفعال'}</span></td></tr>
  <tr><th>توضیحات</th><td>${c.notes || '—'}</td></tr>
</table>
<div class="footer">این رسید به صورت خودکار تولید شده و فاقد امضای دیجیتال است.</div>
<script>setTimeout(()=>{window.print();},500);</script>
</body></html>`);
    receiptWindow.document.close();
  };

  // ── FIX: regions were declared but never fetched — the region filter dropdown was empty ──
  useEffect(() => {
    apiGet('/api/regions').then(r => handleApiResponse(r)).then((d) => { const regionArr = Array.isArray(d) ? d : d.data || []; setRegions((regionArr as Region[])); }).catch(() => { crmToast.error(crmMessages.fetchFailed); });
  }, []);

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page', page.toString());
      params.set('pageSize', pageSize.toString());
      if (search) { params.set('search', search); params.set('searchBy', searchBy); }
      if (sourceTab === 'divar') params.set('source', 'DIVAR');
      else if (sourceTab === 'internal') params.set('source', 'IN_PERSON');
      if (filterRegion) params.set('regionId', filterRegion);
      if (advFilters.importance) params.set('importance', advFilters.importance);
      if (advFilters.cooperationStatus) params.set('cooperationStatus', advFilters.cooperationStatus);
      if (advFilters.role) params.set('role', advFilters.role);
      // ── Advanced requirement attribute filters (req* prefix → «customers with ≥1 active matching requirement») ──
      if (advFilters.reqDirection) params.set('reqDirection', advFilters.reqDirection);
      if (advFilters.reqMinYearBuilt) params.set('reqMinYearBuilt', advFilters.reqMinYearBuilt);
      if (advFilters.reqMaxYearBuilt) params.set('reqMaxYearBuilt', advFilters.reqMaxYearBuilt);
      if (advFilters.reqMinFloor) params.set('reqMinFloor', advFilters.reqMinFloor);
      if (advFilters.reqMaxFloor) params.set('reqMaxFloor', advFilters.reqMaxFloor);
      if (advFilters.reqMinUnitsPerFloor) params.set('reqMinUnitsPerFloor', advFilters.reqMinUnitsPerFloor);
      if (advFilters.reqMaxUnitsPerFloor) params.set('reqMaxUnitsPerFloor', advFilters.reqMaxUnitsPerFloor);
      if (advFilters.reqStorageRequired === true) params.set('reqStorageRequired', 'true');
      if (advFilters.reqMinStorageCount) params.set('reqMinStorageCount', advFilters.reqMinStorageCount);
      if (advFilters.reqMinStorageArea) params.set('reqMinStorageArea', advFilters.reqMinStorageArea);
      if (advFilters.reqMaxStorageArea) params.set('reqMaxStorageArea', advFilters.reqMaxStorageArea);
      if (advFilters.reqBalconyRequired === true) params.set('reqBalconyRequired', 'true');
      if (advFilters.reqMinBalconyArea) params.set('reqMinBalconyArea', advFilters.reqMinBalconyArea);
      if (advFilters.reqMaxBalconyArea) params.set('reqMaxBalconyArea', advFilters.reqMaxBalconyArea);
      if (advFilters.reqBathroomType) params.set('reqBathroomType', advFilters.reqBathroomType);
      if (advFilters.reqFloorType) params.set('reqFloorType', advFilters.reqFloorType);
      if (advFilters.reqRenovatedRequired === true) params.set('reqRenovatedRequired', 'true');
      if (advFilters.reqMinPassageWidth) params.set('reqMinPassageWidth', advFilters.reqMinPassageWidth);
      if (advFilters.reqMaxPassageWidth) params.set('reqMaxPassageWidth', advFilters.reqMaxPassageWidth);
      params.set('sortBy', sortBy);
      params.set('sortOrder', sortOrder);
      const response = await apiGet(`/api/customers?${params.toString()}`);
      const data = await handleApiResponse(response);
      const customerList = Array.isArray(data?.data) ? data.data : (Array.isArray(data) ? data : []);
      setCustomers(customerList);
      setTotal(typeof data?.total === 'number' ? data.total : customerList.length);
    } catch (err: any) {
      console.error('[Customers] fetch error:', err?.message || err);
      crmToast.error(crmMessages.fetchFailed);
    } finally { setLoading(false); }
  }, [page, pageSize, search, searchBy, sourceTab, filterRegion, advFilters, sortBy, sortOrder]);

  useEffect(() => { fetchCustomers(); }, [fetchCustomers]);

  const totalPages = Math.ceil(total / pageSize);

  return (
    <motion.div
      initial={{ opacity: 0, x: -24, scale: 0.98, filter: 'blur(6px)' }}
      animate={{ opacity: 1, x: 0, scale: 1, filter: 'blur(0px)' }}
      exit={{ opacity: 0, x: 24, scale: 0.98, filter: 'blur(3px)' }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-6"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-crm-primary/20 via-crm-accent/15 to-crm-primary/10 flex items-center justify-center shadow-sm ring-1 ring-crm-primary/10">
            <Users className="w-6 h-6 text-crm-primary" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground tracking-tight">{pageTitle}</h1>
            <p className="text-sm text-muted-foreground mt-0.5">مدیریت و مشاهده اطلاعات مشتریان</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {canCreate(currentUser?.role) && (
            <motion.button
              onClick={() => setActiveDialog('add-customer')}
              whileHover={{ scale: 1.03, boxShadow: '0 4px 20px rgba(59,130,246,0.15)' }}
              whileTap={{ scale: 0.97 }}
              className="crm-btn-primary px-5 py-2.5 flex items-center gap-2 text-sm font-semibold shadow-sm"
            >
              <UserPlus className="w-4 h-4" />
              مشتری جدید
            </motion.button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={sourceTab} onValueChange={setSourceTab}>
        <TabsList className="bg-crm-surface border border-crm-border rounded-lg p-1 gap-1">
          <TabsTrigger
            value="all"
            className="data-[state=active]:bg-crm-primary/15 data-[state=active]:text-crm-primary data-[state=active]:border-crm-primary/30 data-[state=active]:crm-text-primary text-muted-foreground border border-transparent rounded-md px-5 py-2.5 text-sm transition-all duration-300"
          >
            همه
          </TabsTrigger>
          <TabsTrigger
            value="divar"
            className="data-[state=active]:bg-crm-warning/15 data-[state=active]:text-crm-warning data-[state=active]:border-crm-warning/30 text-muted-foreground border border-transparent rounded-md px-5 py-2.5 text-sm transition-all duration-300"
          >
            دیوار
          </TabsTrigger>
          <TabsTrigger
            value="internal"
            className="data-[state=active]:bg-crm-success/15 data-[state=active]:text-crm-success data-[state=active]:border-crm-success/30 text-muted-foreground border border-transparent rounded-md px-5 py-2.5 text-sm transition-all duration-300"
          >
            داخلی
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Toolbar */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
        className="crm-card crm-card-accent p-5 flex items-center gap-4 flex-wrap"
      >
        <div className="flex-1 max-w-md relative">
          <div className="absolute right-3.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-crm-primary/10 flex items-center justify-center">
            <Search className="w-4 h-4 text-crm-primary" />
          </div>
          <Input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder={searchBy === 'code' ? 'جستجو بر اساس کد (مثلاً 32)...' : searchBy === 'name' ? 'جستجو بر اساس نام...' : 'جستجو بر اساس تلفن...'}
            className="crm-input pr-14 h-11 text-sm shadow-sm focus:ring-2 focus:ring-crm-primary/20"
          />
        </div>
        <Select value={searchBy} onValueChange={v => setSearchBy(v as 'code' | 'name' | 'phone')}>
          <SelectTrigger className="crm-input w-28">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-crm-surface border-crm-border">
            <SelectItem value="code" className="text-muted-foreground focus:bg-crm-primary/10 focus:text-crm-primary">کد</SelectItem>
            <SelectItem value="name" className="text-muted-foreground focus:bg-crm-primary/10 focus:text-crm-primary">نام</SelectItem>
            <SelectItem value="phone" className="text-muted-foreground focus:bg-crm-primary/10 focus:text-crm-primary">تلفن</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filterRegion || '__all__'} onValueChange={v => setFilterRegion(v === '__all__' ? '' : v)}>
          <SelectTrigger className="crm-input w-36">
            <SelectValue placeholder="منطقه" />
          </SelectTrigger>
          <SelectContent className="bg-crm-surface border-crm-border">
            <SelectItem value="__all__" className="text-muted-foreground focus:bg-crm-primary/10 focus:text-crm-primary">همه مناطق</SelectItem>
            {regions.map(r => (
              <SelectItem key={r.id} value={r.id} className="text-muted-foreground focus:bg-crm-primary/10 focus:text-crm-primary">
                {r.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
          className="border-crm-border bg-crm-surface text-muted-foreground hover:text-crm-primary hover:border-crm-primary/30 hover:bg-crm-primary/5 px-4 py-2.5 transition-all duration-300"
        >
          <Filter className="w-4 h-4 ms-2" />
          فیلتر پیشرفته
          {advFilterCount > 0 && (
            <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 ms-1 rounded-full text-[11px] font-bold tabular-nums bg-crm-primary/10 text-crm-primary border border-crm-primary/25">
              {toPersianDigits(advFilterCount)}
            </span>
          )}
        </Button>
        {canExport(currentUser?.role) && <Button variant="outline" size="sm" onClick={handlePrint} className="hidden sm:flex border-crm-border bg-crm-surface text-muted-foreground hover:text-crm-primary hover:border-crm-primary/30 hover:bg-crm-primary/5 px-4 py-2.5 transition-all duration-300">
          <Printer className="w-4 h-4 ms-2" />چاپ
        </Button>}
        {canExport(currentUser?.role) && <Button variant="outline" size="sm" onClick={() => {
          const moduleName = 'customers';
          const p = new URLSearchParams();
          p.set('module', moduleName);
          // Export must mirror the current view: search, source tab and advanced filters
          if (search) { p.set('searchQuery', search); p.set('searchBy', searchBy); }
          if (sourceTab === 'divar') p.set('source', 'DIVAR');
          else if (sourceTab === 'internal') p.set('source', 'IN_PERSON');
          if (filterRegion) p.set('regionId', filterRegion);
          if (advFilters.importance) { p.set('importanceMin', advFilters.importance); p.set('importanceMax', advFilters.importance); }
          if (advFilters.cooperationStatus) p.set('cooperationStatus', advFilters.cooperationStatus);
          if (advFilters.role) p.set('role', advFilters.role);
          apiGet(`/api/excel?${p.toString()}`).then(r => { if (!r.ok) { crmToast.error(crmMessages.exportFailed); return null; } return r.blob(); }).then(blob => { if (!blob) return; const url = window.URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `${moduleName}-export.xlsx`; a.click(); window.URL.revokeObjectURL(url); });
        }} className="hidden sm:flex border-crm-border bg-crm-surface text-muted-foreground hover:text-crm-success hover:border-crm-success/30 hover:bg-crm-success/5 px-4 py-2.5 transition-all duration-300">
          <Download className="w-4 h-4 ms-2" />خروجی
        </Button>}
        <Button variant="ghost" size="icon" onClick={() => setViewMode(viewMode === 'table' ? 'card' : 'table')} className="hover:bg-crm-primary/5 rounded-lg" title={viewMode === 'table' ? 'نمایش کارد' : 'نمایش جدول'}>
          {viewMode === 'table' ? <LayoutGrid className="w-4 h-4" /> : <List className="w-4 h-4" />}
        </Button>
      </motion.div>

      {/* Advanced filters */}
      <AnimatePresence>
        {showAdvancedFilters && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3 }}
            className="crm-card crm-card-accent p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h3 className="crm-text-primary text-sm font-bold">فیلتر پیشرفته</h3>
                {advFilterCount > 0 && (
                  <span className="inline-flex items-center rounded-full bg-crm-primary/10 border border-crm-primary/25 px-2.5 py-0.5 text-[11px] font-bold text-crm-primary">
                    {toPersianDigits(advFilterCount)} فیلتر فعال
                  </span>
                )}
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setAdvFilters({})}
                className="text-crm-danger hover:bg-crm-danger/10 px-4 py-2"
              >
                پاک کردن
              </Button>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Select value={advFilters.importance || ''} onValueChange={v => updateAdvFilter('importance', v)}>
                <SelectTrigger className="crm-input">
                  <SelectValue placeholder="میزان اهمیت" />
                </SelectTrigger>
                <SelectContent className="bg-crm-surface border-crm-border">
                  <SelectItem value="4" className="text-crm-danger focus:bg-crm-danger/10">بسیار مهم</SelectItem>
                  <SelectItem value="3" className="text-crm-warning focus:bg-crm-warning/10">مهم</SelectItem>
                  <SelectItem value="2" className="text-crm-primary focus:bg-crm-primary/10">عادی</SelectItem>
                  <SelectItem value="1" className="text-muted-foreground focus:bg-crm-primary/10">کم اهمیت</SelectItem>
                </SelectContent>
              </Select>
              <Select value={advFilters.cooperationStatus || ''} onValueChange={v => updateAdvFilter('cooperationStatus', v)}>
                <SelectTrigger className="crm-input">
                  <SelectValue placeholder="وضعیت همکاری" />
                </SelectTrigger>
                <SelectContent className="bg-crm-surface border-crm-border">
                  <SelectItem value="COOPERATIVE" className="text-crm-primary focus:bg-crm-primary/10">همکار</SelectItem>
                  <SelectItem value="NEUTRAL" className="text-crm-warning focus:bg-crm-warning/10">خنثی</SelectItem>
                  <SelectItem value="UNCOOPERATIVE" className="text-crm-danger focus:bg-crm-danger/10">غیرهمکار</SelectItem>
                  <SelectItem value="PENDING" className="text-muted-foreground focus:bg-crm-primary/10">در انتظار</SelectItem>
                </SelectContent>
              </Select>
              <Select value={advFilters.role || ''} onValueChange={v => updateAdvFilter('role', v)}>
                <SelectTrigger className="crm-input">
                  <SelectValue placeholder="نقش" />
                </SelectTrigger>
                <SelectContent className="bg-crm-surface border-crm-border">
                  {Object.entries(CUSTOMER_ROLE_OPTIONS).map(([k, v]) => (
                    <SelectItem key={k} value={k} className="text-muted-foreground focus:bg-crm-primary/10 focus:text-crm-primary">
                      {v}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {/* Advanced requirement attribute filters (req* prefix → customers API) */}
            <div className="col-span-full space-y-3 border-t border-crm-border pt-4">
              <PropertyAttributeFilters mode="requirement" prefix="req" values={advFilters} onChange={(patch) => { setAdvFilters((prev: any) => ({ ...prev, ...patch })); setPage(1); }} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <GroupActions selectedItems={selectedItems} moduleType="customers" onActionComplete={fetchCustomers} disabledActions={isViewerOnly(currentUser?.role) ? ['consultant', 'archive', 'tag', 'followup', 'activate', 'delete', 'status'] : !canDelete(currentUser?.role) ? ['archive', 'delete', 'status'] : ['status']} />

      {/* Data display */}
      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="crm-skeleton h-20 rounded-lg" />
          ))}
        </div>
      ) : customers.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className="flex flex-col items-center justify-center py-16 px-6"
        >
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-crm-primary/15 via-crm-accent/10 to-crm-primary/5 flex items-center justify-center mb-6 ring-1 ring-crm-primary/10">
            <Users className="w-9 h-9 text-crm-primary/60" />
          </div>
          <h3 className="text-lg font-bold text-foreground mb-2">مشتری یافت نشد</h3>
          <p className="text-sm text-muted-foreground text-center max-w-sm leading-relaxed">
            مشتری با فیلترهای فعلی وجود ندارد. فیلترها را تغییر دهید یا مشتری جدید ثبت کنید.
          </p>
          {canCreate(currentUser?.role) && (
            <motion.button
              onClick={() => setActiveDialog('add-customer')}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              className="crm-btn-primary px-5 py-2.5 mt-6 flex items-center gap-2 text-sm font-semibold shadow-sm"
            >
              <UserPlus className="w-4 h-4" />
              ثبت مشتری جدید
            </motion.button>
          )}
        </motion.div>
      ) : viewMode === 'card' ? (
        /* ── CARD VIEW ── */
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 print-area" id="printable-content"
        >
          {customers.map((c, index) => (
            <motion.div
              key={c.id}
              className="group relative bg-card border border-crm-border rounded-2xl p-5 cursor-pointer shadow-sm hover:shadow-md hover:border-crm-primary/25 hover:bg-crm-primary/[0.02] transition-all duration-300"
              onClick={() => setSelectedCustomer(c.id)}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.04, duration: 0.3 }}
              whileHover={{ y: -2 }}
            >
              {/* Header row */}
              <div className="flex items-center gap-3 mb-4">
                <input
                  type="checkbox"
                  checked={selectedItems.includes(c.id)}
                  onChange={() => toggleSelected(c.id)}
                  onClick={e => e.stopPropagation()}
                  className="crm-checkbox"
                />
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-crm-primary/20 to-crm-accent/10 flex items-center justify-center text-sm font-bold text-crm-primary shrink-0 ring-1 ring-crm-primary/10">
                  {c.fullName?.charAt(0) || '?'}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-foreground truncate text-sm">{c.fullName}</p>
                  <p className="text-xs text-crm-primary font-semibold mt-0.5">{c.code}</p>
                </div>
                {c.isActive ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    فعال
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-50 text-red-600 ring-1 ring-red-200 shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
                    غیرفعال
                  </span>
                )}
              </div>
              {/* Info rows */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground text-xs">تلفن</span>
                  <span className="text-foreground font-medium" dir="ltr">{formatPhone(c.phonePrimary)}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground text-xs">منبع</span>
                  <span>
                    {c.source ? (
                      <Badge className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                        ((c.source as any)?.source || c.source) === 'DIVAR'
                          ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100'
                          : 'bg-sky-50 text-sky-700 ring-1 ring-sky-200 hover:bg-sky-100'
                      }`}>
                        {CUSTOMER_SOURCE_MAP[(c.source as any)?.source || c.source]}
                      </Badge>
                    ) : <span className="text-muted-foreground/75">—</span>}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground text-xs">نقش</span>
                  <div className="flex flex-wrap gap-1 justify-end">
                    {(c.roles || []).slice(0, 2).map((r: any) => (
                      <Badge key={r.id} className="crm-badge-available text-xs shrink-0 leading-4">{getCustomerRoleLabel(r.role as string)}</Badge>
                    ))}
                    {(c.roles || []).length > 2 && <span className="text-xs text-muted-foreground">+{toPersianDigits(c.roles.length - 2)}</span>}
                  </div>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground text-xs">اهمیت</span>
                  <span className={`text-xs font-semibold ${getImportanceColor(c.importance)}`}>{getImportanceLabel(c.importance)}</span>
                </div>
              </div>
            </motion.div>
          ))}
        </motion.div>
      ) : (
        /* ── TABLE VIEW ── */
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className="crm-card crm-card-accent overflow-x-auto print-area" id="printable-content"
        >
          <table className="crm-table w-full text-sm">
            <thead>
              <tr className="border-b-2 border-crm-border">
                <th className="px-4 py-3.5 text-right w-10">
                  <input
                    type="checkbox"
                    checked={selectedItems.length === customers.length && customers.length > 0}
                    onChange={e => {
                      if (e.target.checked) customers.forEach(c => { if (!selectedItems.includes(c.id)) toggleSelected(c.id); });
                      else clearSelected();
                    }}
                    className="crm-checkbox"
                  />
                </th>
                <SortableHeader label="کد" field="code" currentSort={sortBy} currentOrder={sortOrder} onSort={(f, o) => { setSortBy(f); setSortOrder(o); }} />
                <SortableHeader label="نام" field="firstName" currentSort={sortBy} currentOrder={sortOrder} onSort={(f, o) => { setSortBy(f); setSortOrder(o); }} />
                <SortableHeader label="تلفن" field="phonePrimary" currentSort={sortBy} currentOrder={sortOrder} onSort={(f, o) => { setSortBy(f); setSortOrder(o); }} />
                <th className="px-4 py-3.5 text-right text-crm-primary font-bold">منبع</th>
                <th className="px-4 py-3.5 text-right text-crm-primary font-bold">نقش‌ها</th>
                <SortableHeader label="اهمیت" field="importance" currentSort={sortBy} currentOrder={sortOrder} onSort={(f, o) => { setSortBy(f); setSortOrder(o); }} />
                <th className="px-4 py-3.5 text-right text-crm-primary font-bold">وضعیت</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((c, index) => (
                <tr
                  key={c.id}
                  className="border-b border-crm-border/60 hover:bg-crm-primary/[0.04] cursor-pointer transition-all duration-200 group"
                  onClick={() => setSelectedCustomer(c.id)}
                >
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={selectedItems.includes(c.id)}
                      onChange={() => toggleSelected(c.id)}
                      onClick={e => e.stopPropagation()}
                      className="crm-checkbox"
                    />
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className="font-bold text-crm-primary text-xs bg-crm-primary/8 px-2 py-0.5 rounded-md" dir="ltr">{c.code}</span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-crm-primary/15 to-crm-accent/10 flex items-center justify-center text-xs font-bold text-crm-primary shrink-0 ring-1 ring-crm-primary/10">
                        {c.fullName?.charAt(0) || '?'}
                      </div>
                      <span className="text-foreground font-medium group-hover:text-crm-primary transition-colors">{c.fullName}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground font-medium tabular-nums whitespace-nowrap" dir="ltr">{formatPhone(c.phonePrimary)}</td>
                  <td className="px-4 py-3">
                    {c.source ? (
                      <Badge className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                        ((c.source as any)?.source || c.source) === 'DIVAR'
                          ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                          : 'bg-sky-50 text-sky-700 ring-1 ring-sky-200'
                      }`}>
                        {CUSTOMER_SOURCE_MAP[(c.source as any)?.source || c.source]}
                      </Badge>
                    ) : <span className="text-muted-foreground/75">—</span>}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {(c.roles || []).map((r: any) => (
                        <Badge key={r.id} className="crm-badge-available text-xs shrink-0 leading-4">
                          {getCustomerRoleLabel(r.role as string)}
                        </Badge>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-semibold ${getImportanceColor(c.importance)}`}>
                      {getImportanceLabel(c.importance)}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {c.isActive ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        فعال
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-50 text-red-600 ring-1 ring-red-200">
                        <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
                        غیرفعال
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </motion.div>
      )}

      {/* Pagination */}
      <motion.div
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
        className="flex items-center justify-between gap-4 bg-card border border-crm-border rounded-xl p-4 shadow-sm"
      >
        <div className="flex items-center gap-2 text-sm">
          <FileText className="w-4 h-4 text-crm-primary/60" />
          <span className="text-crm-primary font-bold">{toPersianDigits(total)}</span>
          <span className="text-muted-foreground">مشتری</span>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
            className="h-9 w-9 p-0 border-crm-border bg-crm-surface hover:bg-crm-primary/10 hover:border-crm-primary/30 hover:text-crm-primary disabled:opacity-40 transition-all duration-200 rounded-lg"
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
          <div className="flex items-center gap-1.5 min-w-[100px] justify-center">
            <span className="text-sm font-bold text-crm-primary bg-crm-primary/8 px-2.5 py-1 rounded-lg">
              {toPersianDigits(page)}
            </span>
            <span className="text-muted-foreground text-sm">از</span>
            <span className="text-sm font-semibold text-foreground">
              {toPersianDigits(totalPages)}
            </span>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage(page + 1)}
            className="h-9 w-9 p-0 border-crm-border bg-crm-surface hover:bg-crm-primary/10 hover:border-crm-primary/30 hover:text-crm-primary disabled:opacity-40 transition-all duration-200 rounded-lg"
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <div className="flex items-center gap-1.5 ms-2">
            <span className="text-xs text-muted-foreground">تعداد:</span>
            <Select value={pageSize.toString()} onValueChange={v => { setPageSize(parseInt(v)); setPage(1); }}>
              <SelectTrigger className="h-9 w-20 px-2.5 py-1 text-xs border-crm-border rounded-lg bg-crm-surface">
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
        </div>
      </motion.div>

      {/* Customer profile dialog */}
      <Dialog open={selectedCustomer !== null} onOpenChange={open => { if (!open) setSelectedCustomer(null); }}>
        <DialogContent aria-describedby={undefined} className="crm-dialog max-w-[95vw] md:max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="crm-text-primary text-lg font-bold flex items-center gap-3">
              پروفایل مشتری
              {selectedCustomer && (() => { const c = customers.find(cu => cu.id === selectedCustomer); return c && canExport(currentUser?.role) ? <Button variant="outline" size="sm" onClick={() => printCustomerReceipt(c)} className="text-xs px-3 py-1 border-blue-400/30 text-blue-600 hover:bg-blue-400/10"><Printer className="w-3 h-3 ms-1" />رسید</Button> : null; })()}
            </DialogTitle>
          </DialogHeader>
          {selectedCustomer && <CustomerProfile customerId={selectedCustomer} onClose={() => setSelectedCustomer(null)} />}
        </DialogContent>
      </Dialog>

      {/* Add customer dialog */}
      <Dialog open={activeDialog === 'add-customer'} onOpenChange={open => { if (!open) setActiveDialog(null); }}>
        <DialogContent aria-describedby={undefined} className="crm-dialog max-w-[95vw] md:max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="crm-text-primary text-lg font-bold">مشتری جدید</DialogTitle>
          </DialogHeader>
          <CustomerForm
            onClose={() => { setActiveDialog(null); fetchCustomers(); }}
            userId={currentUser?.id}
            defaultSource={sourceTab === 'divar' ? 'DIVAR' : sourceTab === 'internal' ? 'IN_PERSON' : ''}
          />
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
