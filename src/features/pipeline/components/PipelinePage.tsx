'use client';

// PipelinePage — Main page component for the Pipeline Kanban feature
// This is the component that crm-app.tsx lazy-loads for the 'pipeline' tab

import { useCallback } from 'react';
import { PipelineBoard } from './PipelineBoard';
import { useCRMStore } from '@/lib/store';
import type { PipelineDeal } from '../types/pipeline-ui';

export function PipelinePage() {
  const setActiveTab = useCRMStore((s) => s.setActiveTab);

  // Handle deal click → navigate to Deals tab (DealDetailPage will be shown there)
  // We store the selected deal ID in a module-level variable so DealsPage can pick it up
  const handleDealClick = useCallback((deal: PipelineDeal) => {
    // Set the selected deal ID for DealsPage to pick up
    setSelectedDealFromPipeline(deal.id);
    // Switch to deals tab
    setActiveTab('deals');
  }, [setActiveTab]);

  return (
    <div className="h-full">
      <PipelineBoard onDealClick={handleDealClick} />
    </div>
  );
}

// ── Module-level state for cross-feature navigation (Pipeline → Deals) ──
// This allows PipelinePage to signal to DealsPage which deal to open
let _selectedDealFromPipeline: string | null = null;

export function setSelectedDealFromPipeline(dealId: string) {
  _selectedDealFromPipeline = dealId;
}

export function getSelectedDealFromPipeline(): string | null {
  const id = _selectedDealFromPipeline;
  _selectedDealFromPipeline = null; // Consume once
  return id;
}
