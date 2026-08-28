#!/bin/bash
# ──────────────────────────────────────────────────────────────
# CRM v1.1 — Monitoring Setup Script
# Installs and configures Uptime Kuma for health monitoring
# Usage: sudo ./monitoring-setup.sh [--dry-run]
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
log_error() { echo -e "${RED}[ERROR]${NC} $*"; }
log_step()  { echo -e "${BLUE}[STEP]${NC} $*"; }

# ── Check root ──
if [[ $EUID -ne 0 ]]; then
    log_error "This script must be run as root (sudo)."
    exit 1
fi

# ── Create monitoring docker-compose ──
log_step "Creating Uptime Kuma monitoring stack..."

MONITORING_DIR="/opt/uptime-kuma"
MONITORING_COMPOSE="$MONITORING_DIR/docker-compose.yml"

mkdir -p "$MONITORING_DIR"

MONITORING_CONFIG="# ── Uptime Kuma — Health Monitoring ──
version: '3.9'

services:
  uptime-kuma:
    image: louislam/uptime-kuma:1
    container_name: uptime-kuma
    restart: unless-stopped
    ports:
      - '3001:3001'
    volumes:
      - uptime_kuma_data:/app/data
    deploy:
      resources:
        limits:
          memory: 256M
          cpus: '0.5'
    logging:
      driver: 'json-file'
      options:
        max-size: '10m'
        max-file: '3'

volumes:
  uptime_kuma_data:
    driver: local
"

if [[ "$DRY_RUN" == "false" ]]; then
    cat > "$MONITORING_COMPOSE" <<< "$MONITORING_CONFIG"
    log_info "Uptime Kuma docker-compose created at $MONITORING_COMPOSE"
else
    echo "  [DRY-RUN] Would create $MONITORING_COMPOSE"
fi

# ── Start Uptime Kuma ──
log_step "Starting Uptime Kuma..."
if [[ "$DRY_RUN" == "false" ]]; then
    cd "$MONITORING_DIR"
    docker compose up -d
    log_info "Uptime Kuma started on http://localhost:3001"
else
    echo "  [DRY-RUN] Would start Uptime Kuma"
fi

# ── Create monitoring configuration guide ──
log_step "Creating monitoring setup guide..."

MONITORING_GUIDE="# CRM v1.1 — Monitoring Setup Guide

## Uptime Kuma Configuration

After starting Uptime Kuma at http://localhost:3001:

### 1. Create Admin Account
- Set username and password on first visit

### 2. Add Monitors

#### HTTPS Availability
- Type: HTTP(s)
- URL: https://\${CRM_DOMAIN}
- Method: GET
- Expected Status: 200
- Interval: 60 seconds
- Keyword (optional): CRM

#### Health Endpoint
- Type: HTTP(s)
- URL: https://\${CRM_DOMAIN}/healthz
- Method: GET
- Expected Status: 200
- Keyword: \"status\":\"ok\"
- Interval: 120 seconds

#### SSL Certificate
- Type: HTTP(s) — Keyword
- URL: https://\${CRM_DOMAIN}
- Method: GET
- Interval: 3600 seconds (1 hour)
- Check certificate expiry

#### DNS Resolution
- Type: DNS
- Hostname: \${CRM_DOMAIN}
- Resolver: 8.8.8.8
- Interval: 300 seconds

### 3. Notification Setup
- Configure at least one notification channel:
  - Telegram Bot
  - Email (SMTP)
  - Discord Webhook
  - Slack Webhook

### 4. Resource Monitoring (via CRM API)
The /healthz endpoint provides:
- Database status and latency
- Environment variable checks
- Production warnings

### 5. Response Time Monitoring
- Set threshold: > 5000ms warning, > 10000ms down
- Monitor trends over time
"

if [[ "$DRY_RUN" == "false" ]]; then
    cat > "$MONITORING_DIR/SETUP_GUIDE.md" <<< "$MONITORING_GUIDE"
    log_info "Monitoring guide created at $MONITORING_DIR/SETUP_GUIDE.md"
fi

# ── Summary ──
log_step "Monitoring Setup Summary:"
echo ""
echo "─────────────────────────────────────────"
echo "  Uptime Kuma:      http://localhost:3001"
echo "  CRM Health:       https://\${CRM_DOMAIN}/healthz"
echo "  Monitor Type:     HTTP(s) + Keyword"
echo "  Check Interval:   60s (HTTPS), 120s (Health)"
echo "  Notification:     Configure in Uptime Kuma UI"
echo "─────────────────────────────────────────"
echo ""
log_info "Monitoring setup complete. Configure monitors via Uptime Kuma UI."
