'use client';

// Pipeline Hook
// Manages pipeline data fetching, stage transitions, optimistic updates, and rollback

import { useState, useCallback, useRef } from 'react';
import { crmToast } from '@/lib/crm-toast';
import * as pipelineApi from '../api/pipeline-api';
import type {
  PipelineData,
  PipelineDeal,
  PipelineStage,
  DealStats,
  MoveDealRequest,
} from '../types/pipeline-ui';
import { PIPELINE_STAGES } from '../types/pipeline-ui';

// ── Hook Return Type ──
interface UsePipelineReturn {
  pipeline: PipelineData | null;
  stats: DealStats | null;
  loading: boolean;
  error: string | null;
  fetchPipeline: () => Promise<void>;
  moveDeal: (request: MoveDealRequest) => Promise<boolean>;
  // Optimistic: find deal by id in current pipeline
  findDeal: (dealId: string) => PipelineDeal | null;
}

// ── Empty pipeline data ──
const EMPTY_PIPELINE: PipelineData = {
  columns: {
    QUALIFICATION: [],
    PROPOSAL: [],
    NEGOTIATION: [],
    CLOSING: [],
    WON: [],
    LOST: [],
  },
  totalDeals: 0,
  totalValue: 0,
};

export function usePipeline(): UsePipelineReturn {
  const [pipeline, setPipeline] = useState<PipelineData | null>(null);
  const [stats, setStats] = useState<DealStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Dedup in-flight requests
  const inflightRef = useRef(false);

  // ── Fetch Pipeline Data ──
  const fetchPipeline = useCallback(async () => {
    if (inflightRef.current) return;
    inflightRef.current = true;
    setLoading(true);
    setError(null);
    try {
      const data = await pipelineApi.getPipeline();
      setPipeline(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'خطا در بارگذاری پایپلاین';
      setError(message);
      crmToast.error('خطا', message);
    } finally {
      setLoading(false);
      inflightRef.current = false;
    }
  }, []);

  // ── Move Deal (with optimistic update + rollback) ──
  const moveDeal = useCallback(async (request: MoveDealRequest): Promise<boolean> => {
    const { dealId, newStage, note, lossReason } = request;

    if (!pipeline) return false;

    // 1. Find the deal in current pipeline
    let sourceStage: PipelineStage | null = null;
    let dealToMove: PipelineDeal | null = null;

    for (const stage of PIPELINE_STAGES) {
      const found = pipeline.columns[stage].find(d => d.id === dealId);
      if (found) {
        sourceStage = stage;
        dealToMove = found;
        break;
      }
    }

    if (!sourceStage || !dealToMove) {
      crmToast.error('خطا', 'معامله یافت نشد');
      return false;
    }

    if (sourceStage === newStage) return true; // No-op

    // 2. Optimistic update: move deal to new column immediately
    const updatedDeal: PipelineDeal = { ...dealToMove, stage: newStage };

    const optimisticPipeline: PipelineData = {
      ...pipeline,
      columns: {
        ...pipeline.columns,
        [sourceStage]: pipeline.columns[sourceStage].filter(d => d.id !== dealId),
        [newStage]: [...pipeline.columns[newStage], updatedDeal],
      },
    };

    // Recalculate totals
    let totalDeals = 0;
    let totalValue = 0;
    for (const stage of PIPELINE_STAGES) {
      totalDeals += optimisticPipeline.columns[stage].length;
      totalValue += optimisticPipeline.columns[stage].reduce((sum, d) => sum + (d.value || 0), 0);
    }
    optimisticPipeline.totalDeals = totalDeals;
    optimisticPipeline.totalValue = totalValue;

    // Apply optimistic update
    setPipeline(optimisticPipeline);

    // 3. Send API request
    try {
      const combinedNote = [note, lossReason ? `دلیل: ${lossReason}` : ''].filter(Boolean).join(' — ');
      await pipelineApi.moveDealStage(dealId, newStage, combinedNote || undefined);

      const stageLabels: Record<string, string> = {
        QUALIFICATION: 'صلاحیت‌سنجی',
        PROPOSAL: 'پیشنهاد',
        NEGOTIATION: 'مذاکره',
        CLOSING: 'بستن قرارداد',
        WON: 'موفق',
        LOST: 'از دست رفته',
      };

      crmToast.success(
        'انتقال معامله',
        `معامله به مرحله «${stageLabels[newStage] || newStage}» منتقل شد`
      );

      return true;
    } catch (err) {
      // 4. Rollback on error
      setPipeline(pipeline); // Revert to pre-optimistic state

      const message = err instanceof Error ? err.message : 'خطا در انتقال معامله';
      crmToast.error('خطا در انتقال', message);
      return false;
    }
  }, [pipeline]);

  // ── Find a deal by ID in the current pipeline ──
  const findDeal = useCallback((dealId: string): PipelineDeal | null => {
    if (!pipeline) return null;
    for (const stage of PIPELINE_STAGES) {
      const found = pipeline.columns[stage].find(d => d.id === dealId);
      if (found) return found;
    }
    return null;
  }, [pipeline]);

  return {
    pipeline,
    stats,
    loading,
    error,
    fetchPipeline,
    moveDeal,
    findDeal,
  };
}
