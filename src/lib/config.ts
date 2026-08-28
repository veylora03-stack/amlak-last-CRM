// ── Phase 6: Centralized configuration management ──
// All env variables are validated at startup and exposed through a single module.
// Routes should import from here instead of reading process.env directly.

import { createLogger } from '@/lib/logger';
const log = createLogger('Config');

// ── SESSION_SECRET strict validation ──
const SESSION_SECRET_RAW = process.env.SESSION_SECRET;
const MIN_SECRET_LENGTH = 32;

if (!SESSION_SECRET_RAW) {
  if (process.env.NODE_ENV === 'production') {
    // In production: hard fail — no fallback allowed
    throw new Error(
      'SESSION_SECRET env var is NOT set. Tokens cannot be signed/verified. ' +
      'Set SESSION_SECRET (min 32 chars) before deploying!'
    );
  }
  // In development: warn loudly but allow dev fallback
  log.warn('SESSION_SECRET env var is NOT set — using insecure dev fallback. NEVER deploy like this!');
}

if (SESSION_SECRET_RAW && SESSION_SECRET_RAW.length < MIN_SECRET_LENGTH) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      `SESSION_SECRET is too short (${SESSION_SECRET_RAW.length} chars). ` +
      `Minimum required: ${MIN_SECRET_LENGTH} chars for HMAC-SHA256 security.`
    );
  }
  log.warn(
    `SESSION_SECRET is shorter than recommended (${SESSION_SECRET_RAW.length} < ${MIN_SECRET_LENGTH} chars). ` +
    'This is acceptable in dev but MUST be fixed before production.'
  );
}

// ── ENCRYPTION_KEY validation ──
const ENCRYPTION_KEY_RAW = process.env.ENCRYPTION_KEY || '';
if (!ENCRYPTION_KEY_RAW) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('ENCRYPTION_KEY env var is NOT set. Encrypted fields cannot be processed.');
  }
  log.warn('ENCRYPTION_KEY env var is NOT set — encrypted field operations will fail.');
} else if (ENCRYPTION_KEY_RAW.length !== 64 || !/^[0-9a-fA-F]{64}$/.test(ENCRYPTION_KEY_RAW)) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('ENCRYPTION_KEY must be exactly 64 hex characters (32 bytes). Got ' + ENCRYPTION_KEY_RAW.length + ' chars.');
  }
  log.warn('ENCRYPTION_KEY is not 64 hex chars — encrypted field operations may fail.');
}

// ── Resolved SESSION_SECRET ──
// Production: must come from env (no fallback)
// Development: allow fallback for convenience (but warn)
export const SESSION_SECRET: string =
  SESSION_SECRET_RAW ||
  (process.env.NODE_ENV === 'production'
    ? ''  // empty string — all token ops will fail (safe default)
    : 'crm-dev-secret-key-insecure-do-not-deploy');

// ── NODE_ENV ──
export const NODE_ENV = process.env.NODE_ENV || 'development';
export const IS_PRODUCTION = NODE_ENV === 'production';
export const IS_DEVELOPMENT = NODE_ENV === 'development';

// ── LOG_LEVEL ──
export const LOG_LEVEL = process.env.LOG_LEVEL || (IS_PRODUCTION ? 'warn' : 'debug');

// ── DATABASE_URL ──
export const DATABASE_URL = process.env.DATABASE_URL || '';

// ── Derived constants ──
export const TOKEN_EXPIRY_HOURS = 24;
export const TOKEN_EXPIRY_MS = TOKEN_EXPIRY_HOURS * 60 * 60 * 1000;
export const TOKEN_EXPIRY_SECONDS = TOKEN_EXPIRY_HOURS * 60 * 60;

// ── Cookie settings ──
export const COOKIE_SECURE = IS_PRODUCTION;
// ── sameSite: 'strict' prevents the cookie from being sent on cross-site navigations
// (e.g., clicking a link from an external site). Trade-off: users following a direct
// link to the app from email/Slack/etc. won't be authenticated on the first request
// and will need to re-authenticate. This is acceptable for a CRM handling sensitive data.
// Use 'lax' if seamless cross-site navigation is required.
export const COOKIE_SAME_SITE = 'strict' as const;
export const COOKIE_MAX_AGE = TOKEN_EXPIRY_SECONDS;
export const COOKIE_PATH = '/';

// ── Rate limiting ──
// Production defaults: 5 attempts per 15 minutes (brute-force protection)
// Test environment: override via RATE_LIMIT_MAX / RATE_LIMIT_WINDOW_MS env vars
export const RATE_LIMIT_MAX = parseInt(process.env.RATE_LIMIT_MAX || '5', 10);
export const RATE_LIMIT_WINDOW_MS = parseInt(process.env.RATE_LIMIT_WINDOW_MS || String(15 * 60 * 1000), 10);

// ── General API rate limiting ──
export const GENERAL_RATE_LIMIT_MAX = parseInt(process.env.GENERAL_RATE_LIMIT_MAX || '300', 10);
export const GENERAL_RATE_LIMIT_WINDOW_MS = parseInt(process.env.GENERAL_RATE_LIMIT_WINDOW_MS || String(60 * 1000), 10);

// ── Export limits ──
export const MAX_EXPORT_ROWS = 10000;

// ── Cache defaults ──
export const DEFAULT_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
export const DEFAULT_CACHE_MAX_ENTRIES = 100;

// ── Pagination defaults ──
export const PAGINATION_DEFAULT_PAGE_SIZE = 20;
export const PAGINATION_MAX_PAGE_SIZE = 100;
