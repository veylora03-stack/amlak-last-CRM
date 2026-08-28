'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { StaggerContainer, StaggerItem, ScrollReveal } from './animations-stagger';
import React, { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { crmToast, crmMessages } from '@/lib/crm-toast';
import { apiGet, apiPut, apiDelete, handleApiResponse } from '@/lib/api-client';
import { useCRMStore } from '@/lib/store';
import { FollowupForm } from './forms/followup-form';
import { formatPhone, formatDate, toPersianDigits, canCreate, canEdit, canDelete, canExport, isViewerOnly } from '@/lib/utils-crm';
import { Plus, Check, Loader2, Clock, AlertCircle, Phone, Printer, Download, Pencil, Trash2, ChevronLeft, ChevronRight, Search, CalendarCheck, X } from 'lucide-react';
import { useIsMobile } from '@/hooks/use-mobile';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import type { FollowUp } from '@/types/crm-core';

export function Followups() {
  const [followups, setFollowups] = useState<FollowUp[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [tab, setTab] = useState('today');
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [editFollowup, setEditFollowup] = useState<FollowUp | null>(null);
  const [deleteFollowup, setDeleteFollowup] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const { currentUser } = useCRMStore();
  const isMobile = useIsMobile();

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (tab === 'today') params.set('due', 'today');
      else if (tab === 'overdue') params.set('due', 'overdue');
      else if (tab === 'upcoming') params.set('due', 'upcoming');
      else if (tab === 'completed') params.set('completed', 'true');
      if (search.trim()) params.set('search', search.trim());
      params.set('page', page.toString());
      params.set('pageSize', pageSize.toString());
      const data = await handleApiResponse(await apiGet(`/api/followups?${params.toString()}`));
      setFollowups((data.data || [] as FollowUp[]));
      setTotal((data.total || 0 as number));
    } catch(e) { console.error(e); crmToast.error(crmMessages.fetchFailed); } finally { setLoading(false); }
  }, [tab, page, pageSize, search]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const markComplete = async (id: string) => {
    try {
      await handleApiResponse(await apiPut(`/api/followups/${id}`, { completed: true, completedAt: new Date().toISOString(), userId: currentUser?.id }));
      crmToast.success(crmMessages.followUpDone);
      fetchData();
    } catch(e) { console.error(e); crmToast.error(crmMessages.serverError); }
  };

  // ─── Print Followups ───
  const handlePrint = () => {
    const tabLabel = 'پیگیری‌ها';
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

  // ── Print single followup receipt ──
  const printFollowupReceipt = (fu: any) => {
    const receiptWindow = window.open('', '_blank', 'width=900,height=700');
    if (!receiptWindow) { crmToast.error('پنجره چاپ باز نشد'); return; }
    receiptWindow.document.write(`<!DOCTYPE html>
<html dir="rtl" lang="fa">
<head>
<meta charset="utf-8">
<title>رسید پیگیری</title>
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
  <h1>رسید پیگیری</h1>
  <div class="subtitle">سیستم مدیریت املاک</div>
  <div class="date">تاریخ چاپ: ${formatDate(new Date())}</div>
</div>
<table>
  <tr><th>نوع پیگیری</th><td>${fu.type || '—'}</td></tr>
  <tr><th>مشتری</th><td>${(fu.customer)?.fullName || '—'}</td></tr>
  ${fu.contract ? `<tr><th>قرارداد</th><td>${fu.contract.code || '—'}</td></tr>` : ''}
  <tr><th>تاریخ سررسید</th><td>${formatDate((fu.dueDate as string | Date | null)) || '—'}</td></tr>
  <tr><th>وضعیت</th><td><span class="badge" style="background:${fu.completed ? '#dcfce7;color:#166534' : '#fef3c7;color:#92400e'}">${fu.completed ? 'انجام شده' : 'در انتظار'}</span></td></tr>
  ${fu.contactedPerson ? `<tr><th>شخص تماس</th><td>${fu.contactedPerson}</td></tr>` : ''}
  ${fu.callResult ? `<tr><th>نتیجه تماس</th><td>${fu.callResult}</td></tr>` : ''}
  ${fu.callSummary ? `<tr><th>خلاصه تماس</th><td>${fu.callSummary}</td></tr>` : ''}
  <tr><th>توضیحات</th><td>${fu.description || '—'}</td></tr>
  ${fu.user ? `<tr><th>کاربر</th><td>${fu.user.name}</td></tr>` : ''}
</table>
<div class="footer">این رسید به صورت خودکار تولید شده و فاقد امضای دیجیتال است.</div>
<script>setTimeout(()=>{window.print();},500);</script>
</body></html>`);
    receiptWindow.document.close();
  };

  const tabLabels: Record<string, string> = {
    today: 'امروز',
    overdue: 'سررسید گذشته',
    upcoming: 'آینده',
    completed: 'انجام شده',
    all: 'همه'
  };

  const handleFollowupAdded = () => {
    setShowAddDialog(false);
    fetchData();
  };

  // Calculate remaining time display with CRM color tokens
  const getDueTimeDisplay = (dueDate: string, completed: boolean) => {
    if (completed) return null;
    const now = new Date();
    const due = new Date(dueDate);
    const diffMs = due.getTime() - now.getTime();
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays < 0) return { text: `${toPersianDigits(Math.abs(diffDays))} روز گذشته`, color: 'text-crm-danger', badge: 'crm-badge-urgent' };
    if (diffDays === 0) return { text: 'امروز', color: 'text-crm-warning', badge: 'crm-badge-warning' };
    if (diffDays <= 3) return { text: `${toPersianDigits(diffDays)} روز مانده`, color: 'text-crm-warning', badge: 'crm-badge-warning' };
    return { text: `${toPersianDigits(diffDays)} روز مانده`, color: 'text-crm-primary', badge: 'crm-badge-active' };
  };

  return (
    <motion.div initial={{ opacity: 0, x: -24, scale: 0.98, filter: 'blur(6px)' }} animate={{ opacity: 1, x: 0, scale: 1, filter: 'blur(0px)' }} transition={{ duration: 0.5 }} exit={{ opacity: 0, x: 24, scale: 0.98, filter: 'blur(3px)' }}>
    <div className="space-y-6" dir="rtl">
      {/* Page Header */}
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-crm-primary/20 via-crm-primary/10 to-crm-primary/5 flex items-center justify-center shadow-[0_2px_12px_rgba(59,130,246,0.15)] border border-crm-primary/20">
            <Phone className="w-5 h-5 text-crm-primary" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-crm-primary tracking-tight">پیگیری‌ها</h1>
            <p className="text-xs text-muted-foreground/70 mt-0.5">مدیریت و پیگیری تماس‌ها</p>
          </div>
        </div>
        <div className="flex-1" />
        <div className="flex items-center gap-2 flex-wrap">
          {canCreate(currentUser?.role) && (
            <button onClick={() => setShowAddDialog(true)} className="crm-btn-primary text-sm px-5 py-2.5 flex items-center gap-2 shadow-[0_2px_12px_rgba(59,130,246,0.2)] hover:shadow-[0_4px_20px_rgba(59,130,246,0.3)] hover:scale-[1.02] active:scale-[0.98] transition-all duration-200">
              <Plus className="w-4 h-4" />
              پیگیری جدید
            </button>
          )}
          {canExport(currentUser?.role) && (
            <Button variant="outline" size="sm" onClick={handlePrint} className="hidden sm:flex border-crm-border bg-crm-surface text-muted-foreground hover:text-crm-primary hover:border-crm-primary/30 hover:bg-crm-primary/5 px-4 py-2.5 transition-all duration-300 rounded-lg hover:shadow-[0_2px_8px_rgba(59,130,246,0.08)]">
              <Printer className="w-4 h-4 ms-2" />چاپ
            </Button>
          )}
          {canExport(currentUser?.role) && (
            <Button variant="outline" size="sm" onClick={() => { const moduleName = 'followups'; apiGet(`/api/excel?module=${moduleName}&pageSize=100`).then(r => { if (!r.ok) { crmToast.error(crmMessages.exportFailed); return null; } return r.blob(); }).then(blob => { if (!blob) return; const url = window.URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `${moduleName}-export.xlsx`; a.click(); window.URL.revokeObjectURL(url); }); }} className="hidden sm:flex border-crm-border bg-crm-surface text-muted-foreground hover:text-crm-success hover:border-crm-success/30 hover:bg-crm-success/5 px-4 py-2.5 transition-all duration-300 rounded-lg hover:shadow-[0_2px_8px_rgba(34,197,94,0.08)]">
              <Download className="w-4 h-4 ms-2" />خروجی
            </Button>
          )}
        </div>
      </div>

      {/* Search */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
        <div className="flex items-center gap-2 bg-crm-surface border border-crm-border rounded-xl p-2.5 transition-all duration-300 hover:border-crm-primary/30 focus-within:border-crm-primary/50 focus-within:shadow-[0_0_15px_rgba(59,130,246,0.12)]">
          <Search className="w-4 h-4 text-crm-primary/60 shrink-0" />
          <Input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="جست‌وجوی پیگیری... (نام مشتری، توضیحات، نوع)"
            className="text-right bg-transparent border-0 focus-visible:ring-0 focus-visible:ring-offset-0 text-sm placeholder:text-muted-foreground/50 h-8"
          />
          {search && (
            <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0 hover:bg-crm-danger/10" onClick={() => { setSearch(''); setPage(1); }}>
              <X className="w-3.5 h-3.5 text-muted-foreground/70" />
            </Button>
          )}
        </div>
      </motion.div>

      {/* Tabs */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="overflow-x-auto bg-crm-surface p-1.5 rounded-xl border border-crm-border shadow-sm">
        <div className="flex items-center gap-1 min-w-max">
          {Object.entries(tabLabels).map(([k, v]) => (
            <button
              key={k}
              onClick={() => { setTab(k); setPage(1); }}
              className={`relative px-4 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 whitespace-nowrap ${ tab === k ? 'bg-crm-primary/15 text-crm-primary shadow-[0_2px_10px_rgba(59,130,246,0.15)] border border-crm-primary/25' : 'text-muted-foreground hover:text-crm-primary hover:bg-crm-primary/5 border border-transparent' }`}
            >
              {v}
              {tab === k && <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-6 h-0.5 bg-crm-primary rounded-full" />}
            </button>
          ))}
        </div>
      </motion.div>

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="bg-crm-surface border border-crm-border rounded-xl p-5">
            <div className="flex items-center gap-3 mb-3">
              <Skeleton className="h-5 w-16 rounded-md" />
              <Skeleton className="h-5 w-24 rounded-md" />
            </div>
            <Skeleton className="h-4 w-full rounded-md mb-2" />
            <Skeleton className="h-4 w-3/4 rounded-md" />
          </div>
        ))}</div>
      ) : followups.length === 0 ? (
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center justify-center py-16 px-4">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-crm-primary/15 via-crm-primary/10 to-crm-primary/5 flex items-center justify-center mb-5 shadow-[0_4px_20px_rgba(59,130,246,0.1)] border border-crm-primary/15">
            <CalendarCheck className="w-9 h-9 text-crm-primary/50" />
          </div>
          <p className="text-base font-semibold text-crm-primary/80 mb-1.5">پیگیری یافت نشد</p>
          <p className="text-sm text-muted-foreground/60 text-center max-w-xs mb-5">
            {search ? `نتیجه‌ای برای «${search}» یافت نشد` : 'هنوز پیگیری‌ای ثبت نشده یا در این دسته پیگیری وجود ندارد'}
          </p>
          {!search && canCreate(currentUser?.role) && (
            <button onClick={() => setShowAddDialog(true)} className="crm-btn-primary text-sm px-5 py-2.5 flex items-center gap-2 shadow-[0_2px_12px_rgba(59,130,246,0.2)] hover:shadow-[0_4px_20px_rgba(59,130,246,0.3)] hover:scale-[1.02] active:scale-[0.98] transition-all duration-200">
              <Plus className="w-4 h-4" />
              ایجاد پیگیری جدید
            </button>
          )}
        </motion.div>
      ) : (
        <div id="printable-content"><StaggerContainer className="space-y-3">{followups.map(fu => {
          const dueInfo = getDueTimeDisplay(fu.dueDate, fu.completed);
          const isOverdue = !fu.completed && dueInfo?.color === 'text-crm-danger';
          return (
            <StaggerItem key={fu.id} className={`group bg-crm-surface border rounded-xl p-5 transition-all duration-200 hover:shadow-[0_4px_16px_rgba(59,130,246,0.08)] hover:border-crm-primary/20 ${isOverdue ? 'border-crm-danger/30 bg-crm-danger/[0.03]' : 'border-crm-border'}`}>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex-1 min-w-0">
                  {/* Row 1: Type badge + Customer/Contract + Due time */}
                  <div className="flex items-center gap-2 sm:gap-2.5 mb-2 flex-wrap">
                    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium leading-4 ${fu.completed ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20' : 'bg-amber-500/10 text-amber-600 border border-amber-500/20'}`}>
                      {fu.completed ? <Check className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                      {fu.type}
                    </span>
                    {fu.customer && <span className="text-sm font-semibold text-crm-primary">{fu.customer.fullName}</span>}
                    {fu.contract && <span className="text-sm font-medium text-crm-brand bg-crm-brand/5 px-2 py-0.5 rounded-md">قرارداد {fu.contract.code}</span>}
                    {dueInfo && (
                      <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-md ${dueInfo.color} ${dueInfo.badge === 'crm-badge-urgent' ? 'bg-crm-danger/10' : dueInfo.badge === 'crm-badge-warning' ? 'bg-crm-warning/10' : 'bg-crm-primary/10'}`}>
                        {fu.contactedPerson === 'موجر' ? <Clock className="w-3 h-3" /> : fu.contactedPerson === 'مستأجر' ? <AlertCircle className="w-3 h-3" /> : null}
                        {dueInfo.text}
                      </span>
                    )}
                  </div>
                  {/* Row 2: Description */}
                  {fu.description && <p className="text-sm text-muted-foreground leading-relaxed mb-1.5">{fu.description}</p>}
                  {/* Row 3: Meta info */}
                  <div className="flex items-center gap-3 flex-wrap text-xs text-muted-foreground/65">
                    <span className="inline-flex items-center gap-1">
                      <Phone className="w-3 h-3" />
                      {formatDate(fu.dueDate)}
                    </span>
                    {fu.user && <span>— {fu.user.name}</span>}
                    {fu.callResult && <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 border border-emerald-500/15 text-xs font-medium">{fu.callResult}</span>}
                  </div>
                  {fu.callSummary && <p className="text-xs text-muted-foreground/60 mt-1.5 bg-muted/30 rounded-lg px-2.5 py-1.5 inline-block">خلاصه: {fu.callSummary}</p>}
                </div>
                <div className="flex items-center gap-2 sm:shrink-0 flex-wrap">
                  {!fu.completed ? (
                    canEdit(currentUser?.role) ? (
                    <button
                      onClick={() => markComplete(fu.id)}
                      className="px-4 py-2 min-h-[44px] rounded-lg border border-emerald-500/25 text-emerald-600 bg-emerald-500/5 hover:bg-emerald-500/15 hover:border-emerald-500/35 hover:shadow-[0_2px_8px_rgba(34,197,94,0.12)] transition-all duration-200 text-sm flex items-center gap-1.5 font-medium"
                    >
                      <Check className="w-4 h-4" />
                      انجام
                    </button>
                    ) : null
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                      <Check className="w-3 h-3" />
                      انجام شده
                    </span>
                  )}
                  {canEdit(currentUser?.role) && <button onClick={() => setEditFollowup(fu)} className="px-3 py-2 min-h-[44px] min-w-[44px] rounded-lg border border-crm-border text-muted-foreground hover:text-crm-primary hover:border-crm-primary/25 hover:bg-crm-primary/5 hover:shadow-[0_2px_8px_rgba(59,130,246,0.08)] transition-all duration-200 text-xs flex items-center justify-center gap-1"><Pencil className="w-3.5 h-3.5" /></button>}
                  {canExport(currentUser?.role) && <button onClick={() => printFollowupReceipt(fu)} className="px-3 py-2 min-h-[44px] min-w-[44px] rounded-lg border border-crm-border text-muted-foreground hover:text-blue-600 hover:border-blue-400/25 hover:bg-blue-400/5 hover:shadow-[0_2px_8px_rgba(59,130,246,0.08)] transition-all duration-200 text-xs flex items-center justify-center gap-1"><Printer className="w-3.5 h-3.5" /></button>}
                  {canDelete(currentUser?.role) && <button onClick={() => setDeleteFollowup(fu.id)} className="px-3 py-2 min-h-[44px] min-w-[44px] rounded-lg border border-crm-border text-muted-foreground hover:text-crm-danger hover:border-crm-danger/25 hover:bg-crm-danger/5 hover:shadow-[0_2px_8px_rgba(239,68,68,0.08)] transition-all duration-200 text-xs flex items-center justify-center gap-1"><Trash2 className="w-3.5 h-3.5" /></button>}
                </div>
              </div>
            </StaggerItem>
          );
        })}</StaggerContainer></div>
      )}

      {/* Pagination */}
      {total > 0 && (
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between flex-wrap gap-3 bg-crm-surface border border-crm-border rounded-xl p-3 sm:p-4">
          <div className="flex items-center gap-2 text-sm text-crm-primary font-bold">
            <span className="w-7 h-7 rounded-lg bg-crm-primary/10 flex items-center justify-center text-xs font-bold">
              {toPersianDigits(total)}
            </span>
            <span>پیگیری</span>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}
              className="min-h-[40px] min-w-[40px] rounded-lg border-crm-border hover:border-crm-primary/25 hover:bg-crm-primary/5 transition-all duration-200 disabled:opacity-40">
              <ChevronRight className="w-4 h-4" />
            </Button>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-crm-primary/5 border border-crm-primary/15">
              <span className="text-sm font-bold text-crm-primary">{toPersianDigits(page)}</span>
              <span className="text-xs text-muted-foreground/60">/</span>
              <span className="text-sm font-medium text-crm-primary/70">{toPersianDigits(Math.ceil(total / pageSize))}</span>
            </div>
            <Button variant="outline" size="sm" disabled={page >= Math.ceil(total / pageSize)} onClick={() => setPage(page + 1)}
              className="min-h-[40px] min-w-[40px] rounded-lg border-crm-border hover:border-crm-primary/25 hover:bg-crm-primary/5 transition-all duration-200 disabled:opacity-40">
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <Select value={pageSize.toString()} onValueChange={v => { setPageSize(parseInt(v)); setPage(1); }}>
              <SelectTrigger className="rounded-lg w-24 px-3 py-2 min-h-[40px] border-crm-border hover:border-crm-primary/25 transition-all duration-200 text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-crm-surface border border-crm-border rounded-xl">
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
      )}

      {/* Add followup dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="crm-dialog max-w-lg">
          <DialogHeader>
            <DialogTitle className="crm-text-primary text-lg">پیگیری جدید</DialogTitle>
          </DialogHeader>
          <FollowupForm onClose={handleFollowupAdded} userId={currentUser?.id} />
        </DialogContent>
      </Dialog>

      {/* Edit followup dialog */}
      <Dialog open={editFollowup !== null} onOpenChange={open => { if (!open) setEditFollowup(null); }}>
        <DialogContent className="crm-dialog max-w-lg">
          <DialogHeader>
            <DialogTitle className="crm-text-primary text-lg">ویرایش پیگیری</DialogTitle>
          </DialogHeader>
          {editFollowup && <FollowupForm onClose={() => { setEditFollowup(null); fetchData(); }} userId={currentUser?.id} editData={editFollowup} customerId={editFollowup.customerId} contractId={editFollowup.contractId} />}
        </DialogContent>
      </Dialog>

      {/* Delete followup alert */}
      <AlertDialog open={deleteFollowup !== null} onOpenChange={open => { if (!open) setDeleteFollowup(null); }}>
        <AlertDialogContent className="crm-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle className="crm-text-primary">حذف پیگیری</AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground">آیا مطمئن هستید که این پیگیری حذف شود؟</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-crm-border bg-crm-surface text-muted-foreground">انصراف</AlertDialogCancel>
            <AlertDialogAction className="crm-btn-danger" onClick={async () => {
              try {
                await handleApiResponse(await apiDelete(`/api/followups/${deleteFollowup}`));
                crmToast.success(crmMessages.deleted(crmMessages.entities.followUp));
                setDeleteFollowup(null);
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
