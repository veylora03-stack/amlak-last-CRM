#!/bin/bash
# ── Automatic Backup Script for SQLite Database ──
# Creates a timestamped, compressed backup of the CRM database.
# Keeps only the last 7 daily backups (auto-cleanup).

set -euo pipefail

# ── Configuration ──
PROJECT_DIR="/home/z/my-project"
DB_PATH="${PROJECT_DIR}/db/custom.db"
BACKUP_DIR="${PROJECT_DIR}/backups"
LOG_FILE="${BACKUP_DIR}/backup.log"
MAX_BACKUPS=7

# ── Ensure backup directory exists ──
mkdir -p "${BACKUP_DIR}"

# ── Timestamp for the backup filename ──
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
DATE_ONLY=$(date +"%Y%m%d")
BACKUP_FILE="${BACKUP_DIR}/crm_backup_${TIMESTAMP}.db.gz"

# ── Logging function ──
log() {
  local level="$1"
  local message="$2"
  local log_line="$(date '+%Y-%m-%d %H:%M:%S') [${level}] ${message}"
  echo "${log_line}" >> "${LOG_FILE}"
  # Also echo to stdout for manual runs
  echo "${log_line}"
}

# ── Check database file exists ──
if [ ! -f "${DB_PATH}" ]; then
  log "ERROR" "Database file not found: ${DB_PATH}"
  exit 1
fi

# ── Create backup ──
log "INFO" "Starting backup of ${DB_PATH}"

# Use sqlite3 to create a consistent snapshot (VACUUM INTO or .backup)
# This ensures the database is in a consistent state during backup
TEMP_BACKUP="${BACKUP_DIR}/crm_backup_${TIMESTAMP}.db"

if command -v sqlite3 &>/dev/null; then
  # Use sqlite3 .backup for a consistent hot backup
  sqlite3 "${DB_PATH}" ".backup '${TEMP_BACKUP}'" 2>/dev/null || {
    # Fallback: copy the file directly if .backup fails
    log "WARN" "sqlite3 .backup failed, falling back to file copy"
    cp "${DB_PATH}" "${TEMP_BACKUP}"
  }
else
  # No sqlite3 available, copy directly
  log "WARN" "sqlite3 not available, using direct file copy"
  cp "${DB_PATH}" "${TEMP_BACKUP}"
fi

# Compress the backup with gzip
gzip "${TEMP_BACKUP}"

# Verify the backup was created
if [ -f "${BACKUP_FILE}" ]; then
  BACKUP_SIZE=$(du -h "${BACKUP_FILE}" | cut -f1)
  log "INFO" "Backup created successfully: ${BACKUP_FILE} (${BACKUP_SIZE})"
else
  log "ERROR" "Backup file not found after compression: ${BACKUP_FILE}"
  exit 1
fi

# ── Auto-cleanup: keep only the last MAX_BACKUPS daily backups ──
# List backup files sorted by date (oldest first), remove excess
BACKUP_COUNT=$(ls -1 "${BACKUP_DIR}"/crm_backup_*.db.gz 2>/dev/null | wc -l)

if [ "${BACKUP_COUNT}" -gt "${MAX_BACKUPS}" ]; then
  DELETE_COUNT=$((BACKUP_COUNT - MAX_BACKUPS))
  log "INFO" "Cleaning up ${DELETE_COUNT} old backup(s) (keeping last ${MAX_BACKUPS})"
  
  ls -1t "${BACKUP_DIR}"/crm_backup_*.db.gz | tail -n "${DELETE_COUNT}" | while read -r old_backup; do
    log "INFO" "Removing old backup: ${old_backup}"
    rm -f "${old_backup}"
  done
fi

# ── Summary ──
FINAL_COUNT=$(ls -1 "${BACKUP_DIR}"/crm_backup_*.db.gz 2>/dev/null | wc -l)
log "INFO" "Backup complete. Total backups: ${FINAL_COUNT}"

exit 0
