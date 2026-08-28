#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Backup Scheduler
 * Runs the backup.sh script every 24 hours.
 * Can be started as a background process.
 * Writes PID file for monitoring.
 * Logs to /home/z/my-project/backups/backup.log
 */

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

// ── Configuration ──
const PROJECT_DIR = '/home/z/my-project';
const BACKUP_DIR = path.join(PROJECT_DIR, 'backups');
const BACKUP_SCRIPT = path.join(PROJECT_DIR, 'scripts', 'backup.sh');
const LOG_FILE = path.join(BACKUP_DIR, 'backup.log');
const PID_FILE = path.join(BACKUP_DIR, 'backup-scheduler.pid');
const BACKUP_INTERVAL_MS = 24 * 60 * 60 * 1000; // 24 hours

// ── Ensure directories exist ──
if (!fs.existsSync(BACKUP_DIR)) {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

// ── Logging function ──
function log(level, message) {
  const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const logLine = `${timestamp} [${level}] [scheduler] ${message}`;
  console.log(logLine);
  try {
    fs.appendFileSync(LOG_FILE, logLine + '\n');
  } catch (err) {
    // If we can't write to log file, just console output
    console.error('Failed to write to log file:', err.message);
  }
}

// ── Write PID file ──
function writePidFile() {
  try {
    fs.writeFileSync(PID_FILE, process.pid.toString(), 'utf8');
    log('INFO', `PID file written: ${PID_FILE} (PID: ${process.pid})`);
  } catch (err) {
    log('ERROR', `Failed to write PID file: ${err.message}`);
  }
}

// ── Remove PID file on exit ──
function cleanup() {
  try {
    if (fs.existsSync(PID_FILE)) {
      fs.unlinkSync(PID_FILE);
      log('INFO', 'PID file removed on exit');
    }
  } catch (err) {
    log('ERROR', `Failed to remove PID file: ${err.message}`);
  }
}

process.on('exit', cleanup);
process.on('SIGINT', () => {
  log('INFO', 'Received SIGINT, shutting down gracefully...');
  process.exit(0);
});
process.on('SIGTERM', () => {
  log('INFO', 'Received SIGTERM, shutting down gracefully...');
  process.exit(0);
});

// ── Run backup script ──
function runBackup() {
  return new Promise((resolve, reject) => {
    log('INFO', 'Triggering backup script...');

    const child = spawn('bash', [BACKUP_SCRIPT], {
      cwd: PROJECT_DIR,
      env: { ...process.env },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    child.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    child.on('close', (code) => {
      if (code === 0) {
        log('INFO', 'Backup script completed successfully');
        if (stdout.trim()) {
          log('INFO', `Backup stdout: ${stdout.trim()}`);
        }
        resolve();
      } else {
        log('ERROR', `Backup script exited with code ${code}`);
        if (stderr.trim()) {
          log('ERROR', `Backup stderr: ${stderr.trim()}`);
        }
        reject(new Error(`Backup script exited with code ${code}`));
      }
    });

    child.on('error', (err) => {
      log('ERROR', `Failed to start backup script: ${err.message}`);
      reject(err);
    });
  });
}

// ── Main scheduler loop ──
async function main() {
  log('INFO', 'Backup scheduler started');
  log('INFO', `Backup interval: ${BACKUP_INTERVAL_MS / 1000 / 60 / 60} hours (24h)`);
  log('INFO', `Backup script: ${BACKUP_SCRIPT}`);

  // Write PID file
  writePidFile();

  // Run initial backup immediately
  try {
    await runBackup();
  } catch (err) {
    log('ERROR', `Initial backup failed: ${err.message}`);
  }

  // Schedule periodic backups
  const intervalId = setInterval(async () => {
    try {
      await runBackup();
    } catch (err) {
      log('ERROR', `Scheduled backup failed: ${err.message}`);
    }
  }, BACKUP_INTERVAL_MS);

  // Keep the process alive
  // Prevent the Node.js event loop from exiting
  setInterval(() => {
    // Heartbeat check — verify we can still write to the log
    try {
      const now = new Date().toISOString();
      fs.writeFileSync(
        path.join(BACKUP_DIR, '.scheduler-heartbeat'),
        now,
        'utf8'
      );
    } catch (err) {
      log('WARN', `Heartbeat check failed: ${err.message}`);
    }
  }, 60 * 1000); // Every minute
}

// ── Start ──
main().catch((err) => {
  log('FATAL', `Scheduler failed to start: ${err.message}`);
  process.exit(1);
});
