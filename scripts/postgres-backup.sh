#!/bin/bash
# ──────────────────────────────────────────────────────────────
# CRM v1.1 — Automated PostgreSQL Backup Script
# Features:
#   - Daily backup with custom pg_dump format
#   - Retention: 7 daily, 4 weekly
#   - Automatic old backup cleanup
#   - Cron-friendly output
# Usage:
#   ./postgres-backup.sh backup [label]
#   ./postgres-backup.sh list
#   ./postgres-backup.sh cleanup
#   ./postgres-backup.sh status
# ──────────────────────────────────────────────────────────────
set -euo pipefail

# ── Configuration ──
BACKUP_DIR="${BACKUP_DIR:-/backups}"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
DATE_ONLY=$(date +%Y%m%d)
DAY_OF_WEEK=$(date +%u)  # 1=Monday, 7=Sunday

# ── Retention Policy ──
DAILY_RETENTION=7    # Keep 7 daily backups
WEEKLY_RETENTION=4   # Keep 4 weekly backups

# ── PostgreSQL Connection ──
PGHOST="${PGHOST:-postgres}"
PGPORT="${PGPORT:-5432}"
PGDATABASE="${PGDATABASE:-crm_production}"
PGUSER="${PGUSER:-crm_user}"
PGPASSWORD="${PGPASSWORD:-}"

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
    mkdir -p "$BACKUP_DIR/daily"
    mkdir -p "$BACKUP_DIR/weekly"
}

# ── Create a backup ──
create_backup() {
    local label="${1:-daily}"
    ensure_backup_dir

    local filename="crm-backup-${TIMESTAMP}.dump"
    local subdir="daily"

    # Weekly backup on Sundays
    if [[ "$DAY_OF_WEEK" == "7" ]]; then
        subdir="weekly"
        label="weekly"
    fi

    local filepath="${BACKUP_DIR}/${subdir}/${filename}"

    log_info "Creating PostgreSQL backup..."
    log_info "  Database: ${PGDATABASE}"
    log_info "  Host: ${PGHOST}:${PGPORT}"
    log_info "  Type: ${subdir}"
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
        log_info "Backup created: ${filename} (${size}) [${subdir}]"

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
    ensure_backup_dir

    echo "=== Daily Backups ==="
    local daily_count=0
    local daily_size=0

    if [[ -d "$BACKUP_DIR/daily" ]] && [[ -n "$(ls -A "$BACKUP_DIR/daily" 2>/dev/null)" ]]; then
        for file in "$BACKUP_DIR/daily"/*.dump; do
            if [[ -f "$file" ]]; then
                local size
                size=$(du -h "$file" | cut -f1)
                local mtime
                mtime=$(stat -c %y "$file" 2>/dev/null | cut -d. -f1 || echo "unknown")
                echo "  $(basename "$file")  ${size}  ${mtime}"
                daily_count=$((daily_count + 1))
                daily_size=$((daily_size + $(stat -c %s "$file" 2>/dev/null || echo 0)))
            fi
        done
    fi

    if [[ $daily_count -eq 0 ]]; then
        echo "  (no daily backups)"
    else
        echo "  Total: ${daily_count} backups, $(numfmt --to=iec $daily_size)"
    fi

    echo ""
    echo "=== Weekly Backups ==="
    local weekly_count=0
    local weekly_size=0

    if [[ -d "$BACKUP_DIR/weekly" ]] && [[ -n "$(ls -A "$BACKUP_DIR/weekly" 2>/dev/null)" ]]; then
        for file in "$BACKUP_DIR/weekly"/*.dump; do
            if [[ -f "$file" ]]; then
                local size
                size=$(du -h "$file" | cut -f1)
                local mtime
                mtime=$(stat -c %y "$file" 2>/dev/null | cut -d. -f1 || echo "unknown")
                echo "  $(basename "$file")  ${size}  ${mtime}"
                weekly_count=$((weekly_count + 1))
                weekly_size=$((weekly_size + $(stat -c %s "$file" 2>/dev/null || echo 0)))
            fi
        done
    fi

    if [[ $weekly_count -eq 0 ]]; then
        echo "  (no weekly backups)"
    else
        echo "  Total: ${weekly_count} backups, $(numfmt --to=iec $weekly_size)"
    fi
}

# ── Cleanup old backups (retention policy) ──
cleanup_old_backups() {
    ensure_backup_dir

    # ── Cleanup daily backups ──
    local daily_count
    daily_count=$(find "$BACKUP_DIR/daily" -name "crm-backup-*.dump" -type f 2>/dev/null | wc -l)

    if [[ "$daily_count" -gt "$DAILY_RETENTION" ]]; then
        local to_delete=$((daily_count - DAILY_RETENTION))
        log_info "Cleaning up ${to_delete} old daily backup(s)..."
        find "$BACKUP_DIR/daily" -name "crm-backup-*.dump" -type f -printf '%T+ %p\n' 2>/dev/null | \
            sort | head -n "$to_delete" | awk '{print $2}' | while read -r file; do
            rm -f "$file"
            log_info "Deleted old daily backup: $(basename "$file")"
        done
    fi

    # ── Cleanup weekly backups ──
    local weekly_count
    weekly_count=$(find "$BACKUP_DIR/weekly" -name "crm-backup-*.dump" -type f 2>/dev/null | wc -l)

    if [[ "$weekly_count" -gt "$WEEKLY_RETENTION" ]]; then
        local to_delete=$((weekly_count - WEEKLY_RETENTION))
        log_info "Cleaning up ${to_delete} old weekly backup(s)..."
        find "$BACKUP_DIR/weekly" -name "crm-backup-*.dump" -type f -printf '%T+ %p\n' 2>/dev/null | \
            sort | head -n "$to_delete" | awk '{print $2}' | while read -r file; do
            rm -f "$file"
            log_info "Deleted old weekly backup: $(basename "$file")"
        done
    fi
}

# ── Backup status ──
show_status() {
    ensure_backup_dir

    echo "=== CRM v1.1 Backup Status ==="
    echo ""

    local daily_count=0
    local weekly_count=0

    daily_count=$(find "$BACKUP_DIR/daily" -name "crm-backup-*.dump" -type f 2>/dev/null | wc -l)
    weekly_count=$(find "$BACKUP_DIR/weekly" -name "crm-backup-*.dump" -type f 2>/dev/null | wc -l)

    echo "  Daily backups:  ${daily_count} / ${DAILY_RETENTION} (retention)"
    echo "  Weekly backups: ${weekly_count} / ${WEEKLY_RETENTION} (retention)"

    # Disk usage
    local total_size=0
    if [[ -d "$BACKUP_DIR" ]]; then
        total_size=$(du -sb "$BACKUP_DIR" 2>/dev/null | cut -f1 || echo 0)
        echo "  Total disk usage: $(numfmt --to=iec $total_size)"
    fi

    # Latest backup
    local latest_daily
    latest_daily=$(find "$BACKUP_DIR/daily" -name "crm-backup-*.dump" -type f -printf '%T+ %p\n' 2>/dev/null | sort -r | head -1 | awk '{print $1}')
    local latest_weekly
    latest_weekly=$(find "$BACKUP_DIR/weekly" -name "crm-backup-*.dump" -type f -printf '%T+ %p\n' 2>/dev/null | sort -r | head -1 | awk '{print $1}')

    echo "  Latest daily:  ${latest_daily:-none}"
    echo "  Latest weekly: ${latest_weekly:-none}"
    echo ""

    # Database size
    if command -v psql &> /dev/null; then
        local db_size
        db_size=$(psql -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d "$PGDATABASE" -t -c \
            "SELECT pg_size_pretty(pg_database_size('${PGDATABASE}'));" 2>/dev/null | xargs || echo "unknown")
        echo "  Database size: ${db_size}"
    fi
}

# ── Main ──
case "${1:-}" in
    backup)
        create_backup "${2:-daily}"
        ;;
    list)
        list_backups
        ;;
    cleanup)
        cleanup_old_backups
        ;;
    status)
        show_status
        ;;
    *)
        echo "CRM v1.1 — Automated PostgreSQL Backup"
        echo ""
        echo "Usage:"
        echo "  $0 backup [label]     - Create a backup (auto daily/weekly)"
        echo "  $0 list               - List all backups"
        echo "  $0 cleanup            - Cleanup old backups (retention policy)"
        echo "  $0 status             - Show backup status"
        echo ""
        echo "Retention Policy:"
        echo "  Daily:  ${DAILY_RETENTION} backups"
        echo "  Weekly: ${WEEKLY_RETENTION} backups (Sundays)"
        echo ""
        echo "Cron setup (daily at 2:00 AM):"
        echo "  0 2 * * * /app/scripts/postgres-backup.sh backup >> /var/log/crm-backup.log 2>&1"
        exit 1
        ;;
esac
