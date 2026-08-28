'use client';

import { motion, AnimatePresence } from 'framer-motion';
import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { crmToast, crmMessages } from '@/lib/crm-toast';
import { apiGet, apiPost, apiPut, apiDelete, handleApiResponse, isAuthError, isPermissionError } from '@/lib/api-client';
import { Download, Printer, Tag, Calendar, Archive, ToggleLeft, ToggleRight, Edit, Loader2, Trash2, MoreHorizontal } from 'lucide-react';
import { useIsMobile } from '@/hooks/use-mobile';
import { useCRMStore } from '@/lib/store';
import { RENTAL_STATUS_MAP, SALE_STATUS_MAP, REQUIREMENT_STATUS_MAP, CONTRACT_STATUS_MAP, toPersianDigits, formatMoneyShort } from '@/lib/utils-crm';
import { JalaliDatePicker } from './jalali-date-picker';
import type { User } from '@/types/crm-core';

interface GroupActionsProps {
  selectedItems: string[];
  moduleType: 'rental-properties' | 'sale-properties' | 'customers' | 'requirements' | 'contracts';
  onActionComplete?: () => void;
  disabledActions?: string[];
}

export function GroupActions({ selectedItems, moduleType, onActionComplete, disabledActions = [] }: GroupActionsProps) {
  const [showStatusDialog, setShowStatusDialog] = useState(false);
  const [showConsultantDialog, setShowConsultantDialog] = useState(false);
  const [showTagDialog, setShowTagDialog] = useState(false);
  const [showFollowupDialog, setShowFollowupDialog] = useState(false);
  const [showActivateDialog, setShowActivateDialog] = useState(false);
  const [showArchiveConfirm, setShowArchiveConfirm] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [newStatus, setNewStatus] = useState('');
  const [newConsultant, setNewConsultant] = useState('');
  const [newTag, setNewTag] = useState('');
  const [followupDate, setFollowupDate] = useState('');
  const [activateAction, setActivateAction] = useState<'activate' | 'deactivate'>('activate');
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const { clearSelected } = useCRMStore();
  const isMobile = useIsMobile();

  React.useEffect(() => {
    if (showConsultantDialog || showFollowupDialog) {
      apiGet('/api/users').then(r => handleApiResponse(r)).then((d) => setUsers((Array.isArray(d) ? d : d.data || [] as User[]))).catch(() => { crmToast.error(crmMessages.fetchFailed); });
    }
  }, [showConsultantDialog, showFollowupDialog]);

  const statusMap = moduleType === 'rental-properties' ? RENTAL_STATUS_MAP : moduleType === 'sale-properties' ? SALE_STATUS_MAP : moduleType === 'requirements' ? REQUIREMENT_STATUS_MAP : moduleType === 'contracts' ? CONTRACT_STATUS_MAP : {};

  const getApiBase = () => {
    switch (moduleType) {
      case 'rental-properties': case 'sale-properties': return '/api/properties';
      case 'customers': return '/api/customers';
      case 'contracts': return '/api/contracts';
      case 'requirements': return '/api/requirements';
      default: return '/api/properties';
    }
  };

  const handleStatusChange = async () => {
    setLoading(true);
    try {
      for (const id of selectedItems) {
        let payload: Record<string, unknown>;
        if (moduleType === 'rental-properties') {
          payload = { rentalInfo: { fileStatus: newStatus } };
        } else if (moduleType === 'sale-properties') {
          payload = { saleInfo: { fileStatus: newStatus } };
        } else if (moduleType === 'requirements') {
          payload = { status: newStatus };
        } else if (moduleType === 'contracts') {
          payload = { status: newStatus };
        } else {
          payload = { status: newStatus };
        }
        await handleApiResponse(await apiPut(`${getApiBase()}/${id}`, payload));
      }
      crmToast.success(crmMessages.statusChanged(selectedItems.length));
      setShowStatusDialog(false);
      clearSelected();
      onActionComplete?.();
    } catch { crmToast.error(crmMessages.serverError); } finally { setLoading(false); }
  };

  const handleArchive = async () => {
    setLoading(true);
    try {
      for (const id of selectedItems) {
        // For properties, use DELETE endpoint (soft-delete sets deletedAt + isActive=false)
        // For other modules, use PUT with isActive=false
        if (moduleType === 'rental-properties' || moduleType === 'sale-properties') {
          await handleApiResponse(await apiDelete(`${getApiBase()}/${id}`));
        } else {
          await handleApiResponse(await apiPut(`${getApiBase()}/${id}`, { isActive: false }));
        }
      }
      crmToast.success(crmMessages.archived(selectedItems.length));
      setShowArchiveConfirm(false);
      clearSelected();
      onActionComplete?.();
    } catch { crmToast.error(crmMessages.archiveFailed); } finally { setLoading(false); }
  };

  const handleHardDelete = async () => {
    setLoading(true);
    try {
      for (const id of selectedItems) {
        await handleApiResponse(await apiDelete(`${getApiBase()}/${id}`));
      }
      crmToast.success(crmMessages.deleted(String(selectedItems.length)));
      setShowDeleteConfirm(false);
      clearSelected();
      onActionComplete?.();
    } catch { crmToast.error(crmMessages.deleteFailed); } finally { setLoading(false); }
  };

  const handleActivateDeactivate = async () => {
    setLoading(true);
    try {
      const isActive = activateAction === 'activate';
      for (const id of selectedItems) {
        await handleApiResponse(await apiPut(`${getApiBase()}/${id}`, { isActive }));
      }
      crmToast.success(isActive ? crmMessages.activated(selectedItems.length) : crmMessages.deactivated(selectedItems.length));
      setShowActivateDialog(false);
      clearSelected();
      onActionComplete?.();
    } catch { crmToast.error(crmMessages.serverError); } finally { setLoading(false); }
  };

  // ── F7 FIX: Use GET export with proper module name and auth ──
  const handleExportExcel = async () => {
    const ids = selectedItems.join(',');
    const exportModule = moduleType === 'rental-properties' ? 'properties-rental' : moduleType === 'sale-properties' ? 'properties-sale' : moduleType === 'customers' ? 'customers' : moduleType === 'contracts' ? 'contracts' : moduleType === 'requirements' ? 'requirements' : moduleType;
    try {
      const params = new URLSearchParams();
      params.set('module', exportModule);
      params.set('ids', ids);
      params.set('format', 'full');
      const res = await apiGet(`/api/excel?${params.toString()}`);
      if (isAuthError(res)) { useCRMStore.getState().logout(); crmToast.error('نشست شما منقضی شده'); return; }
      if (isPermissionError(res)) { crmToast.error('شما دسترسی لازم برای این عملیات را ندارید'); return; }
      if (res.ok) { const blob = await res.blob(); const url = window.URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `${exportModule}-export.xlsx`; a.click(); window.URL.revokeObjectURL(url); crmToast.success(crmMessages.exportDownloaded); }
      else { const errData = await res.json().catch(() => null); crmToast.error(errData?.error || crmMessages.serverError); }
    } catch { crmToast.error(crmMessages.serverError); }
  };

  const handlePrint = async () => {
    const printWindow = window.open('', '_blank', 'width=1200,height=800');
    if (!printWindow) { crmToast.error(crmMessages.printFailed); return; }

    const moduleLabel = moduleType === 'rental-properties' ? 'املاک اجاره' : moduleType === 'sale-properties' ? 'املاک فروش' : moduleType === 'customers' ? 'مشتریان' : moduleType === 'contracts' ? 'قراردادها' : 'درخواست‌ها';

    try {
      // Fetch actual data for selected items to build a real printable table
      const apiBase = getApiBase();
      const itemsData: any[] = [];
      for (const id of selectedItems) {
        try {
          const data = await handleApiResponse(await apiGet(`${apiBase}/${id}`));
          itemsData.push(data);
        } catch { /* skip failed items */ }
      }

      // Build table rows from fetched data
      const isProperty = moduleType === 'rental-properties' || moduleType === 'sale-properties';
      const isCustomer = moduleType === 'customers';

      let tableRows = '';
      if (isProperty) {
        const isSale = moduleType === 'sale-properties';
        // Sale properties: show قیمت کل / قیمت متر / وضعیت فروش
        // Rental properties: show رهن / اجاره / وضعیت اجاره
        const header = isSale
          ? '<tr><th>کد</th><th>عنوان</th><th>نوع</th><th>منطقه</th><th>خواب</th><th>قیمت کل</th><th>قیمت متر</th><th>متراژ</th><th>وضعیت</th><th>مالک</th><th>مشاور</th></tr>'
          : '<tr><th>کد</th><th>عنوان</th><th>نوع</th><th>منطقه</th><th>خواب</th><th>رهن</th><th>اجاره</th><th>متراژ</th><th>وضعیت</th><th>مالک</th><th>مشاور</th></tr>';
        tableRows = header + itemsData.map(p => {
          const si = p.saleInfo || {};
          const ri = p.rentalInfo || {};
          const statusLabel = isSale
            ? (SALE_STATUS_MAP[si.fileStatus] || si.fileStatus || '-')
            : (RENTAL_STATUS_MAP[ri.fileStatus] || ri.fileStatus || '-');
          const col6 = isSale ? formatMoneyShort(si.totalPrice) : formatMoneyShort(ri.mortgageAmount);
          const col7 = isSale ? formatMoneyShort(si.pricePerSqm) : formatMoneyShort(ri.rentAmount);
          return `<tr><td>${p.code}</td><td>${p.title}</td><td>${p.propertyType}</td><td>${p.region?.name || '-'}</td><td>${p.bedrooms || '-'}</td><td>${col6}</td><td>${col7}</td><td>${p.buildingArea || '-'}</td><td>${statusLabel}</td><td>${p.landlord?.fullName || '-'}</td><td>${p.consultant?.name || '-'}</td></tr>`;
        }).join('');
      } else if (isCustomer) {
        const header = '<tr><th>کد</th><th>نام</th><th>تلفن</th><th>منطقه</th><th>وضعیت</th></tr>';
        tableRows = header + itemsData.map(c => `<tr><td>${c.code}</td><td>${c.fullName}</td><td>${c.phonePrimary}</td><td>${c.region?.name || '-'}</td><td>${c.isActive ? 'فعال' : 'غیرفعال'}</td></tr>`).join('');
      } else {
        tableRows = '<tr><th>شناسه</th><th>کد</th></tr>' + itemsData.map(i => `<tr><td>${i.id}</td><td>${i.code || '-'}</td></tr>`).join('');
      }

      printWindow.document.write(`
        <!DOCTYPE html>
        <html dir="rtl" lang="fa">
        <head>
          <meta charset="UTF-8">
          <title>چاپ ${moduleLabel}</title>
          <style>
            @page { size: landscape; margin: 10mm; }
            body { font-family: 'Vazirmatn', 'Tahoma', sans-serif; direction: rtl; font-size: 11px; line-height: 1.6; margin: 10px; }
            h1 { font-size: 16px; text-align: center; border-bottom: 2px solid #333; padding-bottom: 8px; margin-bottom: 12px; }
            .header { text-align: center; border-bottom: 1px solid #999; padding-bottom: 8px; margin-bottom: 12px; font-size: 10px; color: #666; }
            table { width: 100%; border-collapse: collapse; margin-top: 8px; }
            th, td { border: 1px solid #333; padding: 6px 8px; text-align: right; }
            th { background: #4472C4; color: white; font-weight: bold; }
            .footer { text-align: center; border-top: 1px solid #999; padding-top: 8px; margin-top: 12px; font-size: 9px; color: #666; }
          </style>
        </head>
        <body>
          <div class="header">CRM هوشمند املاک | چاپ: ${new Date().toLocaleDateString('fa-IR')} | ${toPersianDigits(selectedItems.length)} آیتم</div>
          <h1>فهرست ${moduleLabel}</h1>
          <table>${tableRows}</table>
          <div class="footer">CRM هوشمند مدیریت املاک</div>
        </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.focus();
      setTimeout(() => { printWindow.print(); }, 500);
      crmToast.success(crmMessages.printOpened);
    } catch {
      crmToast.error(crmMessages.printFailed);
    }
  };

  const handleAddTag = async () => {
    setLoading(true);
    try {
      if (moduleType === 'customers') {
        for (const id of selectedItems) {
          const customer = await handleApiResponse(await apiGet(`/api/customers/${id}`));
          const existingTags = (customer.tags || []).map((t: any) => t.tag);
          if (!existingTags.includes(newTag)) {
            await handleApiResponse(await apiPut(`/api/customers/${id}`, { tags: [...existingTags, newTag] }));
          }
        }
      }
      crmToast.success(crmMessages.tagAdded(newTag, selectedItems.length));
      setShowTagDialog(false);
      setNewTag('');
      onActionComplete?.();
    } catch { crmToast.error(crmMessages.tagAddFailed); } finally { setLoading(false); }
  };

  const handleSetFollowup = async () => {
    setLoading(true);
    try {
      // Validate dueDate format before making API calls
      if (!followupDate || !followupDate.match(/^\d{4}-\d{2}-\d{2}$/)) {
        crmToast.error('فرمت تاریخ نامعتبر است. لطفاً از تقویم شمسی انتخاب کنید');
        setLoading(false);
        return;
      }
      for (const id of selectedItems) {
        const payload: any = {
          type: 'REMINDER',
          dueDate: followupDate,
          description: 'پیگیری گروهی',
        };
        if (moduleType === 'customers') {
          payload.customerId = id;
        } else if (moduleType === 'contracts') {
          payload.contractId = id;
        } else if (moduleType === 'rental-properties' || moduleType === 'sale-properties') {
          // For properties, fetch the property to get its landlordId (Customer) as customerId
          try {
            const propData = await handleApiResponse(await apiGet(`/api/properties/${id}`));
            if (propData.landlordId) {
              payload.customerId = propData.landlordId;
              payload.description = `پیگیری ملک: ${propData.code || propData.title || id}`;
            } else {
              // No landlord linked — still create followup, API will accept it with just description
              payload.description = `پیگیری ملک (بدون مالک): ${propData.code || propData.title || id}`;
            }
          } catch (propErr: any) {
            // If property fetch fails, still create followup with description only
            console.warn('[GroupActions] Could not fetch property:', propErr?.message);
            payload.description = `پیگیری ملک: ${id}`;
          }
        }
        const result = await apiPost('/api/followups', payload);
        if (result.ok) {
          await result.json(); // consume the response body
        } else {
          const errData = await result.json().catch(() => null);
          throw new Error(errData?.error || `خطا در ایجاد پیگیری (کد ${result.status})`);
        }
      }
      crmToast.success(crmMessages.followUpSet(selectedItems.length));
      setShowFollowupDialog(false);
      setFollowupDate('');
      onActionComplete?.();
    } catch (err: any) {
      console.error('[GroupActions] Followup error:', err?.message || err);
      crmToast.error(err?.message || 'خطا در پیگیری');
    } finally { setLoading(false); }
  };

  if (selectedItems.length === 0) return null;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>
    <div className="flex items-center gap-3 p-3 crm-card crm-card-accent border-crm-primary/30 flex-wrap">
      <span className="crm-badge-active text-sm">{toPersianDigits(selectedItems.length)} انتخاب شده</span>
      <div className="flex flex-wrap gap-2">
        {/* Primary actions always visible */}
        {!disabledActions.includes('status') && <Button size="sm" className="crm-btn-primary" onClick={() => setShowStatusDialog(true)}><Edit className="w-3 h-3 ms-1" />تغییر وضعیت</Button>}
        {!disabledActions.includes('export') && <Button size="sm" className="crm-btn-primary" onClick={handleExportExcel}><Download className="w-3 h-3 ms-1" />خروجی</Button>}
        {!disabledActions.includes('delete') && <Button size="sm" className="crm-btn-danger" onClick={() => setShowDeleteConfirm(true)} disabled={loading}><Trash2 className="w-3 h-3 ms-1" />حذف</Button>}
        {/* Secondary actions: collapsed on mobile */}
        {isMobile ? (
          <>
            <Button size="sm" variant="ghost" onClick={() => setShowMore(!showMore)} className="text-muted-foreground hover:text-crm-primary">
              <MoreHorizontal className="w-3 h-3 ms-1" />بیشتر
            </Button>
            {showMore && <>
              {!disabledActions.includes('consultant') && <Button size="sm" className="crm-btn-primary" onClick={() => setShowConsultantDialog(true)}><Edit className="w-3 h-3 ms-1" />مشاور</Button>}
              {!disabledActions.includes('print') && <Button size="sm" className="crm-btn-primary" onClick={handlePrint}><Printer className="w-3 h-3 ms-1" />چاپ</Button>}
              {!disabledActions.includes('tag') && <Button size="sm" className="bg-crm-brand/15 border border-crm-brand/30 text-crm-brand hover:bg-crm-brand/25" onClick={() => setShowTagDialog(true)}><Tag className="w-3 h-3 ms-1" />تگ</Button>}
              {!disabledActions.includes('followup') && <Button size="sm" className="bg-crm-warning/15 border border-crm-warning/30 text-crm-warning hover:bg-crm-warning/25" onClick={() => setShowFollowupDialog(true)}><Calendar className="w-3 h-3 ms-1" />پیگیری</Button>}
              {!disabledActions.includes('activate') && <Button size="sm" className="bg-crm-success/15 border border-crm-success/30 text-crm-success hover:bg-crm-success/25" onClick={() => { setActivateAction('activate'); setShowActivateDialog(true); }}><ToggleRight className="w-3 h-3 ms-1" />فعال</Button>}
              {!disabledActions.includes('activate') && <Button size="sm" className="bg-crm-warning/15 border border-crm-warning/30 text-crm-warning hover:bg-crm-warning/25" onClick={() => { setActivateAction('deactivate'); setShowActivateDialog(true); }}><ToggleLeft className="w-3 h-3 ms-1" />غیرفعال</Button>}
              {!disabledActions.includes('archive') && <Button size="sm" className="bg-crm-warning/15 border border-crm-warning/30 text-crm-warning hover:bg-crm-warning/25" onClick={() => setShowArchiveConfirm(true)} disabled={loading}><Archive className="w-3 h-3 ms-1" />بایگانی</Button>}
            </>}
          </>
        ) : (
          <>
            {!disabledActions.includes('consultant') && <Button size="sm" className="crm-btn-primary" onClick={() => setShowConsultantDialog(true)}><Edit className="w-3 h-3 ms-1" />تخصیص مشاور</Button>}
            {!disabledActions.includes('print') && <Button size="sm" className="crm-btn-primary" onClick={handlePrint}><Printer className="w-3 h-3 ms-1" />چاپ</Button>}
            {!disabledActions.includes('tag') && <Button size="sm" className="bg-crm-brand/15 border border-crm-brand/30 text-crm-brand hover:bg-crm-brand/25" onClick={() => setShowTagDialog(true)}><Tag className="w-3 h-3 ms-1" />تگ</Button>}
            {!disabledActions.includes('followup') && <Button size="sm" className="bg-crm-warning/15 border border-crm-warning/30 text-crm-warning hover:bg-crm-warning/25" onClick={() => setShowFollowupDialog(true)}><Calendar className="w-3 h-3 ms-1" />پیگیری</Button>}
            {!disabledActions.includes('activate') && <Button size="sm" className="bg-crm-success/15 border border-crm-success/30 text-crm-success hover:bg-crm-success/25" onClick={() => { setActivateAction('activate'); setShowActivateDialog(true); }}><ToggleRight className="w-3 h-3 ms-1" />فعال</Button>}
            {!disabledActions.includes('activate') && <Button size="sm" className="bg-crm-warning/15 border border-crm-warning/30 text-crm-warning hover:bg-crm-warning/25" onClick={() => { setActivateAction('deactivate'); setShowActivateDialog(true); }}><ToggleLeft className="w-3 h-3 ms-1" />غیرفعال</Button>}
            {!disabledActions.includes('archive') && <Button size="sm" className="bg-crm-warning/15 border border-crm-warning/30 text-crm-warning hover:bg-crm-warning/25" onClick={() => setShowArchiveConfirm(true)} disabled={loading}><Archive className="w-3 h-3 ms-1" />بایگانی</Button>}
          </>
        )}
        <Button size="sm" variant="ghost" onClick={clearSelected} className="text-muted-foreground hover:text-crm-primary">
          <span className="text-xs">لغو انتخاب</span>
        </Button>
      </div>

      {/* Status change dialog */}
      <Dialog open={showStatusDialog} onOpenChange={setShowStatusDialog}>
        <DialogContent aria-describedby={undefined} className="max-w-sm crm-dialog" dir="rtl"><DialogHeader><DialogTitle className="crm-text-primary">تغییر وضعیت</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <Select value={newStatus} onValueChange={setNewStatus}>
              <SelectTrigger className="crm-select-trigger">
                <SelectValue placeholder="وضعیت جدید" />
              </SelectTrigger>
              <SelectContent>{Object.entries(statusMap).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
            </Select>
            <Button onClick={handleStatusChange} disabled={loading || !newStatus} className="w-full crm-btn-primary">{loading ? <Loader2 className="animate-spin h-4 w-4" /> : 'اعمال'}</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Consultant dialog */}
      <Dialog open={showConsultantDialog} onOpenChange={setShowConsultantDialog}>
        <DialogContent aria-describedby={undefined} className="max-w-sm crm-dialog" dir="rtl"><DialogHeader><DialogTitle className="crm-text-primary">تخصیص مشاور</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <Select value={newConsultant} onValueChange={setNewConsultant}>
              <SelectTrigger className="crm-select-trigger">
                <SelectValue placeholder="مشاور" />
              </SelectTrigger>
              <SelectContent>{users.map(u => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}</SelectContent>
            </Select>
            <Button onClick={async () => { setLoading(true); try { for (const id of selectedItems) { await handleApiResponse(await apiPut(`${getApiBase()}/${id}`, { consultantId: newConsultant })); } crmToast.success(crmMessages.consultantAssigned); setShowConsultantDialog(false); clearSelected(); onActionComplete?.(); } catch(e: any) { crmToast.error(e.message || crmMessages.serverError); } finally { setLoading(false); } }} disabled={loading || !newConsultant} className="w-full crm-btn-primary">{loading ? <Loader2 className="animate-spin h-4 w-4" /> : 'اعمال'}</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Tag dialog */}
      <Dialog open={showTagDialog} onOpenChange={setShowTagDialog}>
        <DialogContent aria-describedby={undefined} className="max-w-sm crm-dialog" dir="rtl"><DialogHeader><DialogTitle className="crm-text-primary">افزودن تگ</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div><Label className="text-crm-primary/80 mb-2 block">تگ</Label><Input value={newTag} onChange={e => setNewTag(e.target.value)} placeholder="تگ جدید..." className="crm-input" /></div>
            <Button onClick={handleAddTag} disabled={loading || !newTag} className="w-full crm-btn-primary">{loading ? <Loader2 className="animate-spin h-4 w-4" /> : 'اعمال'}</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Followup dialog */}
      <Dialog open={showFollowupDialog} onOpenChange={setShowFollowupDialog}>
        <DialogContent aria-describedby={undefined} className="max-w-md crm-dialog" dir="rtl"><DialogHeader><DialogTitle className="crm-text-primary">تنظیم پیگیری</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="text-crm-primary/80 mb-2 block">تاریخ پیگیری</Label>
              <JalaliDatePicker value={followupDate} onChange={(v) => setFollowupDate(v)} />
              <p className="text-xs text-muted-foreground/60 mt-1.5">از تقویم شمسی انتخاب کنید یا تاریخ را دستی وارد کنید (فرمت: 1405/05/15). تقویم قابل جابجایی است.</p>
            </div>
            <Button onClick={handleSetFollowup} disabled={loading || !followupDate} className="w-full crm-btn-primary">{loading ? <Loader2 className="animate-spin h-4 w-4" /> : 'اعمال'}</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Activate/Deactivate dialog */}
      <Dialog open={showActivateDialog} onOpenChange={setShowActivateDialog}>
        <DialogContent aria-describedby={undefined} className="max-w-sm crm-dialog" dir="rtl"><DialogHeader><DialogTitle className="crm-text-primary">{activateAction === 'activate' ? 'فعال‌سازی' : 'غیرفعال‌سازی'}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">{activateAction === 'activate' ? `${toPersianDigits(selectedItems.length)} آیتم فعال خواهد شد` : `${toPersianDigits(selectedItems.length)} آیتم غیرفعال خواهد شد`}</p>
            <Button onClick={handleActivateDeactivate} disabled={loading} className="w-full crm-btn-primary">{loading ? <Loader2 className="animate-spin h-4 w-4" /> : 'اعمال'}</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Archive confirmation */}
      <Dialog open={showArchiveConfirm} onOpenChange={setShowArchiveConfirm}>
        <DialogContent aria-describedby={undefined} className="max-w-sm crm-dialog" dir="rtl"><DialogHeader><DialogTitle className="crm-text-primary">بایگانی آیتم‌ها</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">{toPersianDigits(selectedItems.length)} آیتم بایگانی خواهد شد. آیتم‌های بایگانی‌شده از لیست اصلی حذف می‌شوند ولی در بخش «آرشیو» قابل مشاهده هستند.</p>
            <div className="flex gap-3">
              <Button onClick={handleArchive} disabled={loading} className="flex-1 bg-crm-warning/15 border border-crm-warning/30 text-crm-warning hover:bg-crm-warning/25">{loading ? <Loader2 className="animate-spin h-4 w-4" /> : 'بایگانی'}</Button>
              <Button onClick={() => setShowArchiveConfirm(false)} variant="ghost" className="flex-1">انصراف</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Hard delete confirmation */}
      <Dialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <DialogContent aria-describedby={undefined} className="max-w-sm crm-dialog" dir="rtl"><DialogHeader><DialogTitle className="text-crm-danger">حذف دائمی آیتم‌ها</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-crm-danger/80 font-medium">⚠ {toPersianDigits(selectedItems.length)} آیتم به صورت دائمی حذف خواهد شد. این عمل غیرقابل بازگشت است!</p>
            <p className="text-xs text-muted-foreground">اگر فقط می‌خواهید آیتم‌ها از لیست اصلی حذف شوند ولی در آرشیو قابل مشاهده باشند، از «بایگانی» استفاده کنید.</p>
            <div className="flex gap-3">
              <Button onClick={handleHardDelete} disabled={loading} className="flex-1 crm-btn-danger">{loading ? <Loader2 className="animate-spin h-4 w-4" /> : 'حذف دائمی'}</Button>
              <Button onClick={() => setShowDeleteConfirm(false)} variant="ghost" className="flex-1">انصراف</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  </motion.div>
  );
}
