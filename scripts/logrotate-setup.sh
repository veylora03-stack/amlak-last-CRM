#!/bin/bash
# ──────────────────────────────────────────────────────────────
# CRM v1.1 — Log Rotation Setup Script
# Configures log rotation for Docker, Caddy, and Application logs
# Usage: sudo ./logrotate-setup.sh [--dry-run]
# ──────────────────────────────────────────────────────────────
set -euo pipefail

DRY_RUN=false
if [[ "${1:-}" == "--dry-run" ]]; then
    DRY_RUN=true
    echo "=== DRY RUN MODE — no changes will be made ==="
fi

# ── Colors ──
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

log_info()  { echo -e "${GREEN}[INFO]${NC} $*"; }
log_warn()  { echo -e "${YELLOW}[WARN]${NC} $*"; }
log_step()  { echo -e "${BLUE}[STEP]${NC} $*"; }

# ── Check root ──
if [[ $EUID -ne 0 ]]; then
    log_error "This script must be run as root (sudo)."
    exit 1
fi

# ── 1. Docker log rotation (via daemon.json) ──
log_step "1. Configuring Docker log rotation..."

DAEMON_JSON="/etc/docker/daemon.json"
DAEMON_BACKUP="/etc/docker/daemon.json.backup.$(date +%Y%m%d_%H%M%S)"

if [[ -f "$DAEMON_JSON" ]]; then
    if [[ "$DRY_RUN" == "false" ]]; then
        cp "$DAEMON_JSON" "$DAEMON_BACKUP"
        log_info "Docker daemon.json backed up."
    fi
fi

DAEMON_CONFIG='{
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "50m",
    "max-file": "5"
  }
}'

if [[ "$DRY_RUN" == "false" ]]; then
    if [[ -f "$DAEMON_JSON" ]]; then
        # Merge with existing config using python3
        python3 -c "
import json, sys
with open('$DAEMON_JSON') as f:
    existing = json.load(f)
new = json.loads('''$DAEMON_CONFIG''')
existing.update(new)
with open('$DAEMON_JSON', 'w') as f:
    json.dump(existing, f, indent=2)
" 2>/dev/null || cat > "$DAEMON_JSON" <<< "$DAEMON_CONFIG"
    else
        mkdir -p /etc/docker
        cat > "$DAEMON_JSON" <<< "$DAEMON_CONFIG"
    fi
    log_info "Docker daemon.json configured with log rotation."
    log_info "  max-size: 50m, max-file: 5"
else
    echo "  [DRY-RUN] Would configure Docker daemon.json"
fi

# ── 2. Caddy log rotation ──
log_step "2. Configuring Caddy log rotation..."

CADDY_LOGROTATE="/etc/logrotate.d/caddy"
CADDY_LOGROTATE_CONFIG='/var/log/caddy/*.log {
    daily
    missingok
    rotate 14
    compress
    delaycompress
    notifempty
    create 0644 root root
    sharedscripts
    postrotate
        docker kill --signal=USR1 crm-caddy 2>/dev/null || true
    endscripts
}'

if [[ "$DRY_RUN" == "false" ]]; then
    mkdir -p /var/log/caddy
    cat > "$CADDY_LOGROTATE" <<< "$CADDY_LOGROTATE_CONFIG"
    log_info "Caddy logrotate configured at $CADDY_LOGROTATE"
else
    echo "  [DRY-RUN] Would create $CADDY_LOGROTATE"
fi

# ── 3. Application log rotation ──
log_step "3. Configuring application log rotation..."

APP_LOGROTATE="/etc/logrotate.d/crm-app"
APP_LOGROTATE_CONFIG='/var/log/crm-app/*.log {
    daily
    missingok
    rotate 7
    compress
    delaycompress
    notifempty
    create 0644 root root
}'

if [[ "$DRY_RUN" == "false" ]]; then
    mkdir -p /var/log/crm-app
    cat > "$APP_LOGROTATE" <<< "$APP_LOGROTATE_CONFIG"
    log_info "Application logrotate configured at $APP_LOGROTATE"
else
    echo "  [DRY-RUN] Would create $APP_LOGROTATE"
fi

# ── 4. Restart Docker daemon ──
log_step "4. Restarting Docker daemon to apply log rotation..."
if [[ "$DRY_RUN" == "false" ]]; then
    read -p "Restart Docker daemon now? (y/N): " -n 1 -r
    echo ""
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        systemctl restart docker
        log_info "Docker daemon restarted."
    else
        log_warn "Docker daemon not restarted. Apply manually: systemctl restart docker"
    fi
fi

# ── Summary ──
log_step "Log Rotation Summary:"
echo ""
echo "─────────────────────────────────────────"
echo "  Docker containers:"
echo "    max-size: 50m"
echo "    max-file: 5"
echo "    (via daemon.json + docker-compose.yml)"
echo ""
echo "  Caddy logs:"
echo "    /var/log/caddy/*.log"
echo "    Rotate: daily, keep 14 days"
echo "    Compress: yes (delayed)"
echo ""
echo "  Application logs:"
echo "    /var/log/crm-app/*.log"
echo "    Rotate: daily, keep 7 days"
echo "    Compress: yes (delayed)"
echo "─────────────────────────────────────────"
echo ""
log_info "Log rotation setup complete."
