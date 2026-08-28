'use client';

// DealsPage — Main Deal Management page
// List + filters + form + detail views
// Rendered by crm-app.tsx for the 'deals' tab

import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Handshake, Plus, Shield } from 'lucide-react';
import { apiGet, handleApiResponse } from '@/lib/api-client';
import { crmToast } from '@/lib/crm-toast';
import { usePermissions } from '@/hooks/use-permissions';
import { useCRMStore } from '@/lib/store';
import type { Deal, DealStage, DealFormData } from '@/types/crm-v11';
import type { DealFiltersState, DealFormMode } from '../types/deal-ui';
import { useDeals } from '../hooks/use-deals';
import { DealTable } from './DealTable';
import { DealFilters } from './DealFilters';
import { DealForm } from './DealForm';
import { DealDetailPage } from './DealDetailPage';
import { DealEmptyState } from './DealEmptyState';
import { getSelectedDealFromPipeline } from '@/features/pipeline/components/PipelinePage';

const DEFAULT_FILTERS: DealFiltersState = {
  stage: '',
  assignedUserId: '',
  search: '',
};

export function DealsPage() {
  const {
    deals,
    total,
    page,
    pageSize,
    totalPages,
    loading,
    error,
    fetchDeals,
    createDeal,
    updateDeal,
    deleteDeal,
    setPage,
  } = useDeals();

  const { canReadDeal, canCreateDeal, canEditDeal, canDeleteDeal } = usePermissions();

  const [filters, setFilters] = useState<DealFiltersState>(DEFAULT_FILTERS);
  const [users, setUsers] = useState<{ id: string; name: string }[]>([]);
  const [leads, setLeads] = useState<{ id: string; fullName: string }[]>([]);
  const [customers, setCustomers] = useState<{ id: string; fullName: string }[]>([]);
  const [properties, setProperties] = useState<{ id: string; title: string }[]>([]);

  // Detail view state
  const [selectedDealId, setSelectedDealId] = useState<string | null>(null);

  // Check for cross-feature navigation from Pipeline
  useEffect(() => {
    const pipelineDealId = getSelectedDealFromPipeline();
    if (pipelineDealId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional: one-time cross-feature navigation sync on mount
      setSelectedDealId(pipelineDealId);
    }
  }, []);

  // Form state
  const [formMode, setFormMode] = useState<DealFormMode>('create');
  const [formDeal, setFormDeal] = useState<Deal | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  // Delete confirmation
  const [deleteDealId, setDeleteDealId] = useState<string | null>(null);

  // ── Quick-Add: open the create form when the global Quick-Add menu asks for it ──
  const activeDialog = useCRMStore((s) => s.activeDialog);
  useEffect(() => {
    if (activeDialog === 'add-deal') {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional: open the form in response to the global Quick-Add request (an event dispatched from another component via the store); the state updates are the point of the effect
      setFormMode('create');
      setFormDeal(null);
      setFormOpen(true);
      useCRMStore.getState().setActiveDialog(null);
    }
  }, [activeDialog]);

  // Fetch deals on mount and when filters change
  useEffect(() => {
    if (canReadDeal()) {
      fetchDeals({
        page,
        pageSize,
        search: filters.search || undefined,
        stage: filters.stage || undefined,
        assignedUserId: filters.assignedUserId || undefined,
      });
    }
  }, [page, filters, canReadDeal]);

  // Fetch users, leads, customers, properties for form dropdowns
  useEffect(() => {
    const fetchOptions = async () => {
      try {
        const [usersRes, leadsRes, customersRes, propertiesRes] = await Promise.all([
          apiGet('/api/users?pageSize=100').catch(() => null),
          apiGet('/api/leads?pageSize=100').catch(() => null),
          apiGet('/api/customers?pageSize=100').catch(() => null),
          apiGet('/api/properties?pageSize=100').catch(() => null),
        ]);

        if (usersRes) {
          const usersData = await handleApiResponse(usersRes);
          const usersList = (usersData)?.data || usersData;
          if (Array.isArray(usersList)) {
            setUsers(usersList.map((u: {id: string; name: string}) => ({ id: String(u.id), name: String(u.name) })));
          }
        }
      } catch {
        // Silently fail - dropdowns will be empty
      }
    };
    fetchOptions();
  }, []);

  // Permission check
  if (!canReadDeal()) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] p-12" dir="rtl">
        <Shield className="w-12 h-12 text-crm-primary/30 mb-4" />
        <p className="text-sm text-muted-foreground">شما دسترسی مشاهده معاملات را ندارید</p>
      </div>
    );
  }

  // ── Event Handlers ──

  const handleView = (deal: Deal) => {
    setSelectedDealId(deal.id);
  };

  const handleCreate = () => {
    setFormMode('create');
    setFormDeal(null);
    setFormOpen(true);
  };

  const handleEdit = (deal: Deal) => {
    setFormMode('edit');
    setFormDeal(deal);
    setFormOpen(true);
  };

  const handleFormSubmit = async (data: DealFormData) => {
    if (formMode === 'create') {
      await createDeal(data);
    } else if (formDeal) {
      await updateDeal(formDeal.id, data);
    }
    setFormOpen(false);
  };

  const handleDelete = async () => {
    if (!deleteDealId) return;
    await deleteDeal(deleteDealId);
    setDeleteDealId(null);
  };

  const handleBackFromDetail = () => {
    setSelectedDealId(null);
    fetchDeals({ page, pageSize, search: filters.search || undefined, stage: filters.stage || undefined, assignedUserId: filters.assignedUserId || undefined });
  };

  const hasActiveFilters = filters.stage !== '' || filters.assignedUserId !== '' || filters.search !== '';

  // ── Render ──

  // Detail View
  if (selectedDealId) {
    return <DealDetailPage dealId={selectedDealId} onBack={handleBackFromDetail} onDealUpdated={handleBackFromDetail} />;
  }

  // List View
  return (
    <div className="h-full" dir="rtl">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-crm-primary/10 flex items-center justify-center">
            <Handshake className="w-5 h-5 text-crm-primary" />
          </div>
          <div>
            <h1 className="text-lg font-bold crm-text-primary">معاملات</h1>
            <p className="text-xs text-muted-foreground">مدیریت معاملات فروش</p>
          </div>
        </div>

        {canCreateDeal() && (
          <Button onClick={handleCreate} className="crm-btn-primary rounded-lg text-sm">
            <Plus className="w-4 h-4 ms-1" />
            ایجاد معامله
          </Button>
        )}
      </div>

      {/* Filters */}
      <DealFilters filters={filters} onFiltersChange={setFilters} users={users} />

      {/* Content */}
      {deals.length === 0 && !loading ? (
        <DealEmptyState
          hasFilters={hasActiveFilters}
          canCreateDeal={canCreateDeal()}
          onCreateDeal={handleCreate}
        />
      ) : (
        <DealTable
          deals={deals}
          total={total}
          page={page}
          pageSize={pageSize}
          totalPages={totalPages}
          loading={loading}
          onView={handleView}
          onEdit={handleEdit}
          onDelete={(deal) => setDeleteDealId(deal.id)}
          onPageChange={setPage}
          canEdit={canEditDeal()}
          canDelete={canDeleteDeal()}
        />
      )}

      {/* Create/Edit Form Dialog */}
      <DealForm
        mode={formMode}
        deal={formDeal}
        open={formOpen}
        onOpenChange={setFormOpen}
        onSubmit={handleFormSubmit}
        leads={leads}
        customers={customers}
        properties={properties}
        users={users}
      />

      {/* Delete Confirmation */}
      <AnimatePresence>
        {deleteDealId && (
          <motion.div
            role="alertdialog"
            aria-modal="true"
            aria-label="حذف معامله"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDeleteDealId(null)}
          >
            <motion.div
              className="bg-card rounded-xl p-6 max-w-sm w-full border border-border shadow-xl"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              dir="rtl"
            >
              <h3 className="text-sm font-bold crm-text-primary mb-2">حذف معامله</h3>
              <p className="text-xs text-muted-foreground mb-4">آیا از حذف این معامله مطمئن هستید؟</p>
              <div className="flex gap-2 justify-end">
                <Button variant="outline" size="sm" onClick={() => setDeleteDealId(null)} className="rounded-lg text-xs">انصراف</Button>
                <Button size="sm" onClick={handleDelete} className="rounded-lg text-xs bg-red-500 hover:bg-red-600 text-white">حذف</Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
