'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { StaggerContainer, StaggerItem, ScrollReveal } from './animations-stagger';
import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { crmToast, crmMessages } from '@/lib/crm-toast';
import { apiGet, apiPost, apiPut, apiDelete, handleApiResponse } from '@/lib/api-client';
import { useCRMStore } from '@/lib/store';
import { USER_ROLE_MAP, toPersianDigits, canManageUsers, canDelete } from '@/lib/utils-crm';
import { Plus, Edit, Trash2, Loader2, UserCog, LayoutGrid, List } from 'lucide-react';
import { useIsMobile } from '@/hooks/use-mobile';
import type { User } from '@/types/crm-core';

export function UsersModule() {
  const { currentUser } = useCRMStore();
  const isMobile = useIsMobile();
  const [viewMode, setViewMode] = useState<'table' | 'card'>(isMobile ? 'card' : 'table');
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editUser, setEditUser] = useState<User | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'CONSULTANT', isActive: true });

  useEffect(() => { fetchUsers(); }, []);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const data = await handleApiResponse(await apiGet('/api/users'));
      setUsers((Array.isArray(data) ? data : data.data || [] as User[]));
    } catch(e: any) { crmToast.error(e.message || crmMessages.serverError); } finally { setLoading(false); }
  };

  const handleSubmit = async () => {
    // ── F4 FIX: Validate password for new users + email format ──
    if (!form.name || !form.email || (!editUser && !form.password)) { crmToast.error(crmMessages.requiredFields, 'نام، ایمیل و رمز عبور الزامی است'); return; }
    // ── F12 FIX: Email format validation ──
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) { crmToast.error('ایمیل نامعتبر است'); return; }
    setSubmitting(true);
    try {
      const payload = editUser
        ? { name: form.name, email: form.email, role: form.role, isActive: form.isActive }
        : form;
      if (editUser) {
        await handleApiResponse(await apiPut(`/api/users/${editUser.id}`, payload));
      } else {
        await handleApiResponse(await apiPost('/api/users', payload));
      }
      crmToast.success(editUser ? crmMessages.updated(crmMessages.entities.user) : crmMessages.created(crmMessages.entities.user));
      setShowAdd(false); setEditUser(null); fetchUsers();
    } catch(e: any) { crmToast.error(e.message || crmMessages.serverError); } finally { setSubmitting(false); }
  };

  const handleToggleActive = async (userId: string, currentActive: boolean) => {
    try {
      await handleApiResponse(await apiPut(`/api/users/${userId}`, { isActive: !currentActive }));
      crmToast.success(!currentActive ? crmMessages.activated(1) : crmMessages.deactivated(1));
      fetchUsers();
    } catch(e: any) { crmToast.error(e.message || crmMessages.serverError); }
  };

  const handleDelete = async (userId: string) => {
    try {
      await handleApiResponse(await apiDelete(`/api/users/${userId}`));
      crmToast.success(crmMessages.deleted(crmMessages.entities.user));
      fetchUsers();
    } catch(e: any) { crmToast.error(e.message || crmMessages.serverError); }
  };

  if (currentUser && currentUser.role !== 'ADMIN' && currentUser.role !== 'MANAGER') {
    return <div className="crm-card crm-card-accent p-8 text-center text-muted-foreground">شما دسترسی به این بخش ندارید</div>;
  }

  const canModifyUsers = currentUser?.role === 'ADMIN';

  if (loading) return <div className="space-y-2">{Array.from({length: 3}).map((_, i) => <div key={i} className="crm-skeleton h-16" />)}</div>;

  const ROLE_BADGE_MAP: Record<string, string> = {
    ADMIN: 'crm-badge-urgent',
    MANAGER: 'crm-badge-warning',
    CONSULTANT: 'crm-badge-active',
  };

  return (
    <motion.div initial={{ opacity: 0, x: -24, scale: 0.98, filter: 'blur(6px)' }} animate={{ opacity: 1, x: 0, scale: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, x: 24, scale: 0.98, filter: 'blur(3px)' }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}>
    <div className="space-y-6" dir="rtl">
      {/* Page Header */}
      <div className="crm-page-header">
        <div className="crm-page-header-icon">
          <UserCog className="w-5 h-5" />
        </div>
        <h1 className="crm-page-header-title">کاربران سیستم</h1>
        <div className="crm-page-header-separator flex-1" />
        <div className="text-sm text-crm-primary/80">{toPersianDigits(users.length)} کاربر</div>
        <Button variant="ghost" size="icon" onClick={() => setViewMode(viewMode === 'table' ? 'card' : 'table')} className="hover:bg-crm-primary/5 rounded-lg" title={viewMode === 'table' ? 'نمایش کارد' : 'نمایش جدول'}>
          {viewMode === 'table' ? <LayoutGrid className="w-4 h-4" /> : <List className="w-4 h-4" />}
        </Button>
        {canModifyUsers && <button onClick={() => { setShowAdd(true); setEditUser(null); setForm({ name: '', email: '', password: '', role: 'CONSULTANT', isActive: true }); }} className="crm-btn-primary flex items-center gap-2">
          <Plus className="w-4 h-4" />کاربر جدید
        </button>}
      </div>

      {/* Users display */}
      {viewMode === 'card' ? (
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4, ease: 'easeOut' }} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {users.map((u, index) => (
            <motion.div key={u.id} className="crm-mobile-card" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.04, duration: 0.3 }}>
              <div className="flex items-center gap-3 mb-3">
                <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-crm-primary/20 to-crm-accent/10 flex items-center justify-center text-xs font-bold text-crm-primary shrink-0">
                  {u.name?.charAt(0) || '?'}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="crm-mobile-card-title truncate">{u.name}</p>
                  <p className="text-xs text-muted-foreground truncate" dir="ltr">{u.email}</p>
                </div>
                <span className={`${u.isActive ? 'crm-badge-active' : 'crm-badge-expired'} text-xs shrink-0 leading-4 px-2 py-0.5 rounded`}>{u.isActive ? 'فعال' : 'غیرفعال'}</span>
              </div>
              <div className="crm-mobile-card-row">
                <span className="crm-mobile-card-label">نقش:</span>
                <span className="crm-mobile-card-value"><span className={`${ROLE_BADGE_MAP[u.role] || 'crm-badge-internal'} text-xs shrink-0 leading-4 px-2 py-0.5 rounded`}>{USER_ROLE_MAP[u.role] || u.role}</span></span>
              </div>
              <div className="crm-mobile-card-row">
                <span className="crm-mobile-card-label">تاریخ:</span>
                <span className="crm-mobile-card-value text-xs">{u.createdAt ? toPersianDigits(new Date(u.createdAt).toLocaleDateString('fa-IR')) : '—'}</span>
              </div>
              {canModifyUsers && <div className="crm-mobile-card-row">
                <span className="crm-mobile-card-label">وضعیت:</span>
                <span className="crm-mobile-card-value"><Switch checked={u.isActive} onCheckedChange={() => handleToggleActive(u.id, u.isActive)} /></span>
              </div>}
              <div className="crm-mobile-card-actions">
                {canModifyUsers && <Button variant="ghost" size="sm" className="hover:bg-crm-primary/10" onClick={() => { setEditUser(u); setShowAdd(true); setForm({ name: u.name, email: u.email, password: '', role: u.role, isActive: u.isActive }); }}><Edit className="w-4 h-4 text-crm-primary" />ویرایش</Button>}
                {currentUser?.role === 'ADMIN' && (
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="ghost" size="sm" className="hover:bg-crm-danger/10 text-crm-danger"><Trash2 className="w-3 h-3" />حذف</Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent className="crm-dialog">
                      <AlertDialogHeader>
                        <AlertDialogTitle className="text-crm-danger">حذف کاربر</AlertDialogTitle>
                        <AlertDialogDescription>آیا مطمئن هستید که کاربر «{u.name}» حذف شود؟ این عمل غیرقابل بازگشت است.</AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel className="crm-btn-primary">انصراف</AlertDialogCancel>
                        <AlertDialogAction onClick={() => handleDelete(u.id)} className="crm-btn-danger">حذف</AlertDialogAction>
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
                <th className="text-right">نام</th>
                <th className="text-right">ایمیل</th>
                <th className="text-right">نقش</th>
                <th className="text-right">وضعیت</th>
                <th className="text-right">تاریخ ایجاد</th>
                <th className="text-right">عملیات</th>
              </tr>
            </thead>
            <tbody>
              {users.map(u => (
                <tr key={u.id} className="border-b border-crm-border hover:bg-crm-primary/5">
                  <td className="px-4 py-2.5 font-medium">{u.name}</td>
                  <td className="px-4 py-2.5" dir="ltr"><span className="text-crm-primary">{u.email}</span></td>
                  <td className="px-4 py-2.5">
                    <span className={`${ROLE_BADGE_MAP[u.role] || 'crm-badge-internal'} text-xs shrink-0 leading-4 px-2 py-0.5 rounded`}>{USER_ROLE_MAP[u.role] || u.role}</span>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      {canModifyUsers && <Switch checked={u.isActive} onCheckedChange={() => handleToggleActive(u.id, u.isActive)} />}
                      <span className={`${u.isActive ? 'crm-badge-active' : 'crm-badge-expired'} text-xs shrink-0 leading-4 px-2 py-0.5 rounded`}>{u.isActive ? 'فعال' : 'غیرفعال'}</span>
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-xs">{u.createdAt ? toPersianDigits(new Date(u.createdAt).toLocaleDateString('fa-IR')) : '—'}</td>
                  <td className="px-4 py-2.5 flex gap-1">
                    {canModifyUsers && <Button variant="ghost" size="sm" className="hover:bg-crm-primary/10" onClick={() => { setEditUser(u); setShowAdd(true); setForm({ name: u.name, email: u.email, password: '', role: u.role, isActive: u.isActive }); }}><Edit className="w-4 h-4 text-crm-primary" /></Button>}
                    {currentUser?.role === 'ADMIN' && (
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="ghost" size="sm" className="hover:bg-crm-danger/10 text-crm-danger"><Trash2 className="w-3 h-3" /></Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent className="crm-dialog">
                          <AlertDialogHeader>
                            <AlertDialogTitle className="text-crm-danger">حذف کاربر</AlertDialogTitle>
                            <AlertDialogDescription>آیا مطمئن هستید که کاربر «{u.name}» حذف شود؟ این عمل غیرقابل بازگشت است.</AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel className="crm-btn-primary">انصراف</AlertDialogCancel>
                            <AlertDialogAction onClick={() => handleDelete(u.id)} className="crm-btn-danger">حذف</AlertDialogAction>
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

      {/* Add/Edit dialog */}
      <Dialog open={showAdd || editUser !== null} onOpenChange={open => { if (!open) { setShowAdd(false); setEditUser(null); } }}>
        <DialogContent className="crm-dialog max-w-[95vw] sm:max-w-sm">
          <DialogHeader><DialogTitle className="crm-text-primary">{editUser ? 'ویرایش کاربر' : 'کاربر جدید'}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm text-muted-foreground">نام</label>
              <input className="crm-input w-full mt-1" value={form.name} onChange={e => setForm({...form, name: e.target.value})} />
            </div>
            <div>
              <label className="text-sm text-muted-foreground">ایمیل</label>
              <input className="crm-input w-full mt-1" value={form.email} onChange={e => setForm({...form, email: e.target.value})} dir="ltr" />
            </div>
            {!editUser && (
              <div>
                <label className="text-sm text-muted-foreground">رمز عبور</label>
                <input type="password" className="crm-input w-full mt-1" value={form.password} onChange={e => setForm({...form, password: e.target.value})} dir="ltr" />
              </div>
            )}
            <div>
              <label className="text-sm text-muted-foreground">نقش</label>
              <Select value={form.role} onValueChange={v => setForm({...form, role: v})}>
                <SelectTrigger className="crm-input mt-1"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-crm-surface border-crm-border">{Object.entries(USER_ROLE_MAP).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={form.isActive} onCheckedChange={v => setForm({...form, isActive: v})} />
              <label className="text-sm text-muted-foreground">فعال</label>
            </div>
            <motion.button whileHover={{ scale: 1.03, boxShadow: '0 0 15px rgba(59,130,246,0.2)' }} whileTap={{ scale: 0.97 }} onClick={handleSubmit} disabled={submitting} className="crm-btn-primary w-full flex items-center justify-center gap-2">
              {submitting && <Loader2 className="animate-spin h-4 w-4" />}
              {editUser ? 'به‌روزرسانی' : 'ایجاد'}
            </motion.button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  </motion.div>
  );
}
