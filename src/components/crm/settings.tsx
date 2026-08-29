'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { StaggerContainer, StaggerItem, ScrollReveal } from './animations-stagger';
import React, { useState, useEffect, useRef } from 'react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { crmToast, crmMessages } from '@/lib/crm-toast';
import { apiGet, apiPut, apiFetch, handleApiResponse } from '@/lib/api-client';
import { useCRMStore } from '@/lib/store';
import { USER_ROLE_MAP, toPersianDigits, canManageSettings } from '@/lib/utils-crm';
import { Save, Loader2, Zap, Settings as SettingsIcon, CheckCircle2, DatabaseBackup, Download, Upload, FileArchive, AlertTriangle, RotateCcw } from 'lucide-react';
import type { SettingsFormData } from '@/types/crm-core';

// ── M1 FIX: Key mapping — frontend camelCase ↔ backend SNAKE_CASE_UPPER ──
const SETTINGS_KEY_MAP: Record<string, string> = {
  agencyName: 'COMPANY_NAME', agencyPhone: 'COMPANY_PHONE', agencyAddress: 'COMPANY_ADDRESS', printHeader: 'PRINT_HEADER',
  statusColorAvailable: 'STATUS_COLOR_AVAILABLE', statusColorRentedByUs: 'STATUS_COLOR_RENTED_BY_US',
  statusColorRentedByOthers: 'STATUS_COLOR_RENTED_BY_OTHERS', statusColorReserved: 'STATUS_COLOR_RESERVED',
  statusColorNegotiating: 'STATUS_COLOR_NEGOTIATING', statusColorExpired: 'STATUS_COLOR_EXPIRED',
  statusColorOverdue: 'STATUS_COLOR_OVERDUE',
  matchWeightRegion: 'MATCH_WEIGHT_REGION', matchWeightNeighborhood: 'MATCH_WEIGHT_NEIGHBORHOOD',
  matchWeightBudget: 'MATCH_WEIGHT_BUDGET', matchWeightArea: 'MATCH_WEIGHT_AREA',
  matchWeightBedrooms: 'MATCH_WEIGHT_BEDROOMS', matchWeightParkingElevator: 'MATCH_WEIGHT_PARKING_ELEVATOR',
  matchWeightYearBuilt: 'MATCH_WEIGHT_YEAR_BUILT', matchWeightFloor: 'MATCH_WEIGHT_FLOOR',
  matchWeightDirection: 'MATCH_WEIGHT_DIRECTION', matchWeightOtherFeatures: 'MATCH_WEIGHT_OTHER_FEATURES',
  areaTolerance: 'AREA_TOLERANCE', budgetTolerancePercent: 'BUDGET_TOLERANCE_PERCENT',
  contractWarningDays: 'NOTIFICATION_CONTRACT_NEAR_END_DAYS', requestWarningDays: 'NOTIFICATION_REQUIREMENT_DEADLINE_DAYS',
  propertyCodeFormat: 'PROPERTY_CODE_PREFIX', customerCodeFormat: 'CUSTOMER_CODE_PREFIX',
  contractCodeFormat: 'CONTRACT_CODE_PREFIX', requirementCodeFormat: 'REQUIREMENT_CODE_PREFIX',
};
// Reverse map: backend key → frontend camelCase
const REVERSE_KEY_MAP: Record<string, string> = {};
for (const [camel, snake] of Object.entries(SETTINGS_KEY_MAP)) {
  REVERSE_KEY_MAP[snake] = camel;
}

/** Convert frontend camelCase form → backend SNAKE_CASE_UPPER keys */
function formToBackend(form: Record<string, string | number>): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(form)) {
    const backendKey = SETTINGS_KEY_MAP[key] || key;
    result[backendKey] = String(value ?? '');
  }
  return result;
}

/** Convert backend SNAKE_CASE_UPPER → frontend camelCase keys */
function backendToForm(data: Record<string, string>): Record<string, string | number> {
  const result: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(data)) {
    const camelKey = REVERSE_KEY_MAP[key] || key;
    // Try to parse numeric values
    const num = Number(value);
    result[camelKey] = (value !== '' && !isNaN(num)) ? num : value;
  }
  return result;
}

interface RestoreResult {
  message: string;
  totalRows: number;
  tables: Record<string, number>;
  keysRestored: boolean;
  fkViolations: number;
  backupCreatedAt: string | null;
}

export function SettingsModule() {
  const { currentUser } = useCRMStore();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  // ── پشتیبان‌گیری ZIP ──
  const [backingUp, setBackingUp] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [restoreFile, setRestoreFile] = useState<File | null>(null);
  const [restoreConfirmOpen, setRestoreConfirmOpen] = useState(false);
  const [restoreResult, setRestoreResult] = useState<RestoreResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<Record<string, string | number>>({
    agencyName: 'مشاوران املاک', agencyPhone: '', agencyAddress: '', printHeader: '',
    statusColorAvailable: '#10b981', statusColorRentedByUs: '#ef4444', statusColorRentedByOthers: '#f97316',
    statusColorReserved: '#eab308', statusColorNegotiating: '#d97706', statusColorExpired: '#6b7280', statusColorOverdue: '#dc2626',
    matchWeightRegion: "20", matchWeightNeighborhood: "15", matchWeightBudget: "20", matchWeightArea: "15",
    matchWeightBedrooms: "10", matchWeightParkingElevator: "5", matchWeightYearBuilt: "5",
    matchWeightFloor: "4", matchWeightDirection: "3", matchWeightOtherFeatures: "3",
    areaTolerance: "5", budgetTolerancePercent: "10",
    contractWarningDays: "30", requestWarningDays: "7",
    propertyCodeFormat: 'P-XXXXX', customerCodeFormat: 'C-XXXXX',
    contractCodeFormat: 'CN-XXXXX', requirementCodeFormat: 'R-XXXXX',
  });

  useEffect(() => { fetchSettings(); }, []);

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const data = await handleApiResponse(await apiGet('/api/settings'));
      const raw = backendToForm(data.data || data || {});
      // Merge with defaults for any missing keys
      setForm({
        agencyName: raw.agencyName || 'مشاوران املاک',
        agencyPhone: raw.agencyPhone || '',
        agencyAddress: raw.agencyAddress || '',
        printHeader: raw.printHeader || '',
        statusColorAvailable: raw.statusColorAvailable || '#10b981',
        statusColorRentedByUs: raw.statusColorRentedByUs || '#ef4444',
        statusColorRentedByOthers: raw.statusColorRentedByOthers || '#f97316',
        statusColorReserved: raw.statusColorReserved || '#eab308',
        statusColorNegotiating: raw.statusColorNegotiating || '#d97706',
        statusColorExpired: raw.statusColorExpired || '#6b7280',
        statusColorOverdue: raw.statusColorOverdue || '#dc2626',
        matchWeightRegion: raw.matchWeightRegion || 20,
        matchWeightNeighborhood: raw.matchWeightNeighborhood || 15,
        matchWeightBudget: raw.matchWeightBudget || 20,
        matchWeightArea: raw.matchWeightArea || 15,
        matchWeightBedrooms: raw.matchWeightBedrooms || 10,
        matchWeightParkingElevator: raw.matchWeightParkingElevator || 5,
        matchWeightYearBuilt: raw.matchWeightYearBuilt || 5,
        matchWeightFloor: raw.matchWeightFloor || 4,
        matchWeightDirection: raw.matchWeightDirection || 3,
        matchWeightOtherFeatures: raw.matchWeightOtherFeatures || 3,
        areaTolerance: raw.areaTolerance || 5,
        budgetTolerancePercent: raw.budgetTolerancePercent || 10,
        contractWarningDays: raw.contractWarningDays || 30,
        requestWarningDays: raw.requestWarningDays || 7,
        propertyCodeFormat: raw.propertyCodeFormat || 'P-XXXXX',
        customerCodeFormat: raw.customerCodeFormat || 'C-XXXXX',
        contractCodeFormat: raw.contractCodeFormat || 'CN-XXXXX',
        requirementCodeFormat: raw.requirementCodeFormat || 'R-XXXXX',
      });
    } catch(e: any) { crmToast.error(e.message || crmMessages.serverError); } finally { setLoading(false); }
  };

  const saveSettings = async () => {
    setSaving(true);
    try {
      // ── M1 FIX: Convert camelCase form → backend SNAKE_CASE_UPPER before sending ──
      await handleApiResponse(await apiPut('/api/settings', formToBackend(form)));
      crmToast.success(crmMessages.saved);
    } catch(e: any) { crmToast.error(e.message || crmMessages.serverError); } finally { setSaving(false); }
  };

  const setField = (key: string, value: any) => setForm((prev: any) => ({ ...prev, [key]: value }));

  /* ── پشتیبان‌گیری و بازیابی (ZIP) ── */
  const downloadBackup = async () => {
    setBackingUp(true);
    try {
      const res = await apiFetch('/api/backup/zip');
      if (!res.ok) {
        let msg = 'خطا در ساخت فایل پشتیبان';
        try { const j = await res.json(); if (j?.error) msg = j.error; } catch { /* ignore */ }
        throw new Error(msg);
      }
      const blob = await res.blob();
      const dispo = res.headers.get('Content-Disposition') || '';
      const match = dispo.match(/filename="?([^";]+)"?/);
      const filename = match?.[1] || `amlak-backup-${new Date().toISOString().slice(0,10)}.zip`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      crmToast.success('فایل پشتیبان دانلود شد — آن را در جای امن نگه‌داری کنید');
    } catch (e: any) {
      crmToast.error(e.message || 'خطا در ساخت فایل پشتیبان');
    } finally { setBackingUp(false); }
  };

  const handleRestoreUpload = async () => {
    if (!restoreFile) return;
    setRestoring(true);
    setRestoreResult(null);
    try {
      const fd = new FormData();
      fd.append('file', restoreFile);
      const res = await apiFetch('/api/backup/zip', { method: 'POST', body: fd });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || 'خطا در بازیابی فایل پشتیبان');
      setRestoreResult(json as RestoreResult);
      setRestoreFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      crmToast.success('بازیابی با موفقیت انجام شد');
    } catch (e: any) {
      crmToast.error(e.message || 'خطا در بازیابی فایل پشتیبان');
    } finally { setRestoring(false); setRestoreConfirmOpen(false); }
  };

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 بایت';
    const k = 1024;
    const sizes = ['بایت', 'کیلوبایت', 'مگابایت', 'گیگابایت'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
  };

  const weightKeys = ['matchWeightRegion', 'matchWeightNeighborhood', 'matchWeightBudget', 'matchWeightArea', 'matchWeightBedrooms', 'matchWeightParkingElevator', 'matchWeightYearBuilt', 'matchWeightFloor', 'matchWeightDirection', 'matchWeightOtherFeatures'];
  const weightTotal = weightKeys.reduce((sum: number, k: string) => sum + Number(form[k] || 0), 0);
  const weightItems = [
    { key: 'matchWeightRegion', label: 'منطقه', default: 20 },
    { key: 'matchWeightNeighborhood', label: 'محله', default: 15 },
    { key: 'matchWeightBudget', label: 'بودجه', default: 20 },
    { key: 'matchWeightArea', label: 'متراژ', default: 15 },
    { key: 'matchWeightBedrooms', label: 'خواب', default: 10 },
    { key: 'matchWeightParkingElevator', label: 'پارکینگ+آسانسور', default: 5 },
    { key: 'matchWeightYearBuilt', label: 'سال ساخت', default: 5 },
    { key: 'matchWeightFloor', label: 'طبقه', default: 4 },
    { key: 'matchWeightDirection', label: 'جهت', default: 3 },
    { key: 'matchWeightOtherFeatures', label: 'دیگر امکانات', default: 3 },
  ];

  const statusColors = [
    { key: 'statusColorAvailable', label: 'آزاد', statusKey: 'AVAILABLE', badgeClass: 'crm-badge-available' },
    { key: 'statusColorRentedByUs', label: 'اجاره توسط ما', statusKey: 'RENTED_BY_US', badgeClass: 'crm-badge-rented-by-us' },
    { key: 'statusColorRentedByOthers', label: 'اجاره توسط دیگران', statusKey: 'RENTED_BY_OTHERS', badgeClass: 'crm-badge-rented-by-others' },
    { key: 'statusColorReserved', label: 'رزرو', statusKey: 'RESERVED', badgeClass: 'crm-badge-reserved' },
    { key: 'statusColorNegotiating', label: 'در مذاکره', statusKey: 'NEGOTIATING', badgeClass: 'crm-badge-negotiating' },
    { key: 'statusColorExpired', label: 'منقضی', statusKey: 'EXPIRED', badgeClass: 'crm-badge-expired' },
    { key: 'statusColorOverdue', label: 'سررسید', statusKey: 'OVERDUE', badgeClass: 'crm-badge-urgent' },
  ];

  const permissionsList = ['مشخصات دفتر', 'املاک', 'مشتریان', 'درخواست‌ها', 'قراردادها', 'گزارش‌ها', 'خروجی‌ها', 'تنظیمات', 'کاربران', 'بایگانی', 'لاگ فعالیت‌ها'];
  const permissionKeys = ['office', 'properties', 'customers', 'requirements', 'contracts', 'reports', 'exports', 'settings', 'users', 'archive', 'auditLogs'];

  // Default role permissions
  const defaultPermissions: Record<string, boolean[]> = {
    ADMIN: permissionsList.map(() => true),
    MANAGER: permissionsList.map((_, i) => i !== 8),
    CONSULTANT: permissionsList.map((_, i) => i >= 1 && i <= 5),
    VIEWER: permissionsList.map((_, i) => i >= 1 && i <= 3),
  };

  const getRolePermissions = (role: string): boolean[] => {
    const saved = form[`permissions_${role}`];
    if (saved) {
      try { return JSON.parse(String(saved)); } catch { return defaultPermissions[role] || []; }
    }
    return defaultPermissions[role] || [];
  };

  const togglePermission = (role: string, permIndex: number) => {
    const current = getRolePermissions(role);
    current[permIndex] = !current[permIndex];
    setField(`permissions_${role}`, JSON.stringify(current));
  };

  // Only admin/manager can access
  if (currentUser && !canManageSettings(currentUser.role)) {
    return (
      <div className="crm-card crm-card-accent p-8 text-center" dir="rtl">
        <div className="text-crm-danger text-lg">دسترسی رد شد</div>
        <div className="text-muted-foreground/75 text-sm mt-2">شما دسترسی به این بخش ندارید</div>
      </div>
    );
  }

  if (loading) return <div className="space-y-3" dir="rtl">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-16 bg-crm-surface animate-pulse rounded border border-crm-border" />)}</div>;

  return (
    <motion.div initial={{ opacity: 0, x: -24, scale: 0.98, filter: 'blur(6px)' }} animate={{ opacity: 1, x: 0, scale: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, x: 24, scale: 0.98, filter: 'blur(3px)' }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}>
    <div className="space-y-6" dir="rtl">
      {/* Page Header */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-3 mb-2">
        <SettingsIcon className="w-6 h-6 text-crm-primary" />
        <h2 className="text-xl font-bold crm-text-primary">تنظیمات سیستم</h2>
        <Zap className="w-5 h-5 text-crm-primary/65" />
        <span className="text-xs text-muted-foreground/75 border border-crm-border rounded-md px-2 py-1 bg-crm-surface">پنل کنترل</span>
      </motion.div>

      <Accordion type="multiple" defaultValue={['office']} className="w-full space-y-4">

        {/* Office info */}
        <AccordionItem value="office" className="crm-card crm-card-accent overflow-hidden">
          <AccordionTrigger className="text-sm font-medium crm-text-primary px-5 py-4 hover:no-underline">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-crm-primary shadow-[0_0_4px_rgba(59,130,246,0.3)]" />
              مشخصات دفتر
            </div>
          </AccordionTrigger>
          <AccordionContent className="px-5 pb-5">
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <Label className="text-sm text-muted-foreground mb-2 block">نام دفتر</Label>
                  <Input value={form.agencyName} onChange={e => setField('agencyName', e.target.value)} className="crm-input" />
                </div>
                <div>
                  <Label className="text-sm text-muted-foreground mb-2 block">تلفن دفتر</Label>
                  <Input value={form.agencyPhone} onChange={e => setField('agencyPhone', e.target.value)} className="crm-input" dir="ltr" />
                </div>
                <div className="md:col-span-2">
                  <Label className="text-sm text-muted-foreground mb-2 block">آدرس دفتر</Label>
                  <Input value={form.agencyAddress} onChange={e => setField('agencyAddress', e.target.value)} className="crm-input" />
                </div>
                <div className="md:col-span-2">
                  <Label className="text-sm text-muted-foreground mb-2 block">متن سربرگ چاپ</Label>
                  <Input value={form.printHeader} onChange={e => setField('printHeader', e.target.value)} className="crm-input" />
                </div>
              </div>
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* Status colors */}
        <AccordionItem value="colors" className="crm-card crm-card-accent overflow-hidden">
          <AccordionTrigger className="text-sm font-medium crm-text-primary px-5 py-4 hover:no-underline">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-crm-brand shadow-[0_0_6px_rgba(168,85,247,0.5)]" />
              رنگ وضعیت‌ها
            </div>
          </AccordionTrigger>
          <AccordionContent className="px-5 pb-5">
            <div className="space-y-3">
              {statusColors.map(sc => (
                <div key={sc.key} className="flex items-center justify-between p-4 border border-crm-border rounded-lg bg-crm-surface hover:bg-crm-bg transition-colors">
                  <div className="flex items-center gap-4">
                    <div
                      className="w-9 h-9 rounded-full border border-crm-border"
                      style={{ backgroundColor: String(form[sc.key]) }}
                    />
                    <span className={sc.badgeClass}>{sc.label}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-muted-foreground/75 border border-crm-border rounded px-2 py-0.5 bg-crm-bg">{sc.statusKey}</span>
                    <Input
                      value={form[sc.key]}
                      onChange={e => setField(sc.key, e.target.value)}
                      className="crm-input w-28"
                      dir="ltr"
                    />
                  </div>
                </div>
              ))}
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* Match weights */}
        <AccordionItem value="weights" className="crm-card crm-card-accent overflow-hidden">
          <AccordionTrigger className="text-sm font-medium crm-text-primary px-5 py-4 hover:no-underline">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-crm-success shadow-[0_0_6px_rgba(0,255,0,0.5)]" />
              وزن‌های تطبیق
            </div>
          </AccordionTrigger>
          <AccordionContent className="px-5 pb-5">
            <div className="space-y-5">
              {weightItems.map(wi => (
                <div key={wi.key} className="flex items-center gap-5 bg-crm-surface p-3 rounded-lg border border-crm-border">
                  <Label className="w-28 text-sm text-muted-foreground">{wi.label}</Label>
                  <div className="flex-1 relative">
                    <Slider
                      value={[Number(form[wi.key])]}
                      onValueChange={v => setField(wi.key, v[0])}
                      max={50}
                      step={1}
                      className="crm-text-primary"
                    />
                  </div>
                  <div className="w-14 text-center px-2 py-1 rounded-md border border-crm-primary/30 bg-crm-primary/10 text-crm-primary font-bold shadow-[0_2px_6px_rgba(59,130,246,0.08)]">
                    {toPersianDigits(form[wi.key])}
                  </div>
                </div>
              ))}
              <div className="border-t border-crm-border my-3" />
              <div className="p-4 bg-crm-surface rounded-lg border border-crm-border flex justify-between items-center">
                <span className="text-sm text-muted-foreground font-medium">مجموع وزن‌ها:</span>
                <div className={`px-4 py-2 rounded-md border font-bold text-lg shadow-[0_2px_10px_rgba(59,130,246,0.12)] ${ weightTotal === 100 ? 'border-crm-primary/40 bg-crm-primary/15 text-crm-primary' : weightTotal > 100 ? 'border-crm-danger/40 bg-crm-danger/15 text-crm-danger' : 'border-crm-warning/40 bg-crm-warning/15 text-crm-warning' }`}>
                  {toPersianDigits(weightTotal)}
                  {weightTotal === 100 && <CheckCircle2 className="w-3.5 h-3.5 ms-1 text-crm-primary" />}
                </div>
              </div>
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* Tolerance & Thresholds */}
        <AccordionItem value="tolerance" className="crm-card crm-card-accent overflow-hidden">
          <AccordionTrigger className="text-sm font-medium crm-text-primary px-5 py-4 hover:no-underline">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-crm-warning shadow-[0_0_6px_rgba(255,165,0,0.5)]" />
              تلرانس و آستانه هشدار
            </div>
          </AccordionTrigger>
          <AccordionContent className="px-5 pb-5">
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-5">
                <div>
                  <Label className="text-sm text-muted-foreground mb-2 block">تلرانس متراژ (متر)</Label>
                  <Input type="number" value={form.areaTolerance} onChange={e => setField('areaTolerance', parseInt(e.target.value) || 0)} className="crm-input" />
                </div>
                <div>
                  <Label className="text-sm text-muted-foreground mb-2 block">تلرانس بودجه (درصد)</Label>
                  <Input type="number" value={form.budgetTolerancePercent} onChange={e => setField('budgetTolerancePercent', parseInt(e.target.value) || 0)} className="crm-input" />
                </div>
              </div>
              <div className="border-t border-crm-border" />
              <div className="grid grid-cols-2 gap-5">
                <div>
                  <Label className="text-sm text-muted-foreground mb-2 block">روز هشدار قرارداد (قبل از پایان)</Label>
                  <Input type="number" value={form.contractWarningDays} onChange={e => setField('contractWarningDays', parseInt(e.target.value) || 0)} className="crm-input" />
                </div>
                <div>
                  <Label className="text-sm text-muted-foreground mb-2 block">روز هشدار درخواست (قبل از مهلت)</Label>
                  <Input type="number" value={form.requestWarningDays} onChange={e => setField('requestWarningDays', parseInt(e.target.value) || 0)} className="crm-input" />
                </div>
              </div>
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* Code patterns */}
        <AccordionItem value="codes" className="crm-card crm-card-accent overflow-hidden">
          <AccordionTrigger className="text-sm font-medium crm-text-primary px-5 py-4 hover:no-underline">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-crm-warning shadow-[0_0_6px_rgba(255,255,0,0.5)]" />
              قالب کدگذاری
            </div>
          </AccordionTrigger>
          <AccordionContent className="px-5 pb-5">
            <div className="grid grid-cols-2 gap-5">
              <div>
                <Label className="text-sm text-muted-foreground mb-2 block">قالب ملک</Label>
                <Input value={form.propertyCodeFormat} onChange={e => setField('propertyCodeFormat', e.target.value)} className="crm-input" dir="ltr" />
              </div>
              <div>
                <Label className="text-sm text-muted-foreground mb-2 block">قالب مشتری</Label>
                <Input value={form.customerCodeFormat} onChange={e => setField('customerCodeFormat', e.target.value)} className="crm-input" dir="ltr" />
              </div>
              <div>
                <Label className="text-sm text-muted-foreground mb-2 block">قالب قرارداد</Label>
                <Input value={form.contractCodeFormat} onChange={e => setField('contractCodeFormat', e.target.value)} className="crm-input" dir="ltr" />
              </div>
              <div>
                <Label className="text-sm text-muted-foreground mb-2 block">قالب درخواست</Label>
                <Input value={form.requirementCodeFormat} onChange={e => setField('requirementCodeFormat', e.target.value)} className="crm-input" dir="ltr" />
              </div>
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* Permissions */}
        <AccordionItem value="permissions" className="crm-card crm-card-accent overflow-hidden">
          <AccordionTrigger className="text-sm font-medium crm-text-primary px-5 py-4 hover:no-underline">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-crm-danger shadow-[0_0_6px_rgba(255,0,0,0.5)]" />
              نقش‌ها و دسترسی‌ها
            </div>
          </AccordionTrigger>
          <AccordionContent className="px-5 pb-5">
            <div className="space-y-5">
              {Object.entries(USER_ROLE_MAP).map(([role, roleLabel]) => (
                <div key={role} className="border border-crm-border rounded-lg p-5 bg-crm-surface">
                  <div className="flex items-center gap-3 mb-4">
                    <h3 className="font-medium crm-text-primary">{roleLabel}</h3>
                    <span className="text-xs text-muted-foreground/75 border border-crm-border rounded px-2 py-0.5 bg-crm-bg">{role}</span>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {permissionsList.map((perm, pi) => (
                      <div key={perm} className="flex items-center gap-2 p-2 rounded-md border border-crm-border bg-crm-bg hover:border-crm-primary/20 transition-colors">
                        <Switch
                          checked={getRolePermissions(role)?.[pi] || false}
                          onCheckedChange={() => togglePermission(role, pi)}
                          className="data-[state=checked]:bg-crm-primary data-[state=checked]:shadow-[0_0_4px_rgba(59,130,246,0.25)]"
                        />
                        <Label className="text-xs text-muted-foreground">{perm}</Label>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* ── پشتیبان‌گیری و بازیابی — ADMIN only ── */}
        {currentUser?.role === 'ADMIN' && (
          <AccordionItem value="backup" className="crm-card crm-card-accent overflow-hidden">
            <AccordionTrigger className="text-sm font-medium crm-text-primary px-5 py-4 hover:no-underline">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-crm-primary shadow-[0_0_6px_rgba(59,130,246,0.6)]" />
                <DatabaseBackup className="w-4 h-4 text-crm-primary" />
                پشتیبان‌گیری و بازیابی کامل
              </div>
            </AccordionTrigger>
            <AccordionContent className="px-5 pb-5">
              <div className="space-y-5">

                {/* دانلود پشتیبان */}
                <div className="p-4 border border-crm-border rounded-lg bg-crm-surface">
                  <div className="flex items-start gap-3">
                    <FileArchive className="w-8 h-8 text-crm-primary shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="flex-1 space-y-2">
                      <h3 className="font-semibold crm-text-primary text-sm">دریافت نسخه پشتیبان کامل (ZIP)</h3>
                      <p className="text-xs text-muted-foreground leading-6">
                        همه داده‌های همه بخش‌ها — مشتریان، املاک، درخواست‌ها، قراردادها، لیدها، پیگیری‌ها، وظایف،
                        تنظیمات، کاربران و لاگ‌ها — به‌همراه فایل‌های پیوست در یک فایل زیپ ذخیره می‌شود.
                        کلیدهای رمزنگاری هم داخل فایل قرار می‌گیرد تا داده‌ها بعد از نصب مجدد، دقیقاً درست برگردند.
                      </p>
                      <Button onClick={downloadBackup} disabled={backingUp} className="crm-btn-primary" aria-label="دریافت فایل پشتیبان">
                        {backingUp ? <Loader2 className="animate-spin h-4 w-4 ml-1" /> : <Download className="w-4 h-4 ml-1" />}
                        {backingUp ? 'در حال آماده‌سازی...' : 'دانلود فایل پشتیبان (ZIP)'}
                      </Button>
                    </div>
                  </div>
                </div>

                {/* بازیابی از فایل */}
                <div className="p-4 border border-crm-warning/40 rounded-lg bg-crm-warning/5">
                  <div className="flex items-start gap-3">
                    <Upload className="w-8 h-8 text-crm-warning shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="flex-1 space-y-3">
                      <h3 className="font-semibold crm-text-primary text-sm">بازیابی از فایل پشتیبان</h3>
                      <p className="text-xs text-muted-foreground leading-6">
                        فایل زیپ پشتیبان را انتخاب کنید تا همه داده‌ها دقیقاً به حالت قبل برگردند.
                        <span className="text-crm-warning font-medium"> توجه: همه داده‌های فعلی با داده‌های فایل پشتیبان جایگزین می‌شود.</span>
                      </p>
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept=".zip"
                          className="hidden"
                          aria-label="انتخاب فایل پشتیبان"
                          onChange={(e) => { setRestoreFile(e.target.files?.[0] || null); setRestoreResult(null); }}
                        />
                        <Button variant="outline" onClick={() => fileInputRef.current?.click()} className="border-crm-border bg-crm-surface" aria-label="انتخاب فایل زیپ">
                          <FileArchive className="w-4 h-4 ml-1" />
                          انتخاب فایل ZIP
                        </Button>
                        {restoreFile && (
                          <span className="text-xs text-muted-foreground bg-crm-bg border border-crm-border rounded px-2 py-1.5" dir="ltr">
                            {restoreFile.name} ({formatBytes(restoreFile.size)})
                          </span>
                        )}
                        <Button
                          onClick={() => setRestoreConfirmOpen(true)}
                          disabled={!restoreFile || restoring}
                          className="bg-crm-warning hover:bg-crm-warning/85 text-white disabled:opacity-50 sm:mr-auto"
                          aria-label="شروع بازیابی"
                        >
                          {restoring ? <Loader2 className="animate-spin h-4 w-4 ml-1" /> : <RotateCcw className="w-4 h-4 ml-1" />}
                          {restoring ? 'در حال بازیابی...' : 'بازیابی داده‌ها'}
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* نتیجه بازیابی */}
                <AnimatePresence>
                  {restoreResult && (
                    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                      <div className={`p-4 rounded-lg border ${restoreResult.fkViolations > 0 ? 'border-crm-warning/50 bg-crm-warning/10' : 'border-crm-success/50 bg-crm-success/10'}`}>
                        <div className="flex items-center gap-2 mb-2">
                          <CheckCircle2 className="w-5 h-5 text-crm-success" />
                          <span className="font-semibold crm-text-primary text-sm">بازیابی کامل شد</span>
                        </div>
                        <p className="text-xs text-muted-foreground leading-6">
                          {restoreResult.totalRows > 0 && <>مجموع ردیف‌های بازگردانده‌شده: <b>{toPersianDigits(restoreResult.totalRows)}</b> — </>}
                          {restoreResult.backupCreatedAt && <>تاریخ پشتیبان: <b>{toPersianDigits(new Date(restoreResult.backupCreatedAt).toLocaleString('fa-IR'))}</b></>}
                        </p>
                        {restoreResult.keysRestored && (
                          <p className="text-xs mt-2 p-2 rounded bg-crm-primary/10 border border-crm-primary/30 text-crm-primary leading-6">
                            کلیدهای رمزنگاری بازگردانده شدند. برای اینکه شماره تلفن‌ها و داده‌های رمز شده درست خوانده شوند، لطفاً یک‌بار سیستم را ری‌استارت کنید.
                          </p>
                        )}
                        {restoreResult.fkViolations > 0 && (
                          <p className="text-xs mt-2 p-2 rounded bg-crm-warning/10 border border-crm-warning/40 text-crm-warning leading-6">
                            هشدار: {toPersianDigits(restoreResult.fkViolations)} مغایرت ارتباطی در داده‌ها یافت شد.
                          </p>
                        )}
                        <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-xs text-muted-foreground">
                          {Object.entries(restoreResult.tables).filter(([, c]) => c > 0).map(([t, c]) => (
                            <span key={t} className="bg-crm-bg border border-crm-border rounded px-2 py-0.5">{t}: {toPersianDigits(c)}</span>
                          ))}
                        </div>
                        <Button size="sm" variant="outline" onClick={() => window.location.reload()} className="mt-3 border-crm-border bg-crm-surface" aria-label="بارگذاری مجدد صفحه">
                          بارگذاری مجدد صفحه
                        </Button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </AccordionContent>
          </AccordionItem>
        )}
      </Accordion>

      {/* ── Confirmation dialog for restore ── */}
      <AlertDialog open={restoreConfirmOpen} onOpenChange={setRestoreConfirmOpen}>
        <AlertDialogContent className="bg-crm-bg border border-crm-border" dir="rtl">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-crm-warning">
              <AlertTriangle className="w-5 h-5" />
              بازیابی همه داده‌ها؟
            </AlertDialogTitle>
            <AlertDialogDescription className="leading-7 text-muted-foreground">
              همه داده‌های فعلی سیستم <b className="text-crm-danger">حذف</b> و با محتوای فایل «{restoreFile?.name}» جایگزین می‌شود.
              این عمل قابل بازگشت نیست مگر اینکه از وضعیت فعلی هم پشتیبان بگیرید.
              <br />
              مطمئن هستید؟
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel className="border-crm-border bg-crm-surface">انصراف</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => { e.preventDefault(); handleRestoreUpload(); }}
              disabled={restoring}
              className="bg-crm-warning hover:bg-crm-warning/85 text-white"
            >
              {restoring ? <Loader2 className="animate-spin h-4 w-4 ml-1" /> : <RotateCcw className="w-4 h-4 ml-1" />}
              بله، بازیابی کن
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── M6 FIX: Save button only for ADMIN — MANAGER has read-only access ── */}
      {currentUser?.role === 'ADMIN' ? (
        <div className="flex justify-end pt-2">
          <button onClick={saveSettings} disabled={saving} className="px-6 py-3 text-sm flex items-center gap-2 disabled:opacity-50 bg-gradient-to-r from-crm-primary/25 to-crm-primary/10 border border-crm-primary/50 text-crm-primary rounded-lg font-semibold shadow-[0_0_10px_rgba(59,130,246,0.2)] hover:shadow-[0_0_20px_rgba(59,130,246,0.4)] hover:bg-gradient-to-r hover:from-crm-primary/35 hover:to-crm-primary/15 hover:border-crm-primary/70 transition-all">
            {saving && <Loader2 className="animate-spin h-4 w-4" />}
            {!saving && <Save className="w-4 h-4" />}
            ذخیره تنظیمات
          </button>
        </div>
      ) : currentUser?.role === 'MANAGER' ? (
        <div className="flex justify-end pt-2">
          <span className="text-sm text-muted-foreground border border-crm-border rounded-lg px-4 py-2 bg-crm-surface">
            دسترسی فقط مشاهده — تغییر تنظیمات فقط توسط مدیر سیستم امکان‌پذیر است
          </span>
        </div>
      ) : null}
    </div>
  </motion.div>
  );
}
