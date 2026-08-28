'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { StaggerContainer, StaggerItem, ScrollReveal } from './animations-stagger';
import React, { useState, useEffect, useCallback } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { crmToast, crmMessages } from '@/lib/crm-toast';
import { apiGet, handleApiResponse } from '@/lib/api-client';
import { useCRMStore } from '@/lib/store';
import { formatMoneyShort, formatDate, formatRemainingTime, getRemainingDays, formatPhone, CONTRACT_STATUS_MAP, toPersianDigits, RENEWAL_RESULT_MAP_CLIENT, getContractBadge, getRemainingColor, canCreate, canExport, isViewerOnly, PAYMENT_METHOD_MAP } from '@/lib/utils-crm';
import { PropertyDetail } from './property-detail';
import { CustomerProfile } from './customer-profile';
import { AlertTriangle, Clock, Calendar, CalendarClock, ChevronLeft, ChevronRight, Flame, Printer, Download, Plus, Pencil, LayoutGrid, List, Search, Receipt } from 'lucide-react';
import { useIsMobile } from '@/hooks/use-mobile';
import { FollowupForm } from './forms/followup-form';
import type { RentalContract } from '@/types/crm-core';

// Time filter options per spec §21
const TIME_FILTER_OPTIONS: Record<string, string> = {
  all: 'همه',
  lt1m: 'کمتر از یک ماه',
  m1to2: 'یک تا دو ماه',
  m2to3: 'دو تا سه ماه',
  m3to6: 'سه تا شش ماه',
  expired: 'منقضی‌شده',
  custom: 'بازه سفارشی',
};

export function ContractDeadlines() {
  const [data, setData] = useState<RentalContract[]>([]);
  const [allContracts, setAllContracts] = useState<RentalContract[]>([]);
  const [loading, setLoading] = useState(true);
  const [timeFilter, setTimeFilter] = useState('lt1m');
  const [customMinMonths, setCustomMinMonths] = useState('');
  const [customMaxMonths, setCustomMaxMonths] = useState('');
  const [selectedContract, setSelectedContract] = useState<string | null>(null);
  const [selectedCustomer, setSelectedCustomer] = useState<string | null>(null);
  const [selectedProperty, setSelectedProperty] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [showFollowupForm, setShowFollowupForm] = useState<string | null>(null);
  const [showRenewDialog, setShowRenewDialog] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [searchBy, setSearchBy] = useState<'code' | 'landlord' | 'tenant'>('code');
  const { setActiveTab, setBreadcrumb, currentUser } = useCRMStore();
  const isMobile = useIsMobile();
  const [viewMode, setViewMode] = useState<'table' | 'card'>(isMobile ? 'card' : 'table');

  // ─── Print Deadlines Table ───
  const handlePrint = () => {
    const tabLabel = 'سررسید قراردادها';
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

  // ── Print single deadline receipt ──
  const printDeadlineReceipt = (c: any) => {
    const receiptWindow = window.open('', '_blank', 'width=900,height=700');
    if (!receiptWindow) { crmToast.error('پنجره چاپ باز نشد'); return; }
    const completedFollowup = (c.followUps as any[])?.find((f: any) => f.completed);
    const nextFollowup = (c.followUps as any[])?.find((f: any) => !f.completed);
    const renewalResult = completedFollowup?.callResult || '—';
    const renewalLabel = RENEWAL_RESULT_MAP_CLIENT?.[renewalResult] || renewalResult;
    const remainingDays = getRemainingDays(c.endDate);
    receiptWindow.document.write(`<!DOCTYPE html>
<html dir="rtl" lang="fa">
<head>
<meta charset="utf-8">
<title>رسید سررسید قرارداد ${c.code}</title>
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
  <h1>رسید سررسید قرارداد</h1>
  <div class="subtitle">سیستم مدیریت املاک</div>
  <div class="date">تاریخ چاپ: ${formatDate(new Date())}</div>
</div>
<table>
  <tr><th>کد قرارداد</th><td>${c.code || '—'}</td></tr>
  <tr><th>کد ملک</th><td>${(c.property)?.code || '—'}</td></tr>
  <tr><th>موجر</th><td>${(c.landlord)?.fullName || '—'}</td></tr>
  <tr><th>مستأجر</th><td>${(c.tenant)?.fullName || '—'}</td></tr>
  <tr><th>تلفن موجر</th><td>${formatPhone((c.landlord)?.phonePrimary) || '—'}</td></tr>
  <tr><th>تلفن مستأجر</th><td>${formatPhone((c.tenant)?.phonePrimary) || '—'}</td></tr>
  <tr><th>تاریخ شروع</th><td>${formatDate((c.startDate as string | Date | null)) || '—'}</td></tr>
  <tr><th>تاریخ پایان</th><td>${formatDate((c.endDate as string | Date | null)) || '—'}</td></tr>
  <tr><th>باقی‌مانده</th><td><span class="badge" style="background:${remainingDays < 0 ? '#fee2e2;color:#991b1b' : remainingDays <= 30 ? '#fef3c7;color:#92400e' : '#dcfce7;color:#166534'}">${formatRemainingTime((c.endDate as string | Date | null))}</span></td></tr>
  <tr><th>وضعیت</th><td>${CONTRACT_STATUS_MAP[(c.status as string)] || c.status || '—'}</td></tr>
  <tr><th>نتیجه تمدید</th><td>${renewalLabel}</td></tr>
  ${nextFollowup ? `<tr><th>پیگیری بعدی</th><td>${formatDate(nextFollowup.dueDate)}</td></tr>` : ''}
</table>
<div class="footer">این رسید به صورت خودکار تولید شده و فاقد امضای دیجیتال است.</div>
<script>setTimeout(()=>{window.print();},500);</script>
</body></html>`);
    receiptWindow.document.close();
  };

  const fetchDeadlines = useCallback(async () => {
    setLoading(true);
    try {
      const d = await handleApiResponse(await apiGet('/api/contracts/deadlines?months=12'));
      const contracts = d.contracts || d.data || d || [];
      setAllContracts((contracts as RentalContract[]));
    } catch { crmToast.error(crmMessages.fetchFailed); } finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchDeadlines(); }, [fetchDeadlines]);

  // Apply time-based filters + search
  const filteredContracts = allContracts.filter(c => {
    // Time filter
    const remainingDays = getRemainingDays(c.endDate);
    const remainingMonths = remainingDays / 30;
    let timeMatch = true;
    switch (timeFilter) {
      case 'lt1m': timeMatch = remainingDays >= 0 && remainingMonths < 1; break;
      case 'm1to2': timeMatch = remainingMonths >= 1 && remainingMonths < 2; break;
      case 'm2to3': timeMatch = remainingMonths >= 2 && remainingMonths < 3; break;
      case 'm3to6': timeMatch = remainingMonths >= 3 && remainingMonths < 6; break;
      case 'expired': timeMatch = remainingDays < 0; break;
      case 'custom':
        const minM = customMinMonths ? parseFloat(customMinMonths) : 0;
        const maxM = customMaxMonths ? parseFloat(customMaxMonths) : 999;
        timeMatch = remainingMonths >= minM && remainingMonths < maxM; break;
      case 'all': timeMatch = true; break;
    }

    // Search filter
    let searchMatch = true;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      if (searchBy === 'code') {
        searchMatch = (c.code || '').toLowerCase().includes(q);
      } else if (searchBy === 'landlord') {
        searchMatch = (c.landlord?.fullName || '').toLowerCase().includes(q) || (c.landlord?.firstName || '').toLowerCase().includes(q) || (c.landlord?.lastName || '').toLowerCase().includes(q);
      } else if (searchBy === 'tenant') {
        searchMatch = (c.tenant?.fullName || '').toLowerCase().includes(q) || (c.tenant?.firstName || '').toLowerCase().includes(q) || (c.tenant?.lastName || '').toLowerCase().includes(q);
      }
    }

    return timeMatch && searchMatch;
  });

  // Summary counts
  const critical = allContracts.filter(c => getRemainingDays(c.endDate) < 30 && getRemainingDays(c.endDate) >= 0).length;
  const oneToTwo = allContracts.filter(c => { const m = getRemainingDays(c.endDate) / 30; return m >= 1 && m < 2; }).length;
  const twoToThree = allContracts.filter(c => { const m = getRemainingDays(c.endDate) / 30; return m >= 2 && m < 3; }).length;
  const threeToSix = allContracts.filter(c => { const m = getRemainingDays(c.endDate) / 30; return m >= 3 && m < 6; }).length;
  const expiredCount = allContracts.filter(c => getRemainingDays(c.endDate) < 0).length;

  const summary = [
    { label: 'بحرانی (< ۱ ماه)', count: critical, crmClass: 'text-crm-danger bg-crm-danger/15 border-crm-danger/30', icon: Flame, filterKey: 'lt1m' },
    { label: '۱-۲ ماه', count: oneToTwo, crmClass: 'text-crm-warning bg-crm-warning/15 border-crm-warning/30', icon: Clock, filterKey: 'm1to2' },
    { label: '۲-۳ ماه', count: twoToThree, crmClass: 'text-crm-warning bg-crm-warning/15 border-crm-warning/30', icon: Calendar, filterKey: 'm2to3' },
    { label: '۳-۶ ماه', count: threeToSix, crmClass: 'text-crm-success bg-crm-success/15 border-crm-success/30', icon: Calendar, filterKey: 'm3to6' },
    { label: 'منقضی', count: expiredCount, crmClass: 'text-crm-danger bg-crm-danger/15 border-crm-danger/30', icon: AlertTriangle, filterKey: 'expired' },
  ];

  const totalFiltered = filteredContracts.length;
  const totalPages = Math.ceil(totalFiltered / pageSize);
  const paginatedData = filteredContracts.slice((page - 1) * pageSize, page * pageSize);

  if (loading) return <div className="space-y-3" dir="rtl"><div className="crm-skeleton h-20" /><div className="crm-skeleton h-40" /></div>;

  return (
    <motion.div initial={{ opacity: 0, x: -24, scale: 0.98, filter: 'blur(6px)' }} animate={{ opacity: 1, x: 0, scale: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, x: 24, scale: 0.98, filter: 'blur(3px)' }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}>
    <div className="space-y-6" dir="rtl">
      {/* Page Header */}
      <div className="crm-page-header">
        <div className="crm-page-header-icon">
          <CalendarClock className="w-5 h-5" />
        </div>
        <h1 className="crm-page-header-title">سررسید قراردادها</h1>
        <div className="crm-page-header-separator flex-1" />
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={() => setViewMode(viewMode === 'table' ? 'card' : 'table')} className="hover:bg-crm-primary/5 rounded-lg" title={viewMode === 'table' ? 'نمایش کارد' : 'نمایش جدول'}>
            {viewMode === 'table' ? <LayoutGrid className="w-4 h-4" /> : <List className="w-4 h-4" />}
          </Button>
          {canExport(currentUser?.role) && <Button variant="outline" size="sm" onClick={handlePrint} className="hidden sm:flex border-crm-border bg-crm-surface text-muted-foreground hover:text-crm-primary hover:border-crm-primary/30 hover:bg-crm-primary/5 px-4 py-2.5 transition-all duration-300">
            <Printer className="w-4 h-4 ms-2" />چاپ
          </Button>}
          {canExport(currentUser?.role) && <Button variant="outline" size="sm" onClick={() => { const moduleName = 'contracts'; apiGet(`/api/excel?module=${moduleName}&subModule=deadlines&pageSize=100`).then(r => { if (!r.ok) { crmToast.error(crmMessages.exportFailed); return null; } return r.blob(); }).then(blob => { if (!blob) return; const url = window.URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `contract-deadlines-export.xlsx`; a.click(); window.URL.revokeObjectURL(url); }); }} className="hidden sm:flex border-crm-border bg-crm-surface text-muted-foreground hover:text-crm-success hover:border-crm-success/30 hover:bg-crm-success/5 px-4 py-2.5 transition-all duration-300">
            <Download className="w-4 h-4 ms-2" />خروجی
          </Button>}
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {summary.map(s => (
          <div
            key={s.label}
            className={`crm-card crm-card-accent cursor-pointer hover:shadow-[0_4px_12px_rgba(59,130,246,0.1)] transition-all p-4 border ${s.crmClass}`}
            onClick={() => { setTimeFilter(s.filterKey); setPage(1); }}
          >
            <div className="flex items-center gap-3">
              <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${s.crmClass}`}>
                <s.icon className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{s.label}</p>
                <p className="text-lg font-bold crm-text-primary">{toPersianDigits(s.count)}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Search bar */}
      <div className="crm-toolbar flex-wrap gap-3">
        <div className="flex-1 max-w-sm relative">
          <Search className="w-4 h-4 absolute right-4 top-1/2 -translate-y-1/2 text-crm-primary/70" />
          <Input
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            placeholder={searchBy === 'code' ? 'جستجو با کد قرارداد...' : searchBy === 'landlord' ? 'جستجو با نام موجر...' : 'جستجو با نام مستأجر...'}
            className="crm-input pr-12"
          />
        </div>
        <Select value={searchBy} onValueChange={v => { setSearchBy(v as any); setPage(1); }}>
          <SelectTrigger className="crm-input w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-crm-surface border-crm-border">
            <SelectItem value="code" className="text-muted-foreground hover:bg-crm-primary/10">کد قرارداد</SelectItem>
            <SelectItem value="landlord" className="text-muted-foreground hover:bg-crm-primary/10">نام موجر</SelectItem>
            <SelectItem value="tenant" className="text-muted-foreground hover:bg-crm-primary/10">نام مستأجر</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Time filter buttons */}
      <div className="flex flex-wrap gap-2 bg-crm-surface p-2 rounded-lg border border-crm-border">
        {Object.entries(TIME_FILTER_OPTIONS).map(([key, label]) => (
          <button
            key={key}
            onClick={() => { setTimeFilter(key); setPage(1); }}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${ timeFilter === key ? 'bg-crm-primary/15 text-crm-primary border border-crm-primary/30 shadow-[0_2px_8px_rgba(59,130,246,0.12)]' : 'text-muted-foreground hover:text-crm-primary hover:bg-crm-primary/5 border border-transparent' }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Custom range inputs */}
      {timeFilter === 'custom' && (
        <div className="flex items-center gap-4 p-4 crm-card crm-card-accent border border-crm-border bg-crm-surface">
          <Label className="text-sm text-muted-foreground">حداقل ماه باقی‌مانده:</Label>
          <Input
            type="number"
            value={customMinMonths}
            onChange={e => { setCustomMinMonths(e.target.value); setPage(1); }}
            className="crm-input w-24"
            placeholder="0"
          />
          <Label className="text-sm text-muted-foreground">حداکثر ماه باقی‌مانده:</Label>
          <Input
            type="number"
            value={customMaxMonths}
            onChange={e => { setCustomMaxMonths(e.target.value); setPage(1); }}
            className="crm-input w-24"
            placeholder="12"
          />
        </div>
      )}

      {/* Data display */}
      {viewMode === 'card' ? (
        /* ── CARD VIEW ── */
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4, ease: 'easeOut' }} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" id="printable-content">
          {paginatedData.map((c, index) => {
            const completedFollowup = c.followUps?.find((f: any) => f.completed);
            const nextFollowup = c.followUps?.find((f: any) => !f.completed);
            const renewalResult = completedFollowup?.callResult || '—';
            const renewalLabel = RENEWAL_RESULT_MAP_CLIENT?.[renewalResult] || renewalResult;
            const remainingDays = getRemainingDays(c.endDate);

            return (
              <motion.div
                key={c.id}
                className="crm-mobile-card cursor-pointer"
                onClick={() => setSelectedContract(c.id)}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.04, duration: 0.3 }}
              >
                {/* Header */}
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-crm-primary/20 to-crm-accent/10 flex items-center justify-center text-xs font-bold text-crm-primary shrink-0">
                    {c.code?.charAt(0) || '?'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="crm-mobile-card-title truncate">{c.code}</p>
                    <p className="text-xs text-muted-foreground">{c.property?.code || c.property?.title}</p>
                  </div>
                  <span className={getRemainingColor(remainingDays) + ' text-xs font-bold'}>
                    {formatRemainingTime(c.endDate)}
                  </span>
                </div>
                {/* Detail rows */}
                <div className="crm-mobile-card-row">
                  <span className="crm-mobile-card-label">موجر:</span>
                  <span className="crm-mobile-card-value text-crm-success cursor-pointer hover:underline" onClick={e => { e.stopPropagation(); setSelectedCustomer(c.landlordId); }}>{c.landlord?.fullName || '—'}</span>
                </div>
                <div className="crm-mobile-card-row">
                  <span className="crm-mobile-card-label">مستأجر:</span>
                  <span className="crm-mobile-card-value text-crm-success cursor-pointer hover:underline" onClick={e => { e.stopPropagation(); setSelectedCustomer(c.tenantId); }}>{c.tenant?.fullName || '—'}</span>
                </div>
                <div className="crm-mobile-card-row">
                  <span className="crm-mobile-card-label">تلفن موجر:</span>
                  <span className="crm-mobile-card-value" dir="ltr">{formatPhone(c.landlord?.phonePrimary)}</span>
                </div>
                <div className="crm-mobile-card-row">
                  <span className="crm-mobile-card-label">تلفن مستأجر:</span>
                  <span className="crm-mobile-card-value" dir="ltr">{formatPhone(c.tenant?.phonePrimary)}</span>
                </div>
                <div className="crm-mobile-card-row">
                  <span className="crm-mobile-card-label">دوره:</span>
                  <span className="crm-mobile-card-value text-xs">{formatDate(c.startDate)} — {formatDate(c.endDate)}</span>
                </div>
                <div className="crm-mobile-card-row">
                  <span className="crm-mobile-card-label">تماس:</span>
                  <span className="crm-mobile-card-value">
                    {completedFollowup?.wasAnswered
                      ? <span className="crm-badge-active text-xs shrink-0 leading-4">پاسخ داده</span>
                      : completedFollowup
                        ? <span className="crm-badge-warning text-xs shrink-0 leading-4">پاسخ نداد</span>
                        : <span className="crm-badge-expired text-xs shrink-0 leading-4">پیگیری نشده</span>
                    }
                  </span>
                </div>
                {renewalLabel !== '—' && (
                  <div className="crm-mobile-card-row">
                    <span className="crm-mobile-card-label">تمدید:</span>
                    <span className="crm-mobile-card-value"><span className="crm-badge-negotiating text-xs shrink-0 leading-4">{renewalLabel}</span></span>
                  </div>
                )}
                {nextFollowup && (
                  <div className="crm-mobile-card-row">
                    <span className="crm-mobile-card-label">پیگیری:</span>
                    <span className="crm-mobile-card-value">{formatDate(nextFollowup.dueDate)}</span>
                  </div>
                )}
                {/* Actions */}
                <div className="crm-mobile-card-actions">
                  {canCreate(currentUser?.role) && <button onClick={e => { e.stopPropagation(); setShowFollowupForm(c.id); }} className="px-2 py-1.5 rounded-md border border-crm-primary/30 text-crm-primary hover:bg-crm-primary/15 transition-all text-xs flex items-center gap-1"><Plus className="w-3 h-3" />پیگیری</button>}
                  {canCreate(currentUser?.role) && <button onClick={e => { e.stopPropagation(); setShowRenewDialog(c.id); }} className="px-2 py-1.5 rounded-md border border-crm-success/30 text-crm-success hover:bg-crm-success/15 transition-all text-xs flex items-center gap-1"><Pencil className="w-3 h-3" />تمدید</button>}
                </div>
              </motion.div>
            );
          })}
        </motion.div>
      ) : (
        /* ── TABLE VIEW ── */
        <div className="crm-card crm-card-accent overflow-x-auto p-0 deadlines-print-area" id="printable-content">
          <table className="crm-table w-full text-sm min-w-[1200px]">
            <thead>
              <tr className="border-b border-crm-border">
                <th className="p-4 text-right text-crm-primary font-medium">کد قرارداد</th>
                <th className="p-4 text-right text-crm-primary font-medium">کد ملک</th>
                <th className="p-4 text-right text-crm-primary font-medium">موجر</th>
                <th className="p-4 text-right text-crm-primary font-medium">مستأجر</th>
                <th className="p-4 text-right text-crm-primary font-medium">تلفن موجر</th>
                <th className="p-4 text-right text-crm-primary font-medium">تلفن مستأجر</th>
                <th className="p-4 text-right text-crm-primary font-medium">شروع</th>
                <th className="p-4 text-right text-crm-primary font-medium">پایان</th>
                <th className="p-4 text-right text-crm-primary font-medium">باقی‌مانده</th>
                <th className="p-4 text-right text-crm-primary font-medium">وضعیت تماس</th>
                <th className="p-4 text-right text-crm-primary font-medium">نتیجه تمدید</th>
                <th className="p-4 text-right text-crm-primary font-medium">پیگیری بعدی</th>
                <th className="p-4 text-right text-crm-primary font-medium">عملیات</th>
              </tr>
            </thead>
            <tbody>
              {paginatedData.map(c => {
                const completedFollowup = c.followUps?.find((f: any) => f.completed);
                const nextFollowup = c.followUps?.find((f: any) => !f.completed);
                const renewalResult = completedFollowup?.callResult || '—';
                const renewalLabel = RENEWAL_RESULT_MAP_CLIENT?.[renewalResult] || renewalResult;
                const remainingDays = getRemainingDays(c.endDate);

                return (
                  <tr key={c.id} className="border-b border-crm-border hover:bg-crm-primary/5 cursor-pointer transition-colors" onClick={() => setSelectedContract(c.id)}>
                    <td className="p-4 font-medium text-crm-primary whitespace-nowrap" dir="ltr">{c.code}</td>
                    <td className="p-4 text-muted-foreground">{c.property?.code || c.property?.title}</td>
                    <td className="p-4"><span className="cursor-pointer text-crm-success hover:underline" onClick={e => { e.stopPropagation(); setSelectedCustomer(c.landlordId); }}>{c.landlord?.fullName}</span></td>
                    <td className="p-4"><span className="cursor-pointer text-crm-success hover:underline" onClick={e => { e.stopPropagation(); setSelectedCustomer(c.tenantId); }}>{c.tenant?.fullName}</span></td>
                    <td className="p-4 text-muted-foreground whitespace-nowrap" dir="ltr">{formatPhone(c.landlord?.phonePrimary)}</td>
                    <td className="p-4 text-muted-foreground whitespace-nowrap" dir="ltr">{formatPhone(c.tenant?.phonePrimary)}</td>
                    <td className="p-4 text-muted-foreground">{formatDate(c.startDate)}</td>
                    <td className="p-4 text-muted-foreground">{formatDate(c.endDate)}</td>
                    <td className="p-4"><span className={getRemainingColor(remainingDays)}>{formatRemainingTime(c.endDate)}</span></td>
                    <td className="p-4">{completedFollowup?.wasAnswered ? <span className="crm-badge-active text-xs shrink-0 leading-4">پاسخ داده</span> : completedFollowup ? <span className="crm-badge-warning text-xs shrink-0 leading-4">پاسخ نداد</span> : <span className="crm-badge-expired text-xs shrink-0 leading-4">پیگیری نشده</span>}</td>
                    <td className="p-4">{renewalLabel !== '—' ? <span className="crm-badge-negotiating text-xs shrink-0 leading-4">{renewalLabel}</span> : <span className="text-muted-foreground/75">—</span>}</td>
                    <td className="p-4 text-muted-foreground">{nextFollowup ? formatDate(nextFollowup.dueDate) : '—'}</td>
                    <td className="p-4"><div className="flex gap-1">{canCreate(currentUser?.role) && <button onClick={e => { e.stopPropagation(); setShowFollowupForm(c.id); }} className="px-2 py-1.5 rounded-md border border-crm-primary/30 text-crm-primary hover:bg-crm-primary/15 transition-all text-xs flex items-center gap-1"><Plus className="w-3 h-3" />پیگیری</button>}{canCreate(currentUser?.role) && <button onClick={e => { e.stopPropagation(); setShowRenewDialog(c.id); }} className="px-2 py-1.5 rounded-md border border-crm-success/30 text-crm-success hover:bg-crm-success/15 transition-all text-xs flex items-center gap-1"><Pencil className="w-3 h-3" />تمدید</button>}</div></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {paginatedData.length === 0 && (
        <div className="crm-empty-state">
          <div className="crm-empty-state-icon"><Calendar className="w-5 h-5" /></div>
          <p className="crm-empty-state-title">قرارداد نزدیک سررسید یافت نشد</p>
          <p className="crm-empty-state-description">همه قراردادها زمان کافی دارند</p>
        </div>
      )}

      {/* Pagination */}
      <div className="crm-pagination">
        <div className="text-sm text-crm-primary font-bold">
          {toPersianDigits(totalFiltered)} قرارداد
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}
            className="crm-pagination-item">
            <ChevronRight className="w-4 h-4" />
          </Button>
          <span className="text-sm text-crm-primary font-bold min-w-[80px] text-center">
            {toPersianDigits(page)} / {toPersianDigits(totalPages || 1)}
          </span>
          <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}
            className="crm-pagination-item">
            <ChevronLeft className="w-4 h-4" />
          </Button>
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
      </div>

      {/* Dialogs */}
      <Dialog open={selectedContract !== null} onOpenChange={open => { if (!open) setSelectedContract(null); }}>
        <DialogContent aria-describedby={undefined} className="crm-dialog max-w-[95vw] md:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="crm-text-primary text-lg flex items-center gap-3">
              جزئیات قرارداد
              {selectedContract && (() => { const contract = allContracts.find(c => c.id === selectedContract); return contract && canExport(currentUser?.role) ? <Button variant="outline" size="sm" onClick={() => printDeadlineReceipt(contract)} className="text-xs px-3 py-1 border-blue-400/30 text-blue-600 hover:bg-blue-400/10"><Printer className="w-3 h-3 ms-1" />رسید</Button> : null; })()}
            </DialogTitle>
          </DialogHeader>
          {selectedContract && (() => {
            const contract = allContracts.find(c => c.id === selectedContract);
            if (!contract) return <div className="text-sm text-muted-foreground">کد: {selectedContract}</div>;
            return (
              <div className="space-y-5">
                <div className="flex items-center gap-3">
                  <h2 className="text-lg font-bold crm-text-primary">{contract.code}</h2>
                  <span className="crm-badge-active text-xs shrink-0 leading-4">{CONTRACT_STATUS_MAP[contract.status]}</span>
                </div>
                <div className="grid grid-cols-2 gap-4 text-sm bg-crm-surface p-4 rounded-lg border border-crm-border">
                  <div className="text-muted-foreground">ملک: <span className="text-crm-success font-medium">{contract.property?.code} — {contract.property?.title}</span></div>
                  <div className="text-muted-foreground">موجر: <span className="text-crm-success font-medium">{contract.landlord?.fullName}</span></div>
                  <div className="text-muted-foreground">مستأجر: <span className="text-crm-success font-medium">{contract.tenant?.fullName}</span></div>
                  <div className="text-muted-foreground">باقی‌مانده: <span className={`font-medium ${getRemainingColor(getRemainingDays(contract.endDate))}`}>{formatRemainingTime(contract.endDate)}</span></div>
                  <div className="text-muted-foreground">شروع: <span className="text-foreground font-medium">{formatDate(contract.startDate)}</span></div>
                  <div className="text-muted-foreground">پایان: <span className="text-foreground font-medium">{formatDate(contract.endDate)}</span></div>
                </div>
                <button
                  onClick={() => { setActiveTab('contracts'); setBreadcrumb(['قراردادهای اجاره']); setSelectedContract(null); }}
                  className="crm-btn-primary text-sm px-4 py-2"
                >
                  مشاهده در قراردادها
                </button>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      <Dialog open={selectedCustomer !== null} onOpenChange={open => { if (!open) setSelectedCustomer(null); }}>
        <DialogContent aria-describedby={undefined} className="crm-dialog max-w-[95vw] md:max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="crm-text-primary text-lg">پروفایل مشتری</DialogTitle>
          </DialogHeader>
          {selectedCustomer && <CustomerProfile customerId={selectedCustomer} onClose={() => setSelectedCustomer(null)} />}
        </DialogContent>
      </Dialog>

      <Dialog open={selectedProperty !== null} onOpenChange={open => { if (!open) setSelectedProperty(null); }}>
        <DialogContent aria-describedby={undefined} className="crm-dialog max-w-[95vw] md:max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="crm-text-primary text-lg">جزئیات ملک</DialogTitle>
          </DialogHeader>
          {selectedProperty && <PropertyDetail propertyId={selectedProperty} onClose={() => setSelectedProperty(null)} onDeleted={() => { setSelectedProperty(null); fetchDeadlines(); }} />}
        </DialogContent>
      </Dialog>

      {/* Followup dialog for contract deadlines */}
      <Dialog open={showFollowupForm !== null} onOpenChange={open => { if (!open) setShowFollowupForm(null); }}>
        <DialogContent aria-describedby={undefined} className="crm-dialog max-w-md">
          <DialogHeader>
            <DialogTitle className="crm-text-primary text-lg font-bold">پیگیری قرارداد</DialogTitle>
          </DialogHeader>
          {showFollowupForm && <FollowupForm onClose={() => { setShowFollowupForm(null); fetchDeadlines(); }} userId={currentUser?.id} contractId={showFollowupForm} />}
        </DialogContent>
      </Dialog>

      {/* Renew contract dialog */}
      <Dialog open={showRenewDialog !== null} onOpenChange={open => { if (!open) setShowRenewDialog(null); }}>
        <DialogContent aria-describedby={undefined} className="crm-dialog max-w-md">
          <DialogHeader>
            <DialogTitle className="crm-text-primary text-lg font-bold">تمدید قرارداد</DialogTitle>
          </DialogHeader>
          {showRenewDialog && (() => {
            const contract = allContracts.find(c => c.id === showRenewDialog);
            if (!contract) return null;
            return <FollowupForm onClose={() => { setShowRenewDialog(null); fetchDeadlines(); }} userId={currentUser?.id} contractId={contract.id} customerId={contract.landlordId} editData={{ type: 'CONTRACT_RENEWAL', dueDate: contract.endDate, description: 'تمدید قرارداد' }} />;
          })()}
        </DialogContent>
      </Dialog>
    </div>
  </motion.div>
  );
}


