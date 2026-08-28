#!/bin/bash
# ──────────────────────────────────────────────────────────────
# CRM v1.1 — UFW Firewall Setup Script
# Configures firewall rules for production CRM server
# Usage: sudo ./firewall-setup.sh [--dry-run]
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

# ── Install UFW if not present ──
log_step "Checking UFW installation..."
if ! command -v ufw &> /dev/null; then
    if [[ "$DRY_RUN" == "false" ]]; then
        log_info "Installing UFW..."
        apt-get update -qq && apt-get install -y -qq ufw
    else
        echo "  [DRY-RUN] Would install UFW"
    fi
fi
log_info "UFW is available."

# ── Current UFW status ──
log_step "Current UFW status:"
echo ""
ufw status verbose 2>/dev/null || echo "  UFW not active yet"
echo ""

# ── Reset UFW (clean slate) ──
log_step "Resetting UFW rules..."
if [[ "$DRY_RUN" == "false" ]]; then
    echo "y" | ufw reset
    log_info "UFW rules reset."
else
    echo "  [DRY-RUN] Would reset UFW rules"
fi

# ── Set default policies ──
log_step "Setting default policies..."
if [[ "$DRY_RUN" == "false" ]]; then
    ufw default deny incoming
    ufw default allow outgoing
    log_info "Default: deny incoming, allow outgoing"
else
    echo "  [DRY-RUN] Would set: deny incoming, allow outgoing"
fi

# ── Allow essential ports ──
log_step "Allowing essential ports..."

# SSH (port 22)
if [[ "$DRY_RUN" == "false" ]]; then
    ufw allow 22/tcp comment 'SSH access'
    log_info "Allowed: 22/tcp (SSH)"
else
    echo "  [DRY-RUN] Would allow: 22/tcp (SSH)"
fi

# HTTP (port 80) — for Caddy HTTP→HTTPS redirect
if [[ "$DRY_RUN" == "false" ]]; then
    ufw allow 80/tcp comment 'HTTP — Caddy redirect'
    log_info "Allowed: 80/tcp (HTTP)"
else
    echo "  [DRY-RUN] Would allow: 80/tcp (HTTP)"
fi

# HTTPS (port 443) — for Caddy TLS
if [[ "$DRY_RUN" == "false" ]]; then
    ufw allow 443/tcp comment 'HTTPS — Caddy TLS'
    log_info "Allowed: 443/tcp (HTTPS)"
else
    echo "  [DRY-RUN] Would allow: 443/tcp (HTTPS)"
fi

# ── Explicitly deny dangerous ports ──
log_step "Denying unnecessary ports..."

# PostgreSQL should NOT be exposed to the internet
if [[ "$DRY_RUN" == "false" ]]; then
    ufw deny 5432/tcp comment 'PostgreSQL — internal only'
    log_info "Denied: 5432/tcp (PostgreSQL)"
else
    echo "  [DRY-RUN] Would deny: 5432/tcp (PostgreSQL)"
fi

# Node.js app port — internal only
if [[ "$DRY_RUN" == "false" ]]; then
    ufw deny 3000/tcp comment 'Node.js — internal only'
    log_info "Denied: 3000/tcp (Node.js)"
else
    echo "  [DRY-RUN] Would deny: 3000/tcp (Node.js)"
fi

# Redis if ever used
if [[ "$DRY_RUN" == "false" ]]; then
    ufw deny 6379/tcp comment 'Redis — internal only'
    log_info "Denied: 6379/tcp (Redis)"
else
    echo "  [DRY-RUN] Would deny: 6379/tcp (Redis)"
fi

# ── Enable UFW ──
log_step "Enabling UFW..."
if [[ "$DRY_RUN" == "false" ]]; then
    echo "y" | ufw enable
    log_info "UFW enabled."
else
    echo "  [DRY-RUN] Would enable UFW"
fi

# ── Verify ──
log_step "UFW Status:"
echo ""
ufw status numbered
echo ""

# ── Summary ──
log_step "Firewall Configuration Summary:"
echo ""
echo "─────────────────────────────────────────"
echo "  ALLOWED:"
echo "    22/tcp   — SSH"
echo "    80/tcp   — HTTP (Caddy redirect)"
echo "    443/tcp  — HTTPS (Caddy TLS)"
echo ""
echo "  DENIED (explicit):"
echo "    3000/tcp — Node.js (internal)"
echo "    5432/tcp — PostgreSQL (internal)"
echo "    6379/tcp — Redis (internal)"
echo ""
echo "  DEFAULT:"
echo "    Incoming: DENY"
echo "    Outgoing: ALLOW"
echo "─────────────────────────────────────────"
echo ""

log_warn "IMPORTANT: If you are connected via SSH, verify your session still works."
log_warn "If you get locked out, use VPS console access to: ufw disable"
echo ""
log_info "Firewall setup complete."
