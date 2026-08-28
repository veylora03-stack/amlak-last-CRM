'use client';

// Deals Hook
// useDeals(): list + CRUD + stage change
// useDeal(id): single deal detail

import { useState, useCallback, useRef } from 'react';
import { crmToast } from '@/lib/crm-toast';
import { createLogger } from '@/lib/logger';
const log = createLogger('useDeals');
import type { Deal, DealFormData, DealStage, DealStats } from '@/types/crm-v11';
import type { DealListParams, DealListState, DealDetailState, DealHistoryEntry } from '../types/deal-ui';
import * as dealsApi from '../api/deals-api';

// ── useDeals: List + CRUD operations ──

export function useDeals() {
  const [state, setState] = useState<DealListState>({
    deals: [],
    total: 0,
    page: 1,
    pageSize: 20,
    totalPages: 0,
    loading: false,
    error: null,
  });

  const inflightRef = useRef<string | null>(null);

  // ── Fetch deals list ──
  const fetchDeals = useCallback(async (params: DealListParams = {}) => {
    const paramsKey = JSON.stringify(params);
    if (inflightRef.current === paramsKey) return;
    inflightRef.current = paramsKey;

    setState(prev => ({ ...prev, loading: true, error: null }));
    try {
      const result = await dealsApi.getDeals(params);
      setState({
        deals: result.data,
        total: result.total,
        page: result.page,
        pageSize: result.pageSize,
        totalPages: result.totalPages,
        loading: false,
        error: null,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'خطا در بارگذاری معاملات';
      setState(prev => ({ ...prev, loading: false, error: message }));
    } finally {
      inflightRef.current = null;
    }
  }, []);

  // ── Create deal ──
  const createDeal = useCallback(async (data: DealFormData): Promise<Deal | null> => {
    try {
      const deal = await dealsApi.createDeal(data);
      crmToast.success('معامله ایجاد شد', `معامله ${deal.code} با موفقیت ایجاد شد`);
      await fetchDeals({ page: 1 });
      return deal;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'خطا در ایجاد معامله';
      crmToast.error('خطا', message);
      return null;
    }
  }, [fetchDeals]);

  // ── Update deal ──
  const updateDeal = useCallback(async (id: string, data: Partial<DealFormData>): Promise<Deal | null> => {
    try {
      const deal = await dealsApi.updateDeal(id, data);
      crmToast.success('معامله بروزرسانی شد');
      await fetchDeals();
      return deal;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'خطا در بروزرسانی معامله';
      crmToast.error('خطا', message);
      return null;
    }
  }, [fetchDeals]);

  // ── Delete deal ──
  const deleteDeal = useCallback(async (id: string): Promise<boolean> => {
    try {
      await dealsApi.deleteDeal(id);
      crmToast.success('معامله حذف شد');
      await fetchDeals();
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'خطا در حذف معامله';
      crmToast.error('خطا', message);
      return false;
    }
  }, [fetchDeals]);

  // ── Change stage ──
  const changeStage = useCallback(async (id: string, stage: DealStage, note?: string): Promise<Deal | null> => {
    try {
      const deal = await dealsApi.changeDealStage(id, stage, note);
      crmToast.success('مرحله تغییر کرد');
      await fetchDeals();
      return deal;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'خطا در تغییر مرحله';
      crmToast.error('خطا', message);
      return null;
    }
  }, [fetchDeals]);

  // ── Set page ──
  const setPage = useCallback((page: number) => {
    setState(prev => ({ ...prev, page }));
  }, []);

  return {
    ...state,
    fetchDeals,
    createDeal,
    updateDeal,
    deleteDeal,
    changeStage,
    setPage,
  };
}

// ── useDeal: Single deal detail ──

export function useDeal(dealId: string | null) {
  const [state, setState] = useState<DealDetailState>({
    deal: null,
    loading: false,
    error: null,
  });

  const [history, setHistory] = useState<DealHistoryEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const inflightRef = useRef(false);

  // ── Fetch deal detail ──
  const fetchDeal = useCallback(async () => {
    if (!dealId || inflightRef.current) return;
    inflightRef.current = true;
    setState(prev => ({ ...prev, loading: true, error: null }));
    try {
      const deal = await dealsApi.getDeal(dealId);
      setState({ deal, loading: false, error: null });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'خطا در بارگذاری معامله';
      setState(prev => ({ ...prev, loading: false, error: message }));
    } finally {
      inflightRef.current = false;
    }
  }, [dealId]);

  // ── Fetch stage history ──
  const fetchHistory = useCallback(async () => {
    if (!dealId) return;
    setHistoryLoading(true);
    try {
      const result = await dealsApi.getDealHistory(dealId);
      setHistory(result.data);
    } catch (err) {
      log.error('Fetch deal history failed', err);
      setHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  }, [dealId]);

  // ── Refresh after mutation ──
  const refresh = useCallback(async () => {
    await fetchDeal();
    await fetchHistory();
  }, [fetchDeal, fetchHistory]);

  return {
    ...state,
    history,
    historyLoading,
    fetchDeal,
    fetchHistory,
    refresh,
  };
}
