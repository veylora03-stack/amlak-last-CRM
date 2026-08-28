// ==================== LeadsPage ====================
// Main Lead Management page — list, filters, form, convert dialog
// This is the root component rendered by crm-app.tsx for the 'leads' tab

'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { UserPlus, Shield } from 'lucide-react';
import { apiGet, handleApiResponse } from '@/lib/api-client';
import { crmToast } from '@/lib/crm-toast';
import { usePermissions } from '@/hooks/use-permissions';
import { useCRMStore } from '@/lib/store';
import type { Lead, LeadStatus, LeadFormData } from '@/types/crm-v11';
import type { LeadFiltersState } from '../types/lead-ui';
import { useLeads } from '../hooks/use-leads';
import { LeadTable } from './LeadTable';
import { LeadFilters } from './LeadFilters';
import { LeadForm } from './LeadForm';
import { LeadDetailPage } from './LeadDetailPage';
import { ConvertLeadDialog } from './ConvertLeadDialog';
import { LeadEmptyState } from './LeadEmptyState';

// Default filters
const DEFAULT_FILTERS: LeadFiltersState = {
  status: '',
  source: '',
  assignedUserId: '',
  regionId: '',
  minScore: '',
  maxScore: '',
  search: '',
  searchBy: 'all',
};

export function LeadsPage() {
  const {
    leads,
    total,
    page,
    pageSize,
    totalPages,
    loading,
    error,
    fetchLeads,
    createLead,
    updateLead,
    deleteLead,
    convertLead,
    changeStatus,
    setPage,
  } = useLeads();

  const { canReadLead, canCreateLead, canEditLead, canDeleteLead } = usePermissions();

  // ── Local state ──
  const [filters, setFilters] = useState<LeadFiltersState>(DEFAULT_FILTERS);
  const [users, setUsers] = useState<{ id: string; name: string }[]>([]);
  const [regions, setRegions] = useState<{ id: string; name: string }[]>([]);
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<'create' | 'edit'>('create');
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [convertOpen, setConvertOpen] = useState(false);
  const [convertingLead, setConvertingLead] = useState<Lead | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // ── Quick-Add: open the create form when the global Quick-Add menu asks for it ──
  const activeDialog = useCRMStore((s) => s.activeDialog);
  useEffect(() => {
    if (activeDialog === 'add-lead') {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional: open the form in response to the global Quick-Add request (an event dispatched from another component via the store); the state updates are the point of the effect
      setFormMode('create');
      setEditingLead(null);
      setFormOpen(true);
      useCRMStore.getState().setActiveDialog(null);
    }
  }, [activeDialog]);

  // ── Fetch users and regions for filters/form ──
  useEffect(() => {
    async function loadMetadata() {
      try {
        const [usersRes, regionsRes] = await Promise.all([
          apiGet('/api/users?pageSize=100'),
          apiGet('/api/regions?pageSize=100'),
        ]);
        const usersData = await handleApiResponse<{ data: { id: string; name: string }[] }>(usersRes);
        const regionsData = await handleApiResponse<{ data: { id: string; name: string }[] }>(regionsRes);
        setUsers(Array.isArray(usersData?.data) ? usersData.data : []);
        setRegions(Array.isArray(regionsData?.data) ? regionsData.data : []);
      } catch {
        // Non-critical — filters will just not show these options
      }
    }
    loadMetadata();
  }, []);

  // ── Fetch leads when filters/page change ──
  useEffect(() => {
    if (!canReadLead()) return;
    fetchLeads({
      page,
      pageSize,
      search: filters.search || undefined,
      searchBy: filters.searchBy,
      status: filters.status || undefined,
      source: filters.source || undefined,
      assignedUserId: filters.assignedUserId || undefined,
      regionId: filters.regionId || undefined,
      minScore: filters.minScore !== '' ? Number(filters.minScore) : undefined,
      maxScore: filters.maxScore !== '' ? Number(filters.maxScore) : undefined,
      sortBy: 'createdAt',
      sortOrder: 'desc',
    });
  }, [page, filters, canReadLead, fetchLeads, pageSize]);

  // ── Permission check ──
  if (!canReadLead()) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] p-12" dir="rtl">
        <Shield className="w-16 h-16 text-crm-danger/40 mb-4" />
        <h2 className="text-lg font-semibold crm-text-primary">دسترسی رد شد</h2>
        <p className="text-sm text-muted-foreground mt-1">شما دسترسی مشاهده لیدها را ندارید</p>
      </div>
    );
  }

  // ── Event handlers ──
  const handleViewLead = (id: string) => {
    setSelectedLeadId(id);
  };

  const handleBackToList = () => {
    setSelectedLeadId(null);
  };

  const handleOpenCreate = () => {
    setFormMode('create');
    setEditingLead(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (id: string) => {
    const lead = leads.find(l => l.id === id);
    if (lead) {
      setFormMode('edit');
      setEditingLead(lead);
      setFormOpen(true);
    }
  };

  const handleOpenEditFromDetail = () => {
    // Will be triggered from detail page
    setFormMode('edit');
    setFormOpen(true);
  };

  const handleFormSubmit = async (data: LeadFormData): Promise<Lead | null> => {
    if (formMode === 'create') {
      return createLead(data);
    } else if (editingLead) {
      return updateLead(editingLead.id, data);
    }
    return null;
  };

  const handleDelete = (id: string) => {
    setDeleteConfirmId(id);
  };

  const confirmDelete = async () => {
    if (deleteConfirmId) {
      await deleteLead(deleteConfirmId);
      setDeleteConfirmId(null);
      if (selectedLeadId === deleteConfirmId) {
        setSelectedLeadId(null);
      }
    }
  };

  const handleConvert = (id: string) => {
    const lead = leads.find(l => l.id === id);
    if (lead) {
      setConvertingLead(lead);
      setConvertOpen(true);
    }
  };

  const handleConvertSuccess = () => {
    // Refresh the list
    fetchLeads({ page });
  };

  // ── Detail page mode ──
  if (selectedLeadId) {
    return (
      <LeadDetailPage
        leadId={selectedLeadId}
        onBack={handleBackToList}
        onEdit={handleOpenEditFromDetail}
        onDelete={() => handleDelete(selectedLeadId)}
        onConvert={() => handleConvert(selectedLeadId)}
        users={users}
        regions={regions}
      />
    );
  }

  // ── List mode ──
  const hasActiveFilters = filters.status || filters.source || filters.assignedUserId ||
    filters.regionId || filters.minScore !== '' || filters.maxScore !== '' || filters.search;

  return (
    <motion.div
      initial={{ opacity: 0, x: -24, scale: 0.98, filter: 'blur(6px)' }}
      animate={{ opacity: 1, x: 0, scale: 1, filter: 'blur(0px)' }}
      exit={{ opacity: 0, x: 24, scale: 0.98, filter: 'blur(3px)' }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-6"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-crm-primary/20 via-crm-accent/15 to-crm-primary/10 flex items-center justify-center shadow-sm ring-1 ring-crm-primary/10">
            <UserPlus className="w-6 h-6 text-crm-primary" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground tracking-tight">لیدها</h1>
            <p className="text-sm text-muted-foreground mt-0.5">مدیریت و پیگیری سرنخ‌های فروش</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {canCreateLead() && (
            <motion.button
              onClick={handleOpenCreate}
              whileHover={{ scale: 1.03, boxShadow: '0 4px 20px rgba(59,130,246,0.15)' }}
              whileTap={{ scale: 0.97 }}
              className="crm-btn-primary px-5 py-2.5 flex items-center gap-2 text-sm font-semibold shadow-sm"
            >
              <UserPlus className="w-4 h-4" />
              ایجاد لید
            </motion.button>
          )}
        </div>
      </div>

      {/* Filters */}
      <LeadFilters
        filters={filters}
        onFiltersChange={setFilters}
        users={users}
        regions={regions}
      />

      {/* Error state */}
      {error && (
        <div className="p-4 rounded-lg bg-crm-danger/10 border border-crm-danger/30 text-sm text-crm-danger">
          {error}
        </div>
      )}

      {/* Table or Empty State */}
      {leads.length === 0 && !loading ? (
        <LeadEmptyState
          hasFilters={!!hasActiveFilters}
          onCreateClick={handleOpenCreate}
          canCreate={canCreateLead()}
        />
      ) : (
        <LeadTable
          leads={leads}
          total={total}
          page={page}
          pageSize={pageSize}
          totalPages={totalPages}
          loading={loading}
          onPageChange={setPage}
          onView={handleViewLead}
          onEdit={handleOpenEdit}
          onDelete={handleDelete}
          onConvert={handleConvert}
        />
      )}

      {/* Lead Form Dialog */}
      <LeadForm
        mode={formMode}
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSubmit={handleFormSubmit}
        lead={editingLead}
        users={users}
        regions={regions}
      />

      {/* Convert Lead Dialog */}
      <ConvertLeadDialog
        open={convertOpen}
        onClose={() => setConvertOpen(false)}
        lead={convertingLead}
        onSuccess={handleConvertSuccess}
      />

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteConfirmId} onOpenChange={(v) => !v && setDeleteConfirmId(null)}>
        <DialogContent aria-describedby={undefined} className="max-w-sm" dir="rtl">
          <DialogHeader>
            <DialogTitle>تأیید حذف لید</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              آیا مطمئن هستید که این لید را حذف می‌کنید؟ این عملیات قابل بازگشت نیست.
            </p>
            <div className="flex items-center justify-end gap-3">
              <Button variant="outline" onClick={() => setDeleteConfirmId(null)}>
                انصراف
              </Button>
              <Button onClick={confirmDelete} className="bg-crm-danger hover:bg-crm-danger/90 text-white gap-2">
                حذف
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
