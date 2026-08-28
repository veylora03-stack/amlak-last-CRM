#!/bin/bash
# ──────────────────────────────────────────────────────────────
# CRM v1.1 — Production Environment Validation Script
# Validates .env.production for real deployment
# Usage: ./scripts/validate-env.sh [--strict]
# ──────────────────────────────────────────────────────────────
set -euo pipefail

STRICT=false
if [[ "${1:-}" == "--strict" ]]; then
    STRICT=true
fi

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; BLUE='\033[0;34m'; NC='\033[0m'
PASS=0; FAIL=0; WARN=0

pass() { PASS=$((PASS+1)); echo -e "  ${GREEN}✅${NC} $*"; }
fail() { FAIL=$((FAIL+1)); echo -e "  ${RED}❌${NC} $*"; }
warn() { WARN=$((WARN+1)); echo -e "  ${YELLOW}⚠️${NC} $*"; }
step() { echo -e "\n${BLUE}[CHECK]${NC} $*"; }

echo ""
echo "═══════════════════════════════════════════════════════════"
echo "  CRM v1.1 — Production Environment Validation"
echo "═══════════════════════════════════════════════════════════"
echo ""

# ── Check .env.production exists ──
step "File existence"
if [[ -f .env.production ]]; then
    pass ".env.production found"
else
    fail ".env.production NOT found. Copy from .env.production.example"
    exit 1
fi

# ── Source environment ──
source .env.production

# ── NODE_ENV ──
step "Application Environment"
if [[ "$NODE_ENV" == "production" ]]; then
    pass "NODE_ENV=production"
else
    fail "NODE_ENV must be 'production', got: ${NODE_ENV:-unset}"
fi

# ── DATABASE_URL ──
step "Database Configuration"
if [[ "$DATABASE_URL" == postgresql://* ]]; then
    pass "DATABASE_URL uses PostgreSQL"
else
    fail "DATABASE_URL must use PostgreSQL in production, got: ${DATABASE_URL:0:30}..."
fi

if [[ "$DATABASE_URL" == *"@localhost"* ]] || [[ "$DATABASE_URL" == *"@127.0.0.1"* ]]; then
    warn "DATABASE_URL points to localhost — should use 'postgres' (Docker hostname)"
fi

# ── PostgreSQL Credentials ──
step "PostgreSQL Credentials"
if [[ -n "$POSTGRES_DB" ]]; then
    pass "POSTGRES_DB: ${POSTGRES_DB}"
else
    fail "POSTGRES_DB not set"
fi

if [[ -n "$POSTGRES_USER" ]]; then
    pass "POSTGRES_USER: ${POSTGRES_USER}"
else
    fail "POSTGRES_USER not set"
fi

if [[ -n "$POSTGRES_PASSWORD" ]]; then
    if [[ "$POSTGRES_PASSWORD" == "changeme_secure_password" ]]; then
        fail "POSTGRES_PASSWORD is still the default! Change it!"
    elif [[ ${#POSTGRES_PASSWORD} -lt 12 ]]; then
        fail "POSTGRES_PASSWORD too short (${#POSTGRES_PASSWORD} chars). Minimum 12 characters."
    else
        pass "POSTGRES_PASSWORD: set (${#POSTGRES_PASSWORD} chars)"
    fi
else
    fail "POSTGRES_PASSWORD not set"
fi

# ── SESSION_SECRET ──
step "Session Security"
if [[ -n "$SESSION_SECRET" ]]; then
    if [[ "$SESSION_SECRET" == "CHANGE_ME"* ]]; then
        fail "SESSION_SECRET is still the placeholder! Generate with: openssl rand -hex 32"
    elif [[ ${#SESSION_SECRET} -lt 32 ]]; then
        fail "SESSION_SECRET too short (${#SESSION_SECRET} chars). Minimum 32 characters."
    else
        pass "SESSION_SECRET: set (${#SESSION_SECRET} chars)"
    fi
else
    fail "SESSION_SECRET not set. Generate with: openssl rand -hex 32"
fi

# ── ENCRYPTION_KEY ──
step "Field-Level Encryption"
if [[ -n "$ENCRYPTION_KEY" ]]; then
    if [[ "$ENCRYPTION_KEY" == "CHANGE_ME"* ]]; then
        fail "ENCRYPTION_KEY is still the placeholder! Generate with: openssl rand -hex 32"
    elif [[ ${#ENCRYPTION_KEY} -ne 64 ]]; then
        fail "ENCRYPTION_KEY must be 64 hex characters (32 bytes). Got: ${#ENCRYPTION_KEY}"
    else
        pass "ENCRYPTION_KEY: set (${#ENCRYPTION_KEY} chars)"
    fi
else
    fail "ENCRYPTION_KEY not set. Generate with: openssl rand -hex 32"
fi

if [[ -n "${ENCRYPTION_KEY_V2:-}" ]]; then
    if [[ ${#ENCRYPTION_KEY_V2} -ne 64 ]]; then
        fail "ENCRYPTION_KEY_V2 must be 64 hex characters. Got: ${#ENCRYPTION_KEY_V2}"
    else
        pass "ENCRYPTION_KEY_V2: set (key rotation active)"
    fi
else
    warn "ENCRYPTION_KEY_V2 not set — key rotation not available"
fi

# ── CRM_DOMAIN ──
step "Domain Configuration"
if [[ -n "${CRM_DOMAIN:-}" ]]; then
    if [[ "$CRM_DOMAIN" == "localhost" ]]; then
        fail "CRM_DOMAIN is 'localhost' — must be a real domain for production HTTPS"
    elif [[ "$CRM_DOMAIN" == *"example.com"* ]]; then
        warn "CRM_DOMAIN looks like a placeholder: ${CRM_DOMAIN}"
    else
        pass "CRM_DOMAIN: ${CRM_DOMAIN}"
    fi
else
    fail "CRM_DOMAIN not set. Required for Caddy HTTPS."
fi

# ── Rate Limiting ──
step "Rate Limiting"
if [[ "${RATE_LIMIT_MAX:-5}" -le 10 ]]; then
    pass "RATE_LIMIT_MAX: ${RATE_LIMIT_MAX:-5} (auth)"
else
    warn "RATE_LIMIT_MAX: ${RATE_LIMIT_MAX} — high for production"
fi

if [[ "${GENERAL_RATE_LIMIT_MAX:-300}" -le 500 ]]; then
    pass "GENERAL_RATE_LIMIT_MAX: ${GENERAL_RATE_LIMIT_MAX:-300}"
else
    warn "GENERAL_RATE_LIMIT_MAX: ${GENERAL_RATE_LIMIT_MAX} — high for production"
fi

# ── Logging ──
step "Logging"
if [[ "${LOG_LEVEL:-warn}" == "debug" ]]; then
    warn "LOG_LEVEL=debug — verbose logging in production!"
elif [[ "${LOG_LEVEL:-warn}" == "warn" ]] || [[ "${LOG_LEVEL:-warn}" == "error" ]]; then
    pass "LOG_LEVEL: ${LOG_LEVEL:-warn}"
else
    warn "LOG_LEVEL: ${LOG_LEVEL:-warn} — consider 'warn' or 'error' for production"
fi

# ── Security Checks ──
step "Security Checks"

# E2E_TEST must NOT be set
if [[ "${E2E_TEST:-}" == "true" ]]; then
    fail "E2E_TEST=true in production — rate limiting is BYPASSED!"
else
    pass "E2E_TEST not set (rate limiting active)"
fi

# No development secrets
if [[ "$SESSION_SECRET" == *"dev"* ]] || [[ "$SESSION_SECRET" == *"test"* ]] || [[ "$SESSION_SECRET" == *"insecure"* ]]; then
    fail "SESSION_SECRET contains development keywords!"
else
    pass "SESSION_SECRET: no development keywords"
fi

# ── Optional integrations ──
step "Optional Integrations"

if [[ -n "${NEXT_PUBLIC_SENTRY_DSN:-}" ]]; then
    pass "Sentry DSN: configured"
else
    warn "Sentry DSN: not set (error tracking disabled)"
fi

if [[ -n "${S3_ENDPOINT:-}" ]] || [[ -n "${SFTP_HOST:-}" ]]; then
    pass "External backup: configured"
else
    warn "External backup: not configured (local backup only)"
fi

# ── Summary ──
echo ""
echo "═══════════════════════════════════════════════════════════"
echo "  Validation Results:"
echo "  ✅ Passed:   ${PASS}"
echo "  ❌ Failed:   ${FAIL}"
echo "  ⚠️  Warnings: ${WARN}"
echo "═══════════════════════════════════════════════════════════"
echo ""

if [[ $FAIL -eq 0 ]]; then
    echo -e "${GREEN}Environment is VALID. Ready for deployment.${NC}"
    if [[ $WARN -gt 0 ]]; then
        echo -e "${YELLOW}Note: ${WARN} warnings found. Review before deploying.${NC}"
    fi
    exit 0
elif [[ "$STRICT" == "true" ]]; then
    echo -e "${RED}Environment validation FAILED. Fix all issues before deploying.${NC}"
    exit 1
else
    echo -e "${YELLOW}Environment has ${FAIL} issues. Fix before deploying.${NC}"
    exit 1
fi
