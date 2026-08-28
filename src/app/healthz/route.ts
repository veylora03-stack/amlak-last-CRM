import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET() {
  const startTime = Date.now();

  try {
    // Test database connectivity
    const dbStart = Date.now();
    await db.$queryRaw`SELECT 1`;
    const dbLatency = Date.now() - dbStart;

    // Determine database type
    const dbUrl = process.env.DATABASE_URL || '';
    const dbType = dbUrl.startsWith('postgresql://') || dbUrl.startsWith('postgres://') ? 'postgresql' : 'sqlite';

    // Check critical environment variables
    const envChecks = {
      NODE_ENV: process.env.NODE_ENV || 'not set',
      SESSION_SECRET: process.env.SESSION_SECRET ? '✓ set' : '✗ missing',
      ENCRYPTION_KEY: process.env.ENCRYPTION_KEY ? '✓ set' : '✗ missing',
      ENCRYPTION_KEY_V2: process.env.ENCRYPTION_KEY_V2 ? '✓ set (rotation active)' : 'not set (V1 only)',
    };

    // Production-specific warnings
    const warnings: string[] = [];
    if (process.env.NODE_ENV === 'production') {
      if (process.env.E2E_TEST === 'true') {
        warnings.push('E2E_TEST is enabled in production — rate limiting is bypassed!');
      }
      if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
        warnings.push('SESSION_SECRET is too short for production (minimum 32 chars)');
      }
      if (!process.env.ENCRYPTION_KEY) {
        warnings.push('ENCRYPTION_KEY is not set — encrypted fields cannot be processed');
      }
    }

    const totalLatency = Date.now() - startTime;

    return NextResponse.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      version: '1.1.0',
      db: {
        type: dbType,
        status: 'connected',
        latency: `${dbLatency}ms`,
      },
      env: envChecks,
      warnings: warnings.length > 0 ? warnings : undefined,
      latency: `${totalLatency}ms`,
    });
  } catch (error) {
    const totalLatency = Date.now() - startTime;

    // Determine database type
    const dbUrl = process.env.DATABASE_URL || '';
    const dbType = dbUrl.startsWith('postgresql://') || dbUrl.startsWith('postgres://') ? 'postgresql' : 'sqlite';

    return NextResponse.json({
      status: 'degraded',
      timestamp: new Date().toISOString(),
      version: '1.1.0',
      db: {
        type: dbType,
        status: 'error',
        error: 'Database connection failed',
      },
      latency: `${totalLatency}ms`,
    }, { status: 503 });
  }
}
