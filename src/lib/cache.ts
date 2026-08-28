// ── Phase 6: LRU cache utility ──
// Provides a shared, typed LRU cache for frequently-accessed data.
// Replaces the manual dashboard cache pattern with a proper LRU implementation.

import { LRUCache } from 'lru-cache';
import { DEFAULT_CACHE_TTL_MS, DEFAULT_CACHE_MAX_ENTRIES } from '@/lib/config';

// ── Create a typed LRU cache instance ──
export function createLRUCache<T extends object>(options?: {
  max?: number;
  ttl?: number;
  maxSize?: number;
  sizeCalculation?: (value: T, key: string) => number;
}): LRUCache<string, T> {
  return new LRUCache<string, T>({
    max: options?.max || DEFAULT_CACHE_MAX_ENTRIES,
    ttl: options?.ttl || DEFAULT_CACHE_TTL_MS,
    allowStaleOnFetchAbort: true,
    noDeleteOnStaleGet: false,
    updateAgeOnGet: true,  // refresh TTL on access (keeps frequently-used items alive)
    updateAgeOnHas: false,
    ...options,
  });
}

// ── Pre-built caches for common use cases ──

// Settings cache — rarely changes, long TTL (10 min)
export const settingsCache = createLRUCache<Record<string, string>>({
  max: 1,              // only one settings map needed
  ttl: 10 * 60 * 1000, // 10 minutes — settings rarely change
});

// Regions cache — rarely changes, medium TTL (5 min)
export const regionsCache = createLRUCache<{
  data: unknown[];
  total: number;
  page: number;
  pageSize: number;
}>({
  max: 10,
  ttl: 5 * 60 * 1000,  // 5 minutes
});

// User lookup cache — for auth session verification (2 min TTL)
export const userLookupCache = createLRUCache<{
  id: string;
  email: string;
  name: string;
  role: string;
  isActive: boolean;
}>({
  max: 50,              // 50 concurrent users max
  ttl: 2 * 60 * 1000,  // 2 minutes — user data rarely changes mid-session
});

// Dashboard cache — per-role+user, short TTL (5 min)
export const dashboardCache = createLRUCache<Record<string, unknown>>({
  max: 50,
  ttl: 5 * 60 * 1000,  // 5 minutes
});

// ── Cache invalidation helpers ──

/** Invalidate all caches — called when settings are updated */
export function invalidateAllCaches() {
  settingsCache.clear();
  regionsCache.clear();
  dashboardCache.clear();
  userLookupCache.clear();
}

/** Invalidate settings cache — called on settings update */
export function invalidateSettingsCache() {
  settingsCache.clear();
  // Settings change may affect dashboard calculations
  dashboardCache.clear();
}

/** Invalidate regions cache — called on region/neighborhood CRUD */
export function invalidateRegionsCache() {
  regionsCache.clear();
}

/** Invalidate dashboard cache — called on any data change that affects dashboard */
export function invalidateDashboardCache() {
  dashboardCache.clear();
}

/** Invalidate user lookup cache — called on user update/delete */
export function invalidateUserCache(userId?: string) {
  if (userId) {
    userLookupCache.delete(userId);
  } else {
    userLookupCache.clear();
  }
}
