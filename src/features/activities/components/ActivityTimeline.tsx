'use client';

import { Phone, Mail, Users, FileText, CheckCircle2 } from 'lucide-react';
import type { Activity, ActivityType } from '@/types/crm-v11';
import { formatDateShort } from '@/lib/utils-crm';
import { ActivityCard } from './ActivityCard';
import type { TimelineGroup } from '../types/activity-ui';

interface ActivityTimelineProps {
  timeline: TimelineGroup[];
  loading?: boolean;
  onEdit?: (activity: Activity) => void;
  onDelete?: (id: string) => void;
  compact?: boolean;
  emptyMessage?: string;
}

export function ActivityTimeline({
  timeline,
  loading = false,
  onEdit,
  onDelete,
  compact = false,
  emptyMessage = 'فعالیتی ثبت نشده',
}: ActivityTimelineProps) {
  if (loading) {
    return (
      <div className="flex items-center justify-center py-8" dir="rtl">
        <div className="w-6 h-6 border-2 border-crm-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!timeline.length || timeline.every(g => g.activities.length === 0)) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-center" dir="rtl">
        <FileText className="w-10 h-10 text-crm-primary/30 mb-3" />
        <p className="text-sm text-muted-foreground">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6" dir="rtl">
      {timeline.map(group => {
        if (group.activities.length === 0) return null;
        return (
          <div key={group.date}>
            {/* Date header */}
            <div className="flex items-center gap-2 mb-3">
              <div className="h-px flex-1 bg-crm-border/50" />
              <span className="text-xs font-medium text-muted-foreground bg-crm-surface px-3 py-1 rounded-full">
                {group.label}
              </span>
              <div className="h-px flex-1 bg-crm-border/50" />
            </div>

            {/* Activities */}
            <div className="space-y-2">
              {group.activities.map(activity => (
                <ActivityCard
                  key={activity.id}
                  activity={activity}
                  onEdit={onEdit}
                  onDelete={onDelete}
                  compact={compact}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
