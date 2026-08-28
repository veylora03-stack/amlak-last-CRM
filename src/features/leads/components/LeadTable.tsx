// ==================== LeadTable ====================
// Table component for the Lead list page
// Columns: Name, Phone, Source, Status, Score, Assigned User, Created Date, Actions

'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { Eye, Edit, Trash2, UserCheck, MoreVertical, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatPhone, formatDateShort, toPersianDigits, LEAD_SOURCE_MAP } from '@/lib/utils-crm';
import { usePermissions } from '@/hooks/use-permissions';
import type { Lead } from '@/types/crm-v11';
import { LeadStatusBadge } from './LeadStatusBadge';
import { LeadScoreBadge } from './LeadScoreBadge';

interface LeadTableProps {
  leads: Lead[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  loading: boolean;
  onPageChange: (page: number) => void;
  onView: (id: string) => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  onConvert: (id: string) => void;
}

export function LeadTable({
  leads,
  total,
  page,
  pageSize,
  totalPages,
  loading,
  onPageChange,
  onView,
  onEdit,
  onDelete,
  onConvert,
}: LeadTableProps) {
  const { canEditLead, canDeleteLead, canConvertLead } = usePermissions();

  if (loading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-14 rounded-lg bg-crm-surface animate-pulse" />
        ))}
      </div>
    );
  }

  if (leads.length === 0) {
    return null; // LeadEmptyState handled by parent
  }

  return (
    <div className="space-y-4">
      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-crm-border/50">
              <th className="text-right py-3 px-3 text-xs font-semibold text-muted-foreground">نام</th>
              <th className="text-right py-3 px-3 text-xs font-semibold text-muted-foreground">شماره تماس</th>
              <th className="text-right py-3 px-3 text-xs font-semibold text-muted-foreground hidden md:table-cell">منبع</th>
              <th className="text-right py-3 px-3 text-xs font-semibold text-muted-foreground">وضعیت</th>
              <th className="text-right py-3 px-3 text-xs font-semibold text-muted-foreground hidden sm:table-cell">امتیاز</th>
              <th className="text-right py-3 px-3 text-xs font-semibold text-muted-foreground hidden lg:table-cell">مشاور</th>
              <th className="text-right py-3 px-3 text-xs font-semibold text-muted-foreground hidden lg:table-cell">تاریخ ایجاد</th>
              <th className="text-right py-3 px-3 text-xs font-semibold text-muted-foreground w-10">عملیات</th>
            </tr>
          </thead>
          <tbody>
            {leads.map((lead, idx) => (
              <motion.tr
                key={lead.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: idx * 0.03 }}
                className="border-b border-crm-border/30 hover:bg-crm-surface/50 transition-colors cursor-pointer"
                onClick={() => onView(lead.id)}
              >
                <td className="py-3 px-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-crm-primary/10 flex items-center justify-center flex-shrink-0">
                      <span className="text-xs font-bold text-crm-primary">{lead.firstName?.[0] || '?'}</span>
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium crm-text-primary truncate">{lead.fullName}</p>
                      <p className="text-xs text-muted-foreground truncate">{lead.code}</p>
                    </div>
                  </div>
                </td>
                <td className="py-3 px-3">
                  <span className="text-sm crm-text-primary" dir="ltr">{formatPhone(lead.phonePrimary)}</span>
                </td>
                <td className="py-3 px-3 hidden md:table-cell">
                  <span className="text-sm text-muted-foreground">{LEAD_SOURCE_MAP[lead.source] || lead.source}</span>
                </td>
                <td className="py-3 px-3">
                  <LeadStatusBadge status={lead.status} />
                </td>
                <td className="py-3 px-3 hidden sm:table-cell">
                  <LeadScoreBadge score={lead.score} showLabel={false} />
                </td>
                <td className="py-3 px-3 hidden lg:table-cell">
                  <span className="text-sm text-muted-foreground">{lead.assignedUser?.name || '—'}</span>
                </td>
                <td className="py-3 px-3 hidden lg:table-cell">
                  <span className="text-sm text-muted-foreground">{formatDateShort(lead.createdAt)}</span>
                </td>
                <td className="py-3 px-3">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                      <Button variant="ghost" size="sm" className="w-8 h-8 p-0">
                        <MoreVertical className="w-4 h-4 text-muted-foreground" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={(e) => { e.stopPropagation(); onView(lead.id); }} className="gap-2 text-sm">
                        <Eye className="w-4 h-4" />
                        مشاهده
                      </DropdownMenuItem>
                      {canEditLead() && (
                        <DropdownMenuItem onClick={(e) => { e.stopPropagation(); onEdit(lead.id); }} className="gap-2 text-sm">
                          <Edit className="w-4 h-4" />
                          ویرایش
                        </DropdownMenuItem>
                      )}
                      {canConvertLead() && !lead.customerId && (
                        <DropdownMenuItem onClick={(e) => { e.stopPropagation(); onConvert(lead.id); }} className="gap-2 text-sm">
                          <UserCheck className="w-4 h-4" />
                          تبدیل به مشتری
                        </DropdownMenuItem>
                      )}
                      {canDeleteLead() && (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={(e) => { e.stopPropagation(); onDelete(lead.id); }}
                            className="gap-2 text-sm text-crm-danger focus:text-crm-danger"
                          >
                            <Trash2 className="w-4 h-4" />
                            حذف
                          </DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </td>
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-4 pt-2" dir="rtl">
          <span className="text-sm text-muted-foreground">
            {toPersianDigits(total)} لید — صفحه {toPersianDigits(page)} از {toPersianDigits(totalPages)}
          </span>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
              className="gap-1"
            >
              <ChevronRight className="w-4 h-4" />
              قبلی
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
              className="gap-1"
            >
              بعدی
              <ChevronLeft className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
