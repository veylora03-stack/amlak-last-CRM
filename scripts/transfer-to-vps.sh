#!/bin/bash
# ──────────────────────────────────────────────────────────────
# CRM v1.1 — Project Transfer to VPS (Docker-based)
# Run from LOCAL machine to transfer project to VPS
# Usage: ./transfer-to-vps.sh <VPS_IP> [USER] [REMOTE_DIR]
# Example: ./transfer-to-vps.sh 192.168.1.100 deploy /opt/crm
# ──────────────────────────────────────────────────────────────
set -euo pipefail

if [ -z "${1:-}" ]; then
    echo "Usage: $0 <VPS_IP> [USER] [REMOTE_DIR]"
    echo "Example: $0 192.168.1.100 deploy /opt/crm"
    echo ""
    echo "Prerequisites:"
    echo "  - SSH key access to VPS (ssh-copy-id user@VPS_IP)"
    echo "  - VPS setup completed (scripts/vps-setup.sh)"
    exit 1
fi

VPS_IP="$1"
VPS_USER="${2:-deploy}"
REMOTE_DIR="${3:-/opt/crm}"

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; BLUE='\033[0;34m'; NC='\033[0m'
log_info()  { echo -e "${GREEN}[INFO]${NC} $*"; }
log_warn()  { echo -e "${YELLOW}[WARN]${NC} $*"; }
log_error() { echo -e "${RED}[ERROR]${NC} $*"; }
log_step()  { echo -e "${BLUE}[STEP]${NC} $*"; }

echo ""
echo "═══════════════════════════════════════════════════════════"
echo "  CRM v1.1 — Project Transfer to VPS"
echo "  Target: ${VPS_USER}@${VPS_IP}:${REMOTE_DIR}"
echo "═══════════════════════════════════════════════════════════"
echo ""

# ── 1. Check SSH connectivity ──
log_step "1/6 — Testing SSH connectivity..."
if ssh -o ConnectTimeout=5 -o BatchMode=yes "${VPS_USER}@${VPS_IP}" "echo OK" &>/dev/null; then
    log_info "SSH connection successful."
else
    log_error "Cannot connect via SSH. Check:"
    log_error "  1. VPS IP is correct: ${VPS_IP}"
    log_error "  2. SSH key: ssh-copy-id ${VPS_USER}@${VPS_IP}"
    log_error "  3. Firewall allows SSH (port 22)"
    exit 1
fi

# ── 2. Check VPS prerequisites ──
log_step "2/6 — Checking VPS prerequisites..."
VPS_CHECK=$(ssh "${VPS_USER}@${VPS_IP}" "
    echo 'DOCKER:'\$(command -v docker &>/dev/null && echo 'YES' || echo 'NO')
    echo 'COMPOSE:'\$(docker compose version &>/dev/null && echo 'YES' || echo 'NO')
    echo 'UFW:'\$(command -v ufw &>/dev/null && echo 'YES' || echo 'NO')
    echo 'FAIL2BAN:'\$(command -v fail2ban-client &>/dev/null && echo 'YES' || echo 'NO')
    echo 'DISK:'\$(df -h / | tail -1 | awk '{print \$4}')
    echo 'RAM:'\$(free -h | grep Mem | awk '{print \$2}')
    echo 'CPU:'\$(nproc)
" 2>/dev/null)

echo "$VPS_CHECK" | while IFS=: read -r key value; do
    case "$key" in
        DOCKER)    [[ "$value" == "YES" ]] && log_info "Docker: installed" || log_error "Docker: NOT installed" ;;
        COMPOSE)   [[ "$value" == "YES" ]] && log_info "Docker Compose: installed" || log_error "Docker Compose: NOT installed" ;;
        UFW)       [[ "$value" == "YES" ]] && log_info "UFW: installed" || log_warn "UFW: not installed" ;;
        FAIL2BAN)  [[ "$value" == "YES" ]] && log_info "Fail2Ban: installed" || log_warn "Fail2Ban: not installed" ;;
        DISK)      log_info "Available disk: ${value}" ;;
        RAM)       log_info "Total RAM: ${value}" ;;
        CPU)       log_info "CPU cores: ${value}" ;;
    esac
done

# ── 3. Create remote directories ──
log_step "3/6 — Creating remote directories..."
ssh "${VPS_USER}@${VPS_IP}" "mkdir -p ${REMOTE_DIR}/{backups,rollback-points,logs}" 2>/dev/null
log_info "Remote directories created."

# ── 4. Transfer project files ──
log_step "4/6 — Transferring project files (this may take a few minutes)..."

rsync -avz --progress \
    --exclude='node_modules' \
    --exclude='.next' \
    --exclude='db/*.db' \
    --exclude='db/*.db-shm' \
    --exclude='db/*.db-wal' \
    --exclude='backups/' \
    --exclude='rollback-points/' \
    --exclude='public/uploads/' \
    --exclude='.env' \
    --exclude='.env.local' \
    --exclude='.env.production' \
    --exclude='tests/' \
    --exclude='coverage/' \
    --exclude='playwright-report/' \
    --exclude='test-results/' \
    --exclude='.git/' \
    --exclude='tool-results/' \
    --exclude='download/' \
    --exclude='worklog.md' \
    --exclude='skills/' \
    --exclude='server.log' \
    --exclude='dev.log' \
    --exclude='bun.lock' \
    --exclude='*.pyc' \
    --exclude='__pycache__/' \
    --exclude='scripts/crm-test-*.py' \
    --exclude='scripts/bug-verify.py' \
    --exclude='scripts/fix-ts-*.py' \
    --exclude='scripts/dashboard-data-test*.py' \
    --exclude='scripts/phase6-*.py' \
    --exclude='scripts/generate-*.py' \
    --exclude='scripts/crm-audit-report.py' \
    --exclude='scripts/security-audit.*' \
    --exclude='scripts/crm-auto-test.py' \
    --exclude='scripts/crm-test-suite.py' \
    --exclude='scripts/crm-test-v*.py' \
    --exclude='scripts/full-verify.js' \
    --exclude='scripts/regression-check.js' \
    --exclude='scripts/v11-integration-tests.js' \
    --exclude='scripts/generate-frontend-plan.js' \
    --exclude='scripts/seed-properties.ts' \
    --exclude='scripts/seed-v11.ts' \
    --exclude='scripts/crm-v11-migration-plan.html' \
    --exclude='scripts/design-doc-v1.1.html' \
    --exclude='scripts/gap-analysis-report.html' \
    --exclude='scripts/*.json' \
    --exclude='scripts/snapshot-*.py' \
    --exclude='scripts/keep-alive.sh' \
    --exclude='scripts/keep-server-alive.sh' \
    --exclude='scripts/daemon.sh' \
    --exclude='scripts/double-fork.sh' \
    --exclude='scripts/next-daemon.*' \
    --exclude='scripts/persistent-server.js' \
    --exclude='scripts/port80-proxy.js' \
    --exclude='scripts/run-e2e.sh' \
    --exclude='scripts/run-server.sh' \
    --exclude='scripts/serve-forever.js' \
    --exclude='scripts/serve.sh' \
    --exclude='scripts/server-daemon.sh' \
    --exclude='scripts/server-manager.sh' \
    --exclude='scripts/server.sh' \
    --exclude='scripts/start-server.sh' \
    --exclude='scripts/trap-server.sh' \
    --exclude='scripts/watchdog.sh' \
    --exclude='scripts/test-*.py' \
    --exclude='scripts/test-*.js' \
    --exclude='scripts/test-*.sh' \
    --exclude='scripts/backup-scheduler.js' \
    --exclude='scripts/backup.sh' \
    ./ "${VPS_USER}@${VPS_IP}:${REMOTE_DIR}/"

log_info "Project files transferred."

# ── 5. Set permissions ──
log_step "5/6 — Setting file permissions..."
ssh "${VPS_USER}@${VPS_IP}" "
    cd ${REMOTE_DIR}
    chmod +x deploy.sh
    chmod +x scripts/*.sh
    chmod +x docker-entrypoint.sh
    chmod 600 .env.production.example
" 2>/dev/null
log_info "Permissions set."

# ── 6. Check .env.production ──
log_step "6/6 — Checking .env.production..."
if ssh "${VPS_USER}@${VPS_IP}" "test -f ${REMOTE_DIR}/.env.production"; then
    log_info ".env.production exists on VPS."
else
    log_warn ".env.production NOT found on VPS!"
    log_warn "Creating from template..."
    ssh "${VPS_USER}@${VPS_IP}" "cd ${REMOTE_DIR} && cp .env.production.example .env.production"
    log_warn ""
    log_warn "═══════════════════════════════════════════════════════════"
    log_warn "  IMPORTANT: Edit .env.production with real values!"
    log_warn "═══════════════════════════════════════════════════════════"
    log_warn ""
    log_warn "  ssh ${VPS_USER}@${VPS_IP}"
    log_warn "  nano ${REMOTE_DIR}/.env.production"
    log_warn ""
    log_warn "  Required values:"
    log_warn "    CRM_DOMAIN         — your real domain (e.g., crm.example.com)"
    log_warn "    POSTGRES_PASSWORD   — strong password (NOT default)"
    log_warn "    SESSION_SECRET      — openssl rand -hex 32"
    log_warn "    ENCRYPTION_KEY      — openssl rand -hex 32"
    log_warn "    ENCRYPTION_KEY_V2   — openssl rand -hex 32"
    log_warn ""
    log_warn "  Generate secrets:"
    log_warn "    ssh ${VPS_USER}@${VPS_IP} 'cd ${REMOTE_DIR} && echo \"SESSION_SECRET=\$(openssl rand -hex 32)\" && echo \"ENCRYPTION_KEY=\$(openssl rand -hex 32)\" && echo \"ENCRYPTION_KEY_V2=\$(openssl rand -hex 32)\"'"
    log_warn ""
    log_warn "  After editing, run:"
    log_warn "    cd ${REMOTE_DIR} && ./deploy.sh safe-deploy"
fi

# ── Final Summary ──
echo ""
echo "═══════════════════════════════════════════════════════════"
echo "  Transfer Complete!"
echo ""
echo "  Next steps:"
echo "  1. SSH to VPS:  ssh ${VPS_USER}@${VPS_IP}"
echo "  2. Edit env:    nano ${REMOTE_DIR}/.env.production"
echo "  3. Validate:    cd ${REMOTE_DIR} && ./scripts/validate-env.sh"
echo "  4. Deploy:      cd ${REMOTE_DIR} && ./deploy.sh safe-deploy"
echo "  5. Verify:      cd ${REMOTE_DIR} && ./scripts/verify-deployment.sh"
echo "  6. Smoke test:  cd ${REMOTE_DIR} && ./scripts/smoke-test.sh https://YOUR_DOMAIN"
echo "═══════════════════════════════════════════════════════════"
