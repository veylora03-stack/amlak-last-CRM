'use client';

// Sales Dashboard Hook
// Manages dashboard state, data fetching, and filter changes

import { useState, useEffect, useCallback } from 'react';
import { getSalesDashboard } from '../api/dashboard-api';
import type {
  SalesDashboardResponse,
  DashboardFilter,
  SalesDashboardState,
} from '../types/dashboard-ui';

// ── Hook: useSalesDashboard ──
export function useSalesDashboard(initialFilter?: DashboardFilter) {
  const [state, setState] = useState<SalesDashboardState>({
    data: null,
    loading: true,
    error: null,
    filter: initialFilter || { period: 'month' },
  });

  // ── Fetch dashboard data ──
  const fetchData = useCallback(async (filter: DashboardFilter) => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const data = await getSalesDashboard(filter);
      setState((prev) => ({ ...prev, data, loading: false }));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'خطا در دریافت داده‌های داشبورد';
      setState((prev) => ({ ...prev, error: message, loading: false }));
    }
  }, []);

  // ── Initial fetch ──
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional: fetch-on-mount; state updates resolve asynchronously after the API call, not synchronously
    fetchData(state.filter);
  }, []);

  // ── Change filter and refetch ──
  const setFilter = useCallback((newFilter: DashboardFilter) => {
    setState((prev) => ({ ...prev, filter: newFilter }));
    fetchData(newFilter);
  }, [fetchData]);

  // ── Refresh current data ──
  const refresh = useCallback(() => {
    fetchData(state.filter);
  }, [fetchData, state.filter]);

  return {
    data: state.data,
    loading: state.loading,
    error: state.error,
    filter: state.filter,
    setFilter,
    refresh,
  };
}
