// ── Full ZIP Backup & Restore ──
// Exports EVERY table of the CRM into a single downloadable ZIP file:
//
//   amlak-backup-<date>.zip
//   ├── manifest.json      ← format marker, version, date, per-table counts
//   ├── keys.json          ← ENCRYPTION_KEY + SESSION_SECRET (needed because
//   │                         phone numbers are AES-256-GCM encrypted; without
//   │                         the original keys restored rows would be garbage)
//   ├── data/<Model>.json  ← one JSON file per Prisma model (ALL rows)
//   └── uploads/<file>     ← uploaded attachment files (if any exist)
//
// Restore accepts such a ZIP, writes the encryption keys back to .env, wipes
// every table and re-inserts the backup rows in FK-safe topological order.
// Self-referencing columns (RentalContract.replacementContractId) are inserted
// in a second pass so no FK error can occur even if FK enforcement is ON.

import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';
import { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { createLogger } from '@/lib/logger';
import { invalidateSettingsCache } from '@/lib/cache';

const log = createLogger('BackupZip');

const BACKUP_FORMAT = 'amlak-crm-backup';
const BACKUP_VERSION = 1;
const CHUNK_SIZE = 50; // rows per createMany — keeps SQLite var-count safely bounded

// ── Topological order (parents before children), computed from schema FKs ──
// Verified against prisma/schema.prisma — 37 models.
const MODEL_ORDER: string[] = [
  'User', 'Region', 'Neighborhood', 'Customer', 'CustomerRole', 'CustomerTag',
  'CustomerSourceRecord', 'DivarCustomerInfo', 'InternalCustomerInfo',
  'ContactLog', 'Property', 'CustomerRequirement', 'RentalContract', 'FollowUp',
  'RentalInfo', 'SaleInfo', 'PropertyStatusHistory', 'RequirementRegion',
  'RequirementNeighborhood', 'RequirementAmenity', 'PropertyMatch',
  'Notification', 'Attachment', 'AuditLog', 'SavedFilter', 'AppSetting',
  'Lead', 'LeadTag', 'LeadScoreHistory', 'Deal', 'DealStageHistory',
  'Activity', 'Task', 'AutomationRule', 'AutomationTrigger', 'AutomationAction',
  'AutomationExecutionLog',
];

// Self-referencing FK columns: insert pass 1 strips them, pass 2 restores them.
const SELF_REF_COLUMNS: Record<string, string[]> = {
  RentalContract: ['replacementContractId'],
};

function delegateName(model: string): string {
  return model.charAt(0).toLowerCase() + model.slice(1);
}

/** Per-model map of scalar/enum field name → Prisma type (from DMMF). */
const fieldTypeCache = new Map<string, Map<string, string>>();
function getFieldTypeMap(model: string): Map<string, string> {
  const cached = fieldTypeCache.get(model);
  if (cached) return cached;
  const map = new Map<string, string>();
  try {
    const dmmfModel = Prisma.dmmf.datamodel.models.find(m => m.name === model);
    for (const f of dmmfModel?.fields ?? []) {
      if (f.kind === 'scalar' || f.kind === 'enum') map.set(f.name, f.type);
    }
  } catch {
    // DMMF unavailable — fall back to heuristic-free passthrough
  }
  fieldTypeCache.set(model, map);
  return map;
}

// ── Export helpers ──

/** JSON.stringify replacer that makes every Prisma value JSON-safe. */
function jsonReplacer(_key: string, value: unknown): unknown {
  if (typeof value === 'bigint') return value.toString();
  if (value && typeof value === 'object') {
    // Prisma Decimal (decimal.js) — serializes via toString()
    const ctor = (value as { constructor?: { name?: string } }).constructor?.name;
    if (ctor === 'Decimal') return (value as { toString(): string }).toString();
    if (Buffer.isBuffer(value)) return { __bytes: Buffer.from(value).toString('base64') };
  }
  return value;
}

/** Convert one JSON row back into Prisma createMany input using DMMF types. */
function convertRow(model: string, row: Record<string, unknown>): Record<string, unknown> {
  const types = getFieldTypeMap(model);
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    if (value === null || value === undefined) { out[key] = null; continue; }
    const t = types.get(key);
    switch (t) {
      case 'DateTime':
        out[key] = value instanceof Date ? value : new Date(String(value));
        break;
      case 'BigInt':
        out[key] = typeof value === 'bigint' ? value : BigInt(String(value));
        break;
      case 'Bytes':
        out[key] = typeof value === 'string' && !value.startsWith('{')
          ? Buffer.from(value, 'base64')
          : Buffer.from((value as { __bytes?: string })?.__bytes || '', 'base64');
        break;
      default:
        // String / Int / Float / Boolean / Decimal (string accepted) / enum / Json
        out[key] = value;
    }
  }
  return out;
}

function getUploadsDir(): string {
  return path.join(process.cwd(), 'uploads');
}

// ── Export: read every table ──

export interface BackupManifest {
  format: string;
  version: number;
  createdAt: string;
  app: string;
  tableCount: number;
  totalRows: number;
  tables: Record<string, number>;
}

export async function exportAllData(): Promise<{ manifest: BackupManifest; zip: JSZip }> {
  const zip = new JSZip();
  const tables: Record<string, number> = {};
  let totalRows = 0;

  for (const model of MODEL_ORDER) {
    const delegate = (db as unknown as Record<string, { findMany: (q?: object) => Promise<unknown[]> }>)[delegateName(model)];
    const rows = await delegate.findMany({});
    tables[model] = rows.length;
    totalRows += rows.length;
    zip.file(`data/${model}.json`, JSON.stringify(rows, jsonReplacer));
  }

  const manifest: BackupManifest = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    createdAt: new Date().toISOString(),
    app: 'AMLAK CRM',
    tableCount: MODEL_ORDER.length,
    totalRows,
    tables,
  };

  // Encryption keys — required to decrypt phone numbers after a system reset
  zip.file('keys.json', JSON.stringify({
    ENCRYPTION_KEY: process.env.ENCRYPTION_KEY || null,
    SESSION_SECRET: process.env.SESSION_SECRET || null,
  }, null, 2));

  zip.file('manifest.json', JSON.stringify(manifest, null, 2));

  // Uploaded attachment files (only if the folder exists)
  const uploadsDir = getUploadsDir();
  if (fs.existsSync(uploadsDir)) {
    addDirToZip(zip, uploadsDir, 'uploads');
  }

  log.info(`Backup export complete: ${totalRows} rows across ${MODEL_ORDER.length} tables`);
  return { manifest, zip };
}

function addDirToZip(zip: JSZip, dirPath: string, zipFolder: string): void {
  let entries: fs.Dirent[];
  try { entries = fs.readdirSync(dirPath, { withFileTypes: true }); } catch { return; }
  for (const entry of entries) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      addDirToZip(zip, full, `${zipFolder}/${entry.name}`);
    } else if (entry.isFile()) {
      try { zip.file(`${zipFolder}/${entry.name}`, fs.readFileSync(full)); } catch { /* skip unreadable */ }
    }
  }
}

/** Build the complete backup ZIP as a Node Buffer. */
export async function buildBackupZip(): Promise<{ buffer: Buffer; manifest: BackupManifest }> {
  const { manifest, zip } = await exportAllData();
  const buffer = await zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
  return { buffer, manifest };
}

// ── Restore helpers ──

/**
 * Write backed-up encryption keys back into .env (preserving all other vars,
 * especially DATABASE_URL). Also updates process.env in-memory — note the
 * crypto module caches the key at module-load, so a restart is still required
 * for decryption to pick up restored keys. Returns true if any key was written.
 */
function writeEnvKeys(keys: { ENCRYPTION_KEY?: string | null; SESSION_SECRET?: string | null }): boolean {
  const valid = (v?: string | null): v is string =>
    typeof v === 'string' && /^[0-9a-fA-F]{64}$/.test(v);
  const toWrite: Record<string, string> = {};
  if (valid(keys.ENCRYPTION_KEY)) toWrite.ENCRYPTION_KEY = keys.ENCRYPTION_KEY;
  if (typeof keys.SESSION_SECRET === 'string' && keys.SESSION_SECRET.length >= 32) {
    toWrite.SESSION_SECRET = keys.SESSION_SECRET;
  }
  if (Object.keys(toWrite).length === 0) return false;

  const envPath = path.join(process.cwd(), '.env');
  try {
    let content = '';
    if (fs.existsSync(envPath)) content = fs.readFileSync(envPath, 'utf8');
    for (const [key, value] of Object.entries(toWrite)) {
      const re = new RegExp(`^${key}=.*$`, 'm');
      if (re.test(content)) content = content.replace(re, `${key}=${value}`);
      else content = `${content.replace(/\s*$/, '')}\n${key}=${value}\n`;
      process.env[key] = value;
    }
    // Atomic write
    const tmp = `${envPath}.restore-tmp`;
    fs.writeFileSync(tmp, content);
    fs.renameSync(tmp, envPath);
    log.info('Encryption keys restored to .env');
    return true;
  } catch (error) {
    log.error('Failed to write restored keys to .env:', error);
    return false;
  }
}

export interface RestoreResult {
  tables: Record<string, number>;
  totalRows: number;
  keysRestored: boolean;
  backupCreatedAt: string | null;
  fkViolations: number;
}

/**
 * Restore the entire database from a backup ZIP.
 * WARNING: replaces ALL current data.
 */
export async function restoreFromBackupZip(zipBuffer: Buffer): Promise<RestoreResult> {
  const zip = await JSZip.loadAsync(zipBuffer).catch(() => {
    throw new Error('فایل زیپ قابل خواندن نیست — فایل خراب است');
  });

  // ── Validate manifest ──
  const manifestFile = zip.file('manifest.json');
  if (!manifestFile) {
    throw new Error('فایل پشتیبان معتبر نیست (manifest.json یافت نشد)');
  }
  let manifest: BackupManifest;
  try {
    manifest = JSON.parse(await manifestFile.async('string'));
  } catch {
    throw new Error('فایل پشتیبان معتبر نیست (manifest.json خراب است)');
  }
  if (manifest.format !== BACKUP_FORMAT) {
    throw new Error('این فایل پشتیبانِ این سیستم نیست (فرمت نامعتبر)');
  }

  // ── Restore encryption keys to .env BEFORE touching data ──
  let keysRestored = false;
  const keysFile = zip.file('keys.json');
  if (keysFile) {
    try {
      const keys = JSON.parse(await keysFile.async('string'));
      keysRestored = writeEnvKeys(keys);
    } catch { /* malformed keys.json — skip */ }
  }

  // ── Read all data files ──
  const tableData = new Map<string, Record<string, unknown>[]>();
  for (const model of MODEL_ORDER) {
    const file = zip.file(`data/${model}.json`);
    if (!file) continue; // table absent from backup — stays empty
    let rows: Record<string, unknown>[];
    try {
      rows = JSON.parse(await file.async('string'));
    } catch {
      throw new Error(`داده‌های جدول ${model} در فایل پشتیبان خراب است`);
    }
    if (!Array.isArray(rows)) throw new Error(`داده‌های جدول ${model} نامعتبر است`);
    tableData.set(model, rows.map(r => convertRow(model, r)));
  }

  // ── Wipe + insert inside one transaction (atomic: all-or-nothing) ──
  await db.$executeRawUnsafe('PRAGMA foreign_keys = OFF');
  try {
    await db.$transaction(async (tx) => {
      // Wipe in reverse order
      for (const model of [...MODEL_ORDER].reverse()) {
        await (tx as unknown as Record<string, { deleteMany: (q: object) => Promise<unknown> }>)[delegateName(model)].deleteMany({});
      }
      // Insert in topological order, chunked
      for (const model of MODEL_ORDER) {
        const rows = tableData.get(model) || [];
        const delegate = (tx as unknown as Record<string, { createMany: (q: { data: unknown[] }) => Promise<unknown> }>)[delegateName(model)];
        const selfRefs = SELF_REF_COLUMNS[model] || [];

        for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
          const chunk = rows.slice(i, i + CHUNK_SIZE).map(row => {
            if (selfRefs.length === 0) return row;
            const stripped = { ...row };
            for (const col of selfRefs) delete stripped[col]; // pass 1: no self-FK
            return stripped;
          });
          await delegate.createMany({ data: chunk });
        }

        // Pass 2: restore self-referencing columns
        for (const col of selfRefs) {
          for (const row of rows) {
            const value = row[col];
            if (value === null || value === undefined) continue;
            await (tx as unknown as Record<string, { update: (q: object) => Promise<unknown> }>)[delegateName(model)].update({
              where: { id: row.id as string },
              data: { [col]: value },
            });
          }
        }
      }
    });
  } finally {
    await db.$executeRawUnsafe('PRAGMA foreign_keys = ON');
  }

  // ── Integrity verification ──
  let fkViolations = 0;
  try {
    const violations = await db.$queryRawUnsafe<{ [k: string]: unknown }[]>('PRAGMA foreign_key_check');
    fkViolations = violations.length;
  } catch { /* verification is best-effort */ }

  // ── Restore uploaded files ──
  const uploadsFolder = zip.folder('uploads');
  if (uploadsFolder) {
    const uploadsDir = getUploadsDir();
    if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
    const files = Object.keys(zip.files).filter(
      name => name.startsWith('uploads/') && !zip.files[name].dir
    );
    for (const name of files) {
      const content = await zip.files[name].async('nodebuffer');
      const target = path.join(uploadsDir, path.basename(name));
      try { fs.writeFileSync(target, content); } catch { /* best-effort */ }
    }
  }

  // ── Settings cache now stale ──
  invalidateSettingsCache();

  const tables: Record<string, number> = {};
  let totalRows = 0;
  for (const [model, rows] of tableData.entries()) {
    tables[model] = rows.length;
    totalRows += rows.length;
  }

  log.info(`Restore complete: ${totalRows} rows, keysRestored=${keysRestored}, fkViolations=${fkViolations}`);
  return {
    tables,
    totalRows,
    keysRestored,
    backupCreatedAt: manifest.createdAt || null,
    fkViolations,
  };
}
