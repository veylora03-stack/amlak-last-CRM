'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { StaggerContainer, StaggerItem, ScrollReveal } from './animations-stagger';
import React, { useState, useEffect, useCallback } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { crmToast, crmMessages } from '@/lib/crm-toast';
import { apiGet, apiPut, apiDelete, handleApiResponse } from '@/lib/api-client';
import { useCRMStore } from '@/lib/store';
import { formatMoneyShort, formatDate, formatPhone, PROPERTY_TYPE_MAP, RENTAL_STATUS_MAP, SALE_STATUS_MAP, CONTRACT_STATUS_MAP, CUSTOMER_SOURCE_MAP, REQUIREMENT_TYPE_MAP, toPersianDigits, canArchive, canDelete } from '@/lib/utils-crm';
import { RotateCcw, Trash2, Loader2, Zap, Archive, LayoutGrid, List } from 'lucide-react';
import { useIsMobile } from '@/hooks/use-mobile';

const TAB_CONFIG = [
  { id: 'properties', label: 'املاک', api: '/api/properties', nameField: 'title' },
  { id: 'customers', label: 'مشتریان', api: '/api/customers', nameField: 'fullName' },
  { id: 'contracts', label: 'قراردادها', api: '/api/contracts', nameField: 'code' },
  { id: 'requirements', label: 'درخواست‌ها', api: '/api/requirements', nameField: 'code' },
];

const STATUS_BADGE_ARCHIVE: Record<string, Record<string, string>> = {
  properties: {
    AVAILABLE: 'crm-badge-available', RENTED_BY_US: 'crm-badge-rented-by-us',
    RENTED_BY_OTHERS: 'crm-badge-rented-by-others', RESERVED: 'crm-badge-reserved',
    NEGOTIATING: 'crm-badge-negotiating', SOLD: 'crm-badge-expired',
  },
  contracts: {
    ACTIVE: 'crm-badge-active', NEAR_END: 'crm-badge-warning', EXPIRED: 'crm-badge-expired',
  },
  requirements: {
    NEW: 'crm-badge-available', UNDER_REVIEW: 'crm-badge-negotiating',
    MATCH_FOUND: 'crm-badge-active', CLOSED: 'crm-badge-expired',
  },
};

interface ArchivedItem {
  id: string;
  code?: string;
  deletedAt?: string | null;
  [key: string]: string | number | boolean | null | undefined;
}

export function ArchiveModule() {
  const [tab, setTab] = useState('properties');
  const [items, setItems] = useState<ArchivedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [restoring, setRestoring] = useState<string | null>(null);
  const { currentUser } = useCRMStore();
  const isMobile = useIsMobile();
  const [viewMode, setViewMode] = useState<'table' | 'card'>(isMobile ? 'card' : 'table');

  const fetchArchived = useCallback(async () => {
    setLoading(true);
    try {
      const config = TAB_CONFIG.find(t => t.id === tab);
      if (!config) { setItems([]); return; }
      const data = await handleApiResponse(await apiGet(`${config.api}?pageSize=100&isDeleted=true`));
      const allItems = data.data || [];
      const archived = (allItems as any[]).filter((item: ArchivedItem) => item.deletedAt !== null && item.deletedAt !== undefined);
      setItems(archived);
    } catch(e: any) {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => { fetchArchived(); }, [fetchArchived]);

  const handleRestore = async (id: string) => {
    setRestoring(id);
    try {
      const config = TAB_CONFIG.find(t => t.id === tab);
      if (!config) return;
      await handleApiResponse(await apiPut(`${config.api}/${id}`, { isActive: true, deletedAt: null }));
      crmToast.success(crmMessages.restored);
      fetchArchived();
    } catch(e: any) {
      crmToast.error(e.message || crmMessages.restoreFailed);
    } finally {
      setRestoring(null);
    }
  };

  const handlePermanentDelete = async (id: string) => {
    try {
      const config = TAB_CONFIG.find(t => t.id === tab);
      if (!config) return;
      await handleApiResponse(await apiDelete(`${config.api}/${id}`));
      crmToast.success(crmMessages.permanentlyDeleted);
      fetchArchived();
    } catch(e: any) {
      crmToast.error(e.message || crmMessages.permanentDeleteFailed);
    }
  };

  // Only admin/manager can access
  if (currentUser && !canArchive(currentUser.role)) {
    return <div className="crm-card crm-card-accent p-8 text-center text-muted-foreground">شما دسترسی به این بخش ندارید</div>;
  }

  const config = TAB_CONFIG.find(t => t.id === tab);
  const nameField = config?.nameField || 'title';

  const getTypeBadge = (item: any) => {
    if (item.propertyType) return <span className="crm-badge-internal text-xs shrink-0 leading-4 px-2 py-0.5 rounded">{PROPERTY_TYPE_MAP[(item.propertyType as string)] || item.propertyType}</span>;
    if (item.requirementType) return <span className="crm-badge-internal text-xs shrink-0 leading-4 px-2 py-0.5 rounded">{REQUIREMENT_TYPE_MAP[(item.requirementType as string)]}</span>;
    if ((item.source)?.source) return <span className={`${item.source.source === 'DIVAR' ? 'crm-badge-divar' : 'crm-badge-internal'} text-xs shrink-0 leading-4 px-2 py-0.5 rounded`}>{CUSTOMER_SOURCE_MAP[item.source.source] || item.source.source}</span>;
    if (item.status) {
      const badgeClass = (STATUS_BADGE_ARCHIVE[tab] || {})[(item.status as string)] || 'crm-badge-expired';
      const label = tab === 'contracts' ? CONTRACT_STATUS_MAP[(item.status as string)] :
        tab === 'properties' ? (RENTAL_STATUS_MAP[(item.status as string)] || SALE_STATUS_MAP[item.status]) : item.status;
      return <span className={`${badgeClass} text-xs shrink-0 leading-4 px-2 py-0.5 rounded`}>{label}</span>;
    }
    return null;
  };

  return (
    <motion.div initial={{ opacity: 0, x: -24, scale: 0.98, filter: 'blur(6px)' }} animate={{ opacity: 1, x: 0, scale: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, x: 24, scale: 0.98, filter: 'blur(3px)' }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}>
    <div className="space-y-6" dir="rtl">
      {/* Page Header */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-3">
        <Zap className="w-6 h-6 text-crm-primary" />
        <h2 className="crm-text-primary text-xl font-bold">بایگانی</h2>
        <div className="flex-1" />
        <Button variant="ghost" size="icon" onClick={() => setViewMode(viewMode === 'table' ? 'card' : 'table')} className="hover:bg-crm-primary/5 rounded-lg" title={viewMode === 'table' ? 'نمایش کارد' : 'نمایش جدول'}>
          {viewMode === 'table' ? <LayoutGrid className="w-4 h-4" /> : <List className="w-4 h-4" />}
        </Button>
      </motion.div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="bg-crm-surface border border-crm-border">
          {TAB_CONFIG.map(t => <TabsTrigger key={t.id} value={t.id} className="data-[state=active]:bg-crm-primary/15 data-[state=active]:text-crm-primary">{t.label}</TabsTrigger>)}
        </TabsList>
      </Tabs>

      {loading ? (
        <div className="space-y-2">{Array.from({length: 3}).map((_, i) => <div key={i} className="crm-skeleton h-16" />)}</div>
      ) : items.length === 0 ? (
        <div className="crm-empty-state">
          <div className="crm-empty-state-icon"><Archive className="w-5 h-5" /></div>
          <p className="crm-empty-state-title">آیتم بایگانی شده وجود ندارد</p>
          <p className="crm-empty-state-description">در این بخش هیچ {config?.label} حذف شده یافت نشد</p>
        </div>
      ) : viewMode === 'card' ? (
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4, ease: 'easeOut' }} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((item, index) => (
            <motion.div key={item.id} className="crm-mobile-card" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.04, duration: 0.3 }}>
              <div className="flex items-center gap-3 mb-3">
                <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-crm-danger/20 to-crm-warning/10 flex items-center justify-center text-xs font-bold text-crm-danger shrink-0">
                  {item.code?.charAt(0) || String(item[nameField] || '')?.charAt(0) || '?'}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="crm-mobile-card-title truncate">{item[nameField] || item.code || '—'}</p>
                  <p className="text-xs text-muted-foreground font-bold">{item.code || item.id}</p>
                </div>
              </div>
              <div className="crm-mobile-card-row">
                <span className="crm-mobile-card-label">نوع:</span>
                <span className="crm-mobile-card-value">{getTypeBadge(item)}</span>
              </div>
              <div className="crm-mobile-card-row">
                <span className="crm-mobile-card-label">تاریخ:</span>
                <span className="crm-mobile-card-value text-xs">{formatDate(item.deletedAt)}</span>
              </div>
              <div className="crm-mobile-card-actions">
                <motion.button whileHover={{ scale: 1.03, boxShadow: '0 0 15px rgba(59,130,246,0.2)' }} whileTap={{ scale: 0.97 }} className="crm-btn-primary text-sm flex items-center gap-1" onClick={() => handleRestore(item.id)} disabled={restoring === item.id}>
                  {restoring === item.id ? <Loader2 className="w-3 h-3 animate-spin" /> : 'بازیابی'}
                </motion.button>
                {currentUser?.role === 'ADMIN' && (
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <button className="crm-btn-danger text-sm flex items-center gap-1"><Trash2 className="w-3 h-3" /></button>
                    </AlertDialogTrigger>
                    <AlertDialogContent className="crm-dialog">
                      <AlertDialogHeader>
                        <AlertDialogTitle className="text-crm-danger flex items-center gap-2"><Trash2 className="w-4 h-4" />حذف دائمی</AlertDialogTitle>
                        <AlertDialogDescription>این عملیات قابل بازگشت نیست. آیتم «{item[nameField] || item.code}» حذف دائمی خواهد شد.</AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel className="crm-btn-primary">انصراف</AlertDialogCancel>
                        <AlertDialogAction onClick={() => handlePermanentDelete(item.id)} className="crm-btn-danger">حذف دائمی</AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                )}
              </div>
            </motion.div>
          ))}
        </motion.div>
      ) : (
        <div className="crm-card crm-card-accent p-0 overflow-x-auto">
          <table className="crm-table w-full text-sm">
            <thead>
              <tr>
                <th className="text-right">کد</th>
                <th className="text-right">عنوان/نام</th>
                <th className="text-right">نوع</th>
                <th className="text-right">تاریخ بایگانی</th>
                <th className="text-right">عملیات</th>
              </tr>
            </thead>
            <tbody>
              {items.map(item => (
                <tr key={item.id} className="border-b border-crm-border hover:bg-crm-primary/5">
                  <td className="px-4 py-2.5 font-medium">{item.code || item.id}</td>
                  <td className="px-4 py-2.5">{item[nameField] || '—'}</td>
                  <td className="px-4 py-2.5">{getTypeBadge(item)}</td>
                  <td className="px-4 py-2.5 text-xs">{formatDate(item.deletedAt)}</td>
                  <td className="px-4 py-2.5 flex gap-2">
                    <motion.button whileHover={{ scale: 1.03, boxShadow: '0 0 15px rgba(59,130,246,0.2)' }} whileTap={{ scale: 0.97 }} className="crm-btn-primary text-sm flex items-center gap-1" onClick={() => handleRestore(item.id)} disabled={restoring === item.id}>
                      {restoring === item.id ? <Loader2 className="w-3 h-3 animate-spin" /> : 'بازیابی'}
                    </motion.button>
                    {currentUser?.role === 'ADMIN' && (
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <button className="crm-btn-danger text-sm flex items-center gap-1"><Trash2 className="w-3 h-3" /></button>
                        </AlertDialogTrigger>
                        <AlertDialogContent className="crm-dialog">
                          <AlertDialogHeader>
                            <AlertDialogTitle className="text-crm-danger flex items-center gap-2"><Trash2 className="w-4 h-4" />حذف دائمی</AlertDialogTitle>
                            <AlertDialogDescription>این عملیات قابل بازگشت نیست. آیتم «{item[nameField] || item.code}» حذف دائمی خواهد شد.</AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel className="crm-btn-primary">انصراف</AlertDialogCancel>
                            <AlertDialogAction onClick={() => handlePermanentDelete(item.id)} className="crm-btn-danger">حذف دائمی</AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="text-sm text-muted-foreground text-center">
        {toPersianDigits(items.length)} آیتم بایگانی شده
      </div>
    </div>
  </motion.div>
  );
}
