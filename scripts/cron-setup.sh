#!/bin/bash
# ──────────────────────────────────────────────────────────────
# CRM v1.1 — Cron Jobs Setup Script
# Sets up automated backup, monitoring, and cleanup cron jobs
# Usage: sudo ./cron-setup.sh [--dry-run]
# ──────────────────────────────────────────────────────────────
set -euo pipefail

DRY_RUN=false
if [[ "${1:-}" == "--dry-run" ]]; then
    DRY_RUN=true
    echo "=== DRY RUN MODE — no changes will be made ==="
fi

# ── Colors ──
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m'

log_info()  { echo -e "${GREEN}[INFO]${NC} $*"; }
log_step()  { echo -e "${BLUE}[STEP]${NC} $*"; }

# ── Project directory (auto-detect) ──
PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"

# ── Cron entries ──
CRON_FILE="/etc/cron.d/crm-v1-1"

CRON_ENTRIES="# ── CRM v1.1 — Automated Cron Jobs ──
# Daily database backup at 2:00 AM
0 2 * * * root docker exec crm-app /app/scripts/postgres-backup.sh backup >> /var/log/crm-backup.log 2>&1

# Resource monitoring every 5 minutes
*/5 * * * * root docker exec crm-app /app/scripts/resource-monitor.sh --alert >> /var/log/crm-monitor.log 2>&1

# Weekly backup upload to external storage (Sundays at 3:00 AM)
0 3 * * 0 root docker exec crm-app /app/scripts/backup-upload.sh upload >> /var/log/crm-backup-upload.log 2>&1

# Docker system cleanup (remove unused images/containers) weekly
0 4 * * 0 root docker system prune -af --volumes=false >> /var/log/docker-cleanup.log 2>&1

# Log rotation check (already handled by logrotate, but verify)
0 0 * * * root logrotate -f /etc/logrotate.d/caddy >> /var/log/logrotate.log 2>&1
"

log_step "Setting up CRM v1.1 cron jobs..."

if [[ "$DRY_RUN" == "false" ]]; then
    cat > "$CRON_FILE" <<< "$CRON_ENTRIES"
    chmod 644 "$CRON_FILE"
    log_info "Cron jobs created at $CRON_FILE"
else
    echo "  [DRY-RUN] Would create $CRON_FILE"
fi

# ── Create log files ──
log_step "Creating log files..."
if [[ "$DRY_RUN" == "false" ]]; then
    touch /var/log/crm-backup.log
    touch /var/log/crm-monitor.log
    touch /var/log/crm-backup-upload.log
    touch /var/log/docker-cleanup.log
    touch /var/log/logrotate.log
    log_info "Log files created."
fi

# ── Summary ──
log_step "Cron Jobs Summary:"
echo ""
echo "─────────────────────────────────────────"
echo "  2:00 AM daily   — PostgreSQL backup"
echo "  */5 min         — Resource monitoring"
echo "  3:00 AM Sunday  — External backup upload"
echo "  4:00 AM Sunday  — Docker cleanup"
echo "  12:00 AM daily  — Log rotation check"
echo "─────────────────────────────────────────"
echo ""
log_info "Cron setup complete."
