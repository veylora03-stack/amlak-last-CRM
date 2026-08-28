#!/bin/bash
# ──────────────────────────────────────────────────────────────
# CRM v1.1 — Fail2Ban Setup Script
# Protects against brute force attacks on SSH and CRM endpoints
# Usage: sudo ./fail2ban-setup.sh [--dry-run]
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

# ── Install Fail2Ban ──
log_step "Installing Fail2Ban..."
if ! command -v fail2ban-client &> /dev/null; then
    if [[ "$DRY_RUN" == "false" ]]; then
        apt-get update -qq && apt-get install -y -qq fail2ban
        log_info "Fail2Ban installed."
    else
        echo "  [DRY-RUN] Would install Fail2Ban"
    fi
else
    log_info "Fail2Ban already installed."
fi

# ── Create local configuration ──
log_step "Creating Fail2Ban local configuration..."

FAIL2BAN_LOCAL="/etc/fail2ban/jail.local"
FAIL2BAN_BACKUP="/etc/fail2ban/jail.local.backup.$(date +%Y%m%d_%H%M%S)"

if [[ -f "$FAIL2BAN_LOCAL" ]]; then
    if [[ "$DRY_RUN" == "false" ]]; then
        cp "$FAIL2BAN_LOCAL" "$FAIL2BAN_BACKUP"
        log_info "Existing jail.local backed up."
    fi
fi

FAIL2BAN_CONFIG="[DEFAULT]
# ── Default settings for all jails ──
# Ban duration: 1 hour (3600 seconds)
bantime = 3600

# Time window for counting failures: 10 minutes
findtime = 600

# Number of failures before ban
maxretry = 5

# Action: ban + log to /var/log/fail2ban.log
banaction = iptables-multiport
action = %(action_mwl)s

# ── Email notifications (optional) ──
# destemail = admin@yourdomain.com
# sender = fail2ban@yourdomain.com
# action = %(action_mwl)s

# ── Whitelisted IPs ──
# Add your own IP to avoid being locked out
ignoreip = 127.0.0.1/8 ::1

# ── SSH Jail ──
[sshd]
enabled = true
port = ssh
filter = sshd
logpath = /var/log/auth.log
maxretry = 3
bantime = 7200
findtime = 600

# ── SSH DDos Protection ──
[sshd-ddos]
enabled = true
port = ssh
filter = sshd-ddos
logpath = /var/log/auth.log
maxretry = 5
bantime = 3600

# ── CRM Auth Brute Force Protection ──
# Monitors Caddy access logs for repeated 401 responses
[crm-auth]
enabled = true
port = http,https
filter = crm-auth
logpath = /var/log/caddy/crm-access.log
maxretry = 5
bantime = 1800
findtime = 900

# ── Nginx/Caddy HTTP Auth ──
[nginx-http-auth]
enabled = false
port = http,https
filter = nginx-http-auth
logpath = /var/log/caddy/crm-access.log

# ── Recidive (repeat offenders) ──
# Bans IPs that were already banned multiple times
[recidive]
enabled = true
filter = recidive
logpath = /var/log/fail2ban.log
action = iptables-allports
bantime = 86400
findtime = 86400
maxretry = 3
"

if [[ "$DRY_RUN" == "false" ]]; then
    cat > "$FAIL2BAN_LOCAL" <<< "$FAIL2BAN_CONFIG"
    log_info "jail.local created."
else
    echo "  [DRY-RUN] Would create $FAIL2BAN_LOCAL"
fi

# ── Create CRM auth filter ──
log_step "Creating CRM auth filter..."

CRM_FILTER_DIR="/etc/fail2ban/filter.d"
CRM_FILTER_FILE="$CRM_FILTER_DIR/crm-auth.conf"

mkdir -p "$CRM_FILTER_DIR"

CRM_FILTER_CONFIG="# CRM v1.1 — Auth failure filter
# Matches 401 responses from Caddy access logs
[Definition]
failregex = ^.*\"client_ip\":\"<HOST>\".*\"status\":401.*$
            ^.*\"client_ip\":\"<HOST>\".*\"status\":429.*$
            ^.*<HOST>.*POST.*/api/auth.*401.*$

ignoreregex =
"

if [[ "$DRY_RUN" == "false" ]]; then
    cat > "$CRM_FILTER_FILE" <<< "$CRM_FILTER_CONFIG"
    log_info "CRM auth filter created at $CRM_FILTER_FILE"
else
    echo "  [DRY-RUN] Would create $CRM_FILTER_FILE"
fi

# ── Restart Fail2Ban ──
log_step "Restarting Fail2Ban..."
if [[ "$DRY_RUN" == "false" ]]; then
    systemctl enable fail2ban
    systemctl restart fail2ban
    log_info "Fail2Ban restarted and enabled on boot."
else
    echo "  [DRY-RUN] Would restart Fail2Ban"
fi

# ── Verify jails ──
log_step "Checking active jails..."
sleep 2
if [[ "$DRY_RUN" == "false" ]]; then
    fail2ban-client status
    echo ""
    fail2ban-client status sshd
    echo ""
    fail2ban-client status crm-auth
else
    echo "  [DRY-RUN] Would check: fail2ban-client status"
fi

# ── Summary ──
log_step "Fail2Ban Configuration Summary:"
echo ""
echo "─────────────────────────────────────────"
echo "  SSH Jail:"
echo "    maxretry:  3 attempts"
echo "    bantime:   2 hours"
echo "    findtime:  10 minutes"
echo ""
echo "  CRM Auth Jail:"
echo "    maxretry:  5 attempts"
echo "    bantime:   30 minutes"
echo "    findtime:  15 minutes"
echo ""
echo "  Recidive (repeat offenders):"
echo "    maxretry:  3 bans"
echo "    bantime:   24 hours"
echo "    findtime:  24 hours"
echo ""
echo "  Default:"
echo "    maxretry:  5 attempts"
echo "    bantime:   1 hour"
echo "    findtime:  10 minutes"
echo "─────────────────────────────────────────"
echo ""

log_info "Fail2Ban setup complete."
