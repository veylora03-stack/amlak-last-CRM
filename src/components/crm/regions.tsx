'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { StaggerContainer, StaggerItem, ScrollReveal } from './animations-stagger';
import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { crmToast, crmMessages } from '@/lib/crm-toast';
import { createLogger } from '@/lib/logger';
import type { Region } from '@/types/crm-core';
const log = createLogger('Regions');
import { apiGet, apiPost, apiPut, handleApiResponse } from '@/lib/api-client';
import { useCRMStore } from '@/lib/store';
import { toPersianDigits } from '@/lib/utils-crm';
import { Plus, Edit, Trash2, MapPin, Eye, ToggleLeft, ChevronDown, ChevronUp, GripVertical, Loader2 } from 'lucide-react';

export function Regions() {
  const [regions, setRegions] = useState<Region[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddRegion, setShowAddRegion] = useState(false);
  const [showAddNeighborhood, setShowAddNeighborhood] = useState(false);
  const [showEditRegion, setShowEditRegion] = useState(false);
  const [showEditNeighborhood, setShowEditNeighborhood] = useState(false);
  const [selectedRegion, setSelectedRegion] = useState<string>('');
  const [selectedNeighborhood, setSelectedNeighborhood] = useState<string>('');
  const [newRegionName, setNewRegionName] = useState('');
  const [newNeighborhoodName, setNewNeighborhoodName] = useState('');
  const [newSubNeighborhood, setNewSubNeighborhood] = useState('');
  const [editRegionName, setEditRegionName] = useState('');
  const [editRegionActive, setEditRegionActive] = useState(true);
  const [editRegionSort, setEditRegionSort] = useState(0);
  const [editNeighborhoodName, setEditNeighborhoodName] = useState('');
  const [editNeighborhoodSub, setEditNeighborhoodSub] = useState('');
  const [editNeighborhoodActive, setEditNeighborhoodActive] = useState(true);
  const [editNeighborhoodSort, setEditNeighborhoodSort] = useState(0);
  const [expandedRegions, setExpandedRegions] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const { currentUser } = useCRMStore();

  // Only admin/manager can manage regions
  const canManage = currentUser?.role === 'ADMIN' || currentUser?.role === 'MANAGER';

  useEffect(() => { fetchRegions(); }, []);

  const fetchRegions = async () => {
    setLoading(true);
    try {
      const data = await handleApiResponse(await apiGet('/api/regions'));
      setRegions((data.data || data || [] as Region[]));
    } catch(e: unknown) { log.error('Fetch regions failed', e); crmToast.error((e instanceof Error ? e.message : String(e)) || crmMessages.fetchFailed); } finally { setLoading(false); }
  };

  const addRegion = async () => {
    if (!newRegionName.trim()) return;
    setSaving(true);
    try {
      await handleApiResponse(await apiPost('/api/regions', { type: 'region', name: newRegionName.trim(), userId: currentUser?.id }));
      crmToast.success(crmMessages.created(crmMessages.entities.region));
      setShowAddRegion(false);
      setNewRegionName('');
      fetchRegions();
    } catch(e: unknown) { log.error('Add region failed', e); crmToast.error((e instanceof Error ? e.message : String(e)) || crmMessages.saveFailed); } finally { setSaving(false); }
  };

  const addNeighborhood = async () => {
    if (!newNeighborhoodName.trim() || !selectedRegion) return;
    setSaving(true);
    try {
      await handleApiResponse(await apiPost('/api/regions', {
        type: 'neighborhood',
        name: newNeighborhoodName.trim(),
        subNeighborhood: newSubNeighborhood.trim() || null,
        regionId: selectedRegion,
        userId: currentUser?.id
      }));
      crmToast.success(crmMessages.created(crmMessages.entities.neighborhood));
      setShowAddNeighborhood(false);
      setNewNeighborhoodName('');
      setNewSubNeighborhood('');
      fetchRegions();
    } catch(e: unknown) { log.error('Add neighborhood failed', e); crmToast.error((e instanceof Error ? e.message : String(e)) || crmMessages.saveFailed); } finally { setSaving(false); }
  };

  const updateRegion = async () => {
    if (!editRegionName.trim()) return;
    setSaving(true);
    try {
      await handleApiResponse(await apiPut('/api/regions', {
        type: 'region',
        id: selectedRegion,
        name: editRegionName.trim(),
        isActive: editRegionActive,
        sortOrder: editRegionSort,
        userId: currentUser?.id
      }));
      crmToast.success(crmMessages.updated(crmMessages.entities.region));
      setShowEditRegion(false);
      fetchRegions();
    } catch(e: unknown) { log.error('Update region failed', e); crmToast.error((e instanceof Error ? e.message : String(e)) || crmMessages.saveFailed); } finally { setSaving(false); }
  };

  const updateNeighborhood = async () => {
    if (!editNeighborhoodName.trim()) return;
    setSaving(true);
    try {
      await handleApiResponse(await apiPut('/api/regions', {
        type: 'neighborhood',
        id: selectedNeighborhood,
        name: editNeighborhoodName.trim(),
        subNeighborhood: editNeighborhoodSub.trim() || null,
        isActive: editNeighborhoodActive,
        sortOrder: editNeighborhoodSort,
        userId: currentUser?.id
      }));
      crmToast.success(crmMessages.updated(crmMessages.entities.neighborhood));
      setShowEditNeighborhood(false);
      fetchRegions();
    } catch(e: unknown) { log.error('Update neighborhood failed', e); crmToast.error((e instanceof Error ? e.message : String(e)) || crmMessages.saveFailed); } finally { setSaving(false); }
  };

  const openEditRegion = (region: any) => {
    setSelectedRegion((region.id as string));
    setEditRegionName((region.name as string));
    setEditRegionActive((region.isActive as boolean));
    setEditRegionSort((region.sortOrder || 0 as number));
    setShowEditRegion(true);
  };

  const openEditNeighborhood = (neighborhood: any, regionId: string) => {
    setSelectedRegion(regionId);
    setSelectedNeighborhood(neighborhood.id);
    setEditNeighborhoodName(neighborhood.name);
    setEditNeighborhoodSub(neighborhood.subNeighborhood || '');
    setEditNeighborhoodActive(neighborhood.isActive);
    setEditNeighborhoodSort(neighborhood.sortOrder || 0);
    setShowEditNeighborhood(true);
  };

  const toggleRegionExpanded = (id: string) => {
    setExpandedRegions(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const getPropertyCountForRegion = (region: any) => {
    return (region.neighborhoods as unknown[])?.length || 0;
  };

  if (loading) return <div className="space-y-2"><div className="crm-skeleton h-20" /><div className="crm-skeleton h-40" /></div>;

  return (
    <motion.div initial={{ opacity: 0, x: -24, scale: 0.98, filter: 'blur(6px)' }} animate={{ opacity: 1, x: 0, scale: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, x: 24, scale: 0.98, filter: 'blur(3px)' }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}>
    <div className="space-y-6" dir="rtl">
      {/* Page Header */}
      <div className="crm-page-header">
        <div className="crm-page-header-icon">
          <MapPin className="w-5 h-5" />
        </div>
        <h1 className="crm-page-header-title">مناطق و محله‌ها</h1>
        <div className="crm-page-header-separator flex-1" />
        <div className="text-sm text-crm-primary/80">{toPersianDigits(regions.length)} منطقه فعال</div>
        {canManage && <div className="flex gap-2">
          <Button size="sm" onClick={() => setShowAddRegion(true)} className="crm-btn-primary">
            <Plus className="w-4 h-4 ms-1" />منطقه جدید
          </Button>
        </div>}
      </div>

      {/* Region cards */}
      <div className="space-y-4">
        {regions.map((region, idx) => (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} key={region.id} className="crm-card crm-card-accent crm-hover-lift p-4 border-r-2 border-r-crm-primary" >
            {/* Region header */}
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3 cursor-pointer" onClick={() => toggleRegionExpanded(region.id)}>
                <MapPin className="w-4 h-4 text-crm-primary" />
                <span className="font-bold text-crm-primary">{region.name}</span>
                <span className="crm-badge-active text-xs shrink-0 leading-4">{toPersianDigits(getPropertyCountForRegion(region))} محله</span>
                {region.isActive ? (
                  <span className="crm-badge-active text-xs shrink-0 leading-4">فعال</span>
                ) : (
                  <span className="crm-badge-expired text-xs shrink-0 leading-4">غیرفعال</span>
                )}
                {expandedRegions.has(region.id) ? <ChevronUp className="w-4 h-4 text-crm-primary/65" /> : <ChevronDown className="w-4 h-4 text-crm-primary/65" />}
              </div>
              {canManage && <div className="flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => openEditRegion(region)} className="text-crm-primary hover:bg-crm-primary/10">
                  <Edit className="w-3 h-3" />
                </Button>
                <Button size="sm" variant="ghost" onClick={() => { setSelectedRegion(region.id); setShowAddNeighborhood(true); }} className="text-crm-success hover:bg-crm-success/10">
                  <Plus className="w-3 h-3" />
                </Button>
              </div>}
            </div>

            {expandedRegions.has(region.id) && (
              <div className="pr-4 space-y-2 border-r border-crm-border">
                {(region.neighborhoods || []).map((n: any) => (
                  <div key={n.id} className="flex items-center justify-between p-3 rounded border border-crm-border hover:border-crm-primary/30 hover:bg-crm-primary/5 group transition-all">
                    <div className="flex items-center gap-3">
                      <GripVertical className="w-3 h-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                      <span className="text-sm text-crm-primary/80">{n.name}</span>
                      {n.subNeighborhood && <span className="text-xs text-muted-foreground">({n.subNeighborhood})</span>}
                    </div>
                    <div className="flex items-center gap-3">
                      {n.isActive ? (
                        <span className="crm-badge-active text-xs shrink-0 leading-4">فعال</span>
                      ) : (
                        <span className="crm-badge-expired text-xs shrink-0 leading-4">غیرفعال</span>
                      )}
                      {toPersianDigits((n.sortOrder || 0 as string | number)) !== '0' && <span className="text-xs text-muted-foreground">ترتیب: {toPersianDigits(n.sortOrder)}</span>}
                      {canManage && <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button size="sm" variant="ghost" className="h-6 text-crm-primary/70 hover:text-crm-primary hover:bg-crm-primary/10" onClick={() => openEditNeighborhood(n, region.id)}>
                          <Edit className="w-3 h-3" />
                        </Button>
                      </div>}
                    </div>
                  </div>
                ))}
                {(region.neighborhoods || []).length === 0 && <div className="text-sm text-muted-foreground p-3 text-center">محله ثبت نشده</div>}
              </div>
            )}
          </motion.div>
        ))}
        {regions.length === 0 && <div className="crm-empty-state"><div className="crm-empty-state-icon"><MapPin className="w-5 h-5" /></div><p className="crm-empty-state-title">منطقه ثبت نشده</p><p className="crm-empty-state-description">منطقه جدید ثبت کنید</p></div>}
      </div>

      {/* Add region dialog */}
      <Dialog open={showAddRegion} onOpenChange={setShowAddRegion}>
        <DialogContent className="max-w-sm crm-dialog" dir="rtl">
          <DialogHeader><DialogTitle className="crm-text-primary">منطقه جدید</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="text-crm-primary/80 mb-2 block">نام منطقه</Label>
              <Input value={newRegionName} onChange={e => setNewRegionName(e.target.value)} placeholder="مثلاً: ولیعصر" className="crm-input" />
            </div>
            <DialogFooter>
              <Button onClick={addRegion} disabled={saving} className="crm-btn-primary w-full">
                {saving && <Loader2 className="w-3 h-3 animate-spin ms-1" />}
                ایجاد
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add neighborhood dialog */}
      <Dialog open={showAddNeighborhood} onOpenChange={setShowAddNeighborhood}>
        <DialogContent className="max-w-sm crm-dialog" dir="rtl">
          <DialogHeader><DialogTitle className="crm-text-primary">محله جدید</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="text-crm-primary/80 mb-2 block">نام محله</Label>
              <Input value={newNeighborhoodName} onChange={e => setNewNeighborhoodName(e.target.value)} placeholder="مثلاً: منظریه" className="crm-input" />
            </div>
            <div>
              <Label className="text-crm-primary/80 mb-2 block">نام محله فرعی (اختیاری)</Label>
              <Input value={newSubNeighborhood} onChange={e => setNewSubNeighborhood(e.target.value)} placeholder="مثلاً: منظریه بالا" className="crm-input" />
            </div>
            <DialogFooter>
              <Button onClick={addNeighborhood} disabled={saving} className="crm-btn-primary w-full">
                {saving && <Loader2 className="w-3 h-3 animate-spin ms-1" />}
                ایجاد
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit region dialog */}
      <Dialog open={showEditRegion} onOpenChange={setShowEditRegion}>
        <DialogContent className="max-w-sm crm-dialog" dir="rtl">
          <DialogHeader><DialogTitle className="crm-text-primary">ویرایش منطقه</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="text-crm-primary/80 mb-2 block">نام منطقه</Label>
              <Input value={editRegionName} onChange={e => setEditRegionName(e.target.value)} className="crm-input" />
            </div>
            <div className="flex items-center justify-between p-3 border border-crm-border rounded">
              <Label className="text-crm-primary/80">فعال</Label>
              <Switch checked={editRegionActive} onCheckedChange={setEditRegionActive} className="data-[state=checked]:bg-crm-primary data-[state=checked]:border-crm-primary" />
            </div>
            <div>
              <Label className="text-crm-primary/80 mb-2 block">ترتیب نمایش</Label>
              <Input type="number" value={editRegionSort} onChange={e => setEditRegionSort(parseInt(e.target.value) || 0)} className="crm-input" />
            </div>
            <DialogFooter>
              <Button onClick={updateRegion} disabled={saving} className="crm-btn-primary w-full">
                {saving && <Loader2 className="w-3 h-3 animate-spin ms-1" />}
                ذخیره
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit neighborhood dialog */}
      <Dialog open={showEditNeighborhood} onOpenChange={setShowEditNeighborhood}>
        <DialogContent className="max-w-sm crm-dialog" dir="rtl">
          <DialogHeader><DialogTitle className="crm-text-primary">ویرایش محله</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="text-crm-primary/80 mb-2 block">نام محله</Label>
              <Input value={editNeighborhoodName} onChange={e => setEditNeighborhoodName(e.target.value)} className="crm-input" />
            </div>
            <div>
              <Label className="text-crm-primary/80 mb-2 block">نام محله فرعی</Label>
              <Input value={editNeighborhoodSub} onChange={e => setEditNeighborhoodSub(e.target.value)} className="crm-input" />
            </div>
            <div className="flex items-center justify-between p-3 border border-crm-border rounded">
              <Label className="text-crm-primary/80">فعال</Label>
              <Switch checked={editNeighborhoodActive} onCheckedChange={setEditNeighborhoodActive} className="data-[state=checked]:bg-crm-primary data-[state=checked]:border-crm-primary" />
            </div>
            <div>
              <Label className="text-crm-primary/80 mb-2 block">ترتیب نمایش</Label>
              <Input type="number" value={editNeighborhoodSort} onChange={e => setEditNeighborhoodSort(parseInt(e.target.value) || 0)} className="crm-input" />
            </div>
            <DialogFooter>
              <Button onClick={updateNeighborhood} disabled={saving} className="crm-btn-primary w-full">
                {saving && <Loader2 className="w-3 h-3 animate-spin ms-1" />}
                ذخیره
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  </motion.div>
  );
}
