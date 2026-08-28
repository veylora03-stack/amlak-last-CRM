'use client';

// DealTable — Table of deals with columns, actions, pagination

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { DealStageBadge } from './DealStageBadge';
import { formatMoneyShort, toPersianDigits, formatDateShort } from '@/lib/utils-crm';
import type { Deal, DealStage } from '@/types/crm-v11';
import { MoreHorizontal, Eye, Edit2, Trash2, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';

interface DealTableProps {
  deals: Deal[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  loading?: boolean;
  onView?: (deal: Deal) => void;
  onEdit?: (deal: Deal) => void;
  onDelete?: (deal: Deal) => void;
  onPageChange?: (page: number) => void;
  canEdit?: boolean;
  canDelete?: boolean;
}

export function DealTable({
  deals,
  total,
  page,
  pageSize,
  totalPages,
  loading = false,
  onView,
  onEdit,
  onDelete,
  onPageChange,
  canEdit = false,
  canDelete = false,
}: DealTableProps) {
  if (loading) {
    return (
      <div className="space-y-2" dir="rtl">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-12 rounded-lg bg-muted/20 animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div dir="rtl">
      {/* Table */}
      <div className="overflow-x-auto rounded-lg border border-border/30">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-muted/20 border-b border-border/30">
              <th className="text-right px-3 py-2.5 text-[11px] font-semibold text-muted-foreground">کد</th>
              <th className="text-right px-3 py-2.5 text-[11px] font-semibold text-muted-foreground">عنوان</th>
              <th className="text-right px-3 py-2.5 text-[11px] font-semibold text-muted-foreground">مشتری</th>
              <th className="text-right px-3 py-2.5 text-[11px] font-semibold text-muted-foreground">مرحله</th>
              <th className="text-right px-3 py-2.5 text-[11px] font-semibold text-muted-foreground">ارزش</th>
              <th className="text-right px-3 py-2.5 text-[11px] font-semibold text-muted-foreground">احتمال</th>
              <th className="text-right px-3 py-2.5 text-[11px] font-semibold text-muted-foreground">مشاور</th>
              <th className="text-right px-3 py-2.5 text-[11px] font-semibold text-muted-foreground">تاریخ</th>
              <th className="px-3 py-2.5 w-10" />
            </tr>
          </thead>
          <tbody>
            {deals.map((deal) => (
              <tr
                key={deal.id}
                className="border-b border-border/20 hover:bg-muted/10 cursor-pointer transition-colors"
                onClick={() => onView?.(deal)}
              >
                <td className="px-3 py-2.5">
                  <span className="text-xs font-mono text-crm-primary">{deal.code}</span>
                </td>
                <td className="px-3 py-2.5">
                  <span className="text-xs font-medium crm-text-primary">{deal.title}</span>
                </td>
                <td className="px-3 py-2.5">
                  <span className="text-xs text-muted-foreground">{deal.customer?.fullName || '—'}</span>
                </td>
                <td className="px-3 py-2.5">
                  <DealStageBadge stage={deal.stage} size="sm" />
                </td>
                <td className="px-3 py-2.5">
                  <span className="text-xs font-medium">{formatMoneyShort(deal.value)}</span>
                </td>
                <td className="px-3 py-2.5">
                  <span className="text-xs">{toPersianDigits(deal.probability)}٪</span>
                </td>
                <td className="px-3 py-2.5">
                  <span className="text-xs text-muted-foreground">{deal.assignedUser?.name || '—'}</span>
                </td>
                <td className="px-3 py-2.5">
                  <span className="text-xs text-muted-foreground">{formatDateShort(deal.createdAt)}</span>
                </td>
                <td className="px-3 py-2.5" onClick={(e) => e.stopPropagation()}>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-7 w-7">
                        <MoreHorizontal className="w-4 h-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-36">
                      <DropdownMenuItem onClick={() => onView?.(deal)} className="text-xs">
                        <Eye className="w-3 h-3 ms-2" /> مشاهده
                      </DropdownMenuItem>
                      {canEdit && (
                        <DropdownMenuItem onClick={() => onEdit?.(deal)} className="text-xs">
                          <Edit2 className="w-3 h-3 ms-2" /> ویرایش
                        </DropdownMenuItem>
                      )}
                      {canDelete && (
                        <DropdownMenuItem onClick={() => onDelete?.(deal)} className="text-xs text-red-400">
                          <Trash2 className="w-3 h-3 ms-2" /> حذف
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-3 text-xs text-muted-foreground">
          <span>نمایش {toPersianDigits((page - 1) * pageSize + 1)} تا {toPersianDigits(Math.min(page * pageSize, total))} از {toPersianDigits(total)}</span>
          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon" className="h-7 w-7" disabled={page <= 1} onClick={() => onPageChange?.(page - 1)}>
              <ChevronRight className="w-3 h-3" />
            </Button>
            <span className="px-2">{toPersianDigits(page)} / {toPersianDigits(totalPages)}</span>
            <Button variant="outline" size="icon" className="h-7 w-7" disabled={page >= totalPages} onClick={() => onPageChange?.(page + 1)}>
              <ChevronLeft className="w-3 h-3" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
