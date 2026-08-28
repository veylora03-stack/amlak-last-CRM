// ==================== useLeads Hook ====================
// Custom hook for Lead Management state and operations
// Uses existing Zustand store pattern + local React state
// Prevents duplicate API calls, auto-refreshes after mutations

'use client';

import { useState, useCallback, useRef } from 'react';
import { crmToast } from '@/lib/crm-toast';
import type { Lead, LeadFormData, LeadStatus } from '@/types/crm-v11';
import type { LeadListParams, LeadListState, LeadDetailState } from '../types/lead-ui';
import * as leadsApi from '../api/leads-api';

// ── useLeads: List + CRUD operations ──

export function useLeads() {
  const [state, setState] = useState<LeadListState>({
    leads: [],
    total: 0,
    page: 1,
    pageSize: 20,
    totalPages: 0,
    loading: false,
    error: null,
  });

  // Track in-flight requests to prevent duplicate calls
  const inflightRef = useRef<string | null>(null);

  // ── Fetch leads list ──
  const fetchLeads = useCallback(async (params: LeadListParams = {}) => {
    // Prevent duplicate calls with same params
    const paramsKey = JSON.stringify(params);
    if (inflightRef.current === paramsKey) return;
    inflightRef.current = paramsKey;

    setState(prev => ({ ...prev, loading: true, error: null }));

    try {
      const result = await leadsApi.getLeads({
        page: params.page ?? state.page,
        pageSize: params.pageSize ?? state.pageSize,
        ...params,
      });

      setState({
        leads: result.data,
        total: result.total,
        page: result.page,
        pageSize: result.pageSize,
        totalPages: result.totalPages,
        loading: false,
        error: null,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'خطا در بارگذاری لیدها';
      setState(prev => ({ ...prev, loading: false, error: message }));
      crmToast.error(message);
    } finally {
      inflightRef.current = null;
    }
  }, [state.page, state.pageSize]);

  // ── Create lead ──
  const createLead = useCallback(async (data: LeadFormData): Promise<Lead | null> => {
    try {
      const lead = await leadsApi.createLead(data);
      crmToast.success('لید با موفقیت ایجاد شد');
      // Refresh list after creation
      await fetchLeads({ page: 1 });
      return lead;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'خطا در ایجاد لید';
      crmToast.error(message);
      return null;
    }
  }, [fetchLeads]);

  // ── Update lead ──
  const updateLead = useCallback(async (id: string, data: Partial<LeadFormData>): Promise<Lead | null> => {
    try {
      const lead = await leadsApi.updateLead(id, data);
      crmToast.success('لید با موفقیت بروزرسانی شد');
      // Refresh list
      await fetchLeads();
      return lead;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'خطا در بروزرسانی لید';
      crmToast.error(message);
      return null;
    }
  }, [fetchLeads]);

  // ── Delete lead ──
  const deleteLead = useCallback(async (id: string): Promise<boolean> => {
    try {
      await leadsApi.deleteLead(id);
      crmToast.success('لید با موفقیت حذف شد');
      // Refresh list
      await fetchLeads();
      return true;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'خطا در حذف لید';
      crmToast.error(message);
      return false;
    }
  }, [fetchLeads]);

  // ── Convert lead to customer ──
  const convertLead = useCallback(async (id: string): Promise<leadsApi.ConvertLeadResult | null> => {
    try {
      const result = await leadsApi.convertLead(id);
      crmToast.success('لید با موفقیت به مشتری تبدیل شد');
      // Refresh list
      await fetchLeads();
      return result;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'خطا در تبدیل لید';
      crmToast.error(message);
      return null;
    }
  }, [fetchLeads]);

  // ── Change lead status ──
  const changeStatus = useCallback(async (id: string, status: LeadStatus): Promise<Lead | null> => {
    try {
      const lead = await leadsApi.updateLeadStatus(id, status);
      crmToast.success('وضعیت لید تغییر کرد');
      // Refresh list
      await fetchLeads();
      return lead;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'خطا در تغییر وضعیت';
      crmToast.error(message);
      return null;
    }
  }, [fetchLeads]);

  // ── Update lead score ──
  const updateScore = useCallback(async (id: string, score: number, reason?: string): Promise<boolean> => {
    try {
      await leadsApi.updateLeadScore(id, score, reason);
      crmToast.success('امتیاز لید بروزرسانی شد');
      // Refresh list
      await fetchLeads();
      return true;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'خطا در بروزرسانی امتیاز';
      crmToast.error(message);
      return false;
    }
  }, [fetchLeads]);

  // ── Page change ──
  const setPage = useCallback((page: number) => {
    setState(prev => ({ ...prev, page }));
  }, []);

  return {
    // State
    leads: state.leads,
    total: state.total,
    page: state.page,
    pageSize: state.pageSize,
    totalPages: state.totalPages,
    loading: state.loading,
    error: state.error,

    // Actions
    fetchLeads,
    createLead,
    updateLead,
    deleteLead,
    convertLead,
    changeStatus,
    updateScore,
    setPage,
  };
}

// ── useLead: Single lead detail ──

export function useLead(id: string | null) {
  const [state, setState] = useState<LeadDetailState>({
    lead: null,
    loading: false,
    error: null,
  });

  const fetchLead = useCallback(async () => {
    if (!id) return;
    setState({ lead: null, loading: true, error: null });
    try {
      const lead = await leadsApi.getLead(id);
      setState({ lead, loading: false, error: null });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'خطا در بارگذاری اطلاعات لید';
      setState({ lead: null, loading: false, error: message });
    }
  }, [id]);

  // ── Update lead detail (after edit) ──
  const updateLeadDetail = useCallback(async (data: Partial<LeadFormData>): Promise<Lead | null> => {
    if (!id) return null;
    try {
      const lead = await leadsApi.updateLead(id, data);
      crmToast.success('لید با موفقیت بروزرسانی شد');
      setState({ lead, loading: false, error: null });
      return lead;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'خطا در بروزرسانی لید';
      crmToast.error(message);
      return null;
    }
  }, [id]);

  return {
    lead: state.lead,
    loading: state.loading,
    error: state.error,
    fetchLead,
    updateLeadDetail,
  };
}
