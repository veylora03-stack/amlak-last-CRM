#!/bin/bash
# ──────────────────────────────────────────────────────────────
# CRM v1.1 — Resource Monitoring Script
# Monitors CPU, RAM, Disk, and Database size
# Alerts when thresholds are exceeded
# Usage: ./resource-monitor.sh [--alert]
# Cron: */5 * * * * /app/scripts/resource-monitor.sh --alert >> /var/log/crm-monitor.log 2>&1
# ──────────────────────────────────────────────────────────────
set -euo pipefail

# ── Thresholds ──
CPU_THRESHOLD=${CPU_THRESHOLD:-80}      # Percent
RAM_THRESHOLD=${RAM_THRESHOLD:-85}      # Percent
DISK_THRESHOLD=${DISK_THRESHOLD:-85}    # Percent
DB_SIZE_THRESHOLD_MB=${DB_SIZE_THRESHOLD_MB:-1024}  # MB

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

ALERT_MODE=false
if [[ "${1:-}" == "--alert" ]]; then
    ALERT_MODE=true
fi

# ── Helper functions ──
get_cpu_usage() {
    # Get CPU usage percentage (1-minute average / number of cores * 100)
    local cores
    cores=$(nproc 2>/dev/null || echo 1)
    local load
    load=$(cut -d' ' -f1 /proc/loadavg 2>/dev/null || echo 0)
    echo "$(echo "$load $cores" | awk '{printf "%.1f", $1 / $2 * 100}')"
}

get_ram_usage() {
    # Get RAM usage percentage
    local total used
    if [[ -f /proc/meminfo ]]; then
        total=$(grep MemTotal /proc/meminfo | awk '{print $2}')
        used=$(grep MemAvailable /proc/meminfo | awk '{print $2}')
        echo "$(echo "$total $used" | awk '{printf "%.1f", ($1 - $2) / $1 * 100}')"
    else
        echo "0"
    fi
}

get_disk_usage() {
    # Get disk usage percentage for /
    df -h / 2>/dev/null | tail -1 | awk '{print $5}' | tr -d '%'
}

get_db_size_mb() {
    if command -v psql &> /dev/null; then
        psql -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d "$PGDATABASE" -t -c \
            "SELECT pg_database_size('${PGDATABASE}') / 1024 / 1024;" 2>/dev/null | xargs || echo "0"
    else
        echo "0"
    fi
}

# ── Collect metrics ──
TIMESTAMP=$(date -Iseconds)
CPU_USAGE=$(get_cpu_usage)
RAM_USAGE=$(get_ram_usage)
DISK_USAGE=$(get_disk_usage)
DB_SIZE=$(get_db_size_mb)

# ── Output ──
echo "=== CRM v1.1 Resource Monitor — ${TIMESTAMP} ==="
echo ""
echo "  CPU Usage:  ${CPU_USAGE}%"
echo "  RAM Usage:  ${RAM_USAGE}%"
echo "  Disk Usage: ${DISK_USAGE}%"
echo "  DB Size:    ${DB_SIZE} MB"
echo ""

# ── Check thresholds ──
ALERTS=""

# CPU check
if (( $(echo "$CPU_USAGE > $CPU_THRESHOLD" | bc -l 2>/dev/null || echo 0) )); then
    echo -e "  ${RED}[ALERT]${NC} CPU usage ${CPU_USAGE}% exceeds threshold ${CPU_THRESHOLD}%"
    ALERTS="${ALERTS}CPU:${CPU_USAGE}%;"
fi

# RAM check
if (( $(echo "$RAM_USAGE > $RAM_THRESHOLD" | bc -l 2>/dev/null || echo 0) )); then
    echo -e "  ${RED}[ALERT]${NC} RAM usage ${RAM_USAGE}% exceeds threshold ${RAM_THRESHOLD}%"
    ALERTS="${ALERTS}RAM:${RAM_USAGE}%;"
fi

# Disk check
if (( $(echo "$DISK_USAGE > $DISK_THRESHOLD" | bc -l 2>/dev/null || echo 0) )); then
    echo -e "  ${RED}[ALERT]${NC} Disk usage ${DISK_USAGE}% exceeds threshold ${DISK_THRESHOLD}%"
    ALERTS="${ALERTS}DISK:${DISK_USAGE}%;"
fi

# DB size check
if (( DB_SIZE > DB_SIZE_THRESHOLD_MB )); then
    echo -e "  ${YELLOW}[WARN]${NC} Database size ${DB_SIZE} MB exceeds threshold ${DB_SIZE_THRESHOLD_MB} MB"
    ALERTS="${ALERTS}DB:${DB_SIZE}MB;"
fi

# ── Docker container status ──
echo ""
echo "  Docker Containers:"
if command -v docker &> /dev/null; then
    docker ps --format "    {{.Names}}: {{.Status}}" 2>/dev/null || echo "    (Docker not running)"
else
    echo "    (Docker not available)"
fi

# ── Alert mode ──
if [[ "$ALERT_MODE" == "true" && -n "$ALERTS" ]]; then
    echo ""
    echo "  ALERTS: ${ALERTS}"
    # In production, you could send this to:
    # - A webhook URL
    # - Telegram bot
    # - Email via SMTP
    # - Uptime Kuma push URL
    # Example: curl -s "https://uptime-kuma.example.com/api/push/XXXX" -d "status=down&msg=${ALERTS}"
fi

echo ""
echo "  Thresholds: CPU>${CPU_THRESHOLD}% | RAM>${RAM_THRESHOLD}% | Disk>${DISK_THRESHOLD}% | DB>${DB_SIZE_THRESHOLD_MB}MB"
