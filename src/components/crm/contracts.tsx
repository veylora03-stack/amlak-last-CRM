'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { StaggerContainer, StaggerItem, ScrollReveal } from './animations-stagger';
import React, { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { ContractFilters, Property, RentalContract, User } from '@/types/crm-core';

import { crmToast, crmMessages } from '@/lib/crm-toast';
import { apiGet, apiDelete, handleApiResponse } from '@/lib/api-client';
import { useCRMStore } from '@/lib/store';
import { useShallow } from 'zustand/react/shallow';
import { GroupActions } from './group-actions';
import { ContractForm } from './forms/contract-form';
import { FollowupForm } from './forms/followup-form';
import { formatMoneyShort, formatDate, formatRemainingTime, getRemainingDays, CONTRACT_STATUS_MAP, PAYMENT_METHOD_MAP, formatPhone, toPersianDigits, getContractBadge, getRemainingColor, canCreate, canEdit, canDelete, canExport, isViewerOnly } from '@/lib/utils-crm';
import { Plus, Search, Filter, FileText, ChevronLeft, ChevronRight, Printer, Download, Pencil, Trash2, LayoutGrid, List, Receipt } from 'lucide-react';
import { useIsMobile } from '@/hooks/use-mobile';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';

export function Contracts() {
  const [contracts, setContracts] = useState<RentalContract[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState<ContractFilters>({});
  const [selectedContract, setSelectedContract] = useState<string | null>(null);
  const [contractDetail, setContractDetail] = useState<RentalContract | null>(null);
  const [showFollowup, setShowFollowup] = useState(false);
  const [editContract, setEditContract] = useState<RentalContract | null>(null);
  const [deleteContract, setDeleteContract] = useState<string | null>(null);
  const [properties, setProperties] = useState<Property[]>([]);
  const isMobile = useIsMobile();
  const [viewMode, setViewMode] = useState<'table' | 'card'>(isMobile ? 'card' : 'table');
  const [consultants, setConsultants] = useState<User[]>([]);
  const { selectedItems, toggleSelected, clearSelected, activeDialog, setActiveDialog, currentUser } = useCRMStore(useShallow((s) => ({ selectedItems: s.selectedItems, toggleSelected: s.toggleSelected, clearSelected: s.clearSelected, activeDialog: s.activeDialog, setActiveDialog: s.setActiveDialog, currentUser: s.currentUser })));

  // ─── Print Contracts List ───
  const handlePrint = () => {
    const tabLabel = 'قراردادها';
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

  // ─── Print Contract Receipt ───
  const printContractReceipt = () => {
    if (!contractDetail) { crmToast.error('جزئیات قرارداد بارگذاری نشده'); return; }
    const c = contractDetail;
    const receiptWindow = window.open('', '_blank', 'width=900,height=700');
    if (!receiptWindow) { crmToast.error('پنجره چاپ باز نشد'); return; }
    receiptWindow.document.write(`<!DOCTYPE html>
<html dir="rtl" lang="fa">
<head>
<meta charset="utf-8">
<title>رسید قرارداد ${c.code}</title>
<style>
  @page { size: A4; margin: 15mm; }
  body { font-family: 'Vazirmatn', 'B Nazanin', Tahoma, sans-serif; direction: rtl; margin: 0; padding: 20px; color: #333; }
  .header { text-align: center; border-bottom: 3px double #4472C4; padding-bottom: 15px; margin-bottom: 20px; }
  .header h1 { font-size: 22px; color: #4472C4; margin: 0; }
  .header .subtitle { font-size: 14px; color: #666; margin-top: 5px; }
  .receipt-table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
  .receipt-table th, .receipt-table td { border: 1px solid #999; padding: 10px 14px; text-align: right; font-size: 13px; }
  .receipt-table th { background: #4472C4; color: white; font-weight: bold; width: 35%; }
  .receipt-table td { background: #f9f9f9; }
  .financial-table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
  .financial-table th, .financial-table td { border: 1px solid #999; padding: 10px 14px; text-align: right; font-size: 13px; }
  .financial-table th { background: #2E7D32; color: white; font-weight: bold; width: 35%; }
  .financial-table td { background: #f0faf0; font-weight: bold; color: #2E7D32; }
  .conditions-box { border: 1px solid #999; padding: 12px; margin-bottom: 20px; font-size: 13px; background: #fffbf0; }
  .conditions-title { font-weight: bold; color: #e65100; margin-bottom: 8px; }
  .footer { text-align: center; border-top: 2px solid #4472C4; padding-top: 15px; margin-top: 30px; }
  .footer .signatures { display: flex; justify-content: space-between; margin-top: 20px; }
  .footer .sig-box { width: 30%; text-align: center; border: 1px dashed #999; padding: 30px 10px 5px; font-size: 11px; color: #666; }
  .status-badge { display: inline-block; padding: 4px 12px; border-radius: 4px; font-size: 12px; font-weight: bold; }
  .stamp-box { border: 2px dashed #4472C4; padding: 15px; text-align: center; margin-top: 20px; min-height: 60px; color: #4472C4; font-size: 11px; }
</style>
</head>
<body>
  <div class="header">
    <h1>رسید قرارداد اجاره</h1>
    <div class="subtitle">کد قرارداد: ${toPersianDigits(c.code)} | تاریخ صدور: ${formatDate(new Date())}</div>
  </div>

  <table class="receipt-table">
    <tr><th>کد قرارداد</th><td>${toPersianDigits(c.code)}</td></tr>
    <tr><th>وضعیت</th><td>${CONTRACT_STATUS_MAP[c.status] || c.status}</td></tr>
    <tr><th>ملک</th><td>${c.property?.title || c.property?.code || '—'}${c.property?.address ? ' — ' + c.property.address : ''}</td></tr>
    <tr><th>مالک (موجر)</th><td>${c.landlord?.fullName || '—'}${c.landlord?.phonePrimary ? ' — ' + formatPhone(c.landlord.phonePrimary) : ''}</td></tr>
    <tr><th>مستأجر</th><td>${c.tenant?.fullName || '—'}${c.tenant?.phonePrimary ? ' — ' + formatPhone(c.tenant.phonePrimary) : ''}</td></tr>
    <tr><th>مشاور</th><td>${c.consultant?.name || '—'}</td></tr>
    <tr><th>تاریخ شروع</th><td>${formatDate(c.startDate)}</td></tr>
    <tr><th>تاریخ پایان</th><td>${formatDate(c.endDate)}</td></tr>
    <tr><th>مدت قرارداد</th><td>${toPersianDigits(c.durationMonths)} ماه</td></tr>
    <tr><th>روش پرداخت</th><td>${PAYMENT_METHOD_MAP[c.paymentMethod as string] || '—'}</td></tr>
  </table>

  <table class="financial-table">
    <tr><th>مبلغ رهن</th><td>${formatMoneyShort(c.mortgageAmount)}</td></tr>
    <tr><th>مبلغ اجاره ماهانه</th><td>${formatMoneyShort(c.rentAmount)}</td></tr>
  </table>

  ${c.conditions ? `<div class="conditions-box"><div class="conditions-title">شرایط خاص قرارداد:</div>${c.conditions}</div>` : ''}

  <div class="footer">
    <div class="signatures">
      <div class="sig-box">امضاء موجر<br/><br/><br/></div>
      <div class="sig-box">امضاء مستأجر<br/><br/><br/></div>
      <div class="sig-box">امضاء مشاور<br/><br/><br/></div>
    </div>
    <div class="stamp-box">مهر و امضاء مؤسسه</div>
  </div>
</body>
</html>`);
    receiptWindow.document.close();
    receiptWindow.focus();
    setTimeout(() => { receiptWindow.print(); receiptWindow.close(); }, 400);
  };

  useEffect(() => {
    apiGet('/api/properties?pageSize=100').then(r => handleApiResponse(r)).then((d) => setProperties((d.data || [] as Property[]))).catch(() => { crmToast.error(crmMessages.fetchFailed); });
    // handleApiResponse returns the envelope {data, pagination} — unwrap it or the
    // filter panel's consultants.map crashes the whole module (TypeError).
    apiGet('/api/users?role=CONSULTANT').then(r => handleApiResponse(r)).then((d: any) => setConsultants(Array.isArray(d) ? d : (d?.data || [] as User[]))).catch(() => { crmToast.error(crmMessages.fetchFailed); });
  }, []);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page', page.toString());
      params.set('pageSize', pageSize.toString());
      if (search) params.set('search', search);
      if (filters.status) params.set('status', filters.status);
      if (filters.nearEndMonths) params.set('nearEndMonths', filters.nearEndMonths);
      if (filters.propertyId) params.set('propertyId', filters.propertyId);
      if (filters.consultantId) params.set('consultantId', filters.consultantId);
      const data = await handleApiResponse(await apiGet(`/api/contracts?${params.toString()}`));
      setContracts((data.data || [] as RentalContract[]));
      setTotal((data.total || 0 as number));
    } catch(e) { console.error(e); crmToast.error(crmMessages.fetchFailed); } finally { setLoading(false); }
  }, [page, pageSize, search, filters]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const totalPages = Math.ceil(total / pageSize);

  const fetchContractDetail = async (id: string) => {
    try {
      const data = await handleApiResponse(await apiGet(`/api/contracts/${id}`));
      setContractDetail(data as any);
    } catch(e) { console.error(e); crmToast.error(crmMessages.fetchFailed); }
  };

  useEffect(() => { if (selectedContract) fetchContractDetail(selectedContract); }, [selectedContract]);

  return (
    <motion.div initial={{ opacity: 0, x: -24, scale: 0.98, filter: 'blur(6px)' }} animate={{ opacity: 1, x: 0, scale: 1, filter: 'blur(0px)' }} transition={{ duration: 0.5 }} exit={{ opacity: 0, x: 24, scale: 0.98, filter: 'blur(3px)' }}>
    <div className="space-y-6" dir="rtl">
      {/* ═══ Header Section ═══ */}
      <div className="flex items-center gap-4 mb-2">
        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-lg shadow-emerald-500/20 shrink-0">
          <FileText className="w-6 h-6 text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-extrabold text-foreground tracking-tight">قراردادها</h1>
          <p className="text-sm text-muted-foreground mt-0.5">مدیریت و پیگیری قراردادهای اجاره</p>
        </div>
        <div className="hidden sm:flex items-center gap-2">
          <div className="px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 text-emerald-700 dark:text-emerald-400 text-sm font-bold">
            {toPersianDigits(total)} رکورد
          </div>
        </div>
      </div>

      {/* ═══ Toolbar ═══ */}
      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} className="crm-toolbar flex-wrap">
        <div className="flex-1 max-w-md relative">
          <div className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 flex items-center justify-center">
            <Search className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <Input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="جستجو بر اساس کد، ملک، مالک یا مستأجر..."
            className="h-11 pr-14 pl-4 rounded-xl border-2 border-crm-border bg-background focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 text-sm transition-all duration-200"
          />
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setShowFilters(!showFilters)}
          className="border-crm-border bg-crm-surface text-crm-primary hover:bg-crm-primary/10 hover:border-crm-primary/30 transition-all"
        >
          <Filter className="w-4 h-4 ms-2" />فیلتر
        </Button>
        {canCreate(currentUser?.role) && <Button
          size="sm"
          onClick={() => setActiveDialog('add-contract')}
          className="crm-btn-primary"
        >
          <Plus className="w-4 h-4 ms-2" />قرارداد جدید
        </Button>}
        {canExport(currentUser?.role) && <Button variant="outline" size="sm" onClick={handlePrint} className="hidden sm:flex border-crm-border bg-crm-surface text-muted-foreground hover:text-crm-primary hover:border-crm-primary/30 hover:bg-crm-primary/5 px-4 py-2.5 transition-all duration-300">
          <Printer className="w-4 h-4 ms-2" />چاپ
        </Button>}
        {canExport(currentUser?.role) && <Button variant="outline" size="sm" onClick={() => { const moduleName = 'contracts'; const xp = new URLSearchParams({ module: moduleName, pageSize: '100' }); if (search) xp.set('searchQuery', search); if (filters.status) xp.set('contractStatus', filters.status); if (filters.nearEndMonths) xp.set('nearEndMonths', filters.nearEndMonths); if (filters.propertyId) xp.set('propertyId', filters.propertyId); if (filters.consultantId) xp.set('consultantId', filters.consultantId); apiGet(`/api/excel?${xp.toString()}`).then(r => { if (!r.ok) { crmToast.error(crmMessages.exportFailed); return null; } return r.blob(); }).then(blob => { if (!blob) return; const url = window.URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `${moduleName}-export.xlsx`; a.click(); window.URL.revokeObjectURL(url); }); }} className="hidden sm:flex border-crm-border bg-crm-surface text-muted-foreground hover:text-crm-success hover:border-crm-success/30 hover:bg-crm-success/5 px-4 py-2.5 transition-all duration-300">
          <Download className="w-4 h-4 ms-2" />خروجی
        </Button>}
        <Button variant="ghost" size="icon" onClick={() => setViewMode(viewMode === 'table' ? 'card' : 'table')} className="hover:bg-crm-primary/5 rounded-lg" title={viewMode === 'table' ? 'نمایش کارد' : 'نمایش جدول'}>
          {viewMode === 'table' ? <LayoutGrid className="w-4 h-4" /> : <List className="w-4 h-4" />}
        </Button>
      </motion.div>

      {/* ═══ Filters Panel ═══ */}
      {showFilters && (
        <div className="crm-card crm-card-accent p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="crm-text-primary font-bold text-sm">⟨ فیلتر ⟩</h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setFilters({})}
              className="text-crm-danger hover:bg-crm-danger/10 transition-all"
            >
              پاک کردن
            </Button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Select value={filters.status || ''} onValueChange={v => setFilters({...filters, status: v})}>
              <SelectTrigger className="crm-input"><SelectValue placeholder="وضعیت" /></SelectTrigger>
              <SelectContent className="bg-crm-surface border-crm-border">
                {Object.entries(CONTRACT_STATUS_MAP).map(([k,v]) => <SelectItem key={k} value={k} className="text-muted-foreground hover:bg-crm-primary/10">{v}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filters.nearEndMonths || ''} onValueChange={v => setFilters({...filters, nearEndMonths: v})}>
              <SelectTrigger className="crm-input"><SelectValue placeholder="نزدیک پایان" /></SelectTrigger>
              <SelectContent className="bg-crm-surface border-crm-border">
                <SelectItem value="1" className="text-muted-foreground hover:bg-crm-primary/10">۱ ماه</SelectItem>
                <SelectItem value="3" className="text-muted-foreground hover:bg-crm-primary/10">۳ ماه</SelectItem>
                <SelectItem value="6" className="text-muted-foreground hover:bg-crm-primary/10">۶ ماه</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filters.propertyId || ''} onValueChange={v => setFilters({...filters, propertyId: v})}>
              <SelectTrigger className="crm-input"><SelectValue placeholder="ملک" /></SelectTrigger>
              <SelectContent className="bg-crm-surface border-crm-border max-h-48">
                {properties.map(p => <SelectItem key={p.id} value={p.id} className="text-muted-foreground hover:bg-crm-primary/10">{p.code} — {p.title}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filters.consultantId || ''} onValueChange={v => setFilters({...filters, consultantId: v})}>
              <SelectTrigger className="crm-input"><SelectValue placeholder="مشاور" /></SelectTrigger>
              <SelectContent className="bg-crm-surface border-crm-border">
                {consultants.map(c => <SelectItem key={c.id} value={c.id} className="text-muted-foreground hover:bg-crm-primary/10">{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      {/* ═══ Group Actions ═══ */}
      {/* Archive/activate are meaningless for contracts — the model has no isActive
          field and archiving happens via the status flow (ARCHIVED). Disable them. */}
      <GroupActions selectedItems={selectedItems} moduleType="contracts" onActionComplete={fetchData} disabledActions={[ ...(isViewerOnly(currentUser?.role) ? ['status', 'consultant', 'archive', 'tag', 'followup', 'activate', 'delete'] : []), ...(!canDelete(currentUser?.role) ? ['archive', 'delete'] : []), ...['archive', 'activate'] ]} />

      {/* ═══ Data Display ═══ */}
      {loading ? (
        <div className="space-y-3">{Array.from({length: 5}).map((_,i) => (
          <div key={i} className="crm-skeleton h-16" />
        ))}</div>
      ) : contracts.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-6">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-emerald-100 to-teal-100 dark:from-emerald-950/40 dark:to-teal-950/40 flex items-center justify-center mb-5 shadow-inner">
            <FileText className="w-10 h-10 text-emerald-400 dark:text-emerald-500" />
          </div>
          <h3 className="text-lg font-bold text-foreground mb-2">قرارداد یافت نشد</h3>
          <p className="text-sm text-muted-foreground text-center max-w-xs mb-6 leading-relaxed">
            هنوز قراردادی ثبت نشده یا فیلترهای فعلی نتیجه‌ای ندارند. می‌توانید قرارداد جدید ثبت کنید یا فیلترها را تغییر دهید.
          </p>
          {canCreate(currentUser?.role) && (
            <Button
              size="sm"
              onClick={() => setActiveDialog('add-contract')}
              className="bg-gradient-to-l from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white shadow-lg shadow-emerald-500/20 rounded-xl px-6 h-10 transition-all duration-300"
            >
              <Plus className="w-4 h-4 ms-2" />ثبت قرارداد جدید
            </Button>
          )}
        </div>
      ) : viewMode === 'card' ? (
        /* ── CARD VIEW ── */
        <motion.div initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5" id="printable-content">
          {contracts.map((c, idx) => (
            <motion.div
              key={c.id}
              className="group relative bg-background border border-border rounded-2xl shadow-sm hover:shadow-lg hover:border-emerald-300 dark:hover:border-emerald-700 cursor-pointer transition-all duration-300 overflow-hidden"
              onClick={() => setSelectedContract(c.id)}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.04, duration: 0.3 }}
            >
              {/* Top accent bar */}
              <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-l from-emerald-400 to-teal-500 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

              <div className="p-5">
                {/* Header row */}
                <div className="flex items-center gap-3 mb-4">
                  <input type="checkbox" checked={selectedItems.includes(c.id)} onChange={() => toggleSelected(c.id)} onClick={e => e.stopPropagation()} className="crm-checkbox shrink-0" />
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500/20 to-teal-500/10 flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-foreground truncate text-sm">{c.property?.title || c.property?.code || c.code}</p>
                    <p className="text-xs text-muted-foreground font-medium mt-0.5">{c.code}</p>
                  </div>
                  <Badge className={`${getContractBadge(c.status)} text-[11px] shrink-0 leading-4 px-2.5 py-0.5 rounded-lg`}>{CONTRACT_STATUS_MAP[c.status]}</Badge>
                </div>

                {/* People info */}
                <div className="space-y-2 mb-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">مالک</span>
                    <span className="font-medium text-foreground">{c.landlord?.fullName || '—'}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">مستأجر</span>
                    <span className="font-medium text-foreground">{c.tenant?.fullName || '—'}</span>
                  </div>
                </div>

                {/* Financial info - highlighted */}
                <div className="grid grid-cols-2 gap-3 mb-4">
                  <div className="bg-emerald-50 dark:bg-emerald-950/30 rounded-xl p-3 text-center border border-emerald-100 dark:border-emerald-900/50">
                    <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium mb-1">رهن</p>
                    <p className="text-sm font-bold text-emerald-700 dark:text-emerald-300">{formatMoneyShort(c.mortgageAmount)}</p>
                  </div>
                  <div className="bg-teal-50 dark:bg-teal-950/30 rounded-xl p-3 text-center border border-teal-100 dark:border-teal-900/50">
                    <p className="text-[10px] text-teal-600 dark:text-teal-400 font-medium mb-1">اجاره</p>
                    <p className="text-sm font-bold text-teal-700 dark:text-teal-300">{formatMoneyShort(c.rentAmount)}</p>
                  </div>
                </div>

                {/* Date & remaining */}
                <div className="flex items-center justify-between text-xs text-muted-foreground mb-4 pt-3 border-t border-border/50">
                  <span>شروع: {formatDate(c.startDate)}</span>
                  <span className={getRemainingColor(getRemainingDays(c.endDate)) + ' font-medium'}>
                    {formatRemainingTime(c.endDate)}
                  </span>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2">
                  {canEdit(currentUser?.role) && <button onClick={e => { e.stopPropagation(); setEditContract(c); }} className="flex-1 px-3 py-2 rounded-xl text-xs font-medium border border-border text-muted-foreground hover:text-emerald-700 hover:border-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 dark:hover:text-emerald-400 dark:hover:border-emerald-700 transition-all duration-200 flex items-center justify-center gap-1"><Pencil className="w-3 h-3" />ویرایش</button>}
                  {canDelete(currentUser?.role) && c.status === 'ARCHIVED' && <button onClick={e => { e.stopPropagation(); setDeleteContract(c.id); }} className="flex-1 px-3 py-2 rounded-xl text-xs font-medium border border-border text-muted-foreground hover:text-red-700 hover:border-red-300 hover:bg-red-50 dark:hover:bg-red-950/30 dark:hover:text-red-400 dark:hover:border-red-700 transition-all duration-200 flex items-center justify-center gap-1"><Trash2 className="w-3 h-3" />حذف</button>}
                </div>
              </div>
            </motion.div>
          ))}
        </motion.div>
      ) : (
        /* ── TABLE VIEW ── */
        <motion.div initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} className="bg-background border border-border rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto" id="printable-content">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/50 border-b border-border">
                <th className="p-4 text-right w-10"><input type="checkbox" className="crm-checkbox" checked={selectedItems.length === contracts.length && contracts.length > 0} onChange={e => { if (e.target.checked) contracts.forEach(c => { if (!selectedItems.includes(c.id)) toggleSelected(c.id); }); else clearSelected(); }} /></th>
                <th className="p-4 text-right text-xs font-semibold text-muted-foreground uppercase tracking-wider">کد</th>
                <th className="p-4 text-right text-xs font-semibold text-muted-foreground uppercase tracking-wider">ملک</th>
                <th className="p-4 text-right text-xs font-semibold text-muted-foreground uppercase tracking-wider">مالک</th>
                <th className="p-4 text-right text-xs font-semibold text-muted-foreground uppercase tracking-wider">مستأجر</th>
                <th className="p-4 text-right text-xs font-semibold text-muted-foreground uppercase tracking-wider">رهن</th>
                <th className="p-4 text-right text-xs font-semibold text-muted-foreground uppercase tracking-wider">اجاره</th>
                <th className="p-4 text-right text-xs font-semibold text-muted-foreground uppercase tracking-wider">شروع</th>
                <th className="p-4 text-right text-xs font-semibold text-muted-foreground uppercase tracking-wider">پایان</th>
                <th className="p-4 text-right text-xs font-semibold text-muted-foreground uppercase tracking-wider">باقی‌مانده</th>
                <th className="p-4 text-right text-xs font-semibold text-muted-foreground uppercase tracking-wider">وضعیت</th>
                <th className="p-4 text-right text-xs font-semibold text-muted-foreground uppercase tracking-wider">عملیات</th>
              </tr>
            </thead>
            <tbody>
              {contracts.map(c => (
                <tr
                  key={c.id}
                  className="border-b border-border/50 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/20 cursor-pointer transition-all duration-200 group"
                  onClick={() => setSelectedContract(c.id)}
                >
                  <td className="p-4"><input type="checkbox" checked={selectedItems.includes(c.id)} onChange={() => toggleSelected(c.id)} onClick={e => e.stopPropagation()} className="crm-checkbox" /></td>
                  <td className="p-4 font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap" dir="ltr">{c.code}</td>
                  <td className="p-4 text-foreground font-medium">{c.property?.title || c.property?.code}</td>
                  <td className="p-4 text-muted-foreground">{c.landlord?.fullName}</td>
                  <td className="p-4 text-muted-foreground">{c.tenant?.fullName}</td>
                  <td className="p-4"><span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 font-bold text-xs">{formatMoneyShort(c.mortgageAmount)}</span></td>
                  <td className="p-4"><span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/30 text-teal-700 dark:text-teal-400 font-bold text-xs">{formatMoneyShort(c.rentAmount)}</span></td>
                  <td className="p-4 text-muted-foreground text-xs">{formatDate(c.startDate)}</td>
                  <td className="p-4 text-muted-foreground text-xs">{formatDate(c.endDate)}</td>
                  <td className="p-4"><span className={`${getRemainingColor(getRemainingDays(c.endDate))} font-medium text-xs`}>{formatRemainingTime(c.endDate)}</span></td>
                  <td className="p-4"><Badge className={`${getContractBadge(c.status)} text-[11px] px-2.5 py-0.5 rounded-lg`}>{CONTRACT_STATUS_MAP[c.status]}</Badge></td>
                  <td className="p-4">
                    <div className="flex gap-1.5">
                      {canEdit(currentUser?.role) && <button onClick={e => { e.stopPropagation(); setEditContract(c); }} className="p-1.5 rounded-lg text-xs border border-border text-muted-foreground hover:text-emerald-700 hover:border-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 dark:hover:text-emerald-400 dark:hover:border-emerald-700 transition-all duration-200 opacity-0 group-hover:opacity-100"><Pencil className="w-3.5 h-3.5" /></button>}
                      {canDelete(currentUser?.role) && c.status === 'ARCHIVED' && <button onClick={e => { e.stopPropagation(); setDeleteContract(c.id); }} className="p-1.5 rounded-lg text-xs border border-border text-muted-foreground hover:text-red-700 hover:border-red-300 hover:bg-red-50 dark:hover:bg-red-950/30 dark:hover:text-red-400 dark:hover:border-red-700 transition-all duration-200 opacity-0 group-hover:opacity-100"><Trash2 className="w-3.5 h-3.5" /></button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </motion.div>
      )}

      {/* ═══ Pagination ═══ */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between flex-wrap gap-4 bg-background border border-border rounded-2xl shadow-sm px-5 py-4">
        <div className="flex items-center gap-2 text-sm">
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 font-bold text-xs">
            {toPersianDigits(total)}
          </span>
          <span className="text-muted-foreground font-medium">قرارداد</span>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}
            className="h-9 w-9 p-0 rounded-xl border-border hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-700 dark:hover:bg-emerald-950/30 dark:hover:text-emerald-400 dark:hover:border-emerald-700 disabled:opacity-40 transition-all duration-200">
            <ChevronRight className="w-4 h-4" />
          </Button>
          <div className="flex items-center gap-1.5 min-w-[100px] justify-center">
            <span className="text-sm font-bold text-foreground">{toPersianDigits(page)}</span>
            <span className="text-muted-foreground text-sm">/</span>
            <span className="text-sm font-bold text-foreground">{toPersianDigits(totalPages || 1)}</span>
          </div>
          <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}
            className="h-9 w-9 p-0 rounded-xl border-border hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-700 dark:hover:bg-emerald-950/30 dark:hover:text-emerald-400 dark:hover:border-emerald-700 disabled:opacity-40 transition-all duration-200">
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <div className="w-px h-6 bg-border mx-1" />
          <Select value={pageSize.toString()} onValueChange={v => { setPageSize(parseInt(v)); setPage(1); }}>
            <SelectTrigger className="h-9 rounded-xl border-border w-24 px-3 text-xs hover:bg-emerald-50 hover:border-emerald-300 dark:hover:bg-emerald-950/30 dark:hover:border-emerald-700 transition-all duration-200">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-background border-border rounded-xl">
              <SelectItem value="10" className="text-xs">۱۰</SelectItem>
              <SelectItem value="20" className="text-xs">۲۰</SelectItem>
              <SelectItem value="50" className="text-xs">۵۰</SelectItem>
              <SelectItem value="100" className="text-xs">۱۰۰</SelectItem>
              <SelectItem value="200" className="text-xs">۲۰۰</SelectItem>
              <SelectItem value="500" className="text-xs">۵۰۰</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </motion.div>

      {/* ═══ Contract Detail Dialog ═══ */}
      <Dialog open={selectedContract !== null && !editContract} onOpenChange={open => { if (!open) { setSelectedContract(null); setContractDetail(null); } }}>
        <DialogContent className="crm-dialog max-w-[95vw] md:max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="crm-text-primary text-xl font-bold">⟨ جزئیات قرارداد ⟩</DialogTitle>
          </DialogHeader>
          {contractDetail && (
            <div className="space-y-6">
              {/* Header row */}
              <div className="flex items-center gap-4 bg-crm-surface p-4 rounded-lg border border-crm-border">
                <h2 className="crm-text-primary text-xl font-bold">{contractDetail.code}</h2>
                <Badge className={getContractBadge(contractDetail.status)}>{CONTRACT_STATUS_MAP[contractDetail.status]}</Badge>
                <div className="flex gap-2 ms-auto">
                  {canExport(currentUser?.role) && <button onClick={printContractReceipt} className="px-3 py-1.5 rounded-md text-sm flex items-center gap-1 border border-blue-400/30 text-blue-600 hover:bg-blue-400/15 transition-all"><Receipt className="w-3 h-3" />رسید قرارداد</button>}
                  {canEdit(currentUser?.role) && <button onClick={() => { setEditContract(contractDetail); }} className="crm-btn-primary px-3 py-1.5 rounded-md text-sm flex items-center gap-1"><Pencil className="w-3 h-3" />ویرایش</button>}
                  {canDelete(currentUser?.role) && contractDetail.status === 'ARCHIVED' && <button onClick={() => setDeleteContract(contractDetail.id)} className="crm-btn-danger px-3 py-1.5 rounded-md text-sm flex items-center gap-1"><Trash2 className="w-3 h-3" />حذف</button>}
                </div>
              </div>

              {/* Info grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 bg-crm-surface p-5 rounded-lg border border-crm-border text-sm">
                <div className="p-3 rounded-md bg-crm-bg border border-crm-border crm-hover-glow">
                  <span className="text-crm-primary/80">ملک:</span> <b className="text-crm-success">{contractDetail.property?.title || '—'}</b>
                </div>
                <div className="p-3 rounded-md bg-crm-bg border border-crm-border crm-hover-glow">
                  <span className="text-crm-primary/80">مالک:</span> <b className="text-foreground">{contractDetail.landlord?.fullName}</b>
                </div>
                <div className="p-3 rounded-md bg-crm-bg border border-crm-border crm-hover-glow">
                  <span className="text-crm-primary/80">مستاجر:</span> <b className="text-foreground">{contractDetail.tenant?.fullName}</b>
                </div>
                <div className="p-3 rounded-md bg-crm-bg border border-crm-border crm-hover-glow">
                  <span className="text-crm-primary/80">مشاور:</span> <b className="text-foreground">{contractDetail.consultant?.name || '—'}</b>
                </div>
                <div className="p-3 rounded-md bg-crm-bg border border-crm-border crm-hover-glow">
                  <span className="text-crm-primary/80">رهن:</span> <b className="text-crm-success">{formatMoneyShort(contractDetail.mortgageAmount)}</b>
                </div>
                <div className="p-3 rounded-md bg-crm-bg border border-crm-border crm-hover-glow">
                  <span className="text-crm-primary/80">اجاره:</span> <b className="text-crm-success">{formatMoneyShort(contractDetail.rentAmount)}</b>
                </div>
                <div className="p-3 rounded-md bg-crm-bg border border-crm-border crm-hover-glow">
                  <span className="text-crm-primary/80">شروع:</span> <b className="text-foreground">{formatDate(contractDetail.startDate)}</b>
                </div>
                <div className="p-3 rounded-md bg-crm-bg border border-crm-border crm-hover-glow">
                  <span className="text-crm-primary/80">پایان:</span> <b className="text-foreground">{formatDate(contractDetail.endDate)}</b>
                </div>
                <div className="p-3 rounded-md bg-crm-bg border border-crm-border crm-hover-glow">
                  <span className="text-crm-primary/80">باقی‌مانده:</span> <b className={getRemainingColor(getRemainingDays(contractDetail.endDate))}>{formatRemainingTime(contractDetail.endDate)}</b>
                </div>
                <div className="p-3 rounded-md bg-crm-bg border border-crm-border crm-hover-glow">
                  <span className="text-crm-primary/80">مدت:</span> <b className="text-foreground">{toPersianDigits(contractDetail.durationMonths)} ماه</b>
                </div>
              </div>

              {/* Conditions */}
              {contractDetail.conditions && (
                <div className="crm-card crm-card-accent p-5">
                  <p className="crm-text-primary text-sm font-bold mb-2">⟨ شرایط ⟩</p>
                  <p className="text-sm text-muted-foreground leading-relaxed">{contractDetail.conditions}</p>
                </div>
              )}

              {/* Followup button */}
              {canCreate(currentUser?.role) && <Button
                size="sm"
                onClick={() => setShowFollowup(true)}
                className="crm-btn-primary"
              >
                <Plus className="w-4 h-4 ms-2" />پیگیری جدید
              </Button>}

              {/* Followups list */}
              {(contractDetail.followUps || []).length > 0 && (
                <div className="space-y-3">
                  <h3 className="crm-text-primary font-bold text-sm">⟨ پیگیری‌ها ⟩</h3>
                  {contractDetail.followUps?.map((fu: any) => (
                    <div
                      key={fu.id}
                      className="bg-crm-surface p-4 rounded-lg border border-crm-border flex items-center justify-between hover:border-crm-primary/30 transition-all"
                    >
                      <span className="text-muted-foreground">
                        <span className="text-crm-brand font-medium">{String(fu.type)}</span> — {fu.description || '—'}
                      </span>
                      <Badge className={fu.completed ? 'crm-badge-active' : 'crm-badge-warning'}>
                        {fu.completed ? 'انجام‌شده' : 'در انتظار'}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ═══ Followup Dialog ═══ */}
      <Dialog open={showFollowup} onOpenChange={setShowFollowup}>
        <DialogContent className="crm-dialog max-w-md">
          <DialogHeader>
            <DialogTitle className="crm-text-primary text-lg font-bold">⟨ پیگیری قرارداد ⟩</DialogTitle>
          </DialogHeader>
          {selectedContract && (
            <FollowupForm
              onClose={() => { setShowFollowup(false); fetchContractDetail(selectedContract); }}
              userId={currentUser?.id}
              contractId={selectedContract}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* ═══ Add Contract Dialog ═══ */}
      <Dialog open={activeDialog === 'add-contract'} onOpenChange={open => { if (!open) setActiveDialog(null); }}>
        <DialogContent className="crm-dialog max-w-[95vw] md:max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="crm-text-primary text-lg font-bold">⟨ قرارداد جدید ⟩</DialogTitle>
          </DialogHeader>
          <ContractForm onClose={() => { setActiveDialog(null); fetchData(); }} userId={currentUser?.id} />
        </DialogContent>
      </Dialog>

      {/* ═══ Edit Contract Dialog ═══ */}
      <Dialog open={editContract !== null} onOpenChange={open => { if (!open) setEditContract(null); }}>
        <DialogContent className="crm-dialog max-w-[95vw] md:max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="crm-text-primary text-lg font-bold">⟨ ویرایش قرارداد ⟩</DialogTitle>
          </DialogHeader>
          {editContract && <ContractForm onClose={() => { setEditContract(null); fetchData(); }} onSaved={() => { setEditContract(null); setSelectedContract(null); setContractDetail(null); fetchData(); }} userId={currentUser?.id} editData={editContract} />}
        </DialogContent>
      </Dialog>

      {/* ═══ Delete Contract Alert ═══ */}
      <AlertDialog open={deleteContract !== null} onOpenChange={open => { if (!open) setDeleteContract(null); }}>
        <AlertDialogContent className="crm-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle className="crm-text-primary">حذف قرارداد</AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground">آیا مطمئن هستید که این قرارداد حذف شود؟ این عمل برگشت‌ناپذیر است.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-crm-border bg-crm-surface text-muted-foreground">انصراف</AlertDialogCancel>
            <AlertDialogAction className="crm-btn-danger" onClick={async () => {
              try {
                await handleApiResponse(await apiDelete(`/api/contracts/${deleteContract}`));
                crmToast.success(crmMessages.deleted(crmMessages.entities.contract));
                setDeleteContract(null);
                setSelectedContract(null);
                setContractDetail(null);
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

// ═══════════════════════════════════════════════════════════════════
// CRM HELPER FUNCTIONS
// ═══════════════════════════════════════════════════════════════════


