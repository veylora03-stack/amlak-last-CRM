'use client';

import { CheckCircle2, Clock, User, AlertCircle, Calendar } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Task } from '@/types/crm-v11';
import { formatDateShort, toPersianDigits } from '@/lib/utils-crm';
import { TaskStatusBadge } from './TaskStatusBadge';
import { TaskPriorityBadge } from './TaskPriorityBadge';
import { usePermissions } from '@/hooks/use-permissions';

interface TaskCardProps {
  task: Task;
  onEdit?: (task: Task) => void;
  onDelete?: (id: string) => void;
  onComplete?: (id: string) => void;
  onAssign?: (id: string) => void;
}

export function TaskCard({ task, onEdit, onDelete, onComplete, onAssign }: TaskCardProps) {
  const { canEditTask, canDeleteTask, canAssignTask } = usePermissions();

  const isOverdue = task.dueDate && new Date(task.dueDate) < new Date() && task.status !== 'DONE' && task.status !== 'CANCELLED';
  const isDone = task.status === 'DONE';

  const targetLabel = task.lead
    ? `لید: ${task.lead.fullName}`
    : task.deal
    ? `معامله: ${task.deal.title}`
    : task.customer
    ? `مشتری: ${task.customer.fullName}`
    : task.property
    ? `ملک: ${task.property.code}`
    : null;

  return (
    <div className={`flex gap-3 p-3 rounded-lg border transition-colors bg-card ${isOverdue ? 'border-red-500/40 hover:border-red-500/60' : 'border-crm-border/50 hover:border-crm-primary/30'}`} dir="rtl">
      {/* Complete checkbox */}
      <button
        onClick={() => !isDone && onComplete?.(task.id)}
        className={`shrink-0 w-5 h-5 mt-1 rounded-full border-2 flex items-center justify-center transition-colors ${isDone ? 'border-emerald-500 bg-emerald-500/20' : 'border-crm-border hover:border-crm-primary cursor-pointer'}`}
        disabled={isDone}
      >
        {isDone && <CheckCircle2 className="w-3 h-3 text-emerald-400" />}
      </button>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`font-medium truncate text-sm ${isDone ? 'line-through text-muted-foreground' : 'crm-text-primary'}`}>
                {task.title}
              </span>
              <TaskStatusBadge status={task.status} className="text-[9px] px-1.5 py-0" />
              <TaskPriorityBadge priority={task.priority} className="text-[9px] px-1.5 py-0" />
            </div>
            {task.description && (
              <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{task.description}</p>
            )}
          </div>

          {/* Actions */}
          <div className="flex gap-1 shrink-0">
            {canEditTask() && onEdit && (
              <button onClick={() => onEdit(task)} className="text-xs text-muted-foreground hover:text-crm-primary transition-colors px-1">
                ویرایش
              </button>
            )}
            {canDeleteTask() && onDelete && (
              <button onClick={() => onDelete(task.id)} className="text-xs text-muted-foreground hover:text-red-400 transition-colors px-1">
                حذف
              </button>
            )}
          </div>
        </div>

        {/* Meta info */}
        <div className="flex items-center gap-3 mt-1.5 flex-wrap">
          {task.assignedUser && (
            <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
              <User className="w-3 h-3" />
              {task.assignedUser.name}
            </span>
          )}
          {task.dueDate && (
            <span className={`flex items-center gap-1 text-[10px] ${isOverdue ? 'text-red-400' : 'text-muted-foreground'}`}>
              {isOverdue ? <AlertCircle className="w-3 h-3" /> : <Calendar className="w-3 h-3" />}
              {formatDateShort(task.dueDate)}
            </span>
          )}
          {task.completedAt && (
            <span className="flex items-center gap-1 text-[10px] text-emerald-400">
              <CheckCircle2 className="w-3 h-3" />
              {formatDateShort(task.completedAt)}
            </span>
          )}
          {targetLabel && (
            <span className="text-[10px] text-crm-primary/70">
              {targetLabel}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
