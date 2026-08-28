'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { StaggerContainer, StaggerItem, ScrollReveal } from './animations-stagger';
import React, { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { ScrollArea } from '@/components/ui/scroll-area';
import { crmToast, crmMessages } from '@/lib/crm-toast';
import { apiGet, apiPost, handleApiResponse, isAuthError, isPermissionError } from '@/lib/api-client';
import { formatDate, toPersianDigits, canViewAuditLogs, canExport } from '@/lib/utils-crm';
import { useCRMStore } from '@/lib/store';
import { Download, Printer, ChevronLeft, ChevronRight, Filter, Zap, ScrollText, LayoutGrid, List } from 'lucide-react';
import { useIsMobile } from '@/hooks/use-mobile';
import { JalaliDatePicker } from './jalali-date-picker';
import type { AuditLog, User } from '@/types/crm-core';

const ENTITY_TYPE_MAP: Record<string, string> = {
  Customer: 'مشتری', Property: 'ملک', RentalContract: 'قرارداد', CustomerRequirement: 'درخواست',
  FollowUp: 'پیگیری', ContactLog: 'تماس', User: 'کاربر', Region: 'منطقه', AppSetting: 'تنظیمات',
};

const ACTION_BADGE_MAP: Record<string, string> = {
  CREATE: 'crm-badge-available',
  UPDATE: 'crm-badge-warning',
  DELETE: 'crm-badge-danger',
  RESTORE: 'crm-badge-active',
  LOGIN: 'crm-badge-internal',
};

export function AuditLogsModule() {
  const { currentUser } = useCRMStore();
  const isMobile = useIsMobile();
  const [viewMode, setViewMode] = useState<'table' | 'card'>(isMobile ? 'card' : 'table');
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [entityType, setEntityType] = useState('all');
  const [userId, setUserId] = useState('all');
  const [users, setUsers] = useState<User[]>([]);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  useEffect(() => { apiGet('/api/users').then(r => handleApiResponse(r)).then((d) => setUsers((Array.isArray(d) ? d : d.data || [] as User[]))).catch(() => { crmToast.error(crmMessages.fetchFailed); }); }, []);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page', page.toString());
      params.set('pageSize', pageSize.toString());
      if (entityType !== 'all') params.set('entityType', entityType);
      if (userId !== 'all') params.set('userId', userId);
      if (dateFrom) params.set('dateFrom', dateFrom);
      if (dateTo) params.set('dateTo', dateTo);
      const data = await handleApiResponse(await apiGet(`/api/audit-logs?${params.toString()}`));
      setLogs((data.data || [] as AuditLog[]));
      setTotal((data.total || 0 as number));
    } catch(e: any) { crmToast.error(e.message || crmMessages.fetchFailed); }
    finally { setLoading(false); }
  }, [page, pageSize, entityType, userId, dateFrom, dateTo]);

  useEffect(() => { fetchLogs(); }, [fetchLogs]);

  const totalPages = Math.ceil(total / pageSize);

  // Only admin/manager can access audit logs
  if (!canViewAuditLogs(currentUser?.role || '')) {
    return <div className="crm-card crm-card-accent p-8 text-center" dir="rtl"><div className="text-crm-danger text-lg">دسترسی رد شد</div><div className="text-muted-foreground/75 text-sm mt-2">شما دسترسی به این بخش ندارید</div></div>;
  }

  return (
    <motion.div initial={{ opacity: 0, x: -24, scale: 0.98, filter: 'blur(6px)' }} animate={{ opacity: 1, x: 0, scale: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, x: 24, scale: 0.98, filter: 'blur(3px)' }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}>
    <div className="space-y-6" dir="rtl">
      {/* Page Header */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-3">
        <Zap className="w-6 h-6 text-crm-primary" />
        <h2 className="crm-text-primary text-xl font-bold">لاگ فعالیت‌ها</h2>
        <div className="flex-1" />
        <Button variant="ghost" size="icon" onClick={() => setViewMode(viewMode === 'table' ? 'card' : 'table')} className="hover:bg-crm-primary/5 rounded-lg" title={viewMode === 'table' ? 'نمایش کارد' : 'نمایش جدول'}>
          {viewMode === 'table' ? <LayoutGrid className="w-4 h-4" /> : <List className="w-4 h-4" />}
        </Button>
      </motion.div>

      {/* Filters */}
      <div className="crm-card crm-card-accent p-5">
        <h3 className="text-sm font-semibold text-crm-primary mb-4 flex items-center gap-2">
          <Filter className="w-4 h-4" />فیلترها
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div>
            <label className="text-sm text-muted-foreground">نوع موجود</label>
            <Select value={entityType} onValueChange={setEntityType}>
              <SelectTrigger className="crm-input mt-1"><SelectValue placeholder="همه" /></SelectTrigger>
              <SelectContent className="bg-crm-surface border-crm-border">
                <SelectItem value="all">همه</SelectItem>
                {Object.entries(ENTITY_TYPE_MAP).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-sm text-muted-foreground">کاربر</label>
            <Select value={userId} onValueChange={setUserId}>
              <SelectTrigger className="crm-input mt-1"><SelectValue placeholder="همه" /></SelectTrigger>
              <SelectContent className="bg-crm-surface border-crm-border">
                <SelectItem value="all">همه</SelectItem>
                {users.map(u => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-sm text-muted-foreground">از تاریخ</label>
            <JalaliDatePicker value={dateFrom} onChange={(v) => setDateFrom(v)} placeholder="از تاریخ" />
          </div>
          <div>
            <label className="text-sm text-muted-foreground">تا تاریخ</label>
            <JalaliDatePicker value={dateTo} onChange={(v) => setDateTo(v)} placeholder="تا تاریخ" />
          </div>
        </div>
      </div>

      {/* Log Data */}
      {loading ? <div className="space-y-2">{Array.from({length:5}).map((_,i) => <div key={i} className="crm-skeleton h-16" />)}</div> :
      logs.length === 0 ? (
        <div className="crm-empty-state">
          <div className="crm-empty-state-icon"><ScrollText className="w-5 h-5" /></div>
          <p className="crm-empty-state-title">لاگ فعالیت یافت نشد</p>
          <p className="crm-empty-state-description">فعالیتی در این بازه ثبت نشده</p>
        </div>
      ) : viewMode === 'card' ? (
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4, ease: 'easeOut' }} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {logs.map((log, index) => (
            <motion.div key={log.id} className="crm-mobile-card" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.04, duration: 0.3 }}>
              <div className="flex items-center gap-3 mb-3">
                <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-crm-primary/20 to-crm-accent/10 flex items-center justify-center text-xs font-bold text-crm-primary shrink-0">
                  {log.action?.charAt(0) || '?'}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="crm-mobile-card-title truncate">{log.user?.name || 'نامشخص'}</p>
                  <p className="text-xs text-muted-foreground">{formatDate(log.createdAt)}</p>
                </div>
                <span className={`${ACTION_BADGE_MAP[log.action] || 'crm-badge-internal'} text-xs shrink-0 leading-4 px-2 py-0.5 rounded`}>{log.action}</span>
              </div>
              <div className="crm-mobile-card-row">
                <span className="crm-mobile-card-label">نوع:</span>
                <span className="crm-mobile-card-value"><span className="crm-badge-internal text-xs shrink-0 leading-4 px-2 py-0.5 rounded">{ENTITY_TYPE_MAP[log.entityType] || log.entityType}</span></span>
              </div>
              {(log.oldValue || log.newValue) && (
                <div className="crm-mobile-card-row">
                  <span className="crm-mobile-card-label">تغییر:</span>
                  <span className="crm-mobile-card-value text-xs">
                    <span className="text-crm-warning">{log.oldValue || ''}</span>
                    {log.oldValue && <span className="text-muted-foreground mx-1">→</span>}
                    <span className="text-crm-success">{log.newValue || ''}</span>
                  </span>
                </div>
              )}
            </motion.div>
          ))}
        </motion.div>
      ) : (
        <div className="crm-card crm-card-accent p-0">
          <div className="px-4 py-3 border-b border-crm-border flex items-center justify-between">
            <span className="text-sm text-muted-foreground">{toPersianDigits(total)} لاگ</span>
            <div className="flex gap-2">
              <motion.button whileHover={{ scale: 1.03, boxShadow: '0 0 15px rgba(59,130,246,0.2)' }} whileTap={{ scale: 0.97 }} className="crm-btn-primary text-sm flex items-center gap-1" onClick={async () => {
                // ── F7 FIX: Use POST export with auth token instead of unauthenticated window.open ──
                try {
                  const res = await apiPost('/api/excel', { module: 'audit-logs', entityType: entityType !== 'all' ? entityType : undefined, userId: userId !== 'all' ? userId : undefined, format: 'full' });
                  if (isAuthError(res)) { useCRMStore.getState().logout(); crmToast.error('نشست شما منقضی شده'); return; }
                  if (isPermissionError(res)) { crmToast.error('شما دسترسی لازم برای این عملیات را ندارید'); return; }
                  if (res.ok) { const blob = await res.blob(); const url = window.URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'audit-logs.xlsx'; a.click(); window.URL.revokeObjectURL(url); crmToast.success(crmMessages.exportDownloaded); }
                  else { crmToast.error(crmMessages.serverError); }
                } catch { crmToast.error(crmMessages.serverError); }
              }}>
                <Download className="w-3 h-3" />Excel
              </motion.button>
            </div>
          </div>
          <ScrollArea className="max-h-96">
            <table className="crm-table w-full text-sm">
              <thead>
                <tr>
                  <th className="text-right">زمان</th>
                  <th className="text-right">کاربر</th>
                  <th className="text-right">عملیات</th>
                  <th className="text-right">نوع</th>
                  <th className="text-right">تغییر</th>
                </tr>
              </thead>
              <tbody>
                {logs.map(log => (
                  <tr key={log.id} className="border-b border-crm-border hover:bg-crm-primary/5">
                    <td className="px-4 py-2.5 text-xs">{formatDate(log.createdAt)}</td>
                    <td className="px-4 py-2.5"><span className="text-crm-primary">{log.user?.name || '—'}</span></td>
                    <td className="px-4 py-2.5 font-medium">
                      <span className={`${ACTION_BADGE_MAP[log.action] || 'crm-badge-internal'} text-xs shrink-0 leading-4 px-2 py-0.5 rounded`}>{log.action}</span>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="crm-badge-internal text-xs shrink-0 leading-4 px-2 py-0.5 rounded">{ENTITY_TYPE_MAP[log.entityType] || log.entityType}</span>
                    </td>
                    <td className="px-4 py-2.5 text-xs">
                      <span className="text-crm-warning">{log.oldValue || ''}</span>
                      {log.oldValue && <span className="text-muted-foreground mx-1">→</span>}
                      <span className="text-crm-success">{log.newValue || ''}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollArea>
        </div>
      )}

      {/* Pagination */}
      <div className="crm-pagination">
        <div className="crm-pagination-info text-sm text-muted-foreground">{toPersianDigits(total)} لاگ</div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)} className="crm-pagination-item">
            <ChevronRight className="w-4 h-4" />
          </Button>
          <span className="text-sm text-crm-primary font-bold min-w-[80px] text-center">{toPersianDigits(page)} / {toPersianDigits(totalPages || 1)}</span>
          <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)} className="crm-pagination-item">
            <ChevronLeft className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  </motion.div>
  );
}
