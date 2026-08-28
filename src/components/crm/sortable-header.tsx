'use client';

import React from 'react';
import { ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';

interface SortableHeaderProps {
  label: string;
  field: string;
  currentSort: string;
  currentOrder: string;
  onSort: (field: string, order: string) => void;
  className?: string;
}

export function SortableHeader({ label, field, currentSort, currentOrder, onSort, className = '' }: SortableHeaderProps) {
  const isActive = currentSort === field;
  const icon = isActive
    ? currentOrder === 'asc'
      ? <ArrowUp className="w-3.5 h-3.5 text-crm-primary" />
      : <ArrowDown className="w-3.5 h-3.5 text-crm-primary" />
    : <ArrowUpDown className="w-3.5 h-3.5 text-muted-foreground/40" />;

  return (
    <th className={`text-right px-4 py-3 ${className}`}>
      <button
        onClick={() => {
          const newOrder = isActive && currentOrder === 'asc' ? 'desc' : 'asc';
          onSort(field, newOrder);
        }}
        className="flex items-center gap-1.5 text-sm font-medium hover:text-crm-primary transition-colors cursor-pointer whitespace-nowrap"
      >
        {label}
        {icon}
      </button>
    </th>
  );
}
