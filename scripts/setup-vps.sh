#!/bin/bash
# ──────────────────────────────────────────────────────────────
# CRM v1.1 — VPS Setup Script
# Run this on a fresh Ubuntu 22.04/24.04 VPS as root
# Usage: sudo bash setup-vps.sh
# ──────────────────────────────────────────────────────────────
set -euo pipefail

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; BLUE='\033[0;34m'; NC='\033[0m'
log_info()  { echo -e "${GREEN}[INFO]${NC} $*"; }
log_warn()  { echo -e "${YELLOW}[WARN]${NC} $*"; }
log_error() { echo -e "${RED}[ERROR]${NC} $*"; }
log_step()  { echo -e "${BLUE}[STEP]${NC} $*"; }

# ── Check root ──
if [ "$(id -u)" -ne 0 ]; then
    log_error "This script must be run as root. Use: sudo bash $0"
    exit 1
fi

echo ""
echo "╔══════════════════════════════════════════════════════════╗"
echo "║          CRM v1.1 — VPS Setup Script                   ║"
echo "║  Ubuntu 22.04/24.04 + Docker + Docker Compose + Caddy  ║"
echo "╚══════════════════════════════════════════════════════════╝"
echo ""

# ── 1. System Update ──
log_step "1. Updating system packages..."
apt-get update -y
apt-get upgrade -y
apt-get dist-upgrade -y
apt-get autoremove -y
log_info "System updated."

# ── 2. Install Essential Packages ──
log_step "2. Installing essential packages..."
apt-get install -y \
    curl wget git unzip \
    apt-transport-https \
    ca-certificates \
    gnupg lsb-release \
    software-properties-common \
    ufw fail2ban \
    htop nano vim \
    rsync \
    postgresql-client \
    net-tools
log_info "Essential packages installed."

# ── 3. Configure Firewall (UFW) ──
log_step "3. Configuring firewall (UFW)..."
ufw --force reset
ufw default deny incoming
ufw default allow outgoing

# SSH
ufw allow 22/tcp
# HTTP
ufw allow 80/tcp
# HTTPS
ufw allow 443/tcp

ufw --force enable
ufw status verbose
log_info "Firewall configured: SSH (22), HTTP (80), HTTPS (443)"

# ── 4. Configure Fail2Ban ──
log_step "4. Configuring Fail2Ban..."
cat > /etc/fail2ban/jail.local << 'EOF'
[DEFAULT]
bantime = 3600
findtime = 600
maxretry = 5

[sshd]
enabled = true
port = 22
filter = sshd
logpath = /var/log/auth.log
maxretry = 3
bantime = 7200
EOF
systemctl enable fail2ban
systemctl restart fail2ban
log_info "Fail2Ban configured."

# ── 5. Install Docker ──
log_step "5. Installing Docker..."
if command -v docker &> /dev/null; then
    log_info "Docker already installed: $(docker --version)"
else
    # Add Docker official GPG key
    install -m 0755 -d /etc/apt/keyrings
    curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
    chmod a+r /etc/apt/keyrings/docker.asc

    # Add Docker repository
    echo \
      "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu \
      $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | \
      tee /etc/apt/sources.list.d/docker.list > /dev/null

    apt-get update -y
    apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

    systemctl enable docker
    systemctl start docker
    log_info "Docker installed: $(docker --version)"
fi

# ── 6. Create CRM User ──
log_step "6. Creating CRM deployment user..."
if id "crm" &>/dev/null; then
    log_info "User 'crm' already exists."
else
    useradd -m -s /bin/bash crm
    usermod -aG docker crm
    log_info "User 'crm' created and added to docker group."
fi

# ── 7. Create Project Directory ──
log_step "7. Creating project directory..."
mkdir -p /opt/crm
chown crm:crm /opt/crm
log_info "Project directory: /opt/crm"

# ── 8. Configure Swap (for small VPS) ──
log_step "8. Configuring swap..."
if [ ! -f /swapfile ]; then
    TOTAL_MEM=$(free -m | awk '/^Mem:/{print $2}')
    if [ "$TOTAL_MEM" -lt 4096 ]; then
        log_info "Low memory detected (${TOTAL_MEM}MB). Creating 2GB swap..."
        fallocate -l 2G /swapfile
        chmod 600 /swapfile
        mkswap /swapfile
        swapon /swapfile
        echo '/swapfile none swap sw 0 0' >> /etc/fstab
        sysctl vm.swappiness=10
        echo 'vm.swappiness=10' >> /etc/sysctl.conf
        log_info "Swap created and enabled."
    else
        log_info "Sufficient memory (${TOTAL_MEM}MB). No swap needed."
    fi
else
    log_info "Swap already exists."
fi

# ── 9. System Tuning ──
log_step "9. Tuning system parameters..."
cat > /etc/sysctl.d/99-crm.conf << 'EOF'
# Increase file descriptor limits
fs.file-max = 65536

# Network optimization
net.core.somaxconn = 1024
net.ipv4.tcp_max_syn_backlog = 1024
net.ipv4.tcp_tw_reuse = 1

# Memory
vm.overcommit_memory = 1
EOF
sysctl -p /etc/sysctl.d/99-crm.conf
log_info "System tuned."

# ── 10. Setup Log Rotation ──
log_step "10. Setting up log rotation..."
cat > /etc/logrotate.d/crm << 'EOF'
/opt/crm/logs/*.log {
    daily
    missingok
    rotate 14
    compress
    delaycompress
    notifempty
    copytruncate
}
EOF
mkdir -p /opt/crm/logs
chown crm:crm /opt/crm/logs
log_info "Log rotation configured."

# ── Summary ──
echo ""
echo "╔══════════════════════════════════════════════════════════╗"
echo "║          VPS Setup Complete!                            ║"
echo "╠══════════════════════════════════════════════════════════╣"
echo "║  Docker:      $(docker --version 2>/dev/null | head -1 || echo 'N/A')              "
echo "║  Firewall:    UFW (22, 80, 443)                        "
echo "║  Fail2Ban:    Active                                    "
echo "║  Project Dir: /opt/crm                                  "
echo "║  CRM User:    crm (docker group)                        "
echo "╠══════════════════════════════════════════════════════════╣"
echo "║  Next Steps:                                            "
echo "║  1. Transfer project: rsync -avz ./ crm@VPS:/opt/crm/  "
echo "║  2. SSH as crm: ssh crm@VPS                            "
echo "║  3. Configure .env.production                          "
echo "║  4. Run: ./deploy.sh full                               "
echo "╚══════════════════════════════════════════════════════════╝"
echo ""
