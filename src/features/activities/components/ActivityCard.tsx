'use client';

import { Phone, Mail, Users, FileText, CheckCircle2, Clock, MapPin, User } from 'lucide-react';
import { format } from 'date-fns';
import { faIR } from 'date-fns/locale';
import type { Activity, ActivityType } from '@/types/crm-v11';
import { formatDateShort, toPersianDigits } from '@/lib/utils-crm';
import { ACTIVITY_TYPE_MAP } from '@/lib/utils-crm';
import { ActivityTypeBadge } from './ActivityTypeBadge';

interface ActivityCardProps {
  activity: Activity;
  onEdit?: (activity: Activity) => void;
  onDelete?: (id: string) => void;
  compact?: boolean;
}

const typeIconMap: Record<ActivityType, React.ComponentType<{ className?: string }>> = {
  CALL: Phone,
  SMS: Phone,
  EMAIL: Mail,
  VISIT: MapPin,
  MEETING: Users,
  NOTE: FileText,
  FOLLOWUP: Phone,
  TASK_COMPLETED: CheckCircle2,
  DEAL_UPDATED: FileText,
  LEAD_UPDATED: FileText,
  OTHER: FileText,
};

export function ActivityCard({ activity, onEdit, onDelete, compact = false }: ActivityCardProps) {
  const IconComponent = typeIconMap[activity.type] || FileText;

  const targetLabel = activity.lead
    ? `لید: ${activity.lead.fullName}`
    : activity.deal
    ? `معامله: ${activity.deal.title}`
    : activity.customer
    ? `مشتری: ${activity.customer.fullName}`
    : activity.property
    ? `ملک: ${activity.property.code}`
    : null;

  return (
    <div className={`flex gap-3 p-3 rounded-lg border border-crm-border/50 hover:border-crm-primary/30 transition-colors bg-card ${compact ? 'p-2' : ''}`} dir="rtl">
      {/* Icon */}
      <div className={`shrink-0 rounded-lg bg-crm-primary/10 flex items-center justify-center ${compact ? 'w-8 h-8' : 'w-10 h-10'}`}>
        <IconComponent className={`${compact ? 'w-4 h-4' : 'w-5 h-5'} text-crm-primary`} />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`font-medium crm-text-primary truncate ${compact ? 'text-xs' : 'text-sm'}`}>
                {activity.subject}
              </span>
              <ActivityTypeBadge type={activity.type} className="text-[9px] px-1.5 py-0" />
              {activity.isCompleted && (
                <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  تکمیل
                </span>
              )}
            </div>
            {activity.description && !compact && (
              <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{activity.description}</p>
            )}
          </div>

          {/* Actions */}
          {!compact && (onEdit || onDelete) && (
            <div className="flex gap-1 shrink-0">
              {onEdit && (
                <button onClick={() => onEdit(activity)} className="text-xs text-muted-foreground hover:text-crm-primary transition-colors px-1">
                  ویرایش
                </button>
              )}
              {onDelete && (
                <button onClick={() => onDelete(activity.id)} className="text-xs text-muted-foreground hover:text-red-400 transition-colors px-1">
                  حذف
                </button>
              )}
            </div>
          )}
        </div>

        {/* Meta info */}
        <div className="flex items-center gap-3 mt-1.5 flex-wrap">
          {activity.user && (
            <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
              <User className="w-3 h-3" />
              {activity.user.name}
            </span>
          )}
          {activity.startDate && (
            <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
              <Clock className="w-3 h-3" />
              {formatDateShort(activity.startDate)}
            </span>
          )}
          {activity.duration != null && activity.duration > 0 && (
            <span className="text-[10px] text-muted-foreground">
              {toPersianDigits(activity.duration)} دقیقه
            </span>
          )}
          {activity.location && (
            <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
              <MapPin className="w-3 h-3" />
              {activity.location}
            </span>
          )}
          {targetLabel && !compact && (
            <span className="text-[10px] text-crm-primary/70">
              {targetLabel}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
