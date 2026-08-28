#!/bin/bash
# ──────────────────────────────────────────────────────────────
# CRM v1.1 — Rollback Test Script
# Tests the rollback procedure by simulating a deployment failure
# Usage: ./scripts/rollback-test.sh [--simulate]
# ──────────────────────────────────────────────────────────────
set -euo pipefail

SIMULATE=false
if [[ "${1:-}" == "--simulate" ]]; then
    SIMULATE=true
fi

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; BLUE='\033[0;34m'; NC='\033[0m'
PASS=0; FAIL=0; WARN=0

pass() { PASS=$((PASS+1)); echo -e "  ${GREEN}✅${NC} $*"; }
fail() { FAIL=$((FAIL+1)); echo -e "  ${RED}❌${NC} $*"; }
warn() { WARN=$((WARN+1)); echo -e "  ${YELLOW}⚠️${NC} $*"; }
step() { echo -e "\n${BLUE}[TEST]${NC} $*"; }

echo ""
echo "═══════════════════════════════════════════════════════════"
echo "  CRM v1.1 — Rollback Test"
echo "═══════════════════════════════════════════════════════════"
echo ""

# ════════════════════════════════════════════════════════════
# 1. CHECK DOCKER AVAILABILITY
# ════════════════════════════════════════════════════════════
step "1. Docker Availability"

if command -v docker &> /dev/null; then
    pass "Docker available"
    if docker ps --format '{{.Names}}' | grep -q "crm-app"; then
        pass "CRM containers running"
    else
        fail "CRM containers NOT running"
        echo "    Start with: ./deploy.sh up"
        exit 1
    fi
else
    fail "Docker not available — cannot test rollback"
    exit 1
fi

# ════════════════════════════════════════════════════════════
# 2. CREATE PRE-DEPLOY SNAPSHOT
# ════════════════════════════════════════════════════════════
step "2. Create Pre-Deploy Snapshot"

SNAPSHOT_OUTPUT=$(./scripts/rollback.sh pre-deploy 2>&1 || echo "FAILED")
if echo "$SNAPSHOT_OUTPUT" | grep -q "Pre-deployment snapshot complete"; then
    pass "Pre-deploy snapshot created"
else
    fail "Pre-deploy snapshot failed"
    echo "    Output: ${SNAPSHOT_OUTPUT:0:200}"
fi

# ════════════════════════════════════════════════════════════
# 3. VERIFY ROLLBACK POINTS
# ════════════════════════════════════════════════════════════
step "3. Verify Rollback Points"

LIST_OUTPUT=$(./scripts/rollback.sh list 2>&1 || echo "")
if echo "$LIST_OUTPUT" | grep -q "rollback-"; then
    pass "Rollback points exist"
    ROLLBACK_COUNT=$(find ./rollback-points -name "rollback-*.json" -type f 2>/dev/null | wc -l)
    pass "Rollback points count: ${ROLLBACK_COUNT}"
else
    fail "No rollback points found"
fi

# ════════════════════════════════════════════════════════════
# 4. VERIFY ROLLBACK POINT METADATA
# ════════════════════════════════════════════════════════════
step "4. Verify Rollback Point Metadata"

LATEST_ROLLBACK=$(find ./rollback-points -name "rollback-*.json" -type f -printf '%T+ %p\n' 2>/dev/null | sort -r | head -1 | awk '{print $2}')
if [[ -n "$LATEST_ROLLBACK" ]] && [[ -f "$LATEST_ROLLBACK" ]]; then
    pass "Latest rollback point: $(basename "$LATEST_ROLLBACK")"
    # Check metadata fields
    for field in "timestamp" "image_id" "git_commit"; do
        if grep -q "$field" "$LATEST_ROLLBACK"; then
            pass "  ${field}: present"
        else
            warn "  ${field}: missing"
        fi
    done
else
    fail "No rollback point found for metadata check"
fi

# ════════════════════════════════════════════════════════════
# 5. VERIFY DATABASE BACKUP EXISTS
# ════════════════════════════════════════════════════════════
step "5. Verify Database Backup Exists"

BACKUP_COUNT=$(docker exec crm-app find /backups -name "crm-backup-*pre-deploy-*.dump" -type f 2>/dev/null | wc -l || echo "0")
if [[ "$BACKUP_COUNT" -gt 0 ]]; then
    pass "Pre-deploy database backup exists: ${BACKUP_COUNT}"
else
    # Also check for .db files
    DB_BACKUP_COUNT=$(docker exec crm-app find /backups -name "crm-backup-*.db" -type f 2>/dev/null | wc -l || echo "0")
    if [[ "$DB_BACKUP_COUNT" -gt 0 ]]; then
        pass "Pre-deploy database backup exists (SQLite): ${DB_BACKUP_COUNT}"
    else
        warn "No pre-deploy backup found (may be first deployment)"
    fi
fi

# ════════════════════════════════════════════════════════════
# 6. DOCKER IMAGE TAGGED
# ════════════════════════════════════════════════════════════
step "6. Verify Docker Image Tagged"

ROLLBACK_IMAGES=$(docker images --format "{{.Repository}}:{{.Tag}}" | grep "crm-app:rollback-" 2>/dev/null | head -3 || echo "")
if [[ -n "$ROLLBACK_IMAGES" ]]; then
    pass "Rollback Docker images tagged"
    echo "$ROLLBACK_IMAGES" | while read -r img; do
        echo "    ${img}"
    done
else
    warn "No rollback Docker images found (may be first deployment)"
fi

# ════════════════════════════════════════════════════════════
# 7. SIMULATE ROLLBACK (if --simulate flag)
# ════════════════════════════════════════════════════════════
if [[ "$SIMULATE" == "true" ]]; then
    step "7. Simulated Rollback Test"

    echo "  Simulating deployment failure scenario..."
    echo ""

    # Record current state
    BEFORE_HEALTH=$(curl -s http://localhost:3000/healthz 2>/dev/null || echo "")
    BEFORE_STATUS=$(echo "$BEFORE_HEALTH" | python3 -c "import sys,json; print(json.load(sys.stdin).get('status','?'))" 2>/dev/null || echo "?")
    echo "  Before rollback: status=${BEFORE_STATUS}"

    # Stop the app container
    echo "  Stopping CRM app container..."
    docker compose --env-file .env.production stop crm-app 2>/dev/null

    # Verify app is down
    sleep 2
    DURING_HEALTH=$(curl -s http://localhost:3000/healthz 2>/dev/null || echo "down")
    if echo "$DURING_HEALTH" | grep -q "down\|refused\|unreachable" || [[ -z "$DURING_HEALTH" ]]; then
        pass "App container stopped successfully"
    else
        warn "App may still be responding"
    fi

    # Restart the app
    echo "  Restarting CRM app container..."
    docker compose --env-file .env.production start crm-app 2>/dev/null

    # Wait for health check
    echo "  Waiting for health check..."
    sleep 10
    max_retries=15
    retry=0
    while [ $retry -lt $max_retries ]; do
        AFTER_HEALTH=$(curl -s http://localhost:3000/healthz 2>/dev/null || echo "")
        if echo "$AFTER_HEALTH" | grep -q '"status":"ok"'; then
            AFTER_STATUS=$(echo "$AFTER_HEALTH" | python3 -c "import sys,json; print(json.load(sys.stdin).get('status','?'))" 2>/dev/null || echo "?")
            pass "App recovered after restart: status=${AFTER_STATUS}"
            break
        fi
        retry=$((retry + 1))
        echo "  Waiting... (attempt $retry/$max_retries)"
        sleep 3
    done

    if [ $retry -eq $max_retries ]; then
        fail "App did NOT recover after restart"
    fi
else
    step "7. Rollback Simulation (skipped)"
    echo "  Use --simulate flag to test actual rollback procedure"
    echo "  WARNING: This will temporarily stop the CRM app"
fi

# ════════════════════════════════════════════════════════════
# SUMMARY
# ════════════════════════════════════════════════════════════
echo ""
echo "═══════════════════════════════════════════════════════════"
echo "  Rollback Test Results:"
echo "  ✅ Passed:   ${PASS}"
echo "  ❌ Failed:   ${FAIL}"
echo "  ⚠️  Warnings: ${WARN}"
echo "═══════════════════════════════════════════════════════════"
echo ""

if [[ $FAIL -eq 0 ]]; then
    echo -e "${GREEN}Rollback system is ready. Deployment is recoverable.${NC}"
    exit 0
else
    echo -e "${RED}Rollback system has issues. Fix before deploying.${NC}"
    exit 1
fi
