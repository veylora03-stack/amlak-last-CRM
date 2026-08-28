#!/bin/bash
# ──────────────────────────────────────────────────────────────
# CRM v1.1 — VPS Full Setup Script
# One-command VPS preparation for production deployment
# Usage: sudo ./vps-setup.sh [--dry-run]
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

echo "═══════════════════════════════════════════════════════════"
echo "  CRM v1.1 — VPS Full Setup Script"
echo "  This script will:"
echo "  1. Update system packages"
echo "  2. Install Docker + Docker Compose"
echo "  3. Configure UFW Firewall"
echo "  4. Install Fail2Ban"
echo "  5. Harden SSH"
echo "  6. Set up log rotation"
echo "  7. Create deploy user"
echo "═══════════════════════════════════════════════════════════"
echo ""

# ── 1. System Update ──
log_step "1/7 — Updating system packages..."
if [[ "$DRY_RUN" == "false" ]]; then
    apt-get update -qq
    apt-get upgrade -y -qq
    apt-get dist-upgrade -y -qq
    apt-get autoremove -y -qq
    log_info "System updated."
else
    echo "  [DRY-RUN] Would update system packages"
fi

# ── 2. Install Docker ──
log_step "2/7 — Installing Docker + Docker Compose..."
if ! command -v docker &> /dev/null; then
    if [[ "$DRY_RUN" == "false" ]]; then
        # Install Docker using official script
        curl -fsSL https://get.docker.com | sh
        systemctl enable docker
        systemctl start docker
        log_info "Docker installed."
    else
        echo "  [DRY-RUN] Would install Docker"
    fi
else
    log_info "Docker already installed: $(docker --version)"
fi

if ! docker compose version &> /dev/null; then
    if [[ "$DRY_RUN" == "false" ]]; then
        apt-get install -y -qq docker-compose-plugin
        log_info "Docker Compose V2 installed."
    else
        echo "  [DRY-RUN] Would install Docker Compose V2"
    fi
else
    log_info "Docker Compose V2 available: $(docker compose version)"
fi

# ── 3. Configure UFW Firewall ──
log_step "3/7 — Configuring UFW Firewall..."
if [[ "$DRY_RUN" == "false" ]]; then
    # Install UFW
    apt-get install -y -qq ufw

    # Default policies
    ufw default deny incoming
    ufw default allow outgoing

    # Allow essential ports
    ufw allow 22/tcp comment 'SSH access'
    ufw allow 80/tcp comment 'HTTP — Caddy redirect'
    ufw allow 443/tcp comment 'HTTPS — Caddy TLS'

    # Explicitly deny internal ports
    ufw deny 3000/tcp comment 'Node.js — internal only'
    ufw deny 5432/tcp comment 'PostgreSQL — internal only'

    # Enable UFW
    echo "y" | ufw enable
    log_info "UFW Firewall configured."
else
    echo "  [DRY-RUN] Would configure UFW"
fi

# ── 4. Install Fail2Ban ──
log_step "4/7 — Installing Fail2Ban..."
if [[ "$DRY_RUN" == "false" ]]; then
    apt-get install -y -qq fail2ban

    # Create local configuration
    cat > /etc/fail2ban/jail.local << 'F2B'
[DEFAULT]
bantime = 3600
findtime = 600
maxretry = 5
banaction = iptables-multiport
action = %(action_mwl)s
ignoreip = 127.0.0.1/8 ::1

[sshd]
enabled = true
port = ssh
filter = sshd
logpath = /var/log/auth.log
maxretry = 3
bantime = 7200
findtime = 600

[sshd-ddos]
enabled = true
port = ssh
filter = sshd-ddos
logpath = /var/log/auth.log
maxretry = 5
bantime = 3600

[recidive]
enabled = true
filter = recidive
logpath = /var/log/fail2ban.log
action = iptables-allports
bantime = 86400
findtime = 86400
maxretry = 3
F2B

    systemctl enable fail2ban
    systemctl restart fail2ban
    log_info "Fail2Ban installed and configured."
else
    echo "  [DRY-RUN] Would install Fail2Ban"
fi

# ── 5. Harden SSH ──
log_step "5/7 — Hardening SSH..."
if [[ "$DRY_RUN" == "false" ]]; then
    SSHD_CONFIG="/etc/ssh/sshd_config"

    # Backup current config
    cp "$SSHD_CONFIG" "${SSHD_CONFIG}.backup.$(date +%Y%m%d_%H%M%S)"

    # Apply hardening
    sed -i 's/^#*PermitRootLogin.*/PermitRootLogin no/' "$SSHD_CONFIG"
    sed -i 's/^#*PasswordAuthentication.*/PasswordAuthentication no/' "$SSHD_CONFIG"
    sed -i 's/^#*MaxAuthTries.*/MaxAuthTries 3/' "$SSHD_CONFIG"
    sed -i 's/^#*X11Forwarding.*/X11Forwarding no/' "$SSHD_CONFIG"

    # Add settings if not present
    grep -q "^ClientAliveInterval" "$SSHD_CONFIG" || echo "ClientAliveInterval 300" >> "$SSHD_CONFIG"
    grep -q "^ClientAliveCountMax" "$SSHD_CONFIG" || echo "ClientAliveCountMax 2" >> "$SSHD_CONFIG"
    grep -q "^LoginGraceTime" "$SSHD_CONFIG" || echo "LoginGraceTime 30" >> "$SSHD_CONFIG"

    # Validate config
    if sshd -t 2>/dev/null; then
        log_info "SSH config validated. Restart SSH to apply."
        log_warn "IMPORTANT: Make sure you have SSH key access before restarting!"
    else
        log_error "SSH config has errors! Manual review needed."
    fi
else
    echo "  [DRY-RUN] Would harden SSH"
fi

# ── 6. Log Rotation ──
log_step "6/7 — Setting up log rotation..."
if [[ "$DRY_RUN" == "false" ]]; then
    # Docker daemon log rotation
    mkdir -p /etc/docker
    if [ -f /etc/docker/daemon.json ]; then
        # Merge with existing
        python3 -c "
import json
with open('/etc/docker/daemon.json') as f:
    config = json.load(f)
config.setdefault('log-driver', 'json-file')
config.setdefault('log-opts', {})
config['log-opts']['max-size'] = '50m'
config['log-opts']['max-file'] = '5'
with open('/etc/docker/daemon.json', 'w') as f:
    json.dump(config, f, indent=2)
" 2>/dev/null || true
    else
        cat > /etc/docker/daemon.json << 'DAEMON'
{
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "50m",
    "max-file": "5"
  }
}
DAEMON
    fi

    # Caddy log rotation
    mkdir -p /var/log/caddy
    cat > /etc/logrotate.d/caddy << 'LOGROTATE'
/var/log/caddy/*.log {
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
    endscript
}
LOGROTATE

    log_info "Log rotation configured."
else
    echo "  [DRY-RUN] Would configure log rotation"
fi

# ── 7. Create deploy user ──
log_step "7/7 — Creating deploy user..."
if [[ "$DRY_RUN" == "false" ]]; then
    if ! id "deploy" &>/dev/null; then
        useradd -m -s /bin/bash deploy
        usermod -aG docker deploy
        mkdir -p /home/deploy/.ssh
        chmod 700 /home/deploy/.ssh
        log_info "Deploy user created. Add SSH key to /home/deploy/.ssh/authorized_keys"
    else
        log_info "Deploy user already exists."
    fi
else
    echo "  [DRY-RUN] Would create deploy user"
fi

# ── Final Summary ──
echo ""
echo "═══════════════════════════════════════════════════════════"
echo "  CRM v1.1 — VPS Setup Complete!"
echo ""
echo "  Next steps:"
echo "  1. Add SSH key for deploy user:"
echo "     ssh-copy-id deploy@your-vps-ip"
echo ""
echo "  2. Restart SSH (if you have key access):"
echo "     systemctl restart sshd"
echo ""
echo "  3. Transfer CRM project to VPS:"
echo "     scp -r ./crm-v1-1 deploy@your-vps-ip:/home/deploy/"
echo ""
echo "  4. Set up .env.production:"
echo "     cp .env.production.example .env.production"
echo "     nano .env.production"
echo ""
echo "  5. Deploy:"
echo "     cd /home/deploy/crm-v1-1"
echo "     ./deploy.sh safe-deploy"
echo "═══════════════════════════════════════════════════════════"
