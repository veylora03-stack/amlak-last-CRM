#!/bin/bash
# ──────────────────────────────────────────────────────────────
# CRM v1.1 — SSH Hardening Script
# Run on VPS to secure SSH access before production deployment
# Usage: sudo ./ssh-hardening.sh [--dry-run]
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

SSHD_CONFIG="/etc/ssh/sshd_config"
SSHD_BACKUP="/etc/ssh/sshd_config.backup.$(date +%Y%m%d_%H%M%S)"

# ── Backup current SSH config ──
log_step "Backing up SSH config to $SSHD_BACKUP"
if [[ "$DRY_RUN" == "false" ]]; then
    cp "$SSHD_CONFIG" "$SSHD_BACKUP"
    log_info "Backup created."
fi

# ── Report current SSH status ──
log_step "Current SSH Configuration:"
echo ""
echo "─────────────────────────────────────"
echo "  SSH Port:              $(grep -E '^#?Port ' "$SSHD_CONFIG" 2>/dev/null | tail -1 | awk '{print $2}' || echo '22 (default)')"
echo "  PermitRootLogin:       $(grep -E '^#?PermitRootLogin ' "$SSHD_CONFIG" 2>/dev/null | tail -1 | awk '{print $2}' || echo 'prohibit-password (default)')"
echo "  PasswordAuthentication: $(grep -E '^#?PasswordAuthentication ' "$SSHD_CONFIG" 2>/dev/null | tail -1 | awk '{print $2}' || echo 'yes (default)')"
echo "  PubkeyAuthentication:  $(grep -E '^#?PubkeyAuthentication ' "$SSHD_CONFIG" 2>/dev/null | tail -1 | awk '{print $2}' || echo 'yes (default)')"
echo "  PermitEmptyPasswords:  $(grep -E '^#?PermitEmptyPasswords ' "$SSHD_CONFIG" 2>/dev/null | tail -1 | awk '{print $2}' || echo 'no (default)')"
echo "  MaxAuthTries:          $(grep -E '^#?MaxAuthTries ' "$SSHD_CONFIG" 2>/dev/null | tail -1 | awk '{print $2}' || echo '6 (default)')"
echo "  ClientAliveInterval:   $(grep -E '^#?ClientAliveInterval ' "$SSHD_CONFIG" 2>/dev/null | tail -1 | awk '{print $2}' || echo 'not set')"
echo "  ClientAliveCountMax:   $(grep -E '^#?ClientAliveCountMax ' "$SSHD_CONFIG" 2>/dev/null | tail -1 | awk '{print $2}' || echo '3 (default)')"
echo "─────────────────────────────────────"
echo ""

# ── Check for SSH keys ──
log_step "Checking SSH authorized keys..."
SSH_DIR="/root/.ssh"
if [[ -d "$SSH_DIR" ]]; then
    KEY_COUNT=$(grep -c 'ssh-' "$SSH_DIR/authorized_keys" 2>/dev/null || echo "0")
    echo "  Root authorized keys: $KEY_COUNT"
else
    echo "  Root .ssh directory: not found"
fi

# Check for non-root user SSH keys
for user_dir in /home/*; do
    if [[ -d "$user_dir/.ssh" ]]; then
        username=$(basename "$user_dir")
        key_count=$(grep -c 'ssh-' "$user_dir/.ssh/authorized_keys" 2>/dev/null || echo "0")
        echo "  User $username authorized keys: $key_count"
    fi
done

# ── Apply hardening ──
log_step "Applying SSH hardening..."

apply_config() {
    local key="$1"
    local value="$2"
    local description="$3"

    if [[ "$DRY_RUN" == "true" ]]; then
        echo "  [DRY-RUN] Would set $key $value  ($description)"
        return
    fi

    # Remove any existing setting (commented or uncommented)
    sed -i "/^#*$key/d" "$SSHD_CONFIG"

    # Append the new setting
    echo "$key $value" >> "$SSHD_CONFIG"

    log_info "$key = $value  ($description)"
}

# 1. Disable root login via SSH
apply_config "PermitRootLogin" "no" "Disable root SSH login"

# 2. Disable password authentication (key-only)
apply_config "PasswordAuthentication" "no" "Disable password authentication"

# 3. Enable public key authentication
apply_config "PubkeyAuthentication" "yes" "Enable key-based authentication"

# 4. Disable empty passwords
apply_config "PermitEmptyPasswords" "no" "Disable empty passwords"

# 5. Reduce max auth tries
apply_config "MaxAuthTries" "3" "Reduce max authentication attempts"

# 6. Set idle timeout (5 minutes)
apply_config "ClientAliveInterval" "300" "Client alive check every 5 minutes"
apply_config "ClientAliveCountMax" "2" "Disconnect after 2 missed checks"

# 7. Disable unused authentication methods
apply_config "ChallengeResponseAuthentication" "no" "Disable challenge-response auth"
apply_config "KbdInteractiveAuthentication" "no" "Disable keyboard-interactive auth"
apply_config "UsePAM" "yes" "Keep PAM for account management"

# 8. Restrict to SSH protocol 2 (should be default)
apply_config "Protocol" "2" "Use SSH protocol 2 only"

# 9. Disable X11 forwarding
apply_config "X11Forwarding" "no" "Disable X11 forwarding"

# 10. Disable port forwarding
apply_config "AllowTcpForwarding" "no" "Disable TCP forwarding"
apply_config "AllowAgentForwarding" "no" "Disable agent forwarding"

# 11. Set strict modes
apply_config "StrictModes" "yes" "Check file permissions"

# 12. Set login grace time
apply_config "LoginGraceTime" "30" "30 seconds to authenticate"

# 13. Limit user access (optional — uncomment and customize)
# apply_config "AllowUsers" "deploy crm-admin" "Only allow specific users"

# ── Validate config before restart ──
log_step "Validating SSH configuration..."
if [[ "$DRY_RUN" == "false" ]]; then
    if sshd -t 2>/dev/null; then
        log_info "SSH configuration is valid."
    else
        log_error "SSH configuration has errors! Restoring backup..."
        cp "$SSHD_BACKUP" "$SSHD_CONFIG"
        log_error "Backup restored. Please fix the configuration manually."
        exit 1
    fi
fi

# ── Final status ──
log_step "SSH Security Status:"
echo ""
echo "─────────────────────────────────────────"
echo "  Root Login:            DISABLED"
echo "  Password Auth:         DISABLED"
echo "  Key Auth:              ENABLED"
echo "  Max Auth Tries:        3"
echo "  Idle Timeout:          5 min"
echo "  X11 Forwarding:        DISABLED"
echo "  TCP Forwarding:        DISABLED"
echo "  Login Grace Time:      30s"
echo "─────────────────────────────────────────"
echo ""

if [[ "$DRY_RUN" == "false" ]]; then
    log_warn "IMPORTANT: Before restarting SSH, make sure you have:"
    log_warn "  1. SSH key access configured for a non-root user"
    log_warn "  2. Verified key-based login works"
    log_warn "  3. Have a fallback console access method"
    echo ""
    read -p "Restart SSH service to apply changes? (y/N): " -n 1 -r
    echo ""
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        systemctl restart sshd
        log_info "SSH service restarted. Hardening applied."
    else
        log_warn "SSH not restarted. Apply manually: systemctl restart sshd"
    fi
else
    log_info "Dry run complete. No changes applied."
fi

echo ""
log_info "SSH Hardening complete."
