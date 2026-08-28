// ==================== LeadStatusBadge ====================
// Displays lead status as a colored badge with Persian label

'use client';

import { Badge } from '@/components/ui/badge';
import { LEAD_STATUS_MAP, getLeadStatusBadge } from '@/lib/utils-crm';
import type { LeadStatus } from '@/types/crm-v11';

interface LeadStatusBadgeProps {
  status: LeadStatus;
  className?: string;
}

export function LeadStatusBadge({ status, className }: LeadStatusBadgeProps) {
  const label = LEAD_STATUS_MAP[status] || status;
  const badgeClass = getLeadStatusBadge(status);

  return (
    <Badge className={`${badgeClass} ${className || ''}`}>
      {label}
    </Badge>
  );
}
