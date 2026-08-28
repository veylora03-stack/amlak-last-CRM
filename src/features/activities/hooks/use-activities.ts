'use client';

// Activities Hook
// useActivities(): list + CRUD + timeline
// Single source of truth for all activity state management

import { useState, useCallback, useRef } from 'react';
import { crmToast } from '@/lib/crm-toast';
import { createLogger } from '@/lib/logger';
const log = createLogger('useActivities');
import type { Activity, ActivityFormData } from '@/types/crm-v11';
import type { ActivityListParams, ActivityListState, TimelineGroup } from '../types/activity-ui';
import * as activitiesApi from '../api/activities-api';

// ── useActivities: List + CRUD + Timeline ──

export function useActivities() {
  const [state, setState] = useState<ActivityListState>({
    activities: [],
    total: 0,
    page: 1,
    pageSize: 20,
    totalPages: 0,
    loading: false,
    error: null,
  });

  const [timeline, setTimeline] = useState<TimelineGroup[]>([]);
  const [timelineLoading, setTimelineLoading] = useState(false);

  const inflightRef = useRef<string | null>(null);

  // ── Fetch activities list ──
  const fetchActivities = useCallback(async (params: ActivityListParams = {}) => {
    const paramsKey = JSON.stringify(params);
    if (inflightRef.current === paramsKey) return;
    inflightRef.current = paramsKey;

    setState(prev => ({ ...prev, loading: true, error: null }));
    try {
      const result = await activitiesApi.getActivities(params);
      setState({
        activities: result.data,
        total: result.total,
        page: result.page,
        pageSize: result.pageSize,
        totalPages: result.totalPages,
        loading: false,
        error: null,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'خطا در بارگذاری فعالیت‌ها';
      setState(prev => ({ ...prev, loading: false, error: message }));
    } finally {
      inflightRef.current = null;
    }
  }, []);

  // ── Fetch timeline ──
  const fetchTimeline = useCallback(async (params: { leadId?: string; dealId?: string; customerId?: string; propertyId?: string } = {}) => {
    setTimelineLoading(true);
    try {
      const result = await activitiesApi.getActivityTimeline(params);
      setTimeline(result.timeline);
    } catch (err) {
      log.error('Fetch timeline failed', err);
      setTimeline([]);
    } finally {
      setTimelineLoading(false);
    }
  }, []);

  // ── Create activity ──
  const createActivity = useCallback(async (data: ActivityFormData): Promise<Activity | null> => {
    try {
      const activity = await activitiesApi.createActivity(data);
      crmToast.success('فعالیت ایجاد شد', `فعالیت «${activity.subject}» با موفقیت ایجاد شد`);
      await fetchActivities({ page: 1 });
      return activity;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'خطا در ایجاد فعالیت';
      crmToast.error('خطا', message);
      return null;
    }
  }, [fetchActivities]);

  // ── Update activity ──
  const updateActivity = useCallback(async (id: string, data: Partial<ActivityFormData> & { isCompleted?: boolean }): Promise<Activity | null> => {
    try {
      const activity = await activitiesApi.updateActivity(id, data);
      crmToast.success('فعالیت بروزرسانی شد');
      await fetchActivities();
      return activity;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'خطا در بروزرسانی فعالیت';
      crmToast.error('خطا', message);
      return null;
    }
  }, [fetchActivities]);

  // ── Delete activity ──
  const deleteActivity = useCallback(async (id: string): Promise<boolean> => {
    try {
      await activitiesApi.deleteActivity(id);
      crmToast.success('فعالیت حذف شد');
      await fetchActivities();
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'خطا در حذف فعالیت';
      crmToast.error('خطا', message);
      return false;
    }
  }, [fetchActivities]);

  // ── Set page ──
  const setPage = useCallback((page: number) => {
    setState(prev => ({ ...prev, page }));
  }, []);

  return {
    ...state,
    timeline,
    timelineLoading,
    fetchActivities,
    fetchTimeline,
    createActivity,
    updateActivity,
    deleteActivity,
    setPage,
  };
}
