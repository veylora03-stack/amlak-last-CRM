'use client';

import { useEffect } from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * App Router error.tsx — catches errors thrown in Server Components
 * and Client Components during rendering. Next.js will use this
 * component as the error UI for the nearest layout.
 *
 * IMPORTANT: This must be a Client Component ('use client').
 * The `reset()` function re-renders the error boundary.
 */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log error to server-side audit endpoint
    console.error('[App Error Boundary]', error);
    try {
      fetch('/api/audit-logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'APP_ERROR_BOUNDARY',
          entityType: 'page',
          entityId: error.digest || 'unknown',
          newValue: JSON.stringify({
            message: error.message,
            digest: error.digest,
            stack: error.stack?.substring(0, 500),
          }),
        }),
      }).catch(() => {});
    } catch {}
  }, [error]);

  return (
    <div
      className="flex flex-col items-center justify-center min-h-[400px] gap-4 p-8 text-center"
      dir="rtl"
    >
      <div className="rounded-full bg-destructive/10 p-4">
        <AlertTriangle className="w-8 h-8 text-destructive" />
      </div>
      <h2 className="text-lg font-semibold text-foreground">
        خطای غیرمنتظره
      </h2>
      <p className="text-sm text-muted-foreground max-w-md">
        مشکلی در بارگذاری صفحه پیش آمده. لطفاً دوباره تلاش کنید یا به صفحه اصلی بازگردید.
      </p>
      <div className="flex items-center gap-3">
        <Button
          onClick={reset}
          variant="default"
          size="sm"
          className="flex items-center gap-2"
        >
          <RefreshCw className="w-4 h-4" />
          تلاش دوباره
        </Button>
        <Button
          onClick={() => { window.location.href = '/'; }}
          variant="outline"
          size="sm"
          className="flex items-center gap-2"
        >
          <Home className="w-4 h-4" />
          صفحه اصلی
        </Button>
      </div>
      {error.digest && (
        <p className="text-xs text-muted-foreground mt-2" dir="ltr">
          Error ID: {error.digest}
        </p>
      )}
    </div>
  );
}
