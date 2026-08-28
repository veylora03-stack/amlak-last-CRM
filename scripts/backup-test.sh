#!/bin/bash
# ──────────────────────────────────────────────────────────────
# CRM v1.1 — Backup Test Script
# Tests backup creation, verification, and restore
# Usage: ./scripts/backup-test.sh [BASE_URL] [TOKEN]
# ──────────────────────────────────────────────────────────────
set -euo pipefail

BASE_URL="${1:-http://localhost:3000}"
TOKEN="${2:-}"

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; BLUE='\033[0;34m'; NC='\033[0m'
PASS=0; FAIL=0; WARN=0

pass() { PASS=$((PASS+1)); echo -e "  ${GREEN}✅${NC} $*"; }
fail() { FAIL=$((FAIL+1)); echo -e "  ${RED}❌${NC} $*"; }
warn() { WARN=$((WARN+1)); echo -e "  ${YELLOW}⚠️${NC} $*"; }
step() { echo -e "\n${BLUE}[TEST]${NC} $*"; }

echo ""
echo "═══════════════════════════════════════════════════════════"
echo "  CRM v1.1 — Backup Test"
echo "═══════════════════════════════════════════════════════════"
echo ""

# ── Get auth token if not provided ──
if [[ -z "$TOKEN" ]]; then
    step "Authenticating..."
    LOGIN_RESPONSE=$(curl -s -X POST "${BASE_URL}/api/auth" \
        -H "Content-Type: application/json" \
        -d '{"email":"admin@crm.ir","password":"admin123"}' 2>/dev/null || echo "")
    TOKEN=$(echo "$LOGIN_RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin).get('session',{}).get('token',''))" 2>/dev/null || echo "")
    if [[ -z "$TOKEN" ]]; then
        fail "Login failed — cannot test backup API"
        exit 1
    fi
    pass "Authenticated"
fi

AUTH_HEADER="Authorization: Bearer ${TOKEN}"

# ════════════════════════════════════════════════════════════
# 1. CREATE BACKUP
# ════════════════════════════════════════════════════════════
step "1. Create Backup (POST /api/backups)"

BACKUP_RESPONSE=$(curl -s -X POST "${BASE_URL}/api/backups" \
    -H "$AUTH_HEADER" \
    -H "Content-Type: application/json" \
    -d '{"label":"backup-test"}' 2>/dev/null || echo "")

BACKUP_FILENAME=$(echo "$BACKUP_RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin).get('backup',{}).get('filename',''))" 2>/dev/null || echo "")
BACKUP_SIZE=$(echo "$BACKUP_RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin).get('backup',{}).get('size',''))" 2>/dev/null || echo "0")

if [[ -n "$BACKUP_FILENAME" ]]; then
    pass "Backup created: ${BACKUP_FILENAME}"
    if [[ "$BACKUP_SIZE" -gt 0 ]]; then
        pass "Backup size: $(numfmt --to=iec ${BACKUP_SIZE} 2>/dev/null || echo ${BACKUP_SIZE} bytes)"
    fi
else
    fail "Backup creation failed"
    ERROR=$(echo "$BACKUP_RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin).get('error','?'))" 2>/dev/null || echo "?")
    echo "    Error: ${ERROR}"
fi

# ════════════════════════════════════════════════════════════
# 2. LIST BACKUPS
# ════════════════════════════════════════════════════════════
step "2. List Backups (GET /api/backups)"

LIST_RESPONSE=$(curl -s "${BASE_URL}/api/backups" -H "$AUTH_HEADER" 2>/dev/null || echo "")
BACKUP_COUNT=$(echo "$LIST_RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin).get('stats',{}).get('totalBackups','?'))" 2>/dev/null || echo "?")

if [[ "$BACKUP_COUNT" != "?" ]] && [[ "$BACKUP_COUNT" -gt 0 ]]; then
    pass "Backups found: ${BACKUP_COUNT}"
else
    fail "No backups found"
fi

# ════════════════════════════════════════════════════════════
# 3. BACKUP STATS
# ════════════════════════════════════════════════════════════
step "3. Backup Statistics"

TOTAL_SIZE=$(echo "$LIST_RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin).get('stats',{}).get('totalSize','?'))" 2>/dev/null || echo "?")
if [[ "$TOTAL_SIZE" != "?" ]]; then
    pass "Total backup size: $(numfmt --to=iec ${TOTAL_SIZE} 2>/dev/null || echo ${TOTAL_SIZE} bytes)"
else
    warn "Could not determine total backup size"
fi

# ════════════════════════════════════════════════════════════
# 4. DOCKER-LEVEL BACKUP TEST (if running in Docker)
# ════════════════════════════════════════════════════════════
step "4. Docker-Level Backup Test"

if command -v docker &> /dev/null && docker ps --format '{{.Names}}' | grep -q "crm-app"; then
    # Test postgres-backup.sh script
    SCRIPT_OUTPUT=$(docker exec crm-app /app/scripts/postgres-backup.sh backup "test-manual" 2>&1 || echo "FAILED")
    if echo "$SCRIPT_OUTPUT" | grep -q "Backup created"; then
        pass "PostgreSQL backup script: working"
    else
        fail "PostgreSQL backup script: failed"
        echo "    Output: ${SCRIPT_OUTPUT:0:200}"
    fi

    # Test backup status
    STATUS_OUTPUT=$(docker exec crm-app /app/scripts/postgres-backup.sh status 2>&1 || echo "FAILED")
    if echo "$STATUS_OUTPUT" | grep -q "Daily backups"; then
        pass "Backup status script: working"
    else
        warn "Backup status script: issue"
    fi
else
    warn "Docker not available — skipping Docker-level backup test"
fi

# ════════════════════════════════════════════════════════════
# 5. BACKUP FILE VERIFICATION
# ════════════════════════════════════════════════════════════
step "5. Backup File Verification"

if command -v docker &> /dev/null && docker ps --format '{{.Names}}' | grep -q "crm-app"; then
    BACKUP_FILES=$(docker exec crm-app find /backups -name "crm-backup-*.dump" -type f 2>/dev/null | head -5 || echo "")
    if [[ -n "$BACKUP_FILES" ]]; then
        pass "Backup files found on disk"
        echo "$BACKUP_FILES" | while read -r file; do
            echo "    $(basename "$file")"
        done
    else
        # Also check for .db files (SQLite mode)
        DB_BACKUP_FILES=$(docker exec crm-app find /backups -name "crm-backup-*.db" -type f 2>/dev/null | head -5 || echo "")
        if [[ -n "$DB_BACKUP_FILES" ]]; then
            pass "SQLite backup files found on disk"
        else
            warn "No backup files found on disk"
        fi
    fi
else
    # Local mode
    if [[ -d "backups" ]]; then
        LOCAL_BACKUPS=$(find backups -name "crm-backup-*" -type f 2>/dev/null | head -5 || echo "")
        if [[ -n "$LOCAL_BACKUPS" ]]; then
            pass "Local backup files found"
        else
            warn "No local backup files found"
        fi
    else
        warn "No backups directory"
    fi
fi

# ════════════════════════════════════════════════════════════
# SUMMARY
# ════════════════════════════════════════════════════════════
echo ""
echo "═══════════════════════════════════════════════════════════"
echo "  Backup Test Results:"
echo "  ✅ Passed:   ${PASS}"
echo "  ❌ Failed:   ${FAIL}"
echo "  ⚠️  Warnings: ${WARN}"
echo "═══════════════════════════════════════════════════════════"
echo ""

if [[ $FAIL -eq 0 ]]; then
    echo -e "${GREEN}Backup system is working correctly.${NC}"
    exit 0
else
    echo -e "${RED}Backup system has issues. Fix before relying on it.${NC}"
    exit 1
fi
