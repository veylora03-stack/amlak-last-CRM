/**
 * CRM Loading Skeleton System — comprehensive skeleton variants
 * displayed while dynamic imports resolve or data loads.
 * Matches the CRM design system with RTL layout and dark/light theme support.
 */
'use client';

import React from 'react';

/* ── Full-page module skeleton (generic list/table page) ── */
export function ModuleSkeleton() {
  return (
    <div className="crm-module-skeleton" dir="rtl">
      {/* Header */}
      <div className="crm-skeleton h-8 w-48 rounded-lg mb-6" />
      {/* Search bar */}
      <div className="crm-skeleton h-10 w-full rounded-lg mb-4" />
      {/* Action buttons */}
      <div className="flex gap-4 mb-6">
        <div className="crm-skeleton h-8 w-24 rounded" />
        <div className="crm-skeleton h-8 w-24 rounded" />
        <div className="crm-skeleton h-8 w-32 rounded" />
      </div>
      {/* Card grid */}
      <div className="crm-module-skeleton-grid">
        {[1, 2, 3, 4, 5, 6].map(i => (
          <div key={i} className="crm-skeleton h-24 rounded-lg" />
        ))}
      </div>
    </div>
  );
}

/* ── Dashboard skeleton — stat cards + chart area ── */
export function DashboardSkeleton() {
  return (
    <div className="space-y-6 p-4" dir="rtl">
      {/* Stat cards row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map(i => (
          <StatSkeleton key={i} />
        ))}
      </div>
      {/* Chart area */}
      <div className="crm-skeleton h-[280px] w-full rounded-xl" />
      {/* Secondary charts / info */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="crm-skeleton h-[200px] rounded-xl" />
        <div className="crm-skeleton h-[200px] rounded-xl" />
      </div>
    </div>
  );
}

/* ── Table skeleton — for list pages with table layout ── */
export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-4 p-4" dir="rtl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="crm-skeleton h-8 w-48 rounded-lg" />
        <div className="crm-skeleton h-8 w-28 rounded-lg" />
      </div>
      {/* Search + filters */}
      <div className="flex gap-3">
        <div className="crm-skeleton h-10 flex-1 rounded-lg" />
        <div className="crm-skeleton h-10 w-32 rounded-lg" />
        <div className="crm-skeleton h-10 w-32 rounded-lg" />
      </div>
      {/* Table header */}
      <div className="flex gap-3 border-b pb-3">
        {[1, 2, 3, 4, 5].map(i => (
          <div key={i} className="crm-skeleton h-5 rounded" style={{ flex: i === 1 ? 2 : 1 }} />
        ))}
      </div>
      {/* Table rows */}
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex gap-3 py-3" style={{ opacity: 1 - (i * 0.12) }}>
          {[1, 2, 3, 4, 5].map(j => (
            <div key={j} className="crm-skeleton h-4 rounded" style={{ flex: j === 1 ? 2 : 1 }} />
          ))}
        </div>
      ))}
    </div>
  );
}

/* ── Detail/profile skeleton — for customer/property detail views ── */
export function DetailSkeleton() {
  return (
    <div className="space-y-6 p-4" dir="rtl">
      {/* Profile header */}
      <div className="flex items-start gap-4">
        <div className="crm-skeleton w-16 h-16 rounded-full" />
        <div className="flex-1 space-y-2">
          <div className="crm-skeleton h-7 w-40 rounded-lg" />
          <div className="crm-skeleton h-4 w-28 rounded" />
          <div className="crm-skeleton h-4 w-36 rounded" />
        </div>
      </div>
      {/* Info sections */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {[1, 2].map(i => (
          <div key={i} className="space-y-3">
            <div className="crm-skeleton h-5 w-32 rounded" />
            {[1, 2, 3, 4].map(j => (
              <div key={j} className="flex gap-3">
                <div className="crm-skeleton h-4 w-20 rounded" />
                <div className="crm-skeleton h-4 w-48 rounded" />
              </div>
            ))}
          </div>
        ))}
      </div>
      {/* Related items */}
      <div className="space-y-3">
        <div className="crm-skeleton h-5 w-28 rounded" />
        <div className="crm-skeleton h-[120px] rounded-xl" />
      </div>
    </div>
  );
}

/* ── Form skeleton — narrower, focused ── */
export function FormSkeleton() {
  return (
    <div className="crm-form-skeleton" dir="rtl">
      <div className="crm-skeleton h-6 w-36 rounded mb-4" />
      <div className="crm-form-skeleton-fields">
        {[1, 2, 3].map(i => (
          <div key={i} className="crm-form-skeleton-field">
            <div className="crm-skeleton h-4 w-20 rounded mb-2" />
            <div className="crm-skeleton h-10 w-full rounded-lg" />
          </div>
        ))}
      </div>
      <div className="crm-skeleton h-10 w-full rounded-lg mt-4" />
    </div>
  );
}

/* ── Stat card skeleton — for dashboard ── */
export function StatSkeleton() {
  return (
    <div className="crm-skeleton crm-stat-skeleton rounded-lg p-4" dir="rtl">
      <div className="crm-skeleton h-10 w-10 rounded-lg" />
      <div className="crm-skeleton h-4 w-20 rounded mt-2" />
      <div className="crm-skeleton h-6 w-24 rounded mt-1" />
    </div>
  );
}

/* ── Inline skeleton — for small sections within a loaded page ── */
export function InlineSkeleton({ width = '100%', height = '40px' }: { width?: string; height?: string }) {
  return <div className="crm-skeleton rounded-lg" style={{ width, height }} />;
}
