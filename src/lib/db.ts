import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

// ── SQLite Concurrent Access Strategy ──
// SQLite permits only ONE writer at a time, but concurrent READS are safe
// (the DB runs in WAL mode). The old implementation serialized *every*
// operation — including reads — through one global micro-task queue, so a
// slow read (dashboard's ~30 count queries, an Excel export, a backup) blocked
// the entire app for everyone.
//
// New strategy:
//  - WRITES ($transaction, create/update/delete/upsert/…Many, $executeRaw*)
//    are queued so two writers never hit SQLite at the same moment.
//  - READS (findMany/findFirst/count/…, $queryRaw*) run concurrently — the
//    dashboard's Promise.all now actually parallelizes, and one slow query
//    no longer stalls the rest of the CRM.
//  - PRAGMA busy_timeout = 5000 makes a blocked writer WAIT briefly instead of
//    immediately failing with "database is locked" (P1008) when another write
//    holds the lock. This is the root-cause fix that the all-queries queue was
//    papering over.
let writeQueue: Promise<any> = Promise.resolve();

function serializeWrite<T>(fn: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(
    () => fn(),
    // If the previous write failed, we still want to run the next one
    () => fn()
  );
  writeQueue = next.catch(() => {});
  return next;
}

// Model methods that mutate data and therefore must be serialized.
const WRITE_METHODS = new Set([
  'create', 'createMany', 'createManyAndReturn',
  'update', 'updateMany', 'upsert',
  'delete', 'deleteMany',
]);

// Create PrismaClient with SQLite-optimized settings
function createSerializedClient(): PrismaClient {
  const client = new PrismaClient({
    log: process.env.NODE_ENV === 'production'
      ? ['error']
      : ['query', 'error', 'warn'],
    datasources: {
      db: {
        url: process.env.DATABASE_URL,
      },
    },
  });

  // Wrap only WRITE model-delegate methods (create/update/delete/…) with
  // serialization. Read methods (findMany, count, …) are left untouched so
  // they execute concurrently.
  const modelNames = Object.keys(client).filter(
    key => !key.startsWith('_') && !key.startsWith('$') && typeof (client as any)[key] === 'object'
  );

  for (const modelName of modelNames) {
    const delegate = (client as any)[modelName];
    if (!delegate || typeof delegate !== 'object') continue;

    for (const methodName of Object.keys(delegate)) {
      if (typeof delegate[methodName] !== 'function') continue;
      if (!WRITE_METHODS.has(methodName)) continue;
      const original = delegate[methodName];
      delegate[methodName] = function (...args: unknown[]) {
        return serializeWrite(() => original.apply(delegate, args));
      };
    }
  }

  // Client-level methods that may write / run DDL — serialize them too.
  const clientWriteMethods = ['$executeRaw', '$executeRawUnsafe', '$runCommandRaw'];
  for (const methodName of clientWriteMethods) {
    if (typeof (client as any)[methodName] !== 'function') continue;
    const original = (client as any)[methodName];
    (client as any)[methodName] = function (...args: unknown[]) {
      return serializeWrite(() => original.apply(client, args));
    };
  }

  // $transaction is serialized as a unit — it can contain multiple writes and
  // must be atomic (the single-writer rule applies for its whole duration).
  //
  // ⚠️ NOTE: use ONLY the interactive form `$transaction(async (tx) => {...})`.
  // The array form `$transaction([db.model.write(...), ...])` breaks because the
  // wrapped delegates above return plain (already-started) Promises, and Prisma's
  // array form requires lazy PrismaClient promises.
  if (typeof (client as any).$transaction === 'function') {
    const originalTransaction = (client as any).$transaction;
    (client as any).$transaction = function (...args: unknown[]) {
      return serializeWrite(() => originalTransaction.apply(client, args));
    };
  }

  // ── SQLite performance/contention pragmas ──
  // journal_mode=WAL is persistent (stored in the DB file) and already enabled;
  // busy_timeout is per-connection. Prisma's SQLite engine runs all queries on
  // one connection, so applying these once at startup (before any route handler
  // runs) covers every subsequent query.
  //   - busy_timeout = 5000ms  → writers wait instead of erroring with P1008
  //   - cache_size = -64000    → 256MB page cache (default was 8MB) — big win
  //     for scans/joins on a local-host database with lots of data.
  //
  // NOTE: must use $queryRawUnsafe — SQLite PRAGMA setters return a result row,
  // which Prisma's $executeRaw rejects with "Execute returned results".
  // Errors are swallowed on purpose: PRAGMAs are best-effort tuning, not
  // required for the app to function.
  void client.$queryRawUnsafe('PRAGMA busy_timeout = 5000').catch(() => {});
  void client.$queryRawUnsafe('PRAGMA cache_size = -64000').catch(() => {});

  // No signal handlers here — let Next.js manage the process lifecycle
  // Adding signal handlers in PrismaClient creation interferes with Next.js's own shutdown

  return client;
}

export const db = globalForPrisma.prisma ?? createSerializedClient();

// Always reuse existing PrismaClient instance to prevent multiple connections
if (!globalForPrisma.prisma) globalForPrisma.prisma = db;
