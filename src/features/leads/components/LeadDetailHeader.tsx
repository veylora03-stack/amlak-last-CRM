// ==================== LeadDetailHeader ====================
// Header section for the Lead Detail page
// Shows lead name, status badge, score badge, assigned user, and actions

'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { ArrowRight, Edit, Trash2, UserCheck, Phone } from 'lucide-react';
import { formatPhone, formatDate, toPersianDigits, LEAD_SOURCE_MAP } from '@/lib/utils-crm';
import { usePermissions } from '@/hooks/use-permissions';
import type { Lead } from '@/types/crm-v11';
import { LeadStatusBadge } from './LeadStatusBadge';
import { LeadScoreBadge } from './LeadScoreBadge';

interface LeadDetailHeaderProps {
  lead: Lead;
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onConvert: () => void;
}

export function LeadDetailHeader({ lead, onBack, onEdit, onDelete, onConvert }: LeadDetailHeaderProps) {
  const { canEditLead, canDeleteLead, canConvertLead } = usePermissions();
  const isConverted = !!lead.customerId;

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-4"
    >
      {/* Top row: back button + actions */}
      <div className="flex items-center justify-between gap-4">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-sm text-muted-foreground hover:text-crm-primary transition-colors"
        >
          <ArrowRight className="w-4 h-4" />
          بازگشت به لیست
        </button>
        <div className="flex items-center gap-2">
          {canEditLead() && (
            <Button variant="outline" size="sm" onClick={onEdit} className="gap-1.5 text-xs">
              <Edit className="w-3.5 h-3.5" />
              ویرایش
            </Button>
          )}
          {canConvertLead() && !isConverted && (
            <Button size="sm" onClick={onConvert} className="crm-btn-primary gap-1.5 text-xs">
              <UserCheck className="w-3.5 h-3.5" />
              تبدیل به مشتری
            </Button>
          )}
          {canDeleteLead() && (
            <Button variant="outline" size="sm" onClick={onDelete} className="gap-1.5 text-xs text-crm-danger hover:bg-crm-danger/10">
              <Trash2 className="w-3.5 h-3.5" />
              حذف
            </Button>
          )}
        </div>
      </div>

      {/* Lead info card */}
      <div className="crm-card crm-card-accent p-6 space-y-4">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-crm-primary/20 via-crm-accent/15 to-crm-primary/10 flex items-center justify-center shadow-sm ring-1 ring-crm-primary/10">
              <span className="text-xl font-bold text-crm-primary">
                {lead.firstName?.[0] || '?'}
              </span>
            </div>
            <div>
              <h1 className="text-xl font-bold text-foreground">{lead.fullName}</h1>
              <p className="text-sm text-muted-foreground mt-0.5">
                کد: {toPersianDigits(lead.code)} — منبع: {LEAD_SOURCE_MAP[lead.source] || lead.source}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <LeadStatusBadge status={lead.status} />
            <LeadScoreBadge score={lead.score} />
          </div>
        </div>

        {/* Details row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 pt-2 border-t border-crm-border/50">
          <div className="space-y-1">
            <span className="text-xs text-muted-foreground">تلفن اصلی</span>
            <div className="flex items-center gap-1.5 text-sm font-medium crm-text-primary">
              <Phone className="w-3.5 h-3.5 text-crm-primary" />
              {formatPhone(lead.phonePrimary)}
            </div>
          </div>
          {lead.phoneSecondary && (
            <div className="space-y-1">
              <span className="text-xs text-muted-foreground">تلفن دوم</span>
              <div className="text-sm font-medium crm-text-primary">{formatPhone(lead.phoneSecondary)}</div>
            </div>
          )}
          <div className="space-y-1">
            <span className="text-xs text-muted-foreground">مشاور مسئول</span>
            <div className="text-sm font-medium crm-text-primary">
              {lead.assignedUser?.name || '—'}
            </div>
          </div>
          <div className="space-y-1">
            <span className="text-xs text-muted-foreground">تاریخ ایجاد</span>
            <div className="text-sm font-medium crm-text-primary">{formatDate(lead.createdAt)}</div>
          </div>
        </div>

        {/* Converted indicator */}
        {isConverted && lead.customer && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-crm-success/10 border border-crm-success/30 text-sm">
            <UserCheck className="w-4 h-4 text-crm-success" />
            <span className="text-crm-success font-medium">
              تبدیل شده به مشتری: {lead.customer.fullName} ({lead.customer.code})
            </span>
          </div>
        )}
      </div>
    </motion.div>
  );
}
