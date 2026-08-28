// SalesFunnelChart Component Tests
// Tests: funnel rendering, conversion rates, loading, empty state

import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SalesFunnelChart } from '../components/SalesFunnelChart';
import type { SalesFunnelData } from '../types/dashboard-ui';

const mockFunnel: SalesFunnelData = {
  new: 100,
  contacted: 70,
  qualified: 40,
  visitScheduled: 25,
  negotiation: 15,
  won: 8,
  lost: 7,
};

describe('SalesFunnelChart', () => {
  it('renders funnel chart with data', () => {
    render(<SalesFunnelChart funnel={mockFunnel} loading={false} />);
    expect(screen.getByText('قیف فروش')).toBeInTheDocument();
    expect(screen.getByText('جدید')).toBeInTheDocument();
    expect(screen.getByText('تبدیل شده')).toBeInTheDocument();
  });

  it('renders funnel counts', () => {
    render(<SalesFunnelChart funnel={mockFunnel} loading={false} />);
    // toPersianDigits converts numbers to Persian digits
    expect(screen.getByText('۱۰۰')).toBeInTheDocument();
    expect(screen.getByText('۸')).toBeInTheDocument();
  });

  it('shows loading skeleton when loading', () => {
    const { container } = render(<SalesFunnelChart funnel={null} loading={true} />);
    const skeletons = container.querySelectorAll('[class*="animate-pulse"]');
    expect(skeletons.length).toBeGreaterThan(0);
  });

  it('returns null when funnel is null', () => {
    const { container } = render(<SalesFunnelChart funnel={null} loading={false} />);
    expect(container.innerHTML).toBe('');
  });

  // ── Regression tests: Rules-of-Hooks crash fix ──
  // The hooks (useMemo) used to be called AFTER the early `return`s, so the hook
  // count changed between renders (0 hooks while loading → 2 hooks once data
  // arrived), crashing with "Rendered more hooks than during the previous
  // render". These tests assert that transitioning between states in the SAME
  // mounted component does not throw.

  it('does not crash when transitioning from loading to loaded', () => {
    const { rerender } = render(<SalesFunnelChart funnel={null} loading={true} />);
    expect(() => {
      rerender(<SalesFunnelChart funnel={mockFunnel} loading={false} />);
    }).not.toThrow();
    expect(screen.getByText('قیف فروش')).toBeInTheDocument();
  });

  it('does not crash when transitioning from loaded back to loading', () => {
    const { rerender } = render(<SalesFunnelChart funnel={mockFunnel} loading={false} />);
    expect(() => {
      rerender(<SalesFunnelChart funnel={null} loading={true} />);
    }).not.toThrow();
  });

  it('does not crash when transitioning from loading to empty (funnel null)', () => {
    const { rerender, container } = render(<SalesFunnelChart funnel={null} loading={true} />);
    expect(() => {
      rerender(<SalesFunnelChart funnel={null} loading={false} />);
    }).not.toThrow();
    // Component returns null — nothing but the empty testing-library container remains
    expect(container.innerHTML).toBe('');
  });

  it('does not crash when funnel arrives then clears', () => {
    const { rerender } = render(<SalesFunnelChart funnel={null} loading={false} />);
    rerender(<SalesFunnelChart funnel={mockFunnel} loading={false} />);
    expect(() => {
      rerender(<SalesFunnelChart funnel={null} loading={false} />);
    }).not.toThrow();
  });
});
