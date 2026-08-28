'use client';

import { motion } from 'framer-motion';
import React, { useState, useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { crmToast, crmMessages } from '@/lib/crm-toast';
import { createLogger } from '@/lib/logger';
import type { Region } from '@/types/crm-core';
const log = createLogger('Regions');
import { apiGet, apiPost, apiPut, apiDelete, handleApiResponse } from '@/lib/api-client';
import { useCRMStore } from '@/lib/store';
import { usePermissions } from '@/hooks/use-permissions';
import { toPersianDigits } from '@/lib/utils-crm';
import {
  Plus, Edit, Trash2, MapPin, ChevronDown, ChevronUp, Loader2, Search,
  RotateCcw, ArrowUp, ArrowDown, ArrowUpDown, Building2, Home, Users, Archive,
  ListOrdered, Check, X, ClipboardList, ShieldAlert,
} from 'lucide-react';

/* ────────────────────────────────────────────────────────────────────────────
   Regions & Neighborhoods management — full CRUD
   Features: add/edit/delete (soft) + restore + permanent purge (zero-usage),
   activate/deactivate toggles, reorder (up/down + alphabetical), view sort,
   city filter, move neighborhood between regions, live search, expand/collapse
   all, usage stats per item, recycle view (incl. individually deleted
   neighborhoods), restore-all, undo-delete toast, duplicate pre-check.
   ──────────────────────────────────────────────────────────────────────────── */

type DeleteTarget = {
  type: 'region' | 'neighborhood';
  id: string;
  name: string;
  statsText: string;
};

type PermanentTarget = {
  type: 'region' | 'neighborhood';
  id: string;
  name: string;
};

type ViewSort = 'manual' | 'name' | 'properties' | 'neighborhoods';

export function Regions() {
  const { currentUser } = useCRMStore();
  const { canCreateRegion, canEditRegion, canDeleteRegion } = usePermissions();
  const canManage = canCreateRegion() || canEditRegion();
  const canDelete = canDeleteRegion();

  const [regions, setRegions] = useState<Region[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [showDeleted, setShowDeleted] = useState(false);
  const [cityFilter, setCityFilter] = useState('all');
  const [sortBy, setSortBy] = useState<ViewSort>('manual');
  // Expanded state survives reloads (localStorage) so a dev HMR reload doesn't
  // collapse every region while the user is working
  const [expandedRegions, setExpandedRegions] = useState<Set<string>>(() => {
    if (typeof window === 'undefined') return new Set();
    try {
      const raw = localStorage.getItem('crm_regions_expanded');
      return new Set<string>(raw ? JSON.parse(raw) : []);
    } catch { return new Set(); }
  });

  // ── permanent purge confirm (recycle view) ──
  const [permanentTarget, setPermanentTarget] = useState<PermanentTarget | null>(null);
  const [restoreAllOpen, setRestoreAllOpen] = useState(false);

  // ── add region dialog ──
  const [addRegionOpen, setAddRegionOpen] = useState(false);
  const [addRegionName, setAddRegionName] = useState('');
  const [addRegionCity, setAddRegionCity] = useState('');

  // ── add neighborhood dialog ──
  const [addNbhdOpen, setAddNbhdOpen] = useState(false);
  const [addNbhdRegionId, setAddNbhdRegionId] = useState('');
  const [addNbhdName, setAddNbhdName] = useState('');
  const [addNbhdSub, setAddNbhdSub] = useState('');

  // ── edit dialogs ──
  const [editRegionOpen, setEditRegionOpen] = useState(false);
  const [editRegionId, setEditRegionId] = useState('');
  const [editRegionForm, setEditRegionForm] = useState({ name: '', city: '', isActive: true, sortOrder: 0 });

  const [editNbhdOpen, setEditNbhdOpen] = useState(false);
  const [editNbhdId, setEditNbhdId] = useState('');
  const [editNbhdForm, setEditNbhdForm] = useState({ name: '', subNeighborhood: '', regionId: '', isActive: true, sortOrder: 0 });

  // ── delete confirm ──
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);

  // ── inline quick-add neighborhood (per region) ──
  const [quickNbhd, setQuickNbhd] = useState<Record<string, string>>({});

  useEffect(() => { fetchRegions(); }, []);

  const fetchRegions = async () => {
    setLoading(true);
    try {
      // manage view: everything including inactive + soft-deleted (recycle view)
      const data = await handleApiResponse(await apiGet('/api/regions?includeInactive=true&includeDeleted=true'));
      setRegions(data?.data || data || []);
    } catch (e: unknown) {
      log.error('Fetch regions failed', e);
      crmToast.error((e instanceof Error ? e.message : String(e)) || crmMessages.fetchFailed);
    } finally { setLoading(false); }
  };

  /* ── derived data ── */

  const activeRegions = useMemo(() => regions.filter(r => !(r as any).deletedAt), [regions]);
  const deletedRegions = useMemo(() => regions.filter(r => !!(r as any).deletedAt), [regions]);
  const cities = useMemo(() => Array.from(new Set(regions.map(r => (r as any).city).filter(Boolean))) as string[], [regions]);

  // Active regions that hold individually soft-deleted neighborhoods — these
  // must also appear in the recycle view, otherwise a deleted neighborhood of
  // an active region was invisible in the «حذف‌شده‌ها» view
  const regionsWithDeletedNbhd = useMemo(
    () => activeRegions.filter((r: any) => (r.neighborhoods || []).some((n: any) => n.deletedAt)),
    [activeRegions]
  );
  const deletedNbhdTotal = useMemo(
    () => regions.reduce((s: number, r: any) => s + ((r.neighborhoods || []) as any[]).filter((n: any) => n.deletedAt).length, 0),
    [regions]
  );
  const deletedItemsCount = deletedRegions.length + regionsWithDeletedNbhd.length;

  const totalNeighborhoods = useMemo(
    () => activeRegions.reduce((s: number, r: any) => s + ((r.neighborhoods || []) as any[]).filter((n: any) => !n.deletedAt).length, 0),
    [activeRegions]
  );
  const totalProperties = useMemo(
    () => activeRegions.reduce((s: number, r: any) => s + (r._count?.properties || 0), 0),
    [activeRegions]
  );
  const totalCustomers = useMemo(
    () => activeRegions.reduce((s: number, r: any) => s + (r._count?.customers || 0), 0),
    [activeRegions]
  );

  const q = search.trim().toLowerCase();
  const regionMatches = (r: any) => !q || r.name?.toLowerCase().includes(q) || r.city?.toLowerCase().includes(q);
  const nbhdMatches = (n: any) => !q || n.name?.toLowerCase().includes(q) || n.subNeighborhood?.toLowerCase().includes(q);

  // Recycle view shows BOTH deleted regions AND active regions that contain
  // individually deleted neighborhoods (only their deleted rows)
  const baseList: any[] = showDeleted
    ? [...deletedRegions, ...regionsWithDeletedNbhd]
    : activeRegions;
  const cityList = cityFilter === 'all' ? baseList : baseList.filter((r: any) => r.city === cityFilter);

  const sourceList = useMemo(() => {
    if (sortBy === 'manual') return cityList;
    const list = [...cityList];
    if (sortBy === 'name') list.sort((a, b) => String(a.name).localeCompare(String(b.name), 'fa'));
    else if (sortBy === 'properties') list.sort((a, b) => (b._count?.properties || 0) - (a._count?.properties || 0));
    else if (sortBy === 'neighborhoods') list.sort((a, b) => (b.neighborhoods?.length || 0) - (a.neighborhoods?.length || 0));
    return list;
  }, [cityList, sortBy]);

  const visibleRegions = useMemo(() => {
    if (!q) return sourceList;
    return sourceList.filter((r: any) => regionMatches(r) || neighborhoodsOf(r).some(nbhdMatches));
  }, [sourceList, q, showDeleted]);

  /** Which neighborhood rows to render for a region card (view-aware):
   *  recycle view → only deleted rows; active view → all rows (deleted rows
   *  render struck-through with a restore button) */
  const neighborhoodsOf = (r: any): any[] => {
    const list = (r.neighborhoods || []) as any[];
    if (showDeleted) return list.filter((n: any) => n.deletedAt);
    return q && !regionMatches(r) ? list.filter(nbhdMatches) : list;
  };

  const isExpanded = (id: string) => (q ? true : expandedRegions.has(id));

  const persistExpanded = (next: Set<string>) => {
    try { localStorage.setItem('crm_regions_expanded', JSON.stringify([...next])); } catch {}
  };

  const toggleRegionExpanded = (id: string) => {
    setExpandedRegions(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      persistExpanded(next);
      return next;
    });
  };

  const expandAll = () => {
    const next = new Set(regions.map(r => r.id));
    setExpandedRegions(next);
    persistExpanded(next);
  };
  const collapseAll = () => {
    const next = new Set<string>();
    setExpandedRegions(next);
    persistExpanded(next);
  };

  /* ── create ── */

  // ── Client-side duplicate pre-check (instant feedback before server 409) ──
  // Server still enforces the real uniqueness (source of truth) — this just
  // avoids a pointless round-trip on the common mistake
  const regionNameTaken = (name: string, city: string, exceptId?: string) =>
    regions.some(r =>
      r.id !== exceptId
      && !(r as any).deletedAt
      && String(r.name).trim() === name
      && (String((r as any).city || 'اصفهان').trim()) === (city.trim() || 'اصفهان')
    );

  const nbhdNameTaken = (regionId: string, name: string, exceptId?: string) =>
    ((regions.find(r => r.id === regionId) as any)?.neighborhoods || [])
      .some((n: any) => n.id !== exceptId && !n.deletedAt && String(n.name).trim() === name);

  const addRegion = async () => {
    if (!addRegionName.trim()) { crmToast.warning('نام منطقه را وارد کنید'); return; }
    if (regionNameTaken(addRegionName.trim(), addRegionCity.trim())) {
      crmToast.warning('منطقه‌ای با این نام در این شهر قبلا ثبت شده');
      return;
    }
    setSaving(true);
    try {
      await handleApiResponse(await apiPost('/api/regions', {
        type: 'region',
        name: addRegionName.trim(),
        city: addRegionCity.trim() || undefined,
        userId: currentUser?.id,
      }));
      crmToast.success(crmMessages.created(crmMessages.entities.region));
      setAddRegionOpen(false);
      setAddRegionName('');
      setAddRegionCity('');
      fetchRegions();
    } catch (e: unknown) {
      log.error('Add region failed', e);
      crmToast.error((e instanceof Error ? e.message : String(e)) || crmMessages.saveFailed);
    } finally { setSaving(false); }
  };

  const addNeighborhood = async (regionId: string, name: string, sub: string, closeDialog: () => void, resetInput?: () => void) => {
    if (!name.trim() || !regionId) { crmToast.warning('نام محله و منطقه را وارد کنید'); return; }
    if (nbhdNameTaken(regionId, name.trim())) {
      crmToast.warning('محله‌ای با این نام در این منطقه قبلا ثبت شده');
      return;
    }
    setSaving(true);
    try {
      await handleApiResponse(await apiPost('/api/regions', {
        type: 'neighborhood',
        name: name.trim(),
        subNeighborhood: sub.trim() || null,
        regionId,
        userId: currentUser?.id,
      }));
      crmToast.success(crmMessages.created(crmMessages.entities.neighborhood));
      closeDialog();
      resetInput?.();
      fetchRegions();
    } catch (e: unknown) {
      log.error('Add neighborhood failed', e);
      crmToast.error((e instanceof Error ? e.message : String(e)) || crmMessages.saveFailed);
    } finally { setSaving(false); }
  };

  /* ── update ── */

  const saveEditRegion = async () => {
    if (!editRegionForm.name.trim()) { crmToast.warning('نام منطقه را وارد کنید'); return; }
    if (regionNameTaken(editRegionForm.name.trim(), editRegionForm.city.trim(), editRegionId)) {
      crmToast.warning('منطقه‌ای با این نام در این شهر قبلا ثبت شده');
      return;
    }
    setSaving(true);
    try {
      await handleApiResponse(await apiPut('/api/regions', {
        type: 'region',
        id: editRegionId,
        name: editRegionForm.name.trim(),
        city: editRegionForm.city.trim() || undefined,
        isActive: editRegionForm.isActive,
        sortOrder: editRegionForm.sortOrder,
        userId: currentUser?.id,
      }));
      crmToast.success(crmMessages.updated(crmMessages.entities.region));
      setEditRegionOpen(false);
      fetchRegions();
    } catch (e: unknown) {
      log.error('Update region failed', e);
      crmToast.error((e instanceof Error ? e.message : String(e)) || crmMessages.saveFailed);
    } finally { setSaving(false); }
  };

  const saveEditNeighborhood = async () => {
    if (!editNbhdForm.name.trim()) { crmToast.warning('نام محله را وارد کنید'); return; }
    if (!editNbhdForm.regionId) { crmToast.warning('منطقه مقصد را انتخاب کنید'); return; }
    if (nbhdNameTaken(editNbhdForm.regionId, editNbhdForm.name.trim(), editNbhdId)) {
      crmToast.warning('محله‌ای با این نام در منطقه مقصد قبلا ثبت شده');
      return;
    }
    setSaving(true);
    try {
      await handleApiResponse(await apiPut('/api/regions', {
        type: 'neighborhood',
        id: editNbhdId,
        name: editNbhdForm.name.trim(),
        subNeighborhood: editNbhdForm.subNeighborhood.trim() || null,
        regionId: editNbhdForm.regionId,
        isActive: editNbhdForm.isActive,
        sortOrder: editNbhdForm.sortOrder,
        userId: currentUser?.id,
      }));
      crmToast.success(crmMessages.updated(crmMessages.entities.neighborhood));
      setEditNbhdOpen(false);
      fetchRegions();
    } catch (e: unknown) {
      log.error('Update neighborhood failed', e);
      crmToast.error((e instanceof Error ? e.message : String(e)) || crmMessages.saveFailed);
    } finally { setSaving(false); }
  };

  const toggleRegionActive = async (r: any) => {
    try {
      await handleApiResponse(await apiPut('/api/regions', {
        type: 'region', id: r.id, name: r.name, city: r.city, isActive: !r.isActive,
      }));
      crmToast.success(r.isActive ? `منطقه «${r.name}» غیرفعال شد` : `منطقه «${r.name}» فعال شد`);
      fetchRegions();
    } catch (e: unknown) {
      log.error('Toggle region failed', e);
      crmToast.error((e instanceof Error ? e.message : String(e)) || crmMessages.saveFailed);
    }
  };

  const toggleNeighborhoodActive = async (n: any) => {
    try {
      await handleApiResponse(await apiPut('/api/regions', {
        type: 'neighborhood', id: n.id, name: n.name, subNeighborhood: n.subNeighborhood, isActive: !n.isActive,
      }));
      crmToast.success(n.isActive ? `محله «${n.name}» غیرفعال شد` : `محله «${n.name}» فعال شد`);
      fetchRegions();
    } catch (e: unknown) {
      log.error('Toggle neighborhood failed', e);
      crmToast.error((e instanceof Error ? e.message : String(e)) || crmMessages.saveFailed);
    }
  };

  /* ── reorder (normalized sortOrder swap — robust against equal values) ── */

  const persistSortOrders = async (
    ordered: any[],
    toPayload: (item: any, sortOrder: number) => Record<string, unknown>
  ) => {
    const ops = ordered
      .map((item, i) => ({ item, target: i * 10 }))
      .filter(({ item, target }) => (item.sortOrder ?? 0) !== target)
      .map(({ item, target }) => apiPut('/api/regions', toPayload(item, target)));
    await Promise.all(ops);
  };

  const moveRegion = async (regionId: string, dir: -1 | 1) => {
    const list = [...activeRegions].sort((a: any, b: any) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    const ids = list.map(r => r.id);
    const idx = ids.indexOf(regionId);
    const swap = idx + dir;
    if (swap < 0 || swap >= ids.length) return;
    [ids[idx], ids[swap]] = [ids[swap], ids[idx]];
    const reordered = ids.map(id => list.find(r => r.id === id));
    setSaving(true);
    try {
      await persistSortOrders(reordered, (r, sortOrder) => ({
        type: 'region', id: r.id, name: r.name, city: r.city, isActive: r.isActive, sortOrder,
      }));
      crmToast.success('ترتیب نمایش به‌روزرسانی شد');
      fetchRegions();
    } catch (e: unknown) {
      log.error('Reorder regions failed', e);
      crmToast.error(crmMessages.saveFailed);
    } finally { setSaving(false); }
  };

  const moveNeighborhood = async (region: any, nbhdId: string, dir: -1 | 1) => {
    const list = [...(region.neighborhoods || [])].sort((a: any, b: any) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    const ids = list.map(n => n.id);
    const idx = ids.indexOf(nbhdId);
    const swap = idx + dir;
    if (swap < 0 || swap >= ids.length) return;
    [ids[idx], ids[swap]] = [ids[swap], ids[idx]];
    const reordered = ids.map(id => list.find(n => n.id === id));
    setSaving(true);
    try {
      await persistSortOrders(reordered, (n, sortOrder) => ({
        type: 'neighborhood', id: n.id, name: n.name, subNeighborhood: n.subNeighborhood,
        regionId: region.id, isActive: n.isActive, sortOrder,
      }));
      crmToast.success('ترتیب محله‌ها به‌روزرسانی شد');
      fetchRegions();
    } catch (e: unknown) {
      log.error('Reorder neighborhoods failed', e);
      crmToast.error(crmMessages.saveFailed);
    } finally { setSaving(false); }
  };

  const sortRegionsAlphabetically = async () => {
    const sorted = [...activeRegions].sort((a: any, b: any) => String(a.name).localeCompare(String(b.name), 'fa'));
    setSaving(true);
    try {
      await persistSortOrders(sorted, (r, sortOrder) => ({
        type: 'region', id: r.id, name: r.name, city: r.city, isActive: r.isActive, sortOrder,
      }));
      crmToast.success('مناطق بر اساس حروف الفبا مرتب شدند');
      fetchRegions();
    } catch (e: unknown) {
      log.error('Alphabetical sort failed', e);
      crmToast.error(crmMessages.saveFailed);
    } finally { setSaving(false); }
  };

  /* ── delete / restore ── */

  const askDeleteRegion = (r: any) => {
    const nbCount = (r.neighborhoods || []).filter((n: any) => !n.deletedAt).length;
    const pCount = r._count?.properties || 0;
    const cCount = r._count?.customers || 0;
    const lCount = r._count?.leads || 0;
    const rqCount = r._count?.requirements || 0;
    const parts: string[] = [`${toPersianDigits(nbCount)} محله`, `${toPersianDigits(pCount)} ملک`];
    if (cCount > 0) parts.push(`${toPersianDigits(cCount)} مشتری`);
    if (lCount > 0) parts.push(`${toPersianDigits(lCount)} لید`);
    if (rqCount > 0) parts.push(`${toPersianDigits(rqCount)} درخواست`);
    setDeleteTarget({
      type: 'region',
      id: r.id,
      name: r.name,
      statsText: parts.join('، '),
    });
  };

  const askDeleteNeighborhood = (n: any) => {
    const pCount = n._count?.properties || 0;
    const rqCount = n._count?.requirements || 0;
    const parts: string[] = [`${toPersianDigits(pCount)} ملک مرتبط`];
    if (rqCount > 0) parts.push(`${toPersianDigits(rqCount)} درخواست مرتبط`);
    setDeleteTarget({
      type: 'neighborhood',
      id: n.id,
      name: n.name,
      statsText: parts.join('، '),
    });
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget; // capture — state resets below
    setSaving(true);
    try {
      const res = await handleApiResponse<any>(await apiDelete(`/api/regions/${target.id}`));
      const entityLabel = target.type === 'region' ? crmMessages.entities.region : crmMessages.entities.neighborhood;
      // Undo-friendly toast — one click brings the item back
      crmToast.success(
        res?.message || crmMessages.deleted(entityLabel),
        `موارد مرتبط (${target.statsText}) بدون تغییر حفظ شدند`,
        { label: 'بازگردانی', onClick: () => restoreItem(target.id) }
      );
      setDeleteTarget(null);
      fetchRegions();
    } catch (e: unknown) {
      log.error('Delete failed', e);
      crmToast.error((e instanceof Error ? e.message : String(e)) || crmMessages.deleteFailed);
    } finally { setSaving(false); }
  };

  const restoreItem = async (id: string) => {
    try {
      const res = await handleApiResponse<any>(await apiPost(`/api/regions/${id}/restore`, {}));
      crmToast.success(res?.message || crmMessages.restored);
      fetchRegions();
    } catch (e: unknown) {
      log.error('Restore failed', e);
      crmToast.error((e instanceof Error ? e.message : String(e)) || crmMessages.restoreFailed);
    }
  };

  /* ── recycle-view bulk actions ── */

  /** Restore every deleted region + individually deleted neighborhood */
  const restoreAllItems = async () => {
    const ids: string[] = [
      ...deletedRegions.map(r => r.id),
      ...regionsWithDeletedNbhd.flatMap(r => ((r.neighborhoods || []) as any[]).filter(n => n.deletedAt).map(n => n.id as string)),
    ];
    if (ids.length === 0) { setRestoreAllOpen(false); return; }
    setSaving(true);
    let ok = 0, fail = 0;
    for (const id of ids) {
      try {
        await handleApiResponse(await apiPost(`/api/regions/${id}/restore`, {}));
        ok++;
      } catch {
        fail++;
      }
    }
    setSaving(false);
    setRestoreAllOpen(false);
    if (fail === 0) crmToast.success(`${toPersianDigits(ok)} مورد بازیابی شد`);
    else crmToast.warning(`${toPersianDigits(ok)} مورد بازیابی شد، ${toPersianDigits(fail)} مورد ناموفق`);
    fetchRegions();
  };

  /** Permanent purge — server rejects when the item still has usage */
  const confirmPermanentDelete = async () => {
    if (!permanentTarget) return;
    setSaving(true);
    try {
      const res = await handleApiResponse<any>(await apiDelete(`/api/regions/${permanentTarget.id}?hard=true`));
      crmToast.success(res?.message || crmMessages.permanentlyDeleted);
      setPermanentTarget(null);
      fetchRegions();
    } catch (e: unknown) {
      log.error('Permanent delete failed', e);
      crmToast.error((e instanceof Error ? e.message : String(e)) || crmMessages.permanentDeleteFailed);
      setPermanentTarget(null);
    } finally { setSaving(false); }
  };

  /* ── dialog openers ── */

  const openEditRegion = (r: any) => {
    setEditRegionId(r.id);
    setEditRegionForm({ name: r.name || '', city: r.city || '', isActive: !!r.isActive, sortOrder: r.sortOrder || 0 });
    setEditRegionOpen(true);
  };

  const openEditNeighborhood = (n: any, currentRegionId: string) => {
    setEditNbhdId(n.id);
    setEditNbhdForm({
      name: n.name || '',
      subNeighborhood: n.subNeighborhood || '',
      regionId: n.regionId || currentRegionId,
      isActive: !!n.isActive,
      sortOrder: n.sortOrder || 0,
    });
    setEditNbhdOpen(true);
  };

  /* ── render ── */

  if (loading) {
    return (
      <div className="space-y-2" dir="rtl">
        <div className="crm-skeleton h-20" />
        <div className="crm-skeleton h-40" />
        <div className="crm-skeleton h-40" />
      </div>
    );
  }

  const deletedNbhdCount = deletedRegions.reduce((s: number, r: any) => s + (r.neighborhoods?.length || 0), 0);

  return (
    <motion.div
      initial={{ opacity: 0, x: -24, scale: 0.98, filter: 'blur(6px)' }}
      animate={{ opacity: 1, x: 0, scale: 1, filter: 'blur(0px)' }}
      exit={{ opacity: 0, x: 24, scale: 0.98, filter: 'blur(3px)' }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="space-y-6" dir="rtl">
        {/* ── Page Header ── */}
        <div className="crm-page-header">
          <div className="crm-page-header-icon">
            <MapPin className="w-5 h-5" />
          </div>
          <h1 className="crm-page-header-title">مناطق و محله‌ها</h1>
          <div className="crm-page-header-separator flex-1" />
          <div className="hidden md:flex items-center gap-2 text-xs">
            <Badge variant="outline" className="gap-1"><MapPin className="w-3 h-3" />{toPersianDigits(activeRegions.length)} منطقه فعال</Badge>
            <Badge variant="outline" className="gap-1"><ListOrdered className="w-3 h-3" />{toPersianDigits(totalNeighborhoods)} محله</Badge>
            <Badge variant="outline" className="gap-1"><Home className="w-3 h-3" />{toPersianDigits(totalProperties)} ملک</Badge>
            {totalCustomers > 0 && (
              <Badge variant="outline" className="gap-1"><Users className="w-3 h-3" />{toPersianDigits(totalCustomers)} مشتری</Badge>
            )}
          </div>
          {canManage && (
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={sortRegionsAlphabetically} disabled={saving || activeRegions.length < 2} title="مرتب‌سازی بر اساس الفبا">
                <ListOrdered className="w-4 h-4 ms-1" />مرتب‌سازی
              </Button>
              <Button size="sm" onClick={() => setAddRegionOpen(true)} className="crm-btn-primary">
                <Plus className="w-4 h-4 ms-1" />منطقه جدید
              </Button>
            </div>
          )}
        </div>

        {/* ── Toolbar: search + view tools + recycle toggle ── */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="جستجو در مناطق، شهرها و محله‌ها..."
              className="crm-input ps-9"
            />
            {search && (
              <button onClick={() => setSearch('')} className="absolute end-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-crm-primary" aria-label="پاک کردن جستجو">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* expand / collapse all */}
          <div className="flex items-center gap-1 shrink-0">
            <Button size="sm" variant="outline" onClick={expandAll} disabled={regions.length === 0} title="باز کردن همه مناطق" aria-label="باز کردن همه مناطق">
              <ChevronDown className="w-4 h-4" />
            </Button>
            <Button size="sm" variant="outline" onClick={collapseAll} disabled={regions.length === 0} title="بستن همه مناطق" aria-label="بستن همه مناطق">
              <ChevronUp className="w-4 h-4" />
            </Button>
          </div>

          {/* city filter — width on the wrapper: .crm-input is unlayered CSS
              (width:100%) and beats layered width utilities on the trigger itself */}
          <div className="w-full lg:w-44 shrink-0">
            <Select value={cityFilter} onValueChange={setCityFilter}>
              <SelectTrigger dir="rtl" className="crm-input h-9" aria-label="فیلتر شهر">
                <span className="flex items-center gap-1.5 truncate"><Building2 className="w-3.5 h-3.5 text-muted-foreground shrink-0" />{cityFilter === 'all' ? 'همه شهرها' : cityFilter}</span>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">همه شهرها</SelectItem>
                {cities.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* view sort */}
          <div className="w-full lg:w-44 shrink-0">
            <Select value={sortBy} onValueChange={v => setSortBy(v as ViewSort)}>
              <SelectTrigger dir="rtl" className="crm-input h-9" aria-label="ترتیب نمایش">
                <span className="flex items-center gap-1.5 truncate"><ArrowUpDown className="w-3.5 h-3.5 text-muted-foreground shrink-0" />{sortBy === 'manual' ? 'ترتیب دستی' : sortBy === 'name' ? 'ترتیب الفبایی' : sortBy === 'properties' ? 'بیشترین ملک' : 'بیشترین محله'}</span>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="manual">ترتیب دستی</SelectItem>
                <SelectItem value="name">ترتیب الفبایی</SelectItem>
                <SelectItem value="properties">بیشترین ملک</SelectItem>
                <SelectItem value="neighborhoods">بیشترین محله</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* recycle view */}
          <Button
            size="sm"
            variant={showDeleted ? 'secondary' : 'outline'}
            onClick={() => setShowDeleted(v => !v)}
            className="shrink-0"
          >
            <Archive className="w-4 h-4 ms-1" />
            {showDeleted ? 'بازگشت به مناطق فعال' : 'حذف‌شده‌ها'}
            {deletedItemsCount > 0 && (
              <Badge variant="destructive" className="ms-2 h-5 px-1.5 text-[10px]">{toPersianDigits(deletedItemsCount)}</Badge>
            )}
          </Button>
        </div>

        {/* ── Recycle view toolbar: bulk restore ── */}
        {showDeleted && deletedItemsCount > 0 && canManage && (
          <div className="flex items-center justify-between gap-2 p-3 rounded border border-crm-border bg-muted/30">
            <p className="text-xs text-muted-foreground">
              {toPersianDigits(deletedRegions.length)} منطقه حذف‌شده و {toPersianDigits(deletedNbhdTotal)} محله حذف‌شده در این نما هستند — بازیابی یا حذف دائمی هر مورد را جداگانه می‌توانید انجام دهید
            </p>
            <Button size="sm" variant="outline" onClick={() => setRestoreAllOpen(true)} disabled={saving} className="text-crm-success border-crm-success/40 hover:bg-crm-success/10 shrink-0">
              <RotateCcw className="w-3.5 h-3.5 ms-1" />بازیابی همه
            </Button>
          </div>
        )}

        {/* ── Region cards ── */}
        <div className="space-y-4">
          {visibleRegions.map((region: any) => {
            const isDeleted = !!region.deletedAt;
            const nbhds = neighborhoodsOf(region);
            return (
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                key={region.id}
                className={`crm-card crm-card-accent crm-hover-lift p-4 border-r-2 ${isDeleted ? 'border-r-destructive opacity-80' : 'border-r-crm-primary'}`}
              >
                {/* Region header */}
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="flex items-center gap-2.5 cursor-pointer flex-wrap min-w-0" onClick={() => toggleRegionExpanded(region.id)} role="button" tabIndex={0} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') toggleRegionExpanded(region.id); }} aria-expanded={isExpanded(region.id)}>
                    <MapPin className={`w-4 h-4 shrink-0 ${isDeleted ? 'text-destructive' : 'text-crm-primary'}`} />
                    <span className={`font-bold ${isDeleted ? 'text-destructive line-through decoration-destructive/50' : 'text-crm-primary'}`}>{region.name}</span>
                    {region.city && (
                      <span className="text-xs text-muted-foreground flex items-center gap-1 shrink-0"><Building2 className="w-3 h-3" />{region.city}</span>
                    )}
                    <span className="crm-badge-active text-xs shrink-0 leading-4">{toPersianDigits(showDeleted ? nbhds.length : nbhds.filter((n: any) => !n.deletedAt).length)} محله</span>
                    {(region._count?.properties || 0) > 0 && (
                      <span className="text-xs text-muted-foreground shrink-0 flex items-center gap-1"><Home className="w-3 h-3" />{toPersianDigits(region._count.properties)} ملک</span>
                    )}
                    {(region._count?.customers || 0) > 0 && (
                      <span className="text-xs text-muted-foreground shrink-0 flex items-center gap-1"><Users className="w-3 h-3" />{toPersianDigits(region._count.customers)} مشتری</span>
                    )}
                    {(region._count?.leads || 0) > 0 && (
                      <span className="text-xs text-muted-foreground shrink-0 flex items-center gap-1"><ClipboardList className="w-3 h-3" />{toPersianDigits(region._count.leads)} لید</span>
                    )}
                    {isDeleted ? (
                      <span className="crm-badge-expired text-xs shrink-0 leading-4">حذف‌شده</span>
                    ) : region.isActive ? (
                      <span className="crm-badge-active text-xs shrink-0 leading-4">فعال</span>
                    ) : (
                      <span className="crm-badge-expired text-xs shrink-0 leading-4">غیرفعال</span>
                    )}
                    {isExpanded(region.id) ? <ChevronUp className="w-4 h-4 text-crm-primary/65" /> : <ChevronDown className="w-4 h-4 text-crm-primary/65" />}
                  </div>

                  {canManage && !isDeleted && !showDeleted && (
                    <div className="flex items-center gap-1 shrink-0">
                      {/* reorder */}
                      <div className="hidden sm:flex flex-col gap-0.5 me-1">
                        <button onClick={() => moveRegion(region.id, -1)} disabled={saving} className="text-muted-foreground hover:text-crm-primary disabled:opacity-30" title="انتقال به بالا" aria-label={`انتقال منطقه ${region.name} به بالا`}>
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => moveRegion(region.id, 1)} disabled={saving} className="text-muted-foreground hover:text-crm-primary disabled:opacity-30" title="انتقال به پایین" aria-label={`انتقال منطقه ${region.name} به پایین`}>
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      {/* active switch */}
                      <Switch
                        checked={!!region.isActive}
                        onCheckedChange={() => toggleRegionActive(region)}
                        disabled={saving}
                        className="data-[state=checked]:bg-crm-primary data-[state=checked]:border-crm-primary me-1"
                        aria-label={`فعال/غیرفعال کردن منطقه ${region.name}`}
                      />
                      <Button size="sm" variant="ghost" onClick={() => openEditRegion(region)} className="text-crm-primary hover:bg-crm-primary/10" title="ویرایش منطقه" aria-label={`ویرایش منطقه ${region.name}`}>
                        <Edit className="w-3.5 h-3.5" />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => { setAddNbhdRegionId(region.id); setAddNbhdName(''); setAddNbhdSub(''); setAddNbhdOpen(true); }} className="text-crm-success hover:bg-crm-success/10" title="افزودن محله" aria-label={`افزودن محله به منطقه ${region.name}`}>
                        <Plus className="w-3.5 h-3.5" />
                      </Button>
                      {canDelete && (
                        <Button size="sm" variant="ghost" onClick={() => askDeleteRegion(region)} className="text-destructive/70 hover:text-destructive hover:bg-destructive/10" title="حذف منطقه" aria-label={`حذف منطقه ${region.name}`}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      )}
                    </div>
                  )}

                  {canManage && isDeleted && (
                    <div className="flex items-center gap-1 shrink-0">
                      {canDelete && (
                        <Button size="sm" variant="ghost" onClick={() => setPermanentTarget({ type: 'region', id: region.id, name: region.name })} disabled={saving} className="text-destructive/70 hover:text-destructive hover:bg-destructive/10" title="حذف دائمی (بی‌بازگشت — فقط اگر هیچ موردی متصل نباشد)" aria-label={`حذف دائمی منطقه ${region.name}`}>
                          <ShieldAlert className="w-3.5 h-3.5" />
                        </Button>
                      )}
                      <Button size="sm" variant="outline" onClick={() => restoreItem(region.id)} disabled={saving} className="text-crm-success border-crm-success/40 hover:bg-crm-success/10">
                        <RotateCcw className="w-3.5 h-3.5 ms-1" />بازگردانی
                      </Button>
                    </div>
                  )}
                </div>

                {/* Neighborhoods */}
                {isExpanded(region.id) && (
                  <div className="pr-4 space-y-2 border-r border-crm-border mt-2">
                    {nbhds.map((n: any) => {
                      const nDeleted = !!n.deletedAt;
                      return (
                        <div key={n.id} className={`flex items-center justify-between gap-2 p-3 rounded border transition-all group ${nDeleted ? 'border-destructive/30 bg-destructive/5' : 'border-crm-border hover:border-crm-primary/30 hover:bg-crm-primary/5'}`}>
                          <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
                            <span className={`text-sm truncate ${nDeleted ? 'text-destructive line-through decoration-destructive/50' : 'text-crm-primary/85'}`}>{n.name}</span>
                            {n.subNeighborhood && <Badge variant="secondary" className="text-[10px] h-5 shrink-0">{n.subNeighborhood}</Badge>}
                            {(n._count?.properties || 0) > 0 && (
                              <span className="text-xs text-muted-foreground flex items-center gap-1 shrink-0"><Home className="w-3 h-3" />{toPersianDigits(n._count.properties)}</span>
                            )}
                            {(n._count?.requirements || 0) > 0 && (
                              <span className="text-xs text-muted-foreground flex items-center gap-1 shrink-0"><ClipboardList className="w-3 h-3" />{toPersianDigits(n._count.requirements)} درخواست</span>
                            )}
                            {nDeleted ? (
                              <span className="crm-badge-expired text-xs shrink-0 leading-4">حذف‌شده</span>
                            ) : n.isActive ? (
                              <span className="crm-badge-active text-xs shrink-0 leading-4">فعال</span>
                            ) : (
                              <span className="crm-badge-expired text-xs shrink-0 leading-4">غیرفعال</span>
                            )}
                          </div>
                          {canManage && !isDeleted && !nDeleted && (
                            <div className="flex items-center gap-1 shrink-0">
                              <div className="flex flex-col gap-0.5">
                                <button onClick={() => moveNeighborhood(region, n.id, -1)} disabled={saving} className="text-muted-foreground hover:text-crm-primary disabled:opacity-30" title="انتقال به بالا" aria-label={`انتقال محله ${n.name} به بالا`}>
                                  <ArrowUp className="w-3 h-3" />
                                </button>
                                <button onClick={() => moveNeighborhood(region, n.id, 1)} disabled={saving} className="text-muted-foreground hover:text-crm-primary disabled:opacity-30" title="انتقال به پایین" aria-label={`انتقال محله ${n.name} به پایین`}>
                                  <ArrowDown className="w-3 h-3" />
                                </button>
                              </div>
                              <Switch
                                checked={!!n.isActive}
                                onCheckedChange={() => toggleNeighborhoodActive(n)}
                                disabled={saving}
                                className="data-[state=checked]:bg-crm-primary data-[state=checked]:border-crm-primary mx-1"
                                aria-label={`فعال/غیرفعال کردن محله ${n.name}`}
                              />
                              {canEditRegion() && (
                                <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-crm-primary/70 hover:text-crm-primary hover:bg-crm-primary/10" onClick={() => openEditNeighborhood(n, region.id)} title="ویرایش محله" aria-label={`ویرایش محله ${n.name}`}>
                                  <Edit className="w-3 h-3" />
                                </Button>
                              )}
                              {canDelete && (
                                <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive/70 hover:text-destructive hover:bg-destructive/10" onClick={() => askDeleteNeighborhood(n)} title="حذف محله" aria-label={`حذف محله ${n.name}`}>
                                  <Trash2 className="w-3 h-3" />
                                </Button>
                              )}
                            </div>
                          )}
                          {canManage && nDeleted && (
                            <div className="flex items-center gap-1 shrink-0">
                              {canDelete && (
                                <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive/70 hover:text-destructive hover:bg-destructive/10" onClick={() => setPermanentTarget({ type: 'neighborhood', id: n.id, name: n.name })} disabled={saving} title="حذف دائمی (بی‌بازگشت — فقط اگر هیچ موردی متصل نباشد)" aria-label={`حذف دائمی محله ${n.name}`}>
                                  <ShieldAlert className="w-3 h-3" />
                                </Button>
                              )}
                              <Button size="sm" variant="outline" className="h-7 text-crm-success border-crm-success/40 hover:bg-crm-success/10 shrink-0" onClick={() => restoreItem(n.id)} disabled={saving}>
                                <RotateCcw className="w-3 h-3 ms-1" />بازگردانی
                              </Button>
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {/* quick inline add */}
                    {canManage && !isDeleted && !showDeleted && (
                      <div className="flex items-center gap-2 p-2 rounded border border-dashed border-crm-border focus-within:border-crm-primary/50 transition-colors">
                        <Plus className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                        <input
                          value={quickNbhd[region.id] || ''}
                          onChange={e => setQuickNbhd(prev => ({ ...prev, [region.id]: e.target.value }))}
                          onKeyDown={e => { if (e.key === 'Enter') addNeighborhood(region.id, quickNbhd[region.id] || '', '', () => setQuickNbhd(prev => ({ ...prev, [region.id]: '' }))); }}
                          placeholder="افزودن سریع محله به این منطقه + Enter"
                          className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/60 text-crm-primary/85"
                          aria-label={`افزودن سریع محله به منطقه ${region.name}`}
                        />
                        {(quickNbhd[region.id] || '').trim() && (
                          <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-crm-success" onClick={() => addNeighborhood(region.id, quickNbhd[region.id] || '', '', () => setQuickNbhd(prev => ({ ...prev, [region.id]: '' })))} aria-label="ثبت محله">
                            <Check className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    )}

                    {nbhds.length === 0 && (
                      <div className="text-sm text-muted-foreground p-3 text-center">
                        {showDeleted ? 'محله حذف‌شده‌ای در این منطقه نیست' : q ? 'محله‌ای مطابق جستجو نیست' : 'محله ثبت نشده'}
                      </div>
                    )}
                  </div>
                )}
              </motion.div>
            );
          })}

          {visibleRegions.length === 0 && (
            <div className="crm-empty-state">
              <div className="crm-empty-state-icon"><MapPin className="w-5 h-5" /></div>
              <p className="crm-empty-state-title">
                {showDeleted ? 'آیتم حذف‌شده‌ای وجود ندارد' : q ? 'نتیجه‌ای برای جستجو یافت نشد' : 'منطقه ثبت نشده'}
              </p>
              <p className="crm-empty-state-description">
                {showDeleted ? 'موارد حذف‌شده اینجا نمایش داده می‌شوند و قابل بازیابی هستند' : q ? 'عبارت دیگری را جستجو کنید' : canManage ? 'با دکمه «منطقه جدید» اولین منطقه را بسازید' : 'منطقه جدید توسط مدیر ثبت می‌شود'}
              </p>
            </div>
          )}
        </div>

        {/* ══════════ Add region dialog ══════════ */}
        <Dialog open={addRegionOpen} onOpenChange={setAddRegionOpen}>
          <DialogContent className="max-w-sm crm-dialog" dir="rtl" aria-describedby={undefined}>
            <DialogHeader><DialogTitle className="crm-text-primary">منطقه جدید</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="add-region-name" className="text-crm-primary/80 mb-2 block">نام منطقه</Label>
                <Input id="add-region-name" value={addRegionName} onChange={e => setAddRegionName(e.target.value)} placeholder="مثلاً: ولیعصر" className="crm-input" autoFocus />
              </div>
              <div>
                <Label htmlFor="add-region-city" className="text-crm-primary/80 mb-2 block">شهر</Label>
                <Input id="add-region-city" list="crm-cities" value={addRegionCity} onChange={e => setAddRegionCity(e.target.value)} placeholder="پیش‌فرض: اصفهان" className="crm-input" />
                <datalist id="crm-cities">
                  {cities.map(c => <option key={c} value={c} />)}
                </datalist>
              </div>
              <DialogFooter>
                <Button onClick={addRegion} disabled={saving} className="crm-btn-primary w-full">
                  {saving && <Loader2 className="w-3 h-3 animate-spin ms-1" />}
                  ایجاد منطقه
                </Button>
              </DialogFooter>
            </div>
          </DialogContent>
        </Dialog>

        {/* ══════════ Add neighborhood dialog ══════════ */}
        <Dialog open={addNbhdOpen} onOpenChange={setAddNbhdOpen}>
          <DialogContent className="max-w-sm crm-dialog" dir="rtl" aria-describedby={undefined}>
            <DialogHeader><DialogTitle className="crm-text-primary">محله جدید</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div>
                <Label className="text-crm-primary/80 mb-2 block">منطقه</Label>
                <Select value={addNbhdRegionId} onValueChange={setAddNbhdRegionId}>
                  <SelectTrigger dir="rtl" className="crm-input w-full"><SelectValue placeholder="انتخاب منطقه" /></SelectTrigger>
                  <SelectContent>
                    {activeRegions.map(r => (
                      <SelectItem key={r.id} value={r.id}>{r.name}{r.city ? ` — ${r.city}` : ''}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="add-nbhd-name" className="text-crm-primary/80 mb-2 block">نام محله</Label>
                <Input id="add-nbhd-name" value={addNbhdName} onChange={e => setAddNbhdName(e.target.value)} placeholder="مثلاً: منظریه" className="crm-input" autoFocus />
              </div>
              <div>
                <Label htmlFor="add-nbhd-sub" className="text-crm-primary/80 mb-2 block">نام محله فرعی (اختیاری)</Label>
                <Input id="add-nbhd-sub" value={addNbhdSub} onChange={e => setAddNbhdSub(e.target.value)} placeholder="مثلاً: منظریه بالا" className="crm-input" />
              </div>
              <DialogFooter>
                <Button onClick={() => addNeighborhood(addNbhdRegionId, addNbhdName, addNbhdSub, () => setAddNbhdOpen(false))} disabled={saving || !addNbhdRegionId} className="crm-btn-primary w-full">
                  {saving && <Loader2 className="w-3 h-3 animate-spin ms-1" />}
                  ایجاد محله
                </Button>
              </DialogFooter>
            </div>
          </DialogContent>
        </Dialog>

        {/* ══════════ Edit region dialog ══════════ */}
        <Dialog open={editRegionOpen} onOpenChange={setEditRegionOpen}>
          <DialogContent className="max-w-sm crm-dialog" dir="rtl" aria-describedby={undefined}>
            <DialogHeader><DialogTitle className="crm-text-primary">ویرایش منطقه</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="edit-region-name" className="text-crm-primary/80 mb-2 block">نام منطقه</Label>
                <Input id="edit-region-name" value={editRegionForm.name} onChange={e => setEditRegionForm(f => ({ ...f, name: e.target.value }))} className="crm-input" autoFocus />
              </div>
              <div>
                <Label htmlFor="edit-region-city" className="text-crm-primary/80 mb-2 block">شهر</Label>
                <Input id="edit-region-city" list="crm-cities" value={editRegionForm.city} onChange={e => setEditRegionForm(f => ({ ...f, city: e.target.value }))} className="crm-input" />
              </div>
              <div className="flex items-center justify-between p-3 border border-crm-border rounded">
                <Label className="text-crm-primary/80">فعال</Label>
                <Switch checked={editRegionForm.isActive} onCheckedChange={v => setEditRegionForm(f => ({ ...f, isActive: v }))} className="data-[state=checked]:bg-crm-primary data-[state=checked]:border-crm-primary" />
              </div>
              <div>
                <Label className="text-crm-primary/80 mb-2 block">ترتیب نمایش</Label>
                <Input type="number" value={editRegionForm.sortOrder} onChange={e => setEditRegionForm(f => ({ ...f, sortOrder: parseInt(e.target.value) || 0 }))} className="crm-input" />
              </div>
              <DialogFooter>
                <Button onClick={saveEditRegion} disabled={saving} className="crm-btn-primary w-full">
                  {saving && <Loader2 className="w-3 h-3 animate-spin ms-1" />}
                  ذخیره تغییرات
                </Button>
              </DialogFooter>
            </div>
          </DialogContent>
        </Dialog>

        {/* ══════════ Edit neighborhood dialog (with move between regions) ══════════ */}
        <Dialog open={editNbhdOpen} onOpenChange={setEditNbhdOpen}>
          <DialogContent className="max-w-sm crm-dialog" dir="rtl" aria-describedby={undefined}>
            <DialogHeader><DialogTitle className="crm-text-primary">ویرایش محله</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="edit-nbhd-name" className="text-crm-primary/80 mb-2 block">نام محله</Label>
                <Input id="edit-nbhd-name" value={editNbhdForm.name} onChange={e => setEditNbhdForm(f => ({ ...f, name: e.target.value }))} className="crm-input" autoFocus />
              </div>
              <div>
                <Label htmlFor="edit-nbhd-sub" className="text-crm-primary/80 mb-2 block">نام محله فرعی</Label>
                <Input id="edit-nbhd-sub" value={editNbhdForm.subNeighborhood} onChange={e => setEditNbhdForm(f => ({ ...f, subNeighborhood: e.target.value }))} className="crm-input" />
              </div>
              <div>
                <Label className="text-crm-primary/80 mb-2 flex items-center gap-1"><Users className="w-3.5 h-3.5" />منطقه (جابجایی محله)</Label>
                <Select value={editNbhdForm.regionId} onValueChange={v => setEditNbhdForm(f => ({ ...f, regionId: v }))}>
                  <SelectTrigger dir="rtl" className="crm-input w-full"><SelectValue placeholder="انتخاب منطقه" /></SelectTrigger>
                  <SelectContent>
                    {activeRegions.filter(r => !r.deletedAt).map(r => (
                      <SelectItem key={r.id} value={r.id}>{r.name}{r.city ? ` — ${r.city}` : ''}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center justify-between p-3 border border-crm-border rounded">
                <Label className="text-crm-primary/80">فعال</Label>
                <Switch checked={editNbhdForm.isActive} onCheckedChange={v => setEditNbhdForm(f => ({ ...f, isActive: v }))} className="data-[state=checked]:bg-crm-primary data-[state=checked]:border-crm-primary" />
              </div>
              <div>
                <Label className="text-crm-primary/80 mb-2 block">ترتیب نمایش</Label>
                <Input type="number" value={editNbhdForm.sortOrder} onChange={e => setEditNbhdForm(f => ({ ...f, sortOrder: parseInt(e.target.value) || 0 }))} className="crm-input" />
              </div>
              <DialogFooter>
                <Button onClick={saveEditNeighborhood} disabled={saving} className="crm-btn-primary w-full">
                  {saving && <Loader2 className="w-3 h-3 animate-spin ms-1" />}
                  ذخیره تغییرات
                </Button>
              </DialogFooter>
            </div>
          </DialogContent>
        </Dialog>

        {/* ══════════ Delete confirmation ══════════ */}
        <AlertDialog open={!!deleteTarget} onOpenChange={o => { if (!o) setDeleteTarget(null); }}>
          <AlertDialogContent dir="rtl" aria-describedby={undefined}>
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2">
                <Trash2 className="w-4 h-4 text-destructive" />
                حذف {deleteTarget?.type === 'region' ? 'منطقه' : 'محله'} «{deleteTarget?.name}»
              </AlertDialogTitle>
              <AlertDialogDescription asChild>
                <div className="space-y-2 text-sm leading-6">
                  <p>این {deleteTarget?.type === 'region' ? 'منطقه به‌همراه تمام محله‌هایش' : 'محله'} از فهرست انتخاب فرم‌ها و جستجوها حذف می‌شود.</p>
                  {deleteTarget && (
                    <p className="text-muted-foreground">موارد مرتبط حفظ می‌شوند: {deleteTarget.statsText}.</p>
                  )}
                  <p className="text-crm-success/90">✓ حذف نرم است — هر زمان خواستید از بخش «حذف‌شده‌ها» قابل بازیابی است.</p>
                </div>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={saving}>انصراف</AlertDialogCancel>
              <AlertDialogAction
                onClick={e => { e.preventDefault(); confirmDelete(); }}
                disabled={saving}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {saving && <Loader2 className="w-3 h-3 animate-spin ms-1" />}
                حذف
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* ══════════ Permanent purge confirmation ══════════ */}
        <AlertDialog open={!!permanentTarget} onOpenChange={o => { if (!o) setPermanentTarget(null); }}>
          <AlertDialogContent dir="rtl" aria-describedby="permanent-purge-desc">
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-destructive" />
                حذف دائمی {permanentTarget?.type === 'region' ? 'منطقه' : 'محله'} «{permanentTarget?.name}»
              </AlertDialogTitle>
              <AlertDialogDescription asChild>
                <div id="permanent-purge-desc" className="space-y-2 text-sm leading-6">
                  <p className="text-destructive font-medium">این عملیات بی‌بازگشت است — آیتم برای همیشه از پایگاه داده پاک می‌شود.</p>
                  <p className="text-muted-foreground">
                    حذف دائمی فقط وقتی توسط سیستم اجازه داده می‌شود که هیچ ملک، مشتری، لید یا درخواستی به این {permanentTarget?.type === 'region' ? 'منطقه (و محله‌هایش)' : 'محله'} متصل نباشد؛
                    در غیر این صورت سیستم عملیات را رد می‌کند.
                  </p>
                  <p className="text-muted-foreground">برای حفظ سابقه، روش پیشنهادی همان حذف نرم و نگه‌داشتن آیتم در «حذف‌شده‌ها» است.</p>
                </div>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={saving}>انصراف</AlertDialogCancel>
              <AlertDialogAction
                onClick={e => { e.preventDefault(); confirmPermanentDelete(); }}
                disabled={saving}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {saving && <Loader2 className="w-3 h-3 animate-spin ms-1" />}
                حذف دائمی
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* ══════════ Restore-all confirmation ══════════ */}
        <AlertDialog open={restoreAllOpen} onOpenChange={setRestoreAllOpen}>
          <AlertDialogContent dir="rtl" aria-describedby="restore-all-desc">
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-crm-success" />
                بازیابی همه موارد حذف‌شده
              </AlertDialogTitle>
              <AlertDialogDescription asChild>
                <div id="restore-all-desc" className="space-y-2 text-sm leading-6">
                  <p>
                    همه مناطق حذف‌شده (به‌همراه محله‌هایشان) و همه محله‌های حذف‌شده‌ی مناطق فعال،
                    بازیابی می‌شوند: {toPersianDigits(deletedRegions.length)} منطقه و {toPersianDigits(deletedNbhdTotal)} محله.
                  </p>
                  <p className="text-muted-foreground">مواردی که قبلاً فعال بوده‌اند دقیقاً به حالت قبل از حذف برمی‌گردند.</p>
                </div>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={saving}>انصراف</AlertDialogCancel>
              <AlertDialogAction
                onClick={e => { e.preventDefault(); restoreAllItems(); }}
                disabled={saving}
                className="bg-crm-success text-white hover:bg-crm-success/90"
              >
                {saving && <Loader2 className="w-3 h-3 animate-spin ms-1" />}
                بازیابی همه
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </motion.div>
  );
}
