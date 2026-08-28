// ── Sentry Integration for CRM v1.1 ──
// Production-only error tracking
// Disabled in development and when NEXT_PUBLIC_SENTRY_DSN is not set
//
// Setup:
//   1. npm install @sentry/nextjs
//   2. Add NEXT_PUBLIC_SENTRY_DSN to .env.production
//   3. Get DSN from: https://sentry.io → Project → Settings → Client Keys
//
// When @sentry/nextjs is not installed, all functions are no-ops.

const SENTRY_DSN = process.env.NEXT_PUBLIC_SENTRY_DSN || '';
const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const IS_ENABLED = IS_PRODUCTION && SENTRY_DSN;

// ── Lazy-loaded Sentry module reference ──
let sentryModule: { init: (opts: Record<string, unknown>) => void; withScope: (fn: (scope: { setExtra: (key: string, value: unknown) => void }) => void) => void; captureException: (err: Error) => void } | null = null;
let sentryLoadAttempted = false;

async function loadSentry() {
  if (sentryModule) return sentryModule;
  if (sentryLoadAttempted) return null;
  sentryLoadAttempted = true;

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- intentional: dynamic require so @sentry/nextjs stays an optional dependency
    sentryModule = require('@sentry/nextjs');
    return sentryModule;
  } catch {
    // @sentry/nextjs not installed — that's fine, it's optional
    return null;
  }
}

// ── Server-side Sentry initialization ──
export async function initSentryServer() {
  if (!IS_ENABLED) {
    return null;
  }

  const Sentry = await loadSentry();
  if (!Sentry) {
    console.warn('[Sentry] @sentry/nextjs not installed. Install with: npm install @sentry/nextjs');
    return null;
  }

  try {
    Sentry.init({
      dsn: SENTRY_DSN,
      environment: 'production',
      release: 'crm-v1.1.0',
      sampleRate: parseFloat(process.env.SENTRY_SERVER_SAMPLE_RATE || '0.1'),
      tracesSampleRate: 0.05,
      // Don't send PII
      sendDefaultPii: false,
      // Ignore common non-critical errors
      ignoreErrors: [
        'NetworkError',
        'Network request failed',
        'Failed to fetch',
        'Load failed',
        'Cancelled',
        'AbortError',
        'NavigationDuplicated',
        'Non-Error promise rejection captured',
      ],
      // Filter out sensitive data
      beforeSend(event: Record<string, unknown>) {
        // Remove sensitive headers
        const headers = (event.request as Record<string, unknown>)?.headers as Record<string, unknown> | undefined;
        if (headers) {
          delete headers['authorization'];
          delete headers['cookie'];
          delete headers['session_token'];
        }
        // Remove sensitive body data
        const requestData = (event.request as Record<string, unknown>)?.data;
        if (requestData) {
          try {
            const data = typeof requestData === 'string'
              ? JSON.parse(requestData)
              : requestData;
            // Mask sensitive fields
            const sensitiveFields = ['password', 'token', 'secret', 'nationalId', 'phonePrimary', 'phoneSecondary'];
            for (const field of sensitiveFields) {
              if (data[field]) data[field] = '[REDACTED]';
            }
            (event.request as Record<string, unknown>).data = JSON.stringify(data);
          } catch {
            // Not JSON, leave as-is
          }
        }
        return event;
      },
    });

    return Sentry;
  } catch (error) {
    console.warn('[Sentry] Failed to initialize:', error instanceof Error ? error.message : 'Unknown error');
    return null;
  }
}

// ── Client-side Sentry initialization ──
// This is used in the Next.js layout or client-side entry
export function initSentryClient() {
  if (!IS_ENABLED) {
    return;
  }

  // Defer to server-side init which handles the module loading
  initSentryServer().catch(() => {
    // Ignore initialization errors
  });
}

// ── Report error to Sentry ──
export async function reportError(error: Error, context?: Record<string, unknown>) {
  if (!IS_ENABLED) {
    // In development, just log to console
    console.error('[CRM Error]', error, context);
    return;
  }

  const Sentry = await loadSentry();
  if (!Sentry) {
    console.error('[CRM Error]', error, context);
    return;
  }

  try {
    if (context) {
      Sentry.withScope((scope: { setExtra: (key: string, value: unknown) => void }) => {
        for (const [key, value] of Object.entries(context)) {
          scope.setExtra(key, value);
        }
        Sentry.captureException(error);
      });
    } else {
      Sentry.captureException(error);
    }
  } catch {
    // Fallback to console
    console.error('[CRM Error]', error, context);
  }
}

// ── Report API error ──
export async function reportApiError(
  method: string,
  path: string,
  status: number,
  error: Error,
  userId?: string
) {
  await reportError(error, {
    method,
    path,
    status,
    userId: userId || 'anonymous',
    timestamp: new Date().toISOString(),
  });
}
