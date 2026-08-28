'use client';

// Dashboard Empty State Component
// Shown when there's no data or the user lacks permission

import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { BarChart3, ShieldX } from 'lucide-react';

interface DashboardEmptyStateProps {
  type: 'no-data' | 'no-permission';
  message?: string;
}

export function DashboardEmptyState({ type, message }: DashboardEmptyStateProps) {
  const isNoPermission = type === 'no-permission';

  return (
    <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
      <CardContent className="flex flex-col items-center justify-center py-16 text-center">
        <div className={`p-4 rounded-full mb-4 ${isNoPermission ? 'bg-red-500/10' : 'bg-muted/30'}`}>
          {isNoPermission ? (
            <ShieldX className="w-8 h-8 text-red-500" />
          ) : (
            <BarChart3 className="w-8 h-8 text-muted-foreground" />
          )}
        </div>
        <h3 className="text-lg font-semibold mb-2">
          {isNoPermission ? 'دسترسی محدود' : 'داده‌ای موجود نیست'}
        </h3>
        <p className="text-sm text-muted-foreground max-w-md">
          {message || (isNoPermission
            ? 'شما اجازه مشاهده داشبورد فروش را ندارید. برای دسترسی با مدیر سیستم تماس بگیرید.'
            : 'هنوز داده‌ای برای نمایش در داشبورد فروش ثبت نشده است. با ایجاد لید و معامله، آمار اینجا نمایش داده می‌شود.')}
        </p>
      </CardContent>
    </Card>
  );
}
