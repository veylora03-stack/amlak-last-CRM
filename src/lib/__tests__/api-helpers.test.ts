// getPaginationParams Tests
// Regression tests for the H8 NaN fix: non-numeric `page` / `pageSize` query
// params used to produce NaN (parseInt('abc') → NaN → Math.max(1, NaN) → NaN)
// which flowed into Prisma skip/take and crashed the endpoint with a 500.
// Now they fall back to the defaults instead.

import { describe, it, expect, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { getPaginationParams } from '@/lib/api-helpers';

// getPaginationParams only parses the request URL — the Prisma client is never
// touched, so stub the db module to avoid instantiating a real PrismaClient
// (which would need DATABASE_URL and open a connection) in a unit test.
vi.mock('@/lib/db', () => ({ db: {} }));

function makeRequest(url: string): NextRequest {
  return new NextRequest(url);
}

describe('getPaginationParams', () => {
  it('returns defaults when no query params are present', () => {
    const p = getPaginationParams(makeRequest('http://localhost/api/test'));
    expect(p).toEqual({ page: 1, pageSize: 20, skip: 0, take: 20 });
  });

  it('parses valid page and pageSize', () => {
    const p = getPaginationParams(makeRequest('http://localhost/api/test?page=3&pageSize=50'));
    expect(p).toEqual({ page: 3, pageSize: 50, skip: 100, take: 50 });
  });

  it('falls back to default page for non-numeric page (NaN fix)', () => {
    const p = getPaginationParams(makeRequest('http://localhost/api/test?page=abc'));
    expect(Number.isNaN(p.page)).toBe(false);
    expect(p).toEqual({ page: 1, pageSize: 20, skip: 0, take: 20 });
  });

  it('falls back to default pageSize for non-numeric pageSize (NaN fix)', () => {
    const p = getPaginationParams(makeRequest('http://localhost/api/test?pageSize=xyz'));
    expect(Number.isNaN(p.pageSize)).toBe(false);
    expect(p).toEqual({ page: 1, pageSize: 20, skip: 0, take: 20 });
  });

  it('keeps the valid param and falls back only for the invalid one', () => {
    const p = getPaginationParams(makeRequest('http://localhost/api/test?page=2&pageSize=oops'));
    expect(Number.isNaN(p.skip)).toBe(false);
    expect(Number.isNaN(p.take)).toBe(false);
    expect(p).toEqual({ page: 2, pageSize: 20, skip: 20, take: 20 });
  });

  it('clamps pageSize to the 100 max', () => {
    const p = getPaginationParams(makeRequest('http://localhost/api/test?pageSize=999'));
    expect(p.pageSize).toBe(100);
    expect(p.take).toBe(100);
  });

  it('clamps page to minimum 1', () => {
    const p = getPaginationParams(makeRequest('http://localhost/api/test?page=0&page=-5'));
    expect(p.page).toBe(1);
    expect(p.skip).toBe(0);
  });

  it('treats empty page/pageSize as defaults', () => {
    const p = getPaginationParams(makeRequest('http://localhost/api/test?page=&pageSize='));
    expect(p).toEqual({ page: 1, pageSize: 20, skip: 0, take: 20 });
  });
});
