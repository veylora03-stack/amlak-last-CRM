#!/bin/bash
# ──────────────────────────────────────────────────────────────
# CRM v1.1 — Deployment Verification Script
# Comprehensive verification of all production services
# Usage: ./scripts/verify-deployment.sh [BASE_URL]
# Default: http://localhost:3000 (internal), https://DOMAIN (external)
# ──────────────────────────────────────────────────────────────
set -euo pipefail

BASE_URL="${1:-http://localhost:3000}"

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; BLUE='\033[0;34m'; NC='\033[0m'
PASS=0; FAIL=0; WARN=0

pass() { PASS=$((PASS+1)); echo -e "  ${GREEN}✅${NC} $*"; }
fail() { FAIL=$((FAIL+1)); echo -e "  ${RED}❌${NC} $*"; }
warn() { WARN=$((WARN+1)); echo -e "  ${YELLOW}⚠️${NC} $*"; }
step() { echo -e "\n${BLUE}[VERIFY]${NC} $*"; }

echo ""
echo "═══════════════════════════════════════════════════════════"
echo "  CRM v1.1 — Deployment Verification"
echo "  Target: ${BASE_URL}"
echo "═══════════════════════════════════════════════════════════"
echo ""

# ════════════════════════════════════════════════════════════
# 1. DOCKER CONTAINERS
# ════════════════════════════════════════════════════════════
step "1. Docker Containers"

if command -v docker &> /dev/null; then
    # Check all CRM containers
    for container in crm-postgres crm-app crm-caddy; do
        if docker ps --format '{{.Names}}' | grep -q "^${container}$"; then
            STATUS=$(docker inspect --format='{{.State.Status}}' "$container" 2>/dev/null || echo "unknown")
            UPTIME=$(docker inspect --format='{{.State.StartedAt}}' "$container" 2>/dev/null || echo "unknown")
            pass "${container}: ${STATUS} (started: ${UPTIME})"
        else
            fail "${container}: NOT RUNNING"
        fi
    done

    # Check container health
    for container in crm-postgres crm-app crm-caddy; do
        HEALTH=$(docker inspect --format='{{.State.Health.Status}}' "$container" 2>/dev/null || echo "no healthcheck")
        case "$HEALTH" in
            healthy) pass "${container} health: ${HEALTH}" ;;
            unhealthy) fail "${container} health: ${HEALTH}" ;;
            starting) warn "${container} health: ${HEALTH}" ;;
            *) warn "${container} health: ${HEALTH}" ;;
        esac
    done
else
    fail "Docker not available — cannot verify containers"
fi

# ════════════════════════════════════════════════════════════
# 2. POSTGRESQL DATABASE
# ════════════════════════════════════════════════════════════
step "2. PostgreSQL Database"

if docker exec crm-postgres pg_isready -U crm_user -d crm_production &>/dev/null; then
    pass "PostgreSQL: accepting connections"
else
    fail "PostgreSQL: NOT accepting connections"
fi

# Check database size
DB_SIZE=$(docker exec crm-postgres psql -U crm_user -d crm_production -t -c \
    "SELECT pg_size_pretty(pg_database_size('crm_production'));" 2>/dev/null | xargs || echo "unknown")
if [[ "$DB_SIZE" != "unknown" ]]; then
    pass "Database size: ${DB_SIZE}"
else
    warn "Could not determine database size"
fi

# Check connection count
CONN_COUNT=$(docker exec crm-postgres psql -U crm_user -d crm_production -t -c \
    "SELECT count(*) FROM pg_stat_activity WHERE datname = 'crm_production';" 2>/dev/null | xargs || echo "unknown")
if [[ "$CONN_COUNT" != "unknown" ]]; then
    pass "Active connections: ${CONN_COUNT}"
fi

# ════════════════════════════════════════════════════════════
# 3. PRISMA MIGRATION STATUS
# ════════════════════════════════════════════════════════════
step "3. Prisma Migration Status"

MIGRATION_STATUS=$(docker exec crm-app npx prisma migrate status --schema prisma/schema.production.prisma 2>&1 || echo "failed")
if echo "$MIGRATION_STATUS" | grep -q "up to date"; then
    pass "Migrations: up to date"
elif echo "$MIGRATION_STATUS" | grep -q "following migration"; then
    fail "Migrations: PENDING — some migrations not applied"
    echo "    Run: ./deploy.sh migrate"
else
    warn "Could not determine migration status"
fi

# ════════════════════════════════════════════════════════════
# 4. APPLICATION HEALTH
# ════════════════════════════════════════════════════════════
step "4. Application Health (/healthz)"

HEALTH_RESPONSE=$(curl -s "${BASE_URL}/healthz" 2>/dev/null || echo "")
if echo "$HEALTH_RESPONSE" | grep -q '"status":"ok"'; then
    pass "Health check: OK"
    # Parse details
    DB_TYPE=$(echo "$HEALTH_RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin).get('db',{}).get('type','?'))" 2>/dev/null || echo "?")
    DB_STATUS=$(echo "$HEALTH_RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin).get('db',{}).get('status','?'))" 2>/dev/null || echo "?")
    DB_LATENCY=$(echo "$HEALTH_RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin).get('db',{}).get('latency','?'))" 2>/dev/null || echo "?")
    echo "    DB: ${DB_TYPE} / ${DB_STATUS} / ${DB_LATENCY}"

    # Check for warnings
    WARNINGS=$(echo "$HEALTH_RESPONSE" | python3 -c "import sys,json; w=json.load(sys.stdin).get('warnings',[]); print(len(w))" 2>/dev/null || echo "0")
    if [[ "$WARNINGS" != "0" ]]; then
        warn "Health endpoint has ${WARNINGS} warning(s)"
        echo "$HEALTH_RESPONSE" | python3 -c "import sys,json; [print(f'    - {w}') for w in json.load(sys.stdin).get('warnings',[])]" 2>/dev/null
    fi
else
    fail "Health check: FAILED"
    echo "    Response: ${HEALTH_RESPONSE:0:200}"
fi

# ════════════════════════════════════════════════════════════
# 5. HTTPS / SSL
# ════════════════════════════════════════════════════════════
step "5. HTTPS / SSL Configuration"

if [[ "$BASE_URL" == https://* ]]; then
    # Check HTTP redirect
    HTTP_URL="${BASE_URL/https:/http:}"
    HTTP_STATUS=$(curl -s -o /dev/null -w "%{http_code}" "${HTTP_URL}" 2>/dev/null || echo "000")
    if [[ "$HTTP_STATUS" == "301" ]] || [[ "$HTTP_STATUS" == "302" ]]; then
        pass "HTTP→HTTPS redirect: working (${HTTP_STATUS})"
    else
        warn "HTTP→HTTPS redirect: status ${HTTP_STATUS}"
    fi

    # Check SSL certificate
    SSL_EXPIRY=$(echo | openssl s_client -servername "${BASE_URL#https://}" -connect "${BASE_URL#https://}:443" 2>/dev/null | openssl x509 -noout -enddate 2>/dev/null | cut -d= -f2 || echo "unknown")
    if [[ "$SSL_EXPIRY" != "unknown" ]]; then
        pass "SSL certificate expires: ${SSL_EXPIRY}"
    else
        warn "Could not check SSL certificate"
    fi

    # Check HSTS header
    HSTS=$(curl -sI "${BASE_URL}" 2>/dev/null | grep -i "strict-transport-security" || echo "")
    if [[ -n "$HSTS" ]]; then
        pass "HSTS header: present"
    else
        warn "HSTS header: not found"
    fi
else
    warn "HTTPS not tested (BASE_URL is not HTTPS)"
    warn "Set CRM_DOMAIN in .env.production for HTTPS"
fi

# ════════════════════════════════════════════════════════════
# 6. SECURITY HEADERS
# ════════════════════════════════════════════════════════════
step "6. Security Headers"

HEADERS=$(curl -sI "${BASE_URL}/healthz" 2>/dev/null || echo "")

for header in "X-Content-Type-Options" "X-Frame-Options" "X-XSS-Protection" "Referrer-Policy" "Content-Security-Policy"; do
    if echo "$HEADERS" | grep -qi "$header"; then
        pass "${header}: present"
    else
        warn "${header}: not found"
    fi
done

# ════════════════════════════════════════════════════════════
# 7. CADDY REVERSE PROXY
# ════════════════════════════════════════════════════════════
step "7. Caddy Reverse Proxy"

CADDY_VERSION=$(docker exec crm-caddy caddy version 2>/dev/null || echo "unknown")
if [[ "$CADDY_VERSION" != "unknown" ]]; then
    pass "Caddy version: ${CADDY_VERSION}"
else
    fail "Caddy: not running or not accessible"
fi

# ════════════════════════════════════════════════════════════
# 8. BACKUP SYSTEM
# ════════════════════════════════════════════════════════════
step "8. Backup System"

BACKUP_COUNT=$(docker exec crm-app find /backups -name "crm-backup-*.dump" -type f 2>/dev/null | wc -l || echo "0")
if [[ "$BACKUP_COUNT" -gt 0 ]]; then
    pass "Existing backups: ${BACKUP_COUNT}"
else
    warn "No backups found yet"
fi

# ════════════════════════════════════════════════════════════
# 9. RESOURCE USAGE
# ════════════════════════════════════════════════════════════
step "9. Resource Usage"

if command -v docker &> /dev/null; then
    echo "  Container Resources:"
    docker stats --no-stream --format "    {{.Name}}: CPU={{.CPUPerc}} RAM={{.MemUsage}}" \
        crm-app crm-postgres crm-caddy 2>/dev/null || warn "Could not get resource stats"
fi

# ════════════════════════════════════════════════════════════
# 10. FIREWALL
# ════════════════════════════════════════════════════════════
step "10. Firewall (UFW)"

if command -v ufw &> /dev/null; then
    UFW_STATUS=$(ufw status 2>/dev/null | head -1 || echo "unknown")
    if echo "$UFW_STATUS" | grep -q "active"; then
        pass "UFW: active"
    else
        warn "UFW: not active"
    fi
else
    warn "UFW not installed"
fi

# ════════════════════════════════════════════════════════════
# 11. FAIL2BAN
# ════════════════════════════════════════════════════════════
step "11. Fail2Ban"

if command -v fail2ban-client &> /dev/null; then
    F2B_STATUS=$(fail2ban-client status 2>/dev/null | head -1 || echo "unknown")
    if echo "$F2B_STATUS" | grep -q "running"; then
        pass "Fail2Ban: running"
        JAIL_COUNT=$(fail2ban-client status 2>/dev/null | grep "Number of jail" | awk '{print $NF}' || echo "0")
        pass "Active jails: ${JAIL_COUNT}"
    else
        warn "Fail2Ban: not running"
    fi
else
    warn "Fail2Ban not installed"
fi

# ════════════════════════════════════════════════════════════
# SUMMARY
# ════════════════════════════════════════════════════════════
echo ""
echo "═══════════════════════════════════════════════════════════"
echo "  Verification Results:"
echo "  ✅ Passed:   ${PASS}"
echo "  ❌ Failed:   ${FAIL}"
echo "  ⚠️  Warnings: ${WARN}"
echo "═══════════════════════════════════════════════════════════"
echo ""

if [[ $FAIL -eq 0 ]]; then
    echo -e "${GREEN}All verifications passed! Deployment is healthy.${NC}"
    exit 0
elif [[ $FAIL -le 3 ]]; then
    echo -e "${YELLOW}${FAIL} issues found. Review and fix before going live.${NC}"
    exit 1
else
    echo -e "${RED}${FAIL} issues found. Deployment is NOT ready for production.${NC}"
    exit 2
fi
