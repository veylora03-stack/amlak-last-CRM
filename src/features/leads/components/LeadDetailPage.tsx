// ==================== LeadDetailPage ====================
// Detail page for a single lead with tabs
// Tabs: Overview, Activities (empty state), Deals (empty state), Score History, Tags

'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  UserPlus, FileText, BarChart3, Tag, Activity as ActivityIcon,
  Handshake, Plus, X, Loader2
} from 'lucide-react';
import { ActivityTimeline } from '@/features/activities/components/ActivityTimeline';
import { ActivityForm } from '@/features/activities/components/ActivityForm';
import { useActivities } from '@/features/activities/hooks/use-activities';
import type { ActivityFormData, Activity as ActivityType } from '@/types/crm-v11';
import { formatDate, formatMoney, toPersianDigits, LEAD_SOURCE_MAP } from '@/lib/utils-crm';
import { crmToast } from '@/lib/crm-toast';
import { usePermissions } from '@/hooks/use-permissions';
import type { Lead, LeadStatus, LeadFormData } from '@/types/crm-v11';
import type { LeadDetailTab } from '../types/lead-ui';
import { useLead } from '../hooks/use-leads';
import { updateLeadStatus, updateLeadScore, addLeadTag, removeLeadTag } from '../api/leads-api';
import { LeadDetailHeader } from './LeadDetailHeader';
import { LeadStatusBadge } from './LeadStatusBadge';
import { LeadScoreBadge } from './LeadScoreBadge';
import { LeadForm } from './LeadForm';
import { ConvertLeadDialog } from './ConvertLeadDialog';
import { LEAD_STATUS_TRANSITIONS, SCORE_RANGES } from '../types/lead-ui';

interface LeadDetailPageProps {
  leadId: string;
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onConvert: () => void;
  users: { id: string; name: string }[];
  regions: { id: string; name: string }[];
}

export function LeadDetailPage({ leadId, onBack, onEdit, onDelete, onConvert, users, regions }: LeadDetailPageProps) {
  const { lead, loading, error, fetchLead, updateLeadDetail } = useLead(leadId);
  const { canEditLead } = usePermissions();

  const [activeTab, setActiveTab] = useState<LeadDetailTab>('overview');
  const [editFormOpen, setEditFormOpen] = useState(false);
  const [convertOpen, setConvertOpen] = useState(false);
  const [activityFormOpen, setActivityFormOpen] = useState(false);
  const { timeline, timelineLoading, fetchTimeline, createActivity } = useActivities();
  const [newTag, setNewTag] = useState('');
  const [addingTag, setAddingTag] = useState(false);
  const [scoreInput, setScoreInput] = useState('');
  const [scoreReason, setScoreReason] = useState('');
  const [updatingScore, setUpdatingScore] = useState(false);

  // Fetch lead on mount
  useEffect(() => {
    fetchLead();
  }, [fetchLead]);

  // Fetch activity timeline when activities tab is active
  useEffect(() => {
    if (activeTab === 'activities' && leadId) {
      fetchTimeline({ leadId });
    }
  }, [activeTab, leadId, fetchTimeline]);

  const handleCreateActivity = async (data: ActivityFormData): Promise<ActivityType | null> => {
    const result = await createActivity(data);
    if (result && leadId) {
      fetchTimeline({ leadId });
    }
    return result;
  };

  // ── Tag management ──
  const handleAddTag = async () => {
    if (!newTag.trim() || !lead) return;
    setAddingTag(true);
    try {
      await addLeadTag(lead.id, newTag.trim());
      crmToast.success('تگ اضافه شد');
      setNewTag('');
      await fetchLead(); // Refresh
    } catch (err: unknown) {
      crmToast.error(err instanceof Error ? err.message : 'خطا در افزودن تگ');
    } finally {
      setAddingTag(false);
    }
  };

  const handleRemoveTag = async (tagId: string) => {
    if (!lead) return;
    try {
      await removeLeadTag(lead.id, tagId);
      crmToast.success('تگ حذف شد');
      await fetchLead(); // Refresh
    } catch (err: unknown) {
      crmToast.error(err instanceof Error ? err.message : 'خطا در حذف تگ');
    }
  };

  // ── Score update ──
  const handleScoreUpdate = async () => {
    if (!lead || !scoreInput) return;
    setUpdatingScore(true);
    try {
      await updateLeadScore(lead.id, Number(scoreInput), scoreReason || undefined);
      crmToast.success('امتیاز بروزرسانی شد');
      setScoreInput('');
      setScoreReason('');
      await fetchLead();
    } catch (err: unknown) {
      crmToast.error(err instanceof Error ? err.message : 'خطا در بروزرسانی امتیاز');
    } finally {
      setUpdatingScore(false);
    }
  };

  // ── Status change ──
  const handleStatusChange = async (status: LeadStatus) => {
    if (!lead) return;
    try {
      await updateLeadStatus(lead.id, status);
      crmToast.success('وضعیت تغییر کرد');
      await fetchLead();
    } catch (err: unknown) {
      crmToast.error(err instanceof Error ? err.message : 'خطا در تغییر وضعیت');
    }
  };

  // Loading state
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]" dir="rtl">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-crm-primary animate-spin" />
          <span className="text-sm text-muted-foreground">در حال بارگذاری...</span>
        </div>
      </div>
    );
  }

  // Error state
  if (error || !lead) {
    return (
      <div className="space-y-4" dir="rtl">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-sm text-muted-foreground hover:text-crm-primary transition-colors"
        >
          بازگشت به لیست
        </button>
        <div className="p-6 rounded-lg bg-crm-danger/10 border border-crm-danger/30 text-crm-danger text-center">
          {error || 'لید یافت نشد'}
        </div>
      </div>
    );
  }

  const availableTransitions = LEAD_STATUS_TRANSITIONS[lead.status] || [];

  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      {/* Header */}
      <LeadDetailHeader
        lead={lead}
        onBack={onBack}
        onEdit={() => setEditFormOpen(true)}
        onDelete={onDelete}
        onConvert={() => setConvertOpen(true)}
      />

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as LeadDetailTab)}>
        <TabsList className="bg-crm-surface border border-crm-border rounded-lg p-1 gap-1">
          <TabsTrigger value="overview" className="data-[state=active]:bg-crm-primary/15 data-[state=active]:text-crm-primary text-muted-foreground border border-transparent rounded-md px-4 py-2 text-sm transition-all">
            نمای کلی
          </TabsTrigger>
          <TabsTrigger value="activities" className="data-[state=active]:bg-crm-primary/15 data-[state=active]:text-crm-primary text-muted-foreground border border-transparent rounded-md px-4 py-2 text-sm transition-all">
            فعالیت‌ها
          </TabsTrigger>
          <TabsTrigger value="deals" className="data-[state=active]:bg-crm-primary/15 data-[state=active]:text-crm-primary text-muted-foreground border border-transparent rounded-md px-4 py-2 text-sm transition-all">
            معاملات
          </TabsTrigger>
          <TabsTrigger value="score-history" className="data-[state=active]:bg-crm-primary/15 data-[state=active]:text-crm-primary text-muted-foreground border border-transparent rounded-md px-4 py-2 text-sm transition-all">
            تاریخچه امتیاز
          </TabsTrigger>
          <TabsTrigger value="tags" className="data-[state=active]:bg-crm-primary/15 data-[state=active]:text-crm-primary text-muted-foreground border border-transparent rounded-md px-4 py-2 text-sm transition-all">
            تگ‌ها
          </TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="mt-4 space-y-4">
          <div className="crm-card crm-card-accent p-6 space-y-4">
            {/* Lead details grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {lead.email && (
                <div className="space-y-1">
                  <span className="text-xs text-muted-foreground">ایمیل</span>
                  <p className="text-sm font-medium crm-text-primary" dir="ltr">{lead.email}</p>
                </div>
              )}
              {lead.company && (
                <div className="space-y-1">
                  <span className="text-xs text-muted-foreground">شرکت</span>
                  <p className="text-sm font-medium crm-text-primary">{lead.company}</p>
                </div>
              )}
              {lead.estimatedValue != null && (
                <div className="space-y-1">
                  <span className="text-xs text-muted-foreground">ارزش تخمینی</span>
                  <p className="text-sm font-medium crm-text-primary">{formatMoney(lead.estimatedValue)}</p>
                </div>
              )}
              {lead.region && (
                <div className="space-y-1">
                  <span className="text-xs text-muted-foreground">منطقه</span>
                  <p className="text-sm font-medium crm-text-primary">{lead.region.name}</p>
                </div>
              )}
            </div>

            {/* Notes */}
            {lead.notes && (
              <div className="space-y-1.5 pt-3 border-t border-crm-border/50">
                <span className="text-xs text-muted-foreground">توضیحات</span>
                <p className="text-sm crm-text-primary whitespace-pre-wrap">{lead.notes}</p>
              </div>
            )}

            {/* Status transitions */}
            {canEditLead() && availableTransitions.length > 0 && (
              <div className="space-y-2 pt-3 border-t border-crm-border/50">
                <span className="text-xs font-medium text-muted-foreground">تغییر وضعیت</span>
                <div className="flex items-center gap-2 flex-wrap">
                  {availableTransitions.map(status => (
                    <Button
                      key={status}
                      variant="outline"
                      size="sm"
                      onClick={() => handleStatusChange(status)}
                      className="text-xs gap-1"
                    >
                      <LeadStatusBadge status={status} className="text-[10px] px-1.5 py-0" />
                    </Button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </TabsContent>

        {/* Activities Tab — Real ActivityTimeline */}
        <TabsContent value="activities" className="mt-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">تاریخچه فعالیت‌ها</span>
              <Button size="sm" variant="outline" onClick={() => setActivityFormOpen(true)} className="rounded-lg text-xs gap-1">
                <Plus className="w-3 h-3" />
                فعالیت جدید
              </Button>
            </div>
            <ActivityTimeline
              timeline={timeline}
              loading={timelineLoading}
              compact
              emptyMessage="فعالیتی برای این لید ثبت نشده"
            />
          </div>
        </TabsContent>

        {/* Deals Tab — Empty State (Phase 3.3) */}
        <TabsContent value="deals" className="mt-4">
          <div className="flex flex-col items-center justify-center min-h-[200px] p-8" dir="rtl">
            <Handshake className="w-12 h-12 text-crm-primary/30 mb-3" />
            <h3 className="text-base font-semibold crm-text-primary">معاملات</h3>
            <p className="text-sm text-muted-foreground mt-1">این بخش در فاز بعدی پیاده‌سازی خواهد شد.</p>
            <Badge variant="outline" className="mt-2">Phase 3.3 — Coming Soon</Badge>
          </div>
        </TabsContent>

        {/* Score History Tab */}
        <TabsContent value="score-history" className="mt-4 space-y-4">
          {/* Score adjustment (MANAGER/ADMIN) */}
          {canEditLead() && (
            <div className="crm-card crm-card-accent p-4 space-y-3">
              <h4 className="text-sm font-semibold crm-text-primary flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-crm-primary" />
                تنظیم امتیاز
              </h4>
              <div className="flex items-center gap-3 flex-wrap">
                <Input
                  type="number"
                  placeholder="امتیاز (0-100)"
                  value={scoreInput}
                  onChange={(e) => setScoreInput(e.target.value)}
                  className="w-[120px] bg-crm-surface border-crm-border text-sm"
                  min={0}
                  max={100}
                  dir="ltr"
                />
                <Input
                  placeholder="دلیل تغییر (اختیاری)"
                  value={scoreReason}
                  onChange={(e) => setScoreReason(e.target.value)}
                  className="flex-1 min-w-[200px] bg-crm-surface border-crm-border text-sm"
                />
                <Button
                  onClick={handleScoreUpdate}
                  disabled={updatingScore || !scoreInput}
                  size="sm"
                  className="crm-btn-primary gap-1.5"
                >
                  {updatingScore && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  اعمال
                </Button>
              </div>
            </div>
          )}

          {/* Score history list */}
          <div className="crm-card p-4 space-y-3">
            <h4 className="text-sm font-semibold crm-text-primary">تاریخچه تغییرات امتیاز</h4>
            {lead.scoreHistory && lead.scoreHistory.length > 0 ? (
              <div className="space-y-2">
                {lead.scoreHistory.map((entry, idx) => (
                  <div key={entry.id || idx} className="flex items-center justify-between py-2 px-3 rounded-lg bg-crm-surface/50 text-sm">
                    <div className="flex items-center gap-3">
                      <span className="text-muted-foreground">{formatDate(entry.createdAt)}</span>
                      <span className="text-muted-foreground">{entry.factor}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-muted-foreground">{toPersianDigits(entry.oldScore)}</span>
                      <span className="text-crm-primary">→</span>
                      <span className="font-medium crm-text-primary">{toPersianDigits(entry.newScore)}</span>
                      <Badge className={`text-[10px] ${entry.change > 0 ? 'bg-crm-success/20 text-crm-success' : 'bg-crm-danger/20 text-crm-danger'}`}>
                        {entry.change > 0 ? '+' : ''}{toPersianDigits(entry.change)}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4">تاریخچه‌ای موجود نیست</p>
            )}
          </div>
        </TabsContent>

        {/* Tags Tab */}
        <TabsContent value="tags" className="mt-4 space-y-4">
          <div className="crm-card crm-card-accent p-4 space-y-4">
            {/* Add tag */}
            {canEditLead() && (
              <div className="flex items-center gap-3">
                <Input
                  placeholder="تگ جدید..."
                  value={newTag}
                  onChange={(e) => setNewTag(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddTag()}
                  className="flex-1 bg-crm-surface border-crm-border text-sm"
                />
                <Button
                  onClick={handleAddTag}
                  disabled={addingTag || !newTag.trim()}
                  size="sm"
                  className="crm-btn-primary gap-1.5"
                >
                  {addingTag ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                  افزودن
                </Button>
              </div>
            )}

            {/* Tags list */}
            <div className="flex items-center gap-2 flex-wrap">
              {lead.tags && lead.tags.length > 0 ? (
                lead.tags.map(tag => (
                  <Badge key={tag.id} className="gap-1.5 bg-crm-primary/15 text-crm-primary border border-crm-primary/30">
                    {tag.name}
                    {canEditLead() && (
                      <button
                        onClick={() => handleRemoveTag(tag.id)}
                        className="hover:text-crm-danger transition-colors"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </Badge>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">تگی ثبت نشده است</p>
              )}
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* Edit form dialog */}
      <LeadForm
        mode="edit"
        open={editFormOpen}
        onClose={() => setEditFormOpen(false)}
        onSubmit={async (data) => {
          const result = await updateLeadDetail(data);
          if (result) setEditFormOpen(false);
          return result;
        }}
        lead={lead}
        users={users}
        regions={regions}
      />

      {/* Convert dialog */}
      <ConvertLeadDialog
        open={convertOpen}
        onClose={() => setConvertOpen(false)}
        lead={lead}
        onSuccess={() => fetchLead()}
      />

      {/* Activity Form Dialog */}
      <ActivityForm
        mode="create"
        open={activityFormOpen}
        onOpenChange={setActivityFormOpen}
        onSubmit={handleCreateActivity}
        defaultLeadId={leadId}
      />
    </motion.div>
  );
}
