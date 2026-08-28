// ── Backup & Recovery System ──
// Supports both SQLite and PostgreSQL databases:
// - SQLite: VACUUM INTO or file copy backup
// - PostgreSQL: pg_dump custom format backup
// - Backup listing and management
// - Restore from backup
// - Automatic cleanup of old backups

import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { createLogger } from '@/lib/logger';
const log = createLogger('Backup');

const BACKUP_DIR = path.join(process.cwd(), 'backups');
const MAX_BACKUPS = 10; // Keep last 10 backups

/**
 * Sanitize a user-provided backup filename to prevent path traversal attacks.
 * Only allows alphanumeric, dash, underscore, dot, and Persian characters.
 */
function sanitizeBackupFilename(filename: string): string {
  // Reject path traversal patterns before any sanitization
  if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
    throw new Error('Path traversal detected in backup filename');
  }
  // Only allow alphanumeric, dash, underscore, dot, and Persian chars
  const sanitized = filename.replace(/[^a-zA-Z0-9\-_.آ-ی]/g, '');
  // Reject empty filenames after sanitization
  if (!sanitized || sanitized.length < 5) {
    throw new Error('Invalid backup filename');
  }
  return sanitized;
}

/**
 * Verify that a resolved path stays within the backup directory.
 */
function verifyBackupPath(resolvedPath: string): void {
  const resolvedBackupDir = path.resolve(BACKUP_DIR);
  // Use separator suffix to prevent prefix attacks (e.g. /backups-evil/)
  if (!resolvedPath.startsWith(resolvedBackupDir + path.sep) && resolvedPath !== resolvedBackupDir) {
    throw new Error('Invalid backup path: path traversal detected');
  }
}

// ── Database type detection ──
type DatabaseType = 'sqlite' | 'postgresql';

function getDatabaseType(): DatabaseType {
  const url = process.env.DATABASE_URL || '';
  if (url.startsWith('postgresql://') || url.startsWith('postgres://')) {
    return 'postgresql';
  }
  return 'sqlite';
}

function getSqliteDbPath(): string {
  return process.env.DATABASE_URL?.replace('file:', '') || path.join(process.cwd(), 'db', 'custom.db');
}

interface BackupInfo {
  filename: string;
  path: string;
  size: number;
  createdAt: Date;
  label?: string;
}

/**
 * Ensure backup directory exists
 */
function ensureBackupDir(): void {
  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
  }
}

// ── PostgreSQL Backup ──

function parsePostgresUrl(url: string): { host: string; port: string; user: string; database: string } {
  try {
    // Parse: postgresql://user:password@host:5432/database?schema=public
    const withoutProtocol = url.replace(/^postgresql?:\/\//, '');
    const [credentialsAndHost, dbAndParams] = withoutProtocol.split('/');
    const [credentials, hostPort] = credentialsAndHost.split('@');
    const [user] = credentials.split(':');
    const [host, port] = hostPort.split(':');
    const [database] = (dbAndParams || '').split('?');

    return {
      host: host || 'localhost',
      port: port || '5432',
      user: user || 'crm_user',
      database: database || 'crm_production',
    };
  } catch {
    return { host: 'localhost', port: '5432', user: 'crm_user', database: 'crm_production' };
  }
}

async function createPostgresBackup(label?: string): Promise<BackupInfo> {
  ensureBackupDir();

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const labelSuffix = label ? `-${label.replace(/[^a-zA-Z0-9آ-ی]/g, '_')}` : '';
  const filename = `crm-backup-${timestamp}${labelSuffix}.sql.gz`;
  const backupPath = path.join(BACKUP_DIR, filename);

  const url = process.env.DATABASE_URL || '';
  const { host, port, user, database } = parsePostgresUrl(url);

  try {
    // Use pg_dump with custom format for better compression and flexibility
    // Use execFileSync to avoid shell interpretation and command injection
    execFileSync('pg_dump', [
      '-h', host,
      '-p', port,
      '-U', user,
      '-d', database,
      '--format=custom',
      '--compress=6',
      '--no-owner',
      '--no-privileges',
      '-f', backupPath,
    ], {
      timeout: 120000, // 2 minutes timeout
      env: {
        ...process.env,
        PGPASSWORD: extractPasswordFromUrl(url),
      },
    });

    const stats = fs.statSync(backupPath);
    const info: BackupInfo = {
      filename,
      path: backupPath,
      size: stats.size,
      createdAt: new Date(),
      label,
    };

    log.info('PostgreSQL backup created successfully', { filename, size: stats.size });
    cleanupOldBackups();

    return info;
  } catch (error) {
    log.error('PostgreSQL backup failed:', error);

    // Fallback: try SQL-based export
    try {
      const { db } = await import('@/lib/db');
      const tables = await db.$queryRaw<Array<{ tablename: string }>>`
        SELECT tablename FROM pg_tables WHERE schemaname = 'public'
      `;

      log.info('Falling back to SQL export for tables:', tables.map(t => t.tablename));
      throw new Error('PostgreSQL backup via pg_dump failed. Use the shell script: scripts/backup-pg.sh');
    } catch (fallbackError) {
      log.error('PostgreSQL backup failed completely:', fallbackError);
      throw new Error('Failed to create PostgreSQL backup. Ensure pg_dump is available or use scripts/backup-pg.sh');
    }
  }
}

function extractPasswordFromUrl(url: string): string {
  try {
    const withoutProtocol = url.replace(/^postgresql?:\/\//, '');
    const [credentialsAndHost] = withoutProtocol.split('/');
    const [credentials] = credentialsAndHost.split('@');
    const [, password] = credentials.split(':');
    return password || '';
  } catch {
    return '';
  }
}

async function restorePostgresBackup(backupFilename: string): Promise<void> {
  const safeFilename = sanitizeBackupFilename(backupFilename);
  const backupPath = path.join(BACKUP_DIR, safeFilename);
  verifyBackupPath(path.resolve(backupPath));

  if (!fs.existsSync(backupPath)) {
    throw new Error(`Backup file not found: ${safeFilename}`);
  }

  // Create a pre-restore backup
  try {
    await createBackup('pre-restore');
    log.info('Pre-restore backup created');
  } catch {
    log.warn('Failed to create pre-restore backup, proceeding anyway');
  }

  const url = process.env.DATABASE_URL || '';
  const { host, port, user, database } = parsePostgresUrl(url);

  try {
    // Use pg_restore for custom format backups
    // Use execFileSync to avoid shell interpretation and command injection
    execFileSync('pg_restore', [
      '-h', host,
      '-p', port,
      '-U', user,
      '-d', database,
      '--no-owner',
      '--no-privileges',
      '--clean',
      '--if-exists',
      '--verbose',
      backupPath,
    ], {
      timeout: 120000,
      env: {
        ...process.env,
        PGPASSWORD: extractPasswordFromUrl(url),
      },
    });

    log.info('PostgreSQL database restored from backup', { backupFilename });
  } catch (error) {
    log.error('PostgreSQL restore failed:', error);
    throw new Error('Failed to restore PostgreSQL database. Use the shell script: scripts/backup-pg.sh');
  }
}

// ── SQLite Backup ──

async function createSqliteBackup(label?: string): Promise<BackupInfo> {
  ensureBackupDir();

  const DB_PATH = getSqliteDbPath();
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const labelSuffix = label ? `-${label.replace(/[^a-zA-Z0-9آ-ی]/g, '_')}` : '';
  const filename = `crm-backup-${timestamp}${labelSuffix}.db`;
  const backupPath = path.join(BACKUP_DIR, filename);

  try {
    // Method 1: Use SQLite VACUUM INTO (preferred - creates consistent snapshot)
    const resolvedBackupPath = path.resolve(backupPath);
    verifyBackupPath(resolvedBackupPath);
    // Assert no single quotes in path to prevent SQL injection in VACUUM INTO
    if (resolvedBackupPath.includes("'")) {
      throw new Error('Invalid backup path: contains disallowed characters');
    }
    const { db } = await import('@/lib/db');
    await db.$executeRawUnsafe(`VACUUM INTO '${resolvedBackupPath}'`);

    const stats = fs.statSync(backupPath);
    const info: BackupInfo = {
      filename,
      path: backupPath,
      size: stats.size,
      createdAt: new Date(),
      label,
    };

    log.info('SQLite backup created successfully', { filename, size: stats.size });
    cleanupOldBackups();

    return info;
  } catch (error) {
    log.error('VACUUM INTO failed, trying file copy method:', error);

    // Method 2: Fallback to file copy
    try {
      if (!fs.existsSync(DB_PATH)) {
        throw new Error(`Database file not found at ${DB_PATH}`);
      }

      // Use execFileSync to avoid shell interpretation and command injection
      execFileSync('sqlite3', [DB_PATH, `.backup '${backupPath}'`], {
        timeout: 30000,
      });

      const stats = fs.statSync(backupPath);
      const info: BackupInfo = {
        filename,
        path: backupPath,
        size: stats.size,
        createdAt: new Date(),
        label,
      };

      log.info('SQLite backup created (file copy method)', { filename, size: stats.size });
      cleanupOldBackups();

      return info;
    } catch (fallbackError) {
      log.error('SQLite backup failed completely:', fallbackError);
      throw new Error('Failed to create database backup');
    }
  }
}

async function restoreSqliteBackup(backupFilename: string): Promise<void> {
  const safeFilename = sanitizeBackupFilename(backupFilename);
  const backupPath = path.join(BACKUP_DIR, safeFilename);
  verifyBackupPath(path.resolve(backupPath));
  const DB_PATH = getSqliteDbPath();

  if (!fs.existsSync(backupPath)) {
    throw new Error(`Backup file not found: ${safeFilename}`);
  }

  // Verify the backup file is a valid SQLite database
  try {
    // Use execFileSync to avoid shell interpretation and command injection
    execFileSync('sqlite3', [backupPath, 'PRAGMA integrity_check;'], { timeout: 10000 });
  } catch {
    throw new Error('Backup file is not a valid SQLite database');
  }

  // Create a pre-restore backup
  try {
    await createBackup('pre-restore');
    log.info('Pre-restore backup created');
  } catch {
    log.warn('Failed to create pre-restore backup, proceeding anyway');
  }

  // Copy backup to database location
  try {
    const currentDbBackup = DB_PATH + '.pre-restore';
    if (fs.existsSync(DB_PATH)) {
      fs.copyFileSync(DB_PATH, currentDbBackup);
    }

    fs.copyFileSync(backupPath, DB_PATH);

    log.info('SQLite database restored from backup', { backupFilename });

    setTimeout(() => {
      try {
        if (fs.existsSync(currentDbBackup)) {
          fs.unlinkSync(currentDbBackup);
        }
      } catch {}
    }, 60000);
  } catch (error) {
    log.error('SQLite restore failed:', error);
    throw new Error('Failed to restore database from backup');
  }
}

// ── Unified API (auto-detects database type) ──

/**
 * Create a full database backup (auto-detects SQLite or PostgreSQL)
 */
export async function createBackup(label?: string): Promise<BackupInfo> {
  const dbType = getDatabaseType();
  log.info(`Creating ${dbType} backup...`);

  if (dbType === 'postgresql') {
    return createPostgresBackup(label);
  }
  return createSqliteBackup(label);
}

/**
 * List all available backups
 */
export function listBackups(): BackupInfo[] {
  ensureBackupDir();

  try {
    const files = fs.readdirSync(BACKUP_DIR)
      .filter(f => f.endsWith('.db') || f.endsWith('.sql.gz'))
      .map(filename => {
        const filePath = path.join(BACKUP_DIR, filename);
        try {
          const stats = fs.statSync(filePath);
          return {
            filename,
            path: filePath,
            size: stats.size,
            createdAt: stats.mtime,
          };
        } catch {
          return null;
        }
      })
      .filter((f): f is BackupInfo => f !== null)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    return files;
  } catch (error) {
    log.error('Failed to list backups:', error);
    return [];
  }
}

/**
 * Restore database from a backup file (auto-detects SQLite or PostgreSQL)
 * WARNING: This replaces the current database!
 */
export async function restoreFromBackup(backupFilename: string): Promise<void> {
  const safeFilename = sanitizeBackupFilename(backupFilename);
  const dbType = getDatabaseType();
  log.info(`Restoring ${dbType} backup from: ${safeFilename}`);

  if (dbType === 'postgresql') {
    return restorePostgresBackup(safeFilename);
  }
  return restoreSqliteBackup(safeFilename);
}

/**
 * Delete a backup file
 */
export function deleteBackup(backupFilename: string): boolean {
  const safeFilename = sanitizeBackupFilename(backupFilename);
  const backupPath = path.join(BACKUP_DIR, safeFilename);
  verifyBackupPath(path.resolve(backupPath));

  if (!fs.existsSync(backupPath)) {
    return false;
  }

  try {
    fs.unlinkSync(backupPath);
    log.info('Backup deleted', { backupFilename });
    return true;
  } catch (error) {
    log.error('Failed to delete backup:', error);
    return false;
  }
}

/**
 * Clean up old backups, keeping only the most recent MAX_BACKUPS
 */
function cleanupOldBackups(): void {
  const backups = listBackups();

  if (backups.length > MAX_BACKUPS) {
    const toDelete = backups.slice(MAX_BACKUPS);
    for (const backup of toDelete) {
      try {
        fs.unlinkSync(backup.path);
        log.info('Old backup cleaned up', { filename: backup.filename });
      } catch {
        // Ignore cleanup errors
      }
    }
  }
}

/**
 * Get backup statistics
 */
export function getBackupStats(): { totalBackups: number; totalSize: number; oldestBackup: Date | null; newestBackup: Date | null } {
  const backups = listBackups();

  return {
    totalBackups: backups.length,
    totalSize: backups.reduce((sum, b) => sum + b.size, 0),
    oldestBackup: backups.length > 0 ? backups[backups.length - 1].createdAt : null,
    newestBackup: backups.length > 0 ? backups[0].createdAt : null,
  };
}
