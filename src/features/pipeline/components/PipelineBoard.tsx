'use client';

// PipelineBoard — Main Kanban board with drag-and-drop
// Uses @dnd-kit for drag-and-drop, optimistic updates, and confirmation dialogs

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  DndContext,
  DragOverlay,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragStartEvent,
  DragEndEvent,
  DragOverEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { usePipeline } from '../hooks/use-pipeline';
import { usePermissions } from '@/hooks/use-permissions';
import { PipelineHeader } from './PipelineHeader';
import { PipelineColumn } from './PipelineColumn';
import { DealCard } from './DealCard';
import { MoveDealDialog } from './MoveDealDialog';
import { PipelineEmptyState } from './PipelineEmptyState';
import type { PipelineDeal, PipelineStage, MoveDealDialogState } from '../types/pipeline-ui';
import {
  PIPELINE_STAGES,
  isValidPipelineTransition,
  isSensitiveTransition,
  PIPELINE_STAGE_CONFIG,
} from '../types/pipeline-ui';
import { crmToast } from '@/lib/crm-toast';
import { useIsMobile } from '@/hooks/use-mobile';

// ── Deal click handler type ──
interface PipelineBoardProps {
  onDealClick?: (deal: PipelineDeal) => void;
}

export function PipelineBoard({ onDealClick }: PipelineBoardProps) {
  const { pipeline, loading, error, fetchPipeline, moveDeal, findDeal } = usePipeline();
  const { canReadDeal, canChangeDealStage } = usePermissions();
  const isMobile = useIsMobile();

  // Drag state
  const [activeDeal, setActiveDeal] = useState<PipelineDeal | null>(null);
  const [activeId, setActiveId] = useState<UniqueIdentifier | null>(null);

  // Move dialog state
  const [moveDialog, setMoveDialog] = useState<MoveDealDialogState>({
    open: false,
    deal: null,
    fromStage: null,
    toStage: null,
    submitting: false,
    error: null,
  });

  // Pending move (for non-sensitive transitions that go directly)
  const [pendingMove, setPendingMove] = useState<{
    dealId: string;
    fromStage: PipelineStage;
    toStage: PipelineStage;
  } | null>(null);

  // Fetch pipeline on mount
  useEffect(() => {
    if (canReadDeal()) {
      fetchPipeline();
    }
  }, []);

  // DnD Sensors
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8, // 8px before drag starts (prevents accidental drags)
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Permission: drag disabled for VIEWER or if no stage-change permission
  const isDragDisabled = !canChangeDealStage();

  // ── Handle drag start ──
  const handleDragStart = useCallback((event: DragStartEvent) => {
    const { active } = event;
    const deal = findDeal(String(active.id));
    if (deal) {
      setActiveDeal(deal);
      setActiveId(active.id);
    }
  }, [findDeal]);

  // ── Handle drag over (for column detection) ──
  const handleDragOver = useCallback((event: DragOverEvent) => {
    // No-op — we handle the final position in onDragEnd
  }, []);

  // ── Handle drag end ──
  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;

    setActiveDeal(null);
    setActiveId(null);

    if (!over || !pipeline) return;

    const dealId = String(active.id);
    const overId = over.id;

    // Find the deal
    const deal = findDeal(dealId);
    if (!deal) return;

    // Determine the target stage
    let targetStage: PipelineStage | null = null;

    // If dropped on a column directly
    if (PIPELINE_STAGES.includes(overId as PipelineStage)) {
      targetStage = overId as PipelineStage;
    } else {
      // If dropped on another deal, find which column that deal is in
      for (const stage of PIPELINE_STAGES) {
        const found = pipeline.columns[stage].find(d => d.id === String(overId));
        if (found) {
          targetStage = stage;
          break;
        }
      }
    }

    if (!targetStage || targetStage === deal.stage) return; // No change

    // Validate transition
    if (!isValidPipelineTransition(deal.stage as PipelineStage, targetStage)) {
      crmToast.warning(
        'انتقال غیرمجاز',
        `انتقال از «${PIPELINE_STAGE_CONFIG[deal.stage as PipelineStage]?.label}» به «${PIPELINE_STAGE_CONFIG[targetStage]?.label}» مجاز نیست`
      );
      return;
    }

    // Check if this is a sensitive transition requiring confirmation
    if (isSensitiveTransition(deal.stage as PipelineStage, targetStage)) {
      setMoveDialog({
        open: true,
        deal,
        fromStage: deal.stage as PipelineStage,
        toStage: targetStage,
        submitting: false,
        error: null,
      });
    } else {
      // Direct move without confirmation
      moveDeal({
        dealId,
        newStage: targetStage,
      });
    }
  }, [pipeline, findDeal, moveDeal]);

  // ── Handle move dialog confirm ──
  const handleMoveConfirm = useCallback(async (note: string, lossReason: string) => {
    if (!moveDialog.deal || !moveDialog.toStage) return;

    setMoveDialog(prev => ({ ...prev, submitting: true }));

    const success = await moveDeal({
      dealId: moveDialog.deal.id,
      newStage: moveDialog.toStage,
      note: note || undefined,
      lossReason: lossReason || undefined,
    });

    setMoveDialog({
      open: false,
      deal: null,
      fromStage: null,
      toStage: null,
      submitting: false,
      error: success ? null : 'خطا در انتقال',
    });
  }, [moveDialog, moveDeal]);

  // ── Handle move dialog cancel ──
  const handleMoveCancel = useCallback(() => {
    setMoveDialog({
      open: false,
      deal: null,
      fromStage: null,
      toStage: null,
      submitting: false,
      error: null,
    });
  }, []);

  // ── Deal click → placeholder for Deal Detail ──
  const handleDealClick = useCallback((deal: PipelineDeal) => {
    onDealClick?.(deal);
    // Future: Navigate to deal detail page
  }, [onDealClick]);

  // Permission check
  if (!canReadDeal()) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] p-12" dir="rtl">
        <p className="text-sm text-muted-foreground">شما دسترسی مشاهده پایپلاین را ندارید</p>
      </div>
    );
  }

  // Loading state
  if (loading && !pipeline) {
    return (
      <div className="flex items-center justify-center min-h-[400px]" dir="rtl">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-crm-primary border-t-transparent rounded-full animate-spin" />
          <span className="text-sm text-muted-foreground">در حال بارگذاری پایپلاین...</span>
        </div>
      </div>
    );
  }

  // Error state
  if (error && !pipeline) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] p-12" dir="rtl">
        <p className="text-sm text-red-400 mb-4">{error}</p>
        <button
          onClick={fetchPipeline}
          className="crm-btn-primary rounded-lg px-4 py-2 text-sm"
        >
          تلاش مجدد
        </button>
      </div>
    );
  }

  // Empty state
  if (pipeline && pipeline.totalDeals === 0) {
    return <PipelineEmptyState />;
  }

  return (
    <div className="h-full flex flex-col" dir="rtl">
      {/* Header */}
      <PipelineHeader
        pipeline={pipeline}
        loading={loading}
        onRefresh={fetchPipeline}
      />

      {/* Kanban Board */}
      <div className={`
        flex-1 overflow-x-auto overflow-y-hidden
        crm-scroll-sidebar
        ${isMobile ? 'pb-4' : ''}
      `}>
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
        >
          <div className={`
            flex gap-4 p-1 min-h-full
            ${isMobile ? 'flex-col' : 'flex-row items-start'}
          `}>
            {PIPELINE_STAGES.map((stage) => (
              <PipelineColumn
                key={stage}
                stage={stage}
                deals={pipeline?.columns[stage] ?? []}
                isDragDisabled={isDragDisabled}
                onDealClick={handleDealClick}
              />
            ))}
          </div>

          {/* Drag Overlay — shows the card being dragged */}
          <DragOverlay>
            {activeDeal ? (
              <DealCard
                deal={activeDeal}
                isDragDisabled={false}
              />
            ) : null}
          </DragOverlay>
        </DndContext>
      </div>

      {/* Move Deal Confirmation Dialog */}
      <MoveDealDialog
        state={moveDialog}
        onConfirm={handleMoveConfirm}
        onCancel={handleMoveCancel}
      />
    </div>
  );
}
