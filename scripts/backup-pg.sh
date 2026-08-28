#!/bin/bash
# ──────────────────────────────────────────────────────────────
# CRM v1.1 — PostgreSQL Backup & Restore Script
# Usage:
#   ./backup-pg.sh backup [label]     - Create a backup
#   ./backup-pg.sh list               - List all backups
#   ./backup-pg.sh restore <file>     - Restore from a backup
#   ./backup-pg.sh delete <file>      - Delete a backup
# ──────────────────────────────────────────────────────────────
set -euo pipefail

# ── Configuration ──
BACKUP_DIR="${BACKUP_DIR:-/backups}"
MAX_BACKUPS="${MAX_BACKUPS:-10}"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)

# ── PostgreSQL Connection ──
PGHOST="${PGHOST:-postgres}"
PGPORT="${PGPORT:-5432}"
PGDATABASE="${PGDATABASE:-crm_production}"
PGUSER="${PGUSER:-crm_user}"
PGPASSWORD="${PGPASSWORD:-}"

# Export password for pg_dump
export PGPASSWORD

# ── Colors ──
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

log_info()  { echo -e "${GREEN}[INFO]${NC} $*"; }
log_warn()  { echo -e "${YELLOW}[WARN]${NC} $*"; }
log_error() { echo -e "${RED}[ERROR]${NC} $*"; }

# ── Ensure backup directory exists ──
ensure_backup_dir() {
    mkdir -p "$BACKUP_DIR"
}

# ── Create a backup ──
create_backup() {
    local label="${1:-}"
    local label_suffix=""
    if [ -n "$label" ]; then
        label_suffix="-$(echo "$label" | sed 's/[^a-zA-Z0-9_-]/_/g')"
    fi
    
    local filename="crm-backup-${TIMESTAMP}${label_suffix}.sql.gz"
    local filepath="${BACKUP_DIR}/${filename}"
    
    log_info "Creating PostgreSQL backup..."
    log_info "  Database: ${PGDATABASE}"
    log_info "  Host: ${PGHOST}:${PGPORT}"
    log_info "  Output: ${filepath}"
    
    # Use pg_dump with custom format for better compression and flexibility
    if pg_dump \
        -h "$PGHOST" \
        -p "$PGPORT" \
        -U "$PGUSER" \
        -d "$PGDATABASE" \
        --format=custom \
        --compress=6 \
        --verbose \
        --no-owner \
        --no-privileges \
        -f "$filepath" 2>&1; then
        
        local size
        size=$(du -h "$filepath" | cut -f1)
        log_info "Backup created successfully: ${filename} (${size})"
        
        # Cleanup old backups
        cleanup_old_backups
        
        return 0
    else
        log_error "Backup failed!"
        rm -f "$filepath"
        return 1
    fi
}

# ── List all backups ──
list_backups() {
    log_info "Available backups in ${BACKUP_DIR}:"
    
    if [ ! -d "$BACKUP_DIR" ] || [ -z "$(ls -A "$BACKUP_DIR" 2>/dev/null)" ]; then
        log_warn "No backups found."
        return 0
    fi
    
    local total_size=0
    local count=0
    
    for file in "$BACKUP_DIR"/*.sql.gz "$BACKUP_DIR"/*.sql; do
        if [ -f "$file" ]; then
            local size
            size=$(du -h "$file" | cut -f1)
            local mtime
            mtime=$(stat -c %y "$file" 2>/dev/null | cut -d. -f1 || stat -f "%Sm" "$file" 2>/dev/null || echo "unknown")
            echo "  $(basename "$file")  ${size}  ${mtime}"
            count=$((count + 1))
        fi
    done
    
    echo ""
    log_info "Total backups: ${count}"
}

# ── Restore from a backup ──
restore_backup() {
    local filename="$1"
    local filepath="${BACKUP_DIR}/${filename}"
    
    if [ ! -f "$filepath" ]; then
        log_error "Backup file not found: ${filename}"
        return 1
    fi
    
    # Create a pre-restore backup
    log_warn "Creating pre-restore backup before restoring..."
    create_backup "pre-restore"
    
    log_warn "WARNING: This will replace the current database!"
    log_warn "Restoring from: ${filename}"
    
    # Drop existing connections and recreate the database
    psql -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d postgres -c \
        "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${PGDATABASE}' AND pid <> pg_backend_pid();" 2>/dev/null || true
    
    psql -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d postgres -c \
        "DROP DATABASE IF EXISTS ${PGDATABASE};" 2>/dev/null || true
    
    psql -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d postgres -c \
        "CREATE DATABASE ${PGDATABASE};" 2>/dev/null || true
    
    # Restore using pg_restore
    if pg_restore \
        -h "$PGHOST" \
        -p "$PGPORT" \
        -U "$PGUSER" \
        -d "$PGDATABASE" \
        --no-owner \
        --no-privileges \
        --clean \
        --if-exists \
        --verbose \
        "$filepath" 2>&1; then
        
        log_info "Database restored successfully from: ${filename}"
        return 0
    else
        log_error "Restore failed!"
        return 1
    fi
}

# ── Delete a backup ──
delete_backup() {
    local filename="$1"
    local filepath="${BACKUP_DIR}/${filename}"
    
    if [ ! -f "$filepath" ]; then
        log_error "Backup file not found: ${filename}"
        return 1
    fi
    
    rm -f "$filepath"
    log_info "Backup deleted: ${filename}"
    return 0
}

# ── Cleanup old backups ──
cleanup_old_backups() {
    local count
    count=$(find "$BACKUP_DIR" -name "crm-backup-*.sql.gz" -type f 2>/dev/null | wc -l)
    
    if [ "$count" -gt "$MAX_BACKUPS" ]; then
        local to_delete=$((count - MAX_BACKUPS))
        log_info "Cleaning up ${to_delete} old backup(s)..."
        find "$BACKUP_DIR" -name "crm-backup-*.sql.gz" -type f -printf '%T+ %p\n' 2>/dev/null | \
            sort | head -n "$to_delete" | awk '{print $2}' | while read -r file; do
            rm -f "$file"
            log_info "Deleted old backup: $(basename "$file")"
        done
    fi
}

# ── Main ──
case "${1:-}" in
    backup)
        create_backup "${2:-}"
        ;;
    list)
        list_backups
        ;;
    restore)
        if [ -z "${2:-}" ]; then
            log_error "Usage: $0 restore <filename>"
            exit 1
        fi
        restore_backup "$2"
        ;;
    delete)
        if [ -z "${2:-}" ]; then
            log_error "Usage: $0 delete <filename>"
            exit 1
        fi
        delete_backup "$2"
        ;;
    *)
        echo "CRM v1.1 — PostgreSQL Backup & Restore"
        echo ""
        echo "Usage:"
        echo "  $0 backup [label]     - Create a backup"
        echo "  $0 list               - List all backups"
        echo "  $0 restore <file>     - Restore from a backup"
        echo "  $0 delete <file>      - Delete a backup"
        exit 1
        ;;
esac
