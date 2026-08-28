// DealCard Component Tests
// Tests: rendering, drag disabled, click handler

import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { DealCard } from '../components/DealCard';

const mockDeal = {
  id: 'd1',
  code: 'D-00001',
  title: 'معامله تست',
  stage: 'QUALIFICATION' as const,
  value: 5000000,
  probability: 30,
  customer: { id: 'c1', code: 'C-001', fullName: 'مشتری تست' },
  lead: { id: 'l1', code: 'L-001', fullName: 'لید تست', status: 'NEW' as const, score: 50 },
  assignedUser: { id: 'u1', name: 'مشاور تست', role: 'CONSULTANT' },
  createdAt: '2024-01-15',
  updatedAt: '2024-01-15',
};

describe('DealCard', () => {
  it('renders deal title', () => {
    render(<DealCard deal={mockDeal} />);
    expect(screen.getByText('معامله تست')).toBeInTheDocument();
  });

  it('calls onClick when clicked', () => {
    const onClick = vi.fn();
    render(<DealCard deal={mockDeal} onClick={onClick} />);
    const card = screen.getByText('معامله تست').closest('[class]');
    if (card) fireEvent.click(card);
    expect(onClick).toHaveBeenCalledWith(mockDeal);
  });

  it('renders with isDragDisabled prop', () => {
    render(<DealCard deal={mockDeal} isDragDisabled={true} />);
    expect(screen.getByText('معامله تست')).toBeInTheDocument();
  });

  it('renders customer name when available', () => {
    render(<DealCard deal={mockDeal} />);
    expect(screen.getByText('مشتری تست')).toBeInTheDocument();
  });

  it('renders assigned user name', () => {
    render(<DealCard deal={mockDeal} />);
    expect(screen.getByText('مشاور تست')).toBeInTheDocument();
  });
});
