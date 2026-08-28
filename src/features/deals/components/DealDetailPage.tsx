'use client';

// DealDetailPage — Detail view for a single deal with tabs

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { DealHeader } from './DealHeader';
import { DealStageHistory } from './DealStageHistory';
import { DealForm } from './DealForm';
import { DealStageBadge } from './DealStageBadge';
import { useDeal } from '../hooks/use-deals';
import { usePermissions } from '@/hooks/use-permissions';
import { crmToast } from '@/lib/crm-toast';
import { formatMoneyShort, formatDateShort } from '@/lib/utils-crm';
import type { Deal, DealStage, DealFormData } from '@/types/crm-v11';
import type { DealDetailTab } from '../types/deal-ui';
import { Activity, Clock, User, Building2, FileText, Plus } from 'lucide-react';
import { ActivityTimeline } from '@/features/activities/components/ActivityTimeline';
import { ActivityForm } from '@/features/activities/components/ActivityForm';
import { useActivities } from '@/features/activities/hooks/use-activities';
import type { ActivityFormData, Activity as ActivityType } from '@/types/crm-v11';

interface DealDetailPageProps {
  dealId: string;
  onBack: () => void;
  onDealUpdated?: () => void;
}

export function DealDetailPage({ dealId, onBack, onDealUpdated }: DealDetailPageProps) {
  const { deal, loading, error, history, historyLoading, fetchDeal, fetchHistory, refresh } = useDeal(dealId);
  const { canEditDeal, canDeleteDeal, canChangeDealStage } = usePermissions();
  const [activeTab, setActiveTab] = useState<DealDetailTab>('overview');
  const [editFormOpen, setEditFormOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [activityFormOpen, setActivityFormOpen] = useState(false);
  const { timeline, timelineLoading, fetchTimeline, createActivity } = useActivities();

  useEffect(() => {
    fetchDeal();
    fetchHistory();
  }, []);

  // Fetch activity timeline when activities tab is active
  useEffect(() => {
    if (activeTab === 'activities' && dealId) {
      fetchTimeline({ dealId });
    }
  }, [activeTab, dealId, fetchTimeline]);

  const handleStageChange = async (stage: DealStage) => {
    if (!deal) return;
    try {
      const { changeDealStage } = await import('../api/deals-api');
      await changeDealStage(deal.id, stage);
      crmToast.success('مرحله تغییر کرد');
      refresh();
      onDealUpdated?.();
    } catch (err) {
      crmToast.error('خطا', err instanceof Error ? err.message : 'خطا در تغییر مرحله');
    }
  };

  const handleEditSubmit = async (data: DealFormData) => {
    if (!deal) return;
    const { updateDeal } = await import('../api/deals-api');
    await updateDeal(deal.id, data);
    crmToast.success('معامله بروزرسانی شد');
    setEditFormOpen(false);
    refresh();
    onDealUpdated?.();
  };

  const handleDelete = async () => {
    if (!deal) return;
    const { deleteDeal } = await import('../api/deals-api');
    await deleteDeal(deal.id);
    crmToast.success('معامله حذف شد');
    onBack();
    onDealUpdated?.();
  };

  const handleCreateActivity = async (data: ActivityFormData): Promise<ActivityType | null> => {
    const result = await createActivity(data);
    if (result && dealId) {
      fetchTimeline({ dealId });
    }
    return result;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[300px]" dir="rtl">
        <div className="w-8 h-8 border-2 border-crm-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !deal) {
    return (
      <div className="text-center py-12" dir="rtl">
        <p className="text-sm text-red-400 mb-4">{error || 'معامله یافت نشد'}</p>
        <button onClick={onBack} className="text-sm text-crm-primary hover:underline">بازگشت</button>
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} dir="rtl">
      <DealHeader
        deal={deal}
        onBack={onBack}
        onEdit={() => setEditFormOpen(true)}
        onDelete={() => setDeleteConfirm(true)}
        onStageChange={handleStageChange}
        canEdit={canEditDeal()}
        canDelete={canDeleteDeal()}
        canChangeStage={canChangeDealStage()}
      />

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as DealDetailTab)} className="mt-4" dir="rtl">
        <TabsList className="w-full justify-start bg-muted/30 rounded-lg p-1">
          <TabsTrigger value="overview" className="text-xs data-[state=active]:bg-crm-primary/10 data-[state=active]:text-crm-primary">
            <FileText className="w-3 h-3 ms-1" />
            overview
          </TabsTrigger>
          <TabsTrigger value="stage-history" className="text-xs data-[state=active]:bg-crm-primary/10 data-[state=active]:text-crm-primary">
            <Clock className="w-3 h-3 ms-1" />
            تاریخچه مرحله
          </TabsTrigger>
          <TabsTrigger value="customer" className="text-xs data-[state=active]:bg-crm-primary/10 data-[state=active]:text-crm-primary">
            <User className="w-3 h-3 ms-1" />
            مشتری
          </TabsTrigger>
          <TabsTrigger value="property" className="text-xs data-[state=active]:bg-crm-primary/10 data-[state=active]:text-crm-primary">
            <Building2 className="w-3 h-3 ms-1" />
            ملک
          </TabsTrigger>
          <TabsTrigger value="activities" className="text-xs data-[state=active]:bg-crm-primary/10 data-[state=active]:text-crm-primary">
            <Activity className="w-3 h-3 ms-1" />
            فعالیت‌ها
          </TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="mt-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-lg border border-border/30 p-3 space-y-2">
              <p className="text-[10px] text-muted-foreground">توضیحات</p>
              <p className="text-sm crm-text-primary whitespace-pre-wrap">{deal.notes || 'بدون توضیحات'}</p>
            </div>
            <div className="rounded-lg border border-border/30 p-3 space-y-2">
              <p className="text-[10px] text-muted-foreground">اطلاعات پایه</p>
              <div className="space-y-1 text-xs text-muted-foreground">
                <p>ایجاد: {formatDateShort(deal.createdAt)}</p>
                <p>بروزرسانی: {formatDateShort(deal.updatedAt)}</p>
                {deal.expectedCloseDate && <p>تاریخ مورد انتظار: {formatDateShort(deal.expectedCloseDate)}</p>}
              </div>
            </div>
          </div>
        </TabsContent>

        {/* Stage History Tab */}
        <TabsContent value="stage-history" className="mt-4">
          <DealStageHistory history={deal.stageHistory || []} loading={false} />
        </TabsContent>

        {/* Customer Tab */}
        <TabsContent value="customer" className="mt-4">
          {deal.customer ? (
            <div className="rounded-lg border border-border/30 p-4 space-y-2">
              <p className="text-sm font-semibold crm-text-primary">{deal.customer.fullName}</p>
              <p className="text-xs text-muted-foreground">کد: {deal.customer.code}</p>
            </div>
          ) : (
            <div className="text-center py-8 text-sm text-muted-foreground">مشتری مرتبط وجود ندارد</div>
          )}
        </TabsContent>

        {/* Property Tab */}
        <TabsContent value="property" className="mt-4">
          {deal.property ? (
            <div className="rounded-lg border border-border/30 p-4 space-y-2">
              <p className="text-sm font-semibold crm-text-primary">{deal.property.title || deal.property.code}</p>
              <p className="text-xs text-muted-foreground">کد: {deal.property.code}</p>
            </div>
          ) : (
            <div className="text-center py-8 text-sm text-muted-foreground">ملک مرتبط وجود ندارد</div>
          )}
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
              emptyMessage="فعالیتی برای این معامله ثبت نشده"
            />
          </div>
        </TabsContent>
      </Tabs>

      {/* Edit Form Dialog */}
      <DealForm
        mode="edit"
        deal={deal}
        open={editFormOpen}
        onOpenChange={setEditFormOpen}
        onSubmit={handleEditSubmit}
      />

      {/* Activity Form Dialog */}
      <ActivityForm
        mode="create"
        open={activityFormOpen}
        onOpenChange={setActivityFormOpen}
        onSubmit={handleCreateActivity}
        defaultDealId={dealId}
      />

      {/* Delete Confirmation */}
      {deleteConfirm && (
        <div role="alertdialog" aria-modal="true" aria-label="حذف معامله" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setDeleteConfirm(false)}>
          <div className="bg-card rounded-xl p-6 max-w-sm w-full border border-border shadow-xl" onClick={(e) => e.stopPropagation()} dir="rtl">
            <h3 className="text-sm font-bold crm-text-primary mb-2">حذف معامله</h3>
            <p className="text-xs text-muted-foreground mb-4">آیا از حذف معامله «{deal.title}» مطمئن هستید؟ این عمل قابل بازگشت نیست.</p>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" size="sm" onClick={() => setDeleteConfirm(false)} className="rounded-lg text-xs">انصراف</Button>
              <Button size="sm" onClick={handleDelete} className="rounded-lg text-xs bg-red-500 hover:bg-red-600 text-white">حذف</Button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
