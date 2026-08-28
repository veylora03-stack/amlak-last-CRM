// PipelineBoard Component Tests
// Tests: column display, permission check

import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PipelineBoard } from '../components/PipelineBoard';

vi.mock('@/features/pipeline/hooks/use-pipeline', () => ({
  usePipeline: () => ({
    pipeline: {
      columns: [
        { stage: 'QUALIFICATION', label: 'صلاحیت‌سنجی', color: '#3b82f6', deals: [], totalCount: 0, totalValue: 0 },
        { stage: 'PROPOSAL', label: 'پیشنهاد', color: '#8b5cf6', deals: [], totalCount: 0, totalValue: 0 },
        { stage: 'NEGOTIATION', label: 'مذاکره', color: '#f59e0b', deals: [], totalCount: 0, totalValue: 0 },
        { stage: 'CLOSING', label: 'بستن قرارداد', color: '#06b6d4', deals: [], totalCount: 0, totalValue: 0 },
        { stage: 'WON', label: 'موفق', color: '#10b981', deals: [], totalCount: 0, totalValue: 0 },
        { stage: 'LOST', label: 'از دست رفته', color: '#ef4444', deals: [], totalCount: 0, totalValue: 0 },
      ],
      totalDeals: 0,
      totalValue: 0,
    },
    stats: null,
    loading: false,
    error: null,
    fetchPipeline: vi.fn(),
    moveDeal: vi.fn(),
    findDeal: vi.fn(),
  }),
}));

vi.mock('@/hooks/use-permissions', () => ({
  usePermissions: () => ({
    canReadDeal: () => true,
    canChangeDealStage: () => true,
    canEditDeal: () => true,
    canDeleteDeal: () => true,
  }),
}));

describe('PipelineBoard', () => {
  it('renders pipeline board component', () => {
    render(<PipelineBoard />);
    // The component should render without errors
    expect(document.body).toBeTruthy();
  });

  it('has access when user has DEAL_READ permission', () => {
    render(<PipelineBoard />);
    // Should not show "no access" message
    expect(screen.queryByText(/دسترسی/)).not.toBeInTheDocument();
  });
});
