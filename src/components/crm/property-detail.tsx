'use client';

import { motion, AnimatePresence } from 'framer-motion';
import React, { useState, useEffect } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { crmToast, crmMessages } from '@/lib/crm-toast';
import { apiGet, apiPost, apiDelete, handleApiResponse, isAuthError, isPermissionError } from '@/lib/api-client';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { ContactLogForm } from './forms/contact-log-form';
import { FollowupForm } from './forms/followup-form';
import { useCRMStore } from '@/lib/store';
import { formatMoney, formatMoneyShort, formatDate, formatPhone, formatRemainingTime, toPersianDigits,
  PROPERTY_TYPE_MAP, DIRECTION_MAP, RENTAL_STATUS_MAP, SALE_STATUS_MAP, CONTRACT_STATUS_MAP,
  REQUIREMENT_STATUS_MAP, FEATURE_LABELS, CUSTOMER_ROLE_MAP, REQUIREMENT_TYPE_MAP, getRentalBadge, getSaleBadge, getMatchBadge, getContractBadge } from '@/lib/utils-crm';
import type { Property, ContactLog, PropertyMatch, PropertyStatusHistory, RentalContract } from '@/types/crm-core';
import { CustomerProfile } from './customer-profile';
import { Home, User, Phone, Calendar, ClipboardList, FileText, Printer, Download, Loader2, Activity, Link2, X, Pencil, Trash2, Plus, StickyNote } from 'lucide-react';
import { parseJsonField, sanitizeNamedItems, sanitizeSpecs, sanitizeFinancials, sanitizeStringList, sanitizeAmenityNotes, type CustomNamedItem, type CustomSpec, type CustomFinancial, type AmenityNotes } from '@/lib/custom-fields';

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

const HEATING_TYPE_MAP: Record<string, string> = {
  CENTRAL: 'شوف مرکزی',
  CENTRAL_HEATING: 'شوف مرکزی',
  PACKAGE: 'پکیج',
  RADIATOR: 'رادیاتور',
  OTHER: 'دیگر',
};

const COOLING_TYPE_MAP: Record<string, string> = {
  CENTRAL_AC: 'کولر مرکزی',
  SPLIT: 'اسپلیت',
  FAN: 'کولر آبی',
  OTHER: 'دیگر',
};

const BATHROOM_TYPE_MAP: Record<string, string> = {
  IRANIAN: 'ایرانی',
  WESTERN: 'فرنگی',
  BOTH: 'ایرانی و فرنگی',
  OTHER: 'دیگر',
};

const KITCHEN_TYPE_MAP: Record<string, string> = {
  OPEN: 'مدرن باز',
  CLOSED: 'مدرن بسته',
  OLD: 'قدیمی',
  OTHER: 'دیگر',
};

const FLOOR_TYPE_MAP: Record<string, string> = {
  CERAMIC: 'سرامیک',
  STONE: 'سنگ',
  PARQUET: 'پارکت',
  MOSAIC: 'موزاییک',
  OTHER: 'دیگر',
};

const OCCUPANCY_STATUS_MAP: Record<string, string> = {
  EMPTY: 'خالی',
  OWNER_OCCUPIED: 'مالک ساکن',
  TENANT_OCCUPIED: 'مستأجر ساکن',
  BEING_EVACUATED: 'در حال تخلیه',
  UNKNOWN: 'نامشخص',
};

interface PropertyDetailProps {
  propertyId: string;
  onClose?: () => void;
  onEdit?: () => void;
  /** Called after a successful delete, so the host can refresh its list. */
  onDeleted?: () => void;
}

export function PropertyDetail({ propertyId, onClose, onEdit, onDeleted }: PropertyDetailProps) {
  const [property, setProperty] = useState<Property | null>(null);
  const [loading, setLoading] = useState(true);
  const [contactLogs, setContactLogs] = useState<ContactLog[]>([]);
  const [contracts, setContracts] = useState<RentalContract[]>([]);
  const [statusHistory, setStatusHistory] = useState<PropertyStatusHistory[]>([]);
  const [matches, setMatches] = useState<PropertyMatch[]>([]);
  const [showLandlordProfile, setShowLandlordProfile] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [showContactLogForm, setShowContactLogForm] = useState(false);
  const [showFollowupForm, setShowFollowupForm] = useState(false);
  const { currentUser } = useCRMStore();

  useEffect(() => { fetchPropertyData(); }, [propertyId]);

  const fetchPropertyData = async () => {
    setLoading(true);
    try {
      // Validate propertyId before making the API call
      if (!propertyId || propertyId === 'undefined' || propertyId === 'null') {
        crmToast.error('شناسه ملک نامعتبر است');
        setLoading(false);
        return;
      }

      const propRes = await apiGet(`/api/properties/${propertyId}`);

      // Check if response is not OK before trying to parse
      if (!propRes.ok) {
        let errorMsg = 'خطا در دریافت اطلاعات ملک';
        try {
          const errData = await propRes.json();
          errorMsg = errData.error || errorMsg;
        } catch {
          // Non-JSON error response
          errorMsg = `خطای سرور (کد ${propRes.status})`;
        }
        crmToast.error(errorMsg);
        setLoading(false);
        return;
      }

      // Safely parse JSON response
      let propData: any;
      try {
        propData = await propRes.json();
      } catch {
        crmToast.error('پاسخ سرور نامعتبر است — ساختار JSON صحیح نیست');
        setLoading(false);
        return;
      }

      // Ensure BigInt-serialized string fields are converted to numbers for display
      if (propData.rentalInfo) {
        if (typeof propData.rentalInfo.mortgageAmount === 'string') propData.rentalInfo.mortgageAmount = Number(propData.rentalInfo.mortgageAmount);
        if (typeof propData.rentalInfo.rentAmount === 'string') propData.rentalInfo.rentAmount = Number(propData.rentalInfo.rentAmount);
        if (typeof propData.rentalInfo.minMortgage === 'string') propData.rentalInfo.minMortgage = Number(propData.rentalInfo.minMortgage);
        if (typeof propData.rentalInfo.maxRent === 'string') propData.rentalInfo.maxRent = Number(propData.rentalInfo.maxRent);
      }
      if (propData.saleInfo) {
        if (typeof propData.saleInfo.totalPrice === 'string') propData.saleInfo.totalPrice = Number(propData.saleInfo.totalPrice);
        if (typeof propData.saleInfo.pricePerSqm === 'string') propData.saleInfo.pricePerSqm = Number(propData.saleInfo.pricePerSqm);
        if (typeof propData.saleInfo.loanAmount === 'string') propData.saleInfo.loanAmount = Number(propData.saleInfo.loanAmount);
      }
      // Convert BigInt-serialized contract fields
      if (Array.isArray(propData.contracts)) {
        for (const c of propData.contracts) {
          if (c.mortgageAmount && typeof c.mortgageAmount === 'string') c.mortgageAmount = Number(c.mortgageAmount);
          if (c.rentAmount && typeof c.rentAmount === 'string') c.rentAmount = Number(c.rentAmount);
        }
      }
      // Convert BigInt-serialized match fields
      if (Array.isArray(propData.matches)) {
        for (const m of propData.matches) {
          if (m.matchScore && typeof m.matchScore === 'string') m.matchScore = Number(m.matchScore);
        }
      }

      setProperty(propData);

      if (propData.landlordId) {
        try {
          const clData = await handleApiResponse(await apiGet(`/api/contact-logs?customerId=${propData.landlordId}&pageSize=20`));
          setContactLogs((clData.data || [] as ContactLog[]));
        } catch { /* non-critical: ignore contact log fetch errors */ }
      }

      try {
        const conData = await handleApiResponse(await apiGet(`/api/contracts?propertyId=${propertyId}&pageSize=20`));
        const conList = conData.data || [];
        // Convert BigInt-serialized contract fields
        for (const c of conList) {
          if (c.mortgageAmount && typeof c.mortgageAmount === 'string') c.mortgageAmount = Number(c.mortgageAmount);
          if (c.rentAmount && typeof c.rentAmount === 'string') c.rentAmount = Number(c.rentAmount);
        }
        setContracts((conList as RentalContract[]));
      } catch { /* non-critical: ignore contract fetch errors */ }

      try {
        const shData = await handleApiResponse(await apiGet(`/api/properties/${propertyId}/status-history`));
        setStatusHistory(Array.isArray(shData) ? shData : []);
      } catch { /* non-critical: ignore status history fetch errors */ }

      try {
        const mData = await handleApiResponse(await apiGet(`/api/requirements?pageSize=50`));
        const reqs = mData.data || [];
        const relevantMatches = (reqs as any[]).filter((r: any) => r.matches?.some((m: any) => m.propertyId === propertyId));
        setMatches(relevantMatches);
      } catch { /* non-critical: ignore matches fetch errors */ }
    } catch(e: any) { crmToast.error(e.message || crmMessages.fetchFailed); }
    finally { setLoading(false); }
  };

  // ===== PRINT FUNCTIONALITY =====
  const handlePrint = (mode: 'full' | 'summary' = 'full') => {
    if (!property) return;
    const isRental = property.listingType === 'rental';
    const isSummary = mode === 'summary';
    const ri = property.rentalInfo;
    const si = property.saleInfo;
    // Custom manual entries for print output
    const pCustomAmenities = sanitizeNamedItems(property.customAmenities);
    const pAmenityNotes = sanitizeAmenityNotes(property.amenityNotes);
    const pCustomSpecs = sanitizeSpecs(property.customSpecs);
    const pCustomFeatures = sanitizeNamedItems(property.customFeatures);
    const pCustomFinancials = sanitizeFinancials(property.customFinancials);
    const pCustomRestrictions = sanitizeStringList(property.customRestrictions);
    const notesRows = Object.entries(pAmenityNotes).filter(([k, v]) => v && FEATURE_LABELS[k]).map(([k, v]) => `<tr><th>${FEATURE_LABELS[k]} (توضیحات)</th><td>${v}</td></tr>`).join('');
    const specRows = pCustomSpecs.map(s => `<tr><th>${s.name}</th><td>${s.value}</td></tr>`).join('');
    const customAmenityRows = pCustomAmenities.map(a => `<tr><th>${a.name}</th><td>${a.description || '—'}</td></tr>`).join('');
    const featureRows = pCustomFeatures.map(f => `<tr><th>${f.name}</th><td>${f.description || '—'}</td></tr>`).join('');
    const financialRows = pCustomFinancials.map(f => `<tr><th>${f.name}</th><td>${f.amount ? formatMoney(parseInt(f.amount)) : '—'}</td></tr>`).join('');
    const restrictionRow = pCustomRestrictions.length ? `<tr><th>محدودیت‌های دستی</th><td>${pCustomRestrictions.join('، ')}</td></tr>` : '';

    // ── Summary print: condensed version with key info only ──
    const summaryContent = `
      <!DOCTYPE html>
      <html dir="rtl" lang="fa">
      <head>
        <meta charset="UTF-8">
        <title>چاپ خلاصه ملک ${property.code}</title>
        <style>
          body { font-family: 'Vazirmatn', 'Noto Sans SC', Tahoma, sans-serif; padding: 15mm; direction: rtl; font-size: 10pt; }
          .header { border-bottom: 2px solid #333; padding-bottom: 8px; margin-bottom: 15px; text-align: center; }
          .header h1 { font-size: 14pt; margin: 0; }
          .header p { font-size: 9pt; color: #666; }
          table { width: 100%; border-collapse: collapse; margin: 10px 0; }
          td, th { border: 1px solid #ccc; padding: 5px 8px; text-align: right; font-size: 9pt; }
          th { background: #f5f5f5; font-weight: bold; width: 30%; }
          .footer { border-top: 1px solid #333; margin-top: 20px; padding-top: 8px; font-size: 8pt; text-align: center; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>خلاصه ملک ${property.code}</h1>
          <p>${isRental ? 'اجاره' : 'فروش'} | ${PROPERTY_TYPE_MAP[property.propertyType]} | ${formatDate(new Date())}</p>
        </div>
        <table>
          <tr><th>عنوان</th><td>${property.title}</td></tr>
          <tr><th>منطقة</th><td>${property.region?.name || '—'} ${property.neighborhood?.name ? '- ' + property.neighborhood?.name : ''}</td></tr>
          <tr><th>متراژ</th><td>${property.buildingArea || '—'} متر</td></tr>
          <tr><th>خواب</th><td>${property.bedrooms || '—'}</td></tr>
          <tr><th>طبقه</th><td>${property.floor || '—'}</td></tr>
        </table>
        <table>
          ${isRental && ri ? `
          <tr><th>مبلغ رهن</th><td>${formatMoney(ri.mortgageAmount)}</td></tr>
          <tr><th>مبلغ اجاره</th><td>${formatMoney(ri.rentAmount)}</td></tr>
          <tr><th>وضعیت</th><td>${RENTAL_STATUS_MAP[ri.fileStatus]}</td></tr>` : si ? `
          <tr><th>قیمت کل</th><td>${formatMoney(si.totalPrice)}</td></tr>
          <tr><th>قیمت متر</th><td>${formatMoney(si.pricePerSqm)}</td></tr>
          <tr><th>سند</th><td>${DEED_TYPE_MAP[si.deedType as string] || si.deedType || '—'}</td></tr>
          <tr><th>وضعیت</th><td>${SALE_STATUS_MAP[si.fileStatus]}</td></tr>` : ''}
        </table>
        <table>
          <tr><th>مالک</th><td>${property.landlord?.fullName || '—'}</td></tr>
          <tr><th>تلفن</th><td>${property.landlord?.phonePrimary || '—'}</td></tr>
        </table>
        <div class="footer">CRM هوشمند مدیریت املاک | مشاور: ${property.consultant?.name || '—'}</div>
      </body>
      </html>
    `;

    const printContent = isSummary ? summaryContent : `
      <!DOCTYPE html>
      <html dir="rtl" lang="fa">
      <head>
        <meta charset="UTF-8">
        <title>چاپ ملک ${property.code}</title>
        <style>
          body { font-family: 'Vazirmatn', 'Noto Sans SC', Tahoma, sans-serif; padding: 20mm; direction: rtl; }
          .header { border-bottom: 2px solid #333; padding-bottom: 10px; margin-bottom: 20px; text-align: center; }
          .header h1 { font-size: 18pt; margin: 0; }
          .header p { font-size: 10pt; color: #666; }
          table { width: 100%; border-collapse: collapse; margin: 15px 0; }
          td, th { border: 1px solid #ccc; padding: 6px 10px; text-align: right; font-size: 10pt; }
          th { background: #f5f5f5; font-weight: bold; width: 30%; }
          .section-title { font-size: 12pt; font-weight: bold; margin: 15px 0 5px; border-bottom: 1px solid #ccc; }
          .features { display: flex; gap: 5px; flex-wrap: wrap; }
          .feature { background: #f0f0f0; padding: 3px 8px; border-radius: 4px; font-size: 9pt; }
          .footer { border-top: 1px solid #333; margin-top: 30px; padding-top: 10px; font-size: 8pt; text-align: center; }
          .page-num { text-align: center; font-size: 8pt; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>CRM مدیریت املاک</h1>
          <p>کد ملک: ${property.code} | ${isRental ? 'اجاره' : 'فروش'} | ${PROPERTY_TYPE_MAP[property.propertyType]} | ${formatDate(new Date())}</p>
        </div>

        <div class="section-title">مشخصات پایه</div>
        <table>
          <tr><th>عنوان</th><td>${property.title}</td></tr>
          <tr><th>نوع ملک</th><td>${PROPERTY_TYPE_MAP[property.propertyType]}</td></tr>
          <tr><th>منطقة</th><td>${property.region?.name || '—'}</td></tr>
          <tr><th>محله</th><td>${property.neighborhood?.name || '—'}</td></tr>
          <tr><th>جهت</th><td>${DIRECTION_MAP[property.direction as string] || '—'}</td></tr>
          <tr><th>آدرس</th><td>${property.address || '—'}</td></tr>
        </table>

        <div class="section-title">مشخصات ساختمان</div>
        <table>
          <tr><th>سال ساخت</th><td>${property.yearBuilt || '—'}</td></tr>
          <tr><th>متراژ بنا</th><td>${property.buildingArea || '—'} متر</td></tr>
          <tr><th>متراژ زمین</th><td>${property.landArea || '—'} متر</td></tr>
          <tr><th>متراژ پذیرایی</th><td>${property.receptionArea || '—'} متر</td></tr>
          <tr><th>اتاق خواب</th><td>${property.bedrooms || '—'}</td></tr>
          <tr><th>طبقه</th><td>${property.floor || '—'}</td></tr>
          <tr><th>تعداد طبقات</th><td>${property.totalFloors || '—'}</td></tr>
          <tr><th>وضعیت سکونت</th><td>${property.occupancyStatus === 'EMPTY' ? 'خالی' : property.occupancyStatus === 'OWNER_OCCUPIED' ? 'مالک ساکن' : property.occupancyStatus === 'TENANT_OCCUPIED' ? 'مستأجر ساکن' : '—'}</td></tr>
          ${specRows}
        </table>

        <div class="section-title">امکانات</div>
        <div class="features">
          ${Object.entries(FEATURE_LABELS).map(([key, label]) => property[key] ? `<span class="feature">${label}</span>` : '').join('')}
          ${property.otherFeatures ? `<span class="feature">${property.otherFeatures}</span>` : ''}
          ${pCustomAmenities.map(a => `<span class="feature">${a.name}</span>`).join('')}
          ${pCustomFeatures.map(f => `<span class="feature">${f.name}</span>`).join('')}
        </div>
        ${(notesRows || customAmenityRows || featureRows) ? `<table>${notesRows}${customAmenityRows}${featureRows}</table>` : ''}

        <div class="section-title">اطلاعات مالی</div>
        ${isRental && ri ? `
        <table>
          <tr><th>نوع واگذاری</th><td>${ri.transferType === 'FULL_MORTGAGE' ? 'رهن کامل' : 'رهن و اجاره'}</td></tr>
          <tr><th>مبلغ رهن</th><td>${formatMoney(ri.mortgageAmount)}</td></tr>
          <tr><th>مبلغ اجاره</th><td>${formatMoney(ri.rentAmount)}</td></tr>
          <tr><th>قابل تبدیل</th><td>${ri.convertible ? 'بله' : 'نه'}</td></tr>
          ${ri.evacuationDate ? `<tr><th>تاریخ تخلیه</th><td>${formatDate(ri.evacuationDate)}</td></tr>` : ''}
          <tr><th>وضعیت</th><td>${RENTAL_STATUS_MAP[ri.fileStatus]}</td></tr>
        </table>` : si ? `
        <table>
          <tr><th>قیمت کل</th><td>${formatMoney(si.totalPrice)}</td></tr>
          <tr><th>قیمت هر متر</th><td>${formatMoney(si.pricePerSqm)}</td></tr>
          <tr><th>سند</th><td>${DEED_TYPE_MAP[si.deedType as string] || si.deedType || '—'}</td></tr>
          <tr><th>وضعیت</th><td>${SALE_STATUS_MAP[si.fileStatus]}</td></tr>
          ${si.hasLoan ? `<tr><th>وام</th><td>دارد ${si.loanAmount ? '(' + formatMoney(si.loanAmount) + ')' : ''}</td></tr>` : ''}
          ${si.exchangeable ? `<tr><th>معاوضه</th><td>قابل معاوضه ${si.exchangeConditions ? '(' + si.exchangeConditions + ')' : ''}</td></tr>` : ''}
          ${si.evacuationDate ? `<tr><th>تاریخ تخلیه</th><td>${formatDate(si.evacuationDate)}</td></tr>` : ''}
          ${si.occupancyStatus ? `<tr><th>وضعیت سکونت</th><td>${OCCUPANCY_STATUS_MAP[si.occupancyStatus] || si.occupancyStatus}</td></tr>` : ''}
        </table>` : ''}
        ${(financialRows || restrictionRow) ? `<table>${financialRows}${restrictionRow}</table>` : ''}

        <div class="section-title">اطلاعات مالک</div>
        <table>
          <tr><th>نام مالک</th><td>${property.landlord?.fullName || '—'}</td></tr>
          <tr><th>تلفن اصلی</th><td>${property.landlordPhonePrimary || property.landlord?.phonePrimary || '—'}</td></tr>
          <tr><th>تلفن ثانویه</th><td>${property.landlordPhoneSecondary || property.landlord?.phoneSecondary || '—'}</td></tr>
        </table>

        <div class="footer">
          چاپ شده توسط: ${property.consultant?.name || '—'} | تاریخ چاپ: ${formatDate(new Date())} | CRM هوشمند مدیریت املاک
        </div>
        <div class="page-num">صفحه ۱ از ۱</div>
      </body>
      </html>
    `;

    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(printContent);
      printWindow.document.close();
      printWindow.focus();
      setTimeout(() => { printWindow.print(); }, 300);
    }
  };

  // ===== EXPORT FUNCTIONALITY =====
  const handleExport = async (exportFormat: 'full' | 'summary' | React.MouseEvent = 'full') => {
    if (!property) return;
    try {
      const fmt = typeof exportFormat === 'string' ? exportFormat : 'full';
      const isRental = property.listingType === 'rental';
      const moduleName = isRental ? 'properties-rental' : 'properties-sale';
      // Use GET with ids param for single property export
      const params = new URLSearchParams();
      params.set('module', moduleName);
      params.set('format', fmt);
      params.set('ids', propertyId);
      const res = await apiGet(`/api/excel?${params.toString()}`);
      if (isAuthError(res)) { useCRMStore.getState().logout(); crmToast.error('نشست شما منقضی شده'); return; }
      if (isPermissionError(res)) { crmToast.error('شما دسترسی لازم برای این عملیات را ندارید'); return; }
      if (res.ok) { const blob = await res.blob(); const url = window.URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `property-${propertyId}-${fmt}.xlsx`; a.click(); window.URL.revokeObjectURL(url); crmToast.success(crmMessages.exportDownloaded); }
      else { const errData = await res.json().catch(() => null); crmToast.error(errData?.error || crmMessages.serverError); }
    } catch { crmToast.error(crmMessages.serverError); }
  };

  if (loading) return <div className="space-y-4"><div className="crm-skeleton h-32" /><div className="crm-skeleton h-20" /></div>;
  if (!property) return (
    <div className="crm-empty-state">
      <div className="crm-empty-state-icon"><Home className="w-5 h-5" /></div>
      <p className="crm-empty-state-title">ملک یافت نشد</p>
      <p className="crm-empty-state-description">ملک مورد نظر در سیستم یافت نشد</p>
    </div>
  );

  const isRental = property.listingType === 'rental';
  const rentalInfo = property.rentalInfo;
  const saleInfo = property.saleInfo;

  // ── Custom manual entries (parsed from JSON strings) ──
  const customAmenitiesList = sanitizeNamedItems(property.customAmenities);
  const amenityNotesMap = sanitizeAmenityNotes(property.amenityNotes);
  const customSpecsList = sanitizeSpecs(property.customSpecs);
  const customFeaturesList = sanitizeNamedItems(property.customFeatures);
  const customFinancialsList = sanitizeFinancials(property.customFinancials);
  const customRestrictionsList = sanitizeStringList(property.customRestrictions);
  const hasAmenityNote = (key: string) => !!(amenityNotesMap[key] && amenityNotesMap[key].trim());

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>
    <div className="space-y-6" dir="rtl">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold crm-text-primary">{property.code} — {property.title}</h2>
          <div className="flex gap-2 mt-2">
            <span className="crm-badge-active">{PROPERTY_TYPE_MAP[property.propertyType]}</span>
            <span className="crm-badge-negotiating">{isRental ? 'اجاره' : 'فروش'}</span>
            <span className={isRental ? getRentalBadge(rentalInfo?.fileStatus ?? "") : getSaleBadge(saleInfo?.fileStatus ?? "")}>
              {isRental ? RENTAL_STATUS_MAP[rentalInfo?.fileStatus as string] : SALE_STATUS_MAP[saleInfo?.fileStatus as string]}
            </span>
          </div>
        </div>
        <div className="flex gap-2">
          {onEdit && <Button size="sm" className="crm-btn-primary" onClick={onEdit}><Pencil className="w-4 h-4 ms-1" />ویرایش</Button>}
          <Button size="sm" className="crm-btn-danger" onClick={() => setDeleteConfirm(true)}><Trash2 className="w-4 h-4 ms-1" />حذف</Button>
          <Button size="sm" className="crm-btn-primary" onClick={handleExport}><Download className="w-4 h-4 ms-1" />خروجی Excel</Button>
          <Button size="sm" className="crm-btn-primary" onClick={() => handlePrint()}><Printer className="w-4 h-4 ms-1" />چاپ</Button>
          {onClose && <Button size="sm" variant="ghost" onClick={onClose} className="text-crm-danger hover:bg-crm-danger/10"><X className="w-4 h-4 ms-1" />بستن</Button>}
        </div>
      </motion.div>

      <Tabs defaultValue="info" className="w-full">
        <TabsList className="w-full grid grid-cols-4 lg:grid-cols-7 bg-crm-surface border border-crm-border">
          <TabsTrigger value="info" className="data-[state=active]:bg-crm-primary/15 data-[state=active]:text-crm-primary data-[state=active]:border-b-2 data-[state=active]:border-crm-primary text-muted-foreground hover:text-crm-primary/70">اطلاعات کامل</TabsTrigger>
          <TabsTrigger value="landlord" className="data-[state=active]:bg-crm-primary/15 data-[state=active]:text-crm-primary data-[state=active]:border-b-2 data-[state=active]:border-crm-primary text-muted-foreground hover:text-crm-primary/70">مالک</TabsTrigger>
          <TabsTrigger value="contacts" className="data-[state=active]:bg-crm-primary/15 data-[state=active]:text-crm-primary data-[state=active]:border-b-2 data-[state=active]:border-crm-primary text-muted-foreground hover:text-crm-primary/70">تماس‌ها</TabsTrigger>
          <TabsTrigger value="status" className="data-[state=active]:bg-crm-primary/15 data-[state=active]:text-crm-primary data-[state=active]:border-b-2 data-[state=active]:border-crm-primary text-muted-foreground hover:text-crm-primary/70">تاریخچه وضعیت</TabsTrigger>
          <TabsTrigger value="matches" className="data-[state=active]:bg-crm-primary/15 data-[state=active]:text-crm-primary data-[state=active]:border-b-2 data-[state=active]:border-crm-primary text-muted-foreground hover:text-crm-primary/70">درخواست‌های منطبق</TabsTrigger>
          <TabsTrigger value="contracts" className="data-[state=active]:bg-crm-primary/15 data-[state=active]:text-crm-primary data-[state=active]:border-b-2 data-[state=active]:border-crm-primary text-muted-foreground hover:text-crm-primary/70">قراردادها</TabsTrigger>
          <TabsTrigger value="export" className="data-[state=active]:bg-crm-primary/15 data-[state=active]:text-crm-primary data-[state=active]:border-b-2 data-[state=active]:border-crm-primary text-muted-foreground hover:text-crm-primary/70">خروجی</TabsTrigger>
        </TabsList>

        {/* Full Info */}
        <TabsContent value="info">
          <div className="space-y-6">
            {/* Position & Address */}
            <div className="crm-card crm-card-accent crm-hover-glow p-5">
              <h3 className="text-sm font-bold crm-text-primary mb-4">موقعیت و آدرس</h3>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
                <div className="text-muted-foreground">منطقه: <span className="text-crm-primary font-bold">{property.region?.name}</span></div>
                <div className="text-muted-foreground">محله: <span className="text-crm-primary font-bold">{property.neighborhood?.name || '—'}</span></div>
                <div className="text-muted-foreground">جهت: <span className="text-crm-success font-bold">{DIRECTION_MAP[property.direction as string] || '—'}</span></div>
                <div className="md:col-span-3 text-muted-foreground">آدرس: <span className="text-crm-primary font-bold">{property.address || '—'}</span></div>
              </div>
            </div>

            {/* Building Specs */}
            <div className="crm-card crm-card-accent crm-hover-glow p-5">
              <h3 className="text-sm font-bold crm-text-primary mb-4">مشخصات ساختمان</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                <div className="text-muted-foreground">سال ساخت: <span className="text-crm-success font-bold">{property.yearBuilt || '—'}</span></div>
                <div className="text-muted-foreground">متراژ بنا: <span className="text-crm-success font-bold">{property.buildingArea || '—'} متر</span></div>
                <div className="text-muted-foreground">متراژ زمین: <span className="text-crm-success font-bold">{property.landArea || '—'} متر</span></div>
                <div className="text-muted-foreground">متراژ پذیرایی: <span className="text-crm-success font-bold">{property.receptionArea || '—'} متر</span></div>
                <div className="text-muted-foreground">خواب: <span className="text-crm-primary font-bold">{property.bedrooms || '—'}</span></div>
                <div className="text-muted-foreground">طبقه: <span className="text-crm-primary font-bold">{property.floor || '—'}</span></div>
                <div className="text-muted-foreground">تعداد طبقات: <span className="text-crm-primary font-bold">{property.totalFloors || '—'}</span></div>
                <div className="text-muted-foreground">واحد در طبقه: <span className="text-crm-primary font-bold">{property.unitsPerFloor || '—'}</span></div>
                <div className="text-muted-foreground">طول بر: <span className="text-crm-primary font-bold">{property.lengthBr || '—'}</span></div>
                <div className="text-muted-foreground">عرض گذر: <span className="text-crm-primary font-bold">{property.passageWidth || '—'}</span></div>
                <div className="text-muted-foreground">نما: <span className="text-crm-primary font-bold">{property.buildingFacade || '—'}</span></div>
                <div className="text-muted-foreground">زیرزمین: <span className="text-crm-success font-bold">{property.hasBasement ? 'دارد' : 'ندارد'}</span></div>
                <div className="text-muted-foreground">وضعیت سکونت: <span className="text-crm-warning font-bold">{OCCUPANCY_STATUS_MAP[property.occupancyStatus as string] || '—'}</span></div>
                <div className="text-muted-foreground">نفرات مجاز: <span className="text-crm-primary font-bold">{property.maxOccupants || '—'}</span></div>
              </div>
              {customSpecsList.length > 0 && (
                <div className="mt-3 pt-3 border-t border-crm-border/30">
                  <p className="text-xs text-muted-foreground mb-2">مشخصات دستی:</p>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                    {customSpecsList.map((s: CustomSpec, i: number) => (
                      <div key={i} className="text-muted-foreground">{s.name}: <span className="text-crm-primary font-bold">{s.value}</span></div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Features */}
            <div className="crm-card crm-card-accent crm-hover-glow p-5">
              <h3 className="text-sm font-bold crm-text-primary mb-4">امکانات</h3>
              <div className="flex flex-wrap gap-2">
                {Object.entries(FEATURE_LABELS).map(([key, label]) => property[key] && (
                  <span key={key} className="crm-badge-active text-xs shrink-0 leading-4 inline-flex items-center gap-1">{label}{hasAmenityNote(key) && <StickyNote className="w-3 h-3" />}</span>
                ))}
                {property.otherFeatures && <span className="crm-badge-internal text-xs shrink-0 leading-4">{property.otherFeatures}</span>}
              </div>
              {Object.keys(amenityNotesMap).filter(k => amenityNotesMap[k] && FEATURE_LABELS[k]).length > 0 && (
                <div className="mt-3 space-y-1">
                  {Object.entries(amenityNotesMap).filter(([k, v]) => v && FEATURE_LABELS[k]).map(([k, v]) => (
                    <div key={k} className="text-sm text-muted-foreground flex items-start gap-1.5">
                      <StickyNote className="w-3.5 h-3.5 mt-0.5 text-crm-warning shrink-0" />
                      <span><span className="text-crm-primary font-bold">{FEATURE_LABELS[k]}:</span> {v}</span>
                    </div>
                  ))}
                </div>
              )}
              {customAmenitiesList.length > 0 && (
                <div className="mt-3">
                  <p className="text-xs text-muted-foreground mb-2">امکانات دستی:</p>
                  <div className="space-y-1">
                    {customAmenitiesList.map((a: CustomNamedItem, i: number) => (
                      <div key={i} className="text-sm text-muted-foreground flex items-start gap-1.5 flex-wrap">
                        <span className="crm-badge-active text-xs shrink-0 leading-4">{a.name}</span>
                        {a.description && <span className="text-xs">{a.description}</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {customFeaturesList.length > 0 && (
                <div className="mt-3">
                  <p className="text-xs text-muted-foreground mb-2">ویژگی‌های تکمیلی تجهیزات:</p>
                  <div className="space-y-1">
                    {customFeaturesList.map((f: CustomNamedItem, i: number) => (
                      <div key={i} className="text-sm text-muted-foreground flex items-start gap-1.5 flex-wrap">
                        <span className="crm-badge-negotiating text-xs shrink-0 leading-4">{f.name}</span>
                        {f.description && <span className="text-xs">{f.description}</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {property.heatingType && <div className="mt-3 text-sm text-muted-foreground">گرمایش: <span className="text-crm-success font-bold">{HEATING_TYPE_MAP[property.heatingType] || property.heatingType}</span></div>}
              {property.coolingType && <div className="text-sm text-muted-foreground">سرمایش: <span className="text-crm-success font-bold">{COOLING_TYPE_MAP[property.coolingType] || property.coolingType}</span></div>}
              {property.bathroomType && <div className="text-sm text-muted-foreground">سرویس: <span className="text-crm-primary font-bold">{BATHROOM_TYPE_MAP[property.bathroomType] || property.bathroomType}</span></div>}
              {property.kitchenType && <div className="text-sm text-muted-foreground">آشپزخانه: <span className="text-crm-primary font-bold">{KITCHEN_TYPE_MAP[property.kitchenType] || property.kitchenType}</span></div>}
              {property.floorType && <div className="text-sm text-muted-foreground">کف‌پوش: <span className="text-crm-primary font-bold">{FLOOR_TYPE_MAP[property.floorType] || property.floorType}</span></div>}
            </div>

            {/* Financial Info */}
            <div className="crm-card crm-card-accent crm-hover-glow p-5">
              <h3 className="text-sm font-bold crm-text-primary mb-4">اطلاعات مالی</h3>
              {isRental && rentalInfo ? <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                <div className="text-muted-foreground">نوع: <span className="text-crm-primary font-bold">{rentalInfo.transferType === 'FULL_MORTGAGE' ? 'رهن کامل' : 'رهن و اجاره'}</span></div>
                <div className="text-muted-foreground">رهن: <span className="text-crm-success font-bold">{formatMoneyShort(rentalInfo.mortgageAmount)}</span></div>
                <div className="text-muted-foreground">اجاره: <span className="text-crm-success font-bold">{formatMoneyShort(rentalInfo.rentAmount)}</span></div>
                <div className="text-muted-foreground">قابل تبدیل: <span className="text-crm-success font-bold">{rentalInfo.convertible ? 'بله' : 'نه'}</span></div>
                {rentalInfo.onlyFamily && <div className="crm-badge-warning text-xs shrink-0 leading-4">فقط خانواده</div>}
                {rentalInfo.petAllowed && <div className="crm-badge-active text-xs shrink-0 leading-4">حیوان مجاز</div>}
                {rentalInfo.minMortgage && <div className="text-muted-foreground">حداقل رهن: <span className="text-crm-success font-bold">{formatMoneyShort(rentalInfo.minMortgage)}</span></div>}
                {rentalInfo.maxRent && <div className="text-muted-foreground">حداکثر اجاره: <span className="text-crm-success font-bold">{formatMoneyShort(rentalInfo.maxRent)}</span></div>}
                {rentalInfo.paymentMethod && <div className="text-muted-foreground">پرداخت: <span className="text-crm-primary font-bold">{rentalInfo.paymentMethod === 'CASH' ? 'نقدی' : rentalInfo.paymentMethod === 'CARD' ? 'کارت' : rentalInfo.paymentMethod === 'CHECK' ? 'چک' : rentalInfo.paymentMethod === 'BANK_TRANSFER' ? 'شبا' : rentalInfo.paymentMethod}</span></div>}
                {rentalInfo.evacuationDate && <div className="text-muted-foreground">تاریخ تخلیه: <span className="text-crm-warning font-bold">{formatDate(rentalInfo.evacuationDate)}</span></div>}
              </div> : saleInfo ? <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
                <div className="text-muted-foreground">قیمت کل: <span className="text-crm-success font-bold">{formatMoneyShort(saleInfo.totalPrice)}</span></div>
                <div className="text-muted-foreground">قیمت متر: <span className="text-crm-success font-bold">{formatMoneyShort(saleInfo.pricePerSqm)}</span></div>
                {saleInfo.deedType && <div className="text-muted-foreground">سند: <span className="text-crm-primary font-bold">{DEED_TYPE_MAP[saleInfo.deedType] || saleInfo.deedType}</span></div>}
                {saleInfo.hasLoan && <div className="text-muted-foreground">وام: <span className="text-crm-warning font-bold">{formatMoneyShort(saleInfo.loanAmount)}</span></div>}
                {saleInfo.exchangeable && <span className="crm-badge-negotiating text-xs shrink-0 leading-4">قابل معاوضه</span>}
                {saleInfo.evacuationDate && <div className="text-muted-foreground">تاریخ تخلیه: <span className="text-crm-warning font-bold">{formatDate(saleInfo.evacuationDate)}</span></div>}
              </div> : <div className="text-muted-foreground">اطلاعات مالی موجود نیست</div>}
              {customFinancialsList.length > 0 && (
                <div className="mt-3 pt-3 border-t border-crm-border/30">
                  <p className="text-xs text-muted-foreground mb-2">موارد مالی دستی:</p>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
                    {customFinancialsList.map((f: CustomFinancial, i: number) => (
                      <div key={i} className="text-muted-foreground">{f.name}: <span className="text-crm-success font-bold">{f.amount ? formatMoney(parseInt(f.amount)) : '—'}</span></div>
                    ))}
                  </div>
                </div>
              )}
              {customRestrictionsList.length > 0 && (
                <div className="mt-3 pt-3 border-t border-crm-border/30">
                  <p className="text-xs text-muted-foreground mb-2">محدودیت‌های دستی:</p>
                  <div className="flex flex-wrap gap-2">
                    {customRestrictionsList.map((r: string, i: number) => (
                      <span key={i} className="crm-badge-warning text-xs shrink-0 leading-4">{r}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {property.internalNotes && <div className="crm-card crm-card-accent p-5">
              <h3 className="text-sm font-bold crm-text-primary mb-4">توضیحات داخلی</h3>
              <p className="text-sm text-muted-foreground">{property.internalNotes}</p>
            </div>}
            {property.publicDescription && <div className="crm-card crm-card-accent p-5">
              <h3 className="text-sm font-bold crm-text-primary mb-4">توضیحات قابل نمایش</h3>
              <p className="text-sm text-muted-foreground">{property.publicDescription}</p>
            </div>}
          </div>
        </TabsContent>

        {/* Landlord */}
        <TabsContent value="landlord">
          {property.landlord ? <div className="crm-card crm-card-accent p-5">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-crm-primary/15 border border-crm-primary/30 text-crm-primary rounded-full flex items-center justify-center font-bold">{property.landlord.fullName.charAt(0)}</div>
              <div>
                <h3 className="font-medium text-crm-primary">{property.landlord.fullName}</h3>
                <p className="text-sm text-muted-foreground" dir="ltr">{formatPhone(property.landlordPhonePrimary || property.landlord.phonePrimary)}</p>
                {property.landlordPhoneSecondary && <p className="text-sm text-muted-foreground" dir="ltr">{formatPhone(property.landlordPhoneSecondary)}</p>}
              </div>
              <div className="flex items-center gap-2 ms-auto">
                <Button size="sm" variant="outline" className="border-blue-400/30 text-blue-600 hover:bg-blue-400/10" onClick={() => setShowFollowupForm(true)}>
                  <Calendar className="w-3.5 h-3.5 ms-1" />پیگیری مالک
                </Button>
                <Button size="sm" className="crm-btn-primary" onClick={() => setShowLandlordProfile(true)}>پروفایل کامل</Button>
              </div>
            </div>
          </div> : <div className="text-muted-foreground p-4 crm-card crm-card-accent">مالک ثبت نشده</div>}
        </TabsContent>

        {/* Contact Logs */}
        <TabsContent value="contacts">
          <div className="space-y-3">
            <motion.button whileHover={{ scale: 1.03, boxShadow: '0 0 15px rgba(59,130,246,0.2)' }} whileTap={{ scale: 0.97 }} className="crm-btn-primary px-3 py-2 rounded-md text-sm flex items-center gap-1.5 mb-3" onClick={() => setShowContactLogForm(true)}>
              <Plus className="w-4 h-4" />ثبت تماس
            </motion.button>
            {contactLogs.length === 0 ? <div className="text-muted-foreground p-4 crm-card crm-card-accent text-center">تماس ثبت نشده</div> : contactLogs.map(cl => (
              <div key={cl.id} className="crm-card crm-card-accent p-4 border border-crm-border">
                <div className="flex justify-between mb-2">
                  <span className="crm-badge-negotiating text-xs shrink-0 leading-4">{cl.contactType === 'OUTBOUND_CALL' ? 'تماس خروجی' : cl.contactType === 'INBOUND_CALL' ? 'تماس ورودی' : cl.contactType === 'SMS' ? 'پیامک' : cl.contactType === 'IN_PERSON' ? 'حضوری' : cl.contactType}</span>
                  <span className="text-xs text-muted-foreground">{formatDate(cl.date)}</span>
                </div>
                {cl.summary && <p className="text-sm text-muted-foreground">{cl.summary}</p>}
                {cl.result && <p className="text-xs text-crm-primary/80">نتیجه: {cl.result}</p>}
                {cl.customerResponse && <p className="text-xs text-crm-warning/70">پاسخ: {cl.customerResponse}</p>}
              </div>
            ))}
          </div>
        </TabsContent>

        {/* Status History */}
        <TabsContent value="status">
          <div className="space-y-3">
            {statusHistory.length === 0 ? <div className="text-muted-foreground p-4 crm-card crm-card-accent text-center">تاریخچه وضعیت ثبت نشده (وضعیت فعلی: {isRental ? RENTAL_STATUS_MAP[rentalInfo?.fileStatus as string] : SALE_STATUS_MAP[saleInfo?.fileStatus as string]})</div> :
            statusHistory.map(sh => <div key={sh.id} className="crm-card crm-card-accent p-4 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-crm-primary">تغییر وضعیت</p>
                <p className="text-xs text-muted-foreground">
                  {sh.oldStatus ? `${isRental ? RENTAL_STATUS_MAP[sh.oldStatus] : SALE_STATUS_MAP[sh.oldStatus]} → ` : ''}
                  <span className="text-crm-success">{isRental ? RENTAL_STATUS_MAP[sh.newStatus] || sh.newStatus : SALE_STATUS_MAP[sh.newStatus] || sh.newStatus}</span>
                </p>
                {sh.note && <p className="text-xs text-muted-foreground">{sh.note}</p>}
              </div>
              <div className="text-xs text-muted-foreground">{formatDate(sh.changedAt)}</div>
            </div>)}
          </div>
        </TabsContent>

        {/* Matching Requirements */}
        <TabsContent value="matches">
          <div className="space-y-3">
            {matches.length === 0 ? <div className="crm-empty-state">
              <div className="crm-empty-state-icon"><ClipboardList className="w-5 h-5" /></div>
              <p className="crm-empty-state-title">درخواست منطبق یافت نشد</p>
              <p className="crm-empty-state-description">درخواستی منطبق با این ملک یافت نشد</p>
            </div> :
            matches.map(req => <div key={req.id} className="crm-card crm-card-accent p-4 flex items-center justify-between cursor-pointer hover:border-crm-primary/40 transition-all"
              onClick={() => {/* Navigate to property-matches */}}>
              <div>
                <p className="text-sm font-medium text-crm-primary">{req.code} — {req.customer?.fullName}</p>
                <p className="text-xs text-muted-foreground">{REQUIREMENT_TYPE_MAP[req.requirementType]} | {REQUIREMENT_STATUS_MAP[req.status]}</p>
              </div>
              {req.matches?.filter((m: any) => m.propertyId === propertyId).map((m: any) => (
                <span key={m.id} className={getMatchBadge(Math.round((m.matchScore as number)))}>{toPersianDigits(Math.round(m.matchScore))}%</span>
              ))}
            </div>)}
          </div>
        </TabsContent>

        {/* Contracts */}
        <TabsContent value="contracts">
          <div className="space-y-3">
            {contracts.length === 0 ? <div className="text-muted-foreground p-4 crm-card crm-card-accent text-center">قرارداد ثبت نشده</div> : contracts.map(c => (
              <div key={c.id} className="crm-card crm-card-accent p-4">
                <div className="flex justify-between mb-2">
                  <span className="font-medium text-crm-primary">{c.code}</span>
                  <span className={getContractBadge(c.status)}>{CONTRACT_STATUS_MAP[c.status]}</span>
                </div>
                <div className="text-sm text-muted-foreground">رهن: <span className="text-crm-success">{formatMoneyShort(c.mortgageAmount)}</span> | اجاره: <span className="text-crm-success">{formatMoneyShort(c.rentAmount)}</span> | <span className="text-crm-warning">{formatRemainingTime(c.endDate)}</span></div>
              </div>
            ))}
          </div>
        </TabsContent>

        {/* Export Tab */}
        <TabsContent value="export">
          <div className="space-y-6 p-4">
            <h3 className="font-medium crm-text-primary">خروجی و چاپ</h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="crm-card crm-card-accent p-5 cursor-pointer hover:border-crm-primary/40 transition-all" onClick={handleExport}>
                <div className="text-center">
                  <Download className="w-8 h-8 mx-auto mb-3 text-crm-success" />
                  <p className="font-medium text-crm-primary">خروجی Excel کامل</p>
                  <p className="text-xs text-muted-foreground mt-1">تمام فیلدهای ملک + اطلاعات مالک</p>
                </div>
              </div>
              <div className="crm-card crm-card-accent p-5 cursor-pointer hover:border-crm-primary/40 transition-all" onClick={() => handleExport('summary')}>
                <div className="text-center">
                  <Download className="w-8 h-8 mx-auto mb-3 text-crm-primary" />
                  <p className="font-medium text-crm-primary">خروجی Excel خلاصه</p>
                  <p className="text-xs text-muted-foreground mt-1">کد، نوع، منطقه، متراژ، قیمت، وضعیت</p>
                </div>
              </div>
              <div className="crm-card crm-card-accent p-5 cursor-pointer hover:border-crm-primary/40 transition-all" onClick={() => handlePrint()}>
                <div className="text-center">
                  <Printer className="w-8 h-8 mx-auto mb-3 text-crm-brand" />
                  <p className="font-medium text-crm-primary">چاپ کامل A4</p>
                  <p className="text-xs text-muted-foreground mt-1">RTL، سربرگ، شماره صفحه</p>
                </div>
              </div>
              <div className="crm-card crm-card-accent p-5 cursor-pointer hover:border-crm-primary/40 transition-all" onClick={() => handlePrint('summary')}>
                <div className="text-center">
                  <Printer className="w-8 h-8 mx-auto mb-3 text-crm-warning" />
                  <p className="font-medium text-crm-primary">چاپ خلاصه</p>
                  <p className="text-xs text-muted-foreground mt-1">خلاصه اطلاعات ملک</p>
                </div>
              </div>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* Landlord profile dialog */}
      <Dialog open={showLandlordProfile} onOpenChange={setShowLandlordProfile}>
        <DialogContent className="max-w-[95vw] md:max-w-3xl max-h-[90vh] overflow-y-auto crm-dialog"><DialogHeader><DialogTitle className="crm-text-primary">پروفایل مالک</DialogTitle></DialogHeader>{property.landlordId && <CustomerProfile customerId={property.landlordId} onClose={() => setShowLandlordProfile(false)} />}</DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <AlertDialog open={deleteConfirm} onOpenChange={setDeleteConfirm}>
        <AlertDialogContent className="crm-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle className="crm-text-primary">حذف ملک</AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground">آیا مطمئن هستید که این ملک حذف شود؟ این عمل برگشت‌ناپذیر است.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-crm-border bg-crm-surface text-muted-foreground">انصراف</AlertDialogCancel>
            <AlertDialogAction className="crm-btn-danger" onClick={async () => {
              try {
                await handleApiResponse(await apiDelete(`/api/properties/${propertyId}`));
                crmToast.success(crmMessages.deleted(crmMessages.entities.property));
                setDeleteConfirm(false);
                // onDeleted lets the host refresh its list after a successful
                // delete (it is responsible for closing the dialog itself);
                // otherwise fall back to the plain onClose behavior.
                if (onDeleted) onDeleted();
                else if (onClose) onClose();
              } catch { crmToast.error(crmMessages.deleteFailed); }
            }}>حذف</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Contact Log Form Dialog */}
      <Dialog open={showContactLogForm} onOpenChange={setShowContactLogForm}>
        <DialogContent className="crm-dialog max-w-[95vw] md:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle className="crm-text-primary text-lg font-bold">ثبت تماس با مالک</DialogTitle></DialogHeader>
          {property?.landlordId && <ContactLogForm onClose={() => { setShowContactLogForm(false); fetchPropertyData(); }} userId={currentUser?.id} customerId={property.landlordId} />}
        </DialogContent>
      </Dialog>

      {/* Followup Form Dialog */}
      <Dialog open={showFollowupForm} onOpenChange={setShowFollowupForm}>
        <DialogContent className="crm-dialog max-w-md">
          <DialogHeader><DialogTitle className="crm-text-primary text-lg font-bold">پیگیری مالک</DialogTitle></DialogHeader>
          {property?.landlordId && <FollowupForm onClose={() => { setShowFollowupForm(false); fetchPropertyData(); }} userId={currentUser?.id} customerId={property.landlordId} propertyId={propertyId} />}
        </DialogContent>
      </Dialog>
    </div>
  </motion.div>
  );
}
