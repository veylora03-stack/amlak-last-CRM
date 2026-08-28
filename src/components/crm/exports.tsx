'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { StaggerContainer, StaggerItem, ScrollReveal } from './animations-stagger';
import React, { useState } from 'react';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { crmToast, crmMessages } from '@/lib/crm-toast';
import { apiPost, isAuthError, isPermissionError } from '@/lib/api-client';
import { useCRMStore } from '@/lib/store';
import { canExport, isViewerOnly } from '@/lib/utils-crm';
import { Download, Home, Building2, Users, Smartphone, UserCheck, ClipboardList, FileText, CalendarClock, Phone, BarChart3, Zap } from 'lucide-react';
import { JalaliDatePicker } from './jalali-date-picker';

const EXPORT_TYPES = [
  { id: 'rental-properties', label: 'املاک اجاره', icon: Home, module: 'properties', listingType: 'rental' },
  { id: 'sale-properties', label: 'املاک فروش', icon: Building2, module: 'properties', listingType: 'sale' },
  { id: 'customers', label: 'مشتریان', icon: Users, module: 'customers', listingType: '' },
  { id: 'divar-customers', label: 'مشتریان دیوار', icon: Smartphone, module: 'customers', listingType: '', sourceFilter: 'DIVAR' },
  { id: 'internal-customers', label: 'مشتریان داخلی', icon: UserCheck, module: 'customers', listingType: '', sourceFilter: 'IN_PERSON' },
  { id: 'requirements', label: 'درخواست‌ها', icon: ClipboardList, module: 'requirements', listingType: '' },
  { id: 'proposals', label: 'پیشنهادها', icon: BarChart3, module: 'requirements', listingType: '', subModule: 'proposals' },
  { id: 'contracts', label: 'قراردادها', icon: FileText, module: 'contracts', listingType: '' },
  { id: 'deadlines', label: 'سررسیدها', icon: CalendarClock, module: 'contracts', listingType: '', subModule: 'deadlines' },
  { id: 'followups', label: 'پیگیری‌ها', icon: Phone, module: 'followups', listingType: '' },
];

const STATUS_OPTIONS: Record<string, Record<string, string>> = {
  properties: { ALL: 'همه وضعیت‌ها', AVAILABLE: 'آزاد', RENTED_BY_US: 'اجاره ما', RENTED_BY_OTHERS: 'اجاره دیگران', SOLD: 'فروش', RESERVED: 'رزرو', NEGOTIATING: 'مذاکره' },
  customers: { ALL: 'همه منابع', DIVAR: 'دیوار', IN_PERSON: 'حضوری', DIRECT_CALL: 'تماس مستقیم', CUSTOMER_REFERRAL: 'معرفی مشتری' },
  contracts: { ALL: 'همه وضعیت‌ها', ACTIVE: 'فعال', NEAR_END: 'نزدیک پایان', EXPIRED: 'منقضی', EXTENDED: 'تمدید شده', NOT_EXTENDED: 'تمدید نشده', DEFINITE_EVACUATION: 'تخلیه قطعی', TERMINATED: 'فسخ شده', ARCHIVED: 'بایگانی' },
  requirements: { ALL: 'همه وضعیت‌ها', NEW: 'جدید', UNDER_REVIEW: 'در بررسی', MATCH_FOUND: 'ملک یافت شد' },
  followups: { ALL: 'همه', CALL: 'تماس', VISIT: 'بازدید', REMINDER: 'یادآوری' },
};

const CRM_ICON_COLOR: Record<string, string> = {
  'rental-properties': 'text-crm-primary',
  'sale-properties': 'text-crm-success',
  'customers': 'text-crm-brand',
  'divar-customers': 'text-crm-warning',
  'internal-customers': 'text-crm-warning',
  'requirements': 'text-crm-primary',
  'proposals': 'text-crm-success',
  'contracts': 'text-crm-brand',
  'deadlines': 'text-crm-danger',
  'followups': 'text-crm-warning',
};

export function ExportsModule() {
  const { currentUser } = useCRMStore();
  const [selectedExport, setSelectedExport] = useState('');
  const [format, setFormat] = useState('summary');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // VIEWER cannot export — check after all hooks
  const viewerBlocked = isViewerOnly(currentUser?.role || '');

  const getExportConfig = () => EXPORT_TYPES.find(e => e.id === selectedExport);

  const handleExport = async () => {
    if (!selectedExport) { crmToast.error(crmMessages.requiredFields, 'ابتدا نوع خروجی را انتخاب کنید'); return; }
    const config = getExportConfig();
    if (!config) return;

    // ── F7 FIX: Use POST export instead of unauthenticated GET window.open ──
    // The GET window.open method doesn't send Bearer tokens, so we use POST via apiPost
    try {
      const params: Record<string, string> = { module: config.module, format };
      if (config.listingType) params.listingType = config.listingType;
      if (config.sourceFilter) params.source = config.sourceFilter;
      if (config.subModule) params.subModule = config.subModule;
      if (statusFilter !== 'ALL') params.status = statusFilter;
      if (dateFrom) params.from = dateFrom;
      if (dateTo) params.to = dateTo;

      const res = await apiPost('/api/excel', {
        module: config.module,
        listingType: config.listingType || undefined,
        source: config.sourceFilter || undefined,
        subModule: config.subModule || undefined,
        format,
        filters: { status: statusFilter !== 'ALL' ? statusFilter : undefined, from: dateFrom || undefined, to: dateTo || undefined },
      });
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
      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${config.label}.xlsx`;
        a.click();
        window.URL.revokeObjectURL(url);
        crmToast.success(crmMessages.exportDownloaded);
      } else {
        crmToast.error(crmMessages.exportFailed);
      }
    } catch (err) {
      console.error('Export download error:', err);
      crmToast.error(crmMessages.serverError);
    }
  };

  const config = getExportConfig();
  const statusOpts = STATUS_OPTIONS[config?.module || 'properties'] || {};

  if (viewerBlocked) {
    return <div className="crm-card crm-card-accent p-8 text-center" dir="rtl"><div className="text-crm-danger text-lg">دسترسی رد شد</div><div className="text-muted-foreground/75 text-sm mt-2">شما دسترسی به خروجی‌ها ندارید</div></div>;
  }

  return (
    <motion.div initial={{ opacity: 0, x: -24, scale: 0.98, filter: 'blur(6px)' }} animate={{ opacity: 1, x: 0, scale: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, x: 24, scale: 0.98, filter: 'blur(3px)' }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}>
    <div className="space-y-6" dir="rtl">
      {/* Page Header */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-3">
        <Zap className="w-6 h-6 text-crm-primary" />
        <h2 className="crm-text-primary text-xl font-bold">خروجی‌ها</h2>
      </motion.div>

      {/* Export Type Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        {EXPORT_TYPES.map(et => {
          const Icon = et.icon;
          const glowColor = CRM_ICON_COLOR[et.id] || 'text-crm-primary';
          const isSelected = selectedExport === et.id;
          return (
            <div key={et.id}
              className={`crm-card crm-card-accent cursor-pointer transition-all duration-200 p-4 flex items-center gap-3 ${isSelected ? 'border-crm-primary/50 ring-1 ring-crm-primary/30 bg-crm-primary/5' : 'hover:border-crm-primary/20 hover:bg-crm-primary/5'}`}
              onClick={() => { setSelectedExport(et.id); setStatusFilter('ALL'); }}>
              <Icon className={`w-5 h-5 shrink-0 ${isSelected ? 'text-crm-primary' : glowColor}`} />
              <span className="text-sm font-medium">{et.label}</span>
            </div>
          );
        })}
      </div>

      {/* Settings Panel */}
      {selectedExport && (
        <div className="crm-card crm-card-accent p-5">
          <h3 className="text-sm font-semibold text-crm-primary mb-4 flex items-center gap-2"><Zap className="w-3.5 h-3.5" />تنظیمات خروجی — {config?.label}</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div>
              <Label className="text-muted-foreground">فرمت</Label>
              <Select value={format} onValueChange={setFormat}>
                <SelectTrigger className="crm-input mt-1"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-crm-surface border-crm-border">
                  <SelectItem value="summary">خلاصه</SelectItem>
                  <SelectItem value="full">کامل</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-muted-foreground">فیلتر وضعیت</Label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="crm-input mt-1"><SelectValue /></SelectTrigger>
                <SelectContent className="max-h-48 bg-crm-surface border-crm-border">
                  {Object.entries(statusOpts).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-muted-foreground">از تاریخ</Label>
              <JalaliDatePicker value={dateFrom} onChange={(v) => setDateFrom(v)} placeholder="از تاریخ" />
            </div>
            <div>
              <Label className="text-muted-foreground">تا تاریخ</Label>
              <JalaliDatePicker value={dateTo} onChange={(v) => setDateTo(v)} placeholder="تا تاریخ" />
            </div>
          </div>
          <div className="border-t border-crm-border my-4"></div>
          <div className="flex gap-3">
            <motion.button whileHover={{ scale: 1.03, boxShadow: '0 0 15px rgba(59,130,246,0.2)' }} whileTap={{ scale: 0.97 }} onClick={handleExport} className="crm-btn-primary flex items-center gap-2">
              <Download className="w-4 h-4" />دانلود Excel
            </motion.button>
          </div>
        </div>
      )}
    </div>
  </motion.div>
  );
}
