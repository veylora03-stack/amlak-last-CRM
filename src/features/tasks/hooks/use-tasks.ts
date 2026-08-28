'use client';

// Tasks Hook
// useTasks(): list + CRUD + complete + assign
// Single source of truth for all task state management

import { useState, useCallback, useRef } from 'react';
import { crmToast } from '@/lib/crm-toast';
import type { Task, TaskFormData, TaskStatus, TaskPriority } from '@/types/crm-v11';
import type { TaskListParams, TaskListState } from '../types/task-ui';
import * as tasksApi from '../api/tasks-api';

// ── useTasks: List + CRUD + Complete + Assign ──

export function useTasks() {
  const [state, setState] = useState<TaskListState>({
    tasks: [],
    total: 0,
    page: 1,
    pageSize: 20,
    totalPages: 0,
    loading: false,
    error: null,
  });

  const inflightRef = useRef<string | null>(null);

  // ── Fetch tasks list ──
  const fetchTasks = useCallback(async (params: TaskListParams = {}) => {
    const paramsKey = JSON.stringify(params);
    if (inflightRef.current === paramsKey) return;
    inflightRef.current = paramsKey;

    setState(prev => ({ ...prev, loading: true, error: null }));
    try {
      const result = await tasksApi.getTasks(params);
      setState({
        tasks: result.data,
        total: result.total,
        page: result.page,
        pageSize: result.pageSize,
        totalPages: result.totalPages,
        loading: false,
        error: null,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'خطا در بارگذاری وظایف';
      setState(prev => ({ ...prev, loading: false, error: message }));
    } finally {
      inflightRef.current = null;
    }
  }, []);

  // ── Create task ──
  const createTask = useCallback(async (data: TaskFormData): Promise<Task | null> => {
    try {
      const task = await tasksApi.createTask(data);
      crmToast.success('وظیفه ایجاد شد', `وظیفه «${task.title}» با موفقیت ایجاد شد`);
      await fetchTasks({ page: 1 });
      return task;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'خطا در ایجاد وظیفه';
      crmToast.error('خطا', message);
      return null;
    }
  }, [fetchTasks]);

  // ── Update task ──
  const updateTask = useCallback(async (id: string, data: Partial<TaskFormData>): Promise<Task | null> => {
    try {
      const task = await tasksApi.updateTask(id, data);
      crmToast.success('وظیفه بروزرسانی شد');
      await fetchTasks();
      return task;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'خطا در بروزرسانی وظیفه';
      crmToast.error('خطا', message);
      return null;
    }
  }, [fetchTasks]);

  // ── Delete task ──
  const deleteTask = useCallback(async (id: string): Promise<boolean> => {
    try {
      await tasksApi.deleteTask(id);
      crmToast.success('وظیفه حذف شد');
      await fetchTasks();
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'خطا در حذف وظیفه';
      crmToast.error('خطا', message);
      return false;
    }
  }, [fetchTasks]);

  // ── Complete task ──
  const completeTask = useCallback(async (id: string): Promise<Task | null> => {
    try {
      const task = await tasksApi.completeTask(id);
      crmToast.success('وظیفه تکمیل شد', `وظیفه «${task.title}» تکمیل شد`);
      await fetchTasks();
      return task;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'خطا در تکمیل وظیفه';
      crmToast.error('خطا', message);
      return null;
    }
  }, [fetchTasks]);

  // ── Assign task ──
  const assignTask = useCallback(async (id: string, assignedUserId: string): Promise<Task | null> => {
    try {
      const task = await tasksApi.assignTask(id, assignedUserId);
      crmToast.success('وظیفه واگذار شد');
      await fetchTasks();
      return task;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'خطا در واگذاری وظیفه';
      crmToast.error('خطا', message);
      return null;
    }
  }, [fetchTasks]);

  // ── Set page ──
  const setPage = useCallback((page: number) => {
    setState(prev => ({ ...prev, page }));
  }, []);

  return {
    ...state,
    fetchTasks,
    createTask,
    updateTask,
    deleteTask,
    completeTask,
    assignTask,
    setPage,
  };
}
