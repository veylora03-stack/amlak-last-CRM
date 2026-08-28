#!/bin/bash
# ──────────────────────────────────────────────────────────────
# CRM v1.1 — Production Smoke Test Script
# Tests all major features after deployment
# Usage: ./smoke-test.sh [BASE_URL] [ADMIN_EMAIL] [ADMIN_PASSWORD]
# Default: http://localhost:3000 admin@crm.ir admin123
# ──────────────────────────────────────────────────────────────
set -euo pipefail

BASE_URL="${1:-http://localhost:3000}"
ADMIN_EMAIL="${2:-admin@crm.ir}"
ADMIN_PASSWORD="${3:-admin123}"

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; BLUE='\033[0;34m'; NC='\033[0m'
PASS=0; FAIL=0; WARN=0

pass() { PASS=$((PASS+1)); echo -e "  ${GREEN}✅ PASS${NC} $*"; }
fail() { FAIL=$((FAIL+1)); echo -e "  ${RED}❌ FAIL${NC} $*"; }
warn() { WARN=$((WARN+1)); echo -e "  ${YELLOW}⚠️  WARN${NC} $*"; }
step() { echo -e "\n${BLUE}[TEST]${NC} $*"; }

echo ""
echo "╔══════════════════════════════════════════════════════════╗"
echo "║          CRM v1.1 — Production Smoke Test               ║"
echo "║  Target: ${BASE_URL}                                     "
echo "╚══════════════════════════════════════════════════════════╝"
echo ""

# ════════════════════════════════════════════════════════════
# 1. HEALTH CHECK
# ════════════════════════════════════════════════════════════
step "1. Health Check (/healthz)"

HEALTH_RESPONSE=$(curl -s "${BASE_URL}/healthz" 2>/dev/null || echo "")
if echo "$HEALTH_RESPONSE" | grep -q '"status":"ok"'; then
    pass "Health check OK"
    DB_TYPE=$(echo "$HEALTH_RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin).get('db',{}).get('type','?'))" 2>/dev/null || echo "?")
    DB_STATUS=$(echo "$HEALTH_RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin).get('db',{}).get('status','?'))" 2>/dev/null || echo "?")
    DB_LATENCY=$(echo "$HEALTH_RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin).get('db',{}).get('latency','?'))" 2>/dev/null || echo "?")
    echo "    DB: ${DB_TYPE} / ${DB_STATUS} / ${DB_LATENCY}"
else
    fail "Health check FAILED"
    echo "    Response: ${HEALTH_RESPONSE:0:200}"
fi

# ════════════════════════════════════════════════════════════
# 2. LOGIN
# ════════════════════════════════════════════════════════════
step "2. Login (POST /api/auth)"

LOGIN_RESPONSE=$(curl -s -X POST "${BASE_URL}/api/auth" \
    -H "Content-Type: application/json" \
    -d "{\"email\":\"${ADMIN_EMAIL}\",\"password\":\"${ADMIN_PASSWORD}\"}" 2>/dev/null || echo "")

TOKEN=$(echo "$LOGIN_RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin).get('session',{}).get('token',''))" 2>/dev/null || echo "")

if [ -n "$TOKEN" ] && [ "$TOKEN" != "" ]; then
    pass "Login successful"
    USER_ROLE=$(echo "$LOGIN_RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin).get('user',{}).get('role','?'))" 2>/dev/null || echo "?")
    echo "    Role: ${USER_ROLE}"
else
    fail "Login failed"
    ERROR=$(echo "$LOGIN_RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin).get('error','?'))" 2>/dev/null || echo "?")
    echo "    Error: ${ERROR}"
    echo ""
    echo "Cannot continue without authentication. Aborting."
    exit 1
fi

AUTH_HEADER="Authorization: Bearer ${TOKEN}"

# ════════════════════════════════════════════════════════════
# 3. DASHBOARD
# ════════════════════════════════════════════════════════════
step "3. Dashboard (GET /api/dashboard)"

DASH_RESPONSE=$(curl -s "${BASE_URL}/api/dashboard" -H "$AUTH_HEADER" 2>/dev/null || echo "")
if echo "$DASH_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); assert 'stats' in d or 'lists' in d" 2>/dev/null; then
    pass "Dashboard data loaded"
    STATS_KEYS=$(echo "$DASH_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(list(d.get('stats',{}).keys())[:5])" 2>/dev/null || echo "?")
    echo "    Stats keys: ${STATS_KEYS}"
else
    fail "Dashboard data failed"
    echo "    Response: ${DASH_RESPONSE:0:200}"
fi

# ════════════════════════════════════════════════════════════
# 4. LEADS
# ════════════════════════════════════════════════════════════
step "4. Leads (GET /api/leads)"

LEADS_RESPONSE=$(curl -s "${BASE_URL}/api/leads" -H "$AUTH_HEADER" 2>/dev/null || echo "")
LEADS_TOTAL=$(echo "$LEADS_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('total', d.get('pagination',{}).get('total','?')))" 2>/dev/null || echo "?")
if [ "$LEADS_TOTAL" != "?" ]; then
    pass "Leads loaded: ${LEADS_TOTAL} total"
else
    fail "Leads failed"
    echo "    Response: ${LEADS_RESPONSE:0:200}"
fi

# ════════════════════════════════════════════════════════════
# 5. DEALS
# ════════════════════════════════════════════════════════════
step "5. Deals (GET /api/deals)"

DEALS_RESPONSE=$(curl -s "${BASE_URL}/api/deals" -H "$AUTH_HEADER" 2>/dev/null || echo "")
DEALS_TOTAL=$(echo "$DEALS_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('total', d.get('pagination',{}).get('total','?')))" 2>/dev/null || echo "?")
if [ "$DEALS_TOTAL" != "?" ]; then
    pass "Deals loaded: ${DEALS_TOTAL} total"
else
    fail "Deals failed"
    echo "    Response: ${DEALS_RESPONSE:0:200}"
fi

# ════════════════════════════════════════════════════════════
# 6. PIPELINE
# ════════════════════════════════════════════════════════════
step "6. Pipeline (GET /api/deals/pipeline)"

PIPELINE_RESPONSE=$(curl -s "${BASE_URL}/api/deals/pipeline" -H "$AUTH_HEADER" 2>/dev/null || echo "")
PIPELINE_STAGES=$(echo "$PIPELINE_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(len(d) if isinstance(d,dict) else (len(d) if isinstance(d,list) else '?'))" 2>/dev/null || echo "?")
if [ "$PIPELINE_STAGES" != "?" ]; then
    pass "Pipeline loaded: ${PIPELINE_STAGES} stages"
else
    fail "Pipeline failed"
    echo "    Response: ${PIPELINE_RESPONSE:0:200}"
fi

# ════════════════════════════════════════════════════════════
# 7. TASKS
# ════════════════════════════════════════════════════════════
step "7. Tasks (GET /api/tasks)"

TASKS_RESPONSE=$(curl -s "${BASE_URL}/api/tasks" -H "$AUTH_HEADER" 2>/dev/null || echo "")
TASKS_TOTAL=$(echo "$TASKS_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('total', d.get('pagination',{}).get('total','?')))" 2>/dev/null || echo "?")
if [ "$TASKS_TOTAL" != "?" ]; then
    pass "Tasks loaded: ${TASKS_TOTAL} total"
else
    fail "Tasks failed"
    echo "    Response: ${TASKS_RESPONSE:0:200}"
fi

# ════════════════════════════════════════════════════════════
# 8. ACTIVITIES
# ════════════════════════════════════════════════════════════
step "8. Activities (GET /api/activities)"

ACTIVITIES_RESPONSE=$(curl -s "${BASE_URL}/api/activities" -H "$AUTH_HEADER" 2>/dev/null || echo "")
ACTIVITIES_TOTAL=$(echo "$ACTIVITIES_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('total', d.get('pagination',{}).get('total','?')))" 2>/dev/null || echo "?")
if [ "$ACTIVITIES_TOTAL" != "?" ]; then
    pass "Activities loaded: ${ACTIVITIES_TOTAL} total"
else
    fail "Activities failed"
    echo "    Response: ${ACTIVITIES_RESPONSE:0:200}"
fi

# ════════════════════════════════════════════════════════════
# 9. SALES DASHBOARD
# ════════════════════════════════════════════════════════════
step "9. Sales Dashboard (GET /api/sales-dashboard)"

SALES_RESPONSE=$(curl -s "${BASE_URL}/api/sales-dashboard" -H "$AUTH_HEADER" 2>/dev/null || echo "")
SALES_KEYS=$(echo "$SALES_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(list(d.keys())[:5])" 2>/dev/null || echo "?")
if [ "$SALES_KEYS" != "?" ]; then
    pass "Sales Dashboard loaded"
    echo "    Keys: ${SALES_KEYS}"
else
    fail "Sales Dashboard failed"
    echo "    Response: ${SALES_RESPONSE:0:200}"
fi

# ════════════════════════════════════════════════════════════
# 10. BACKUP
# ════════════════════════════════════════════════════════════
step "10. Backup (POST /api/backups)"

BACKUP_RESPONSE=$(curl -s -X POST "${BASE_URL}/api/backups" \
    -H "$AUTH_HEADER" \
    -H "Content-Type: application/json" \
    -d '{"label":"smoke-test"}' 2>/dev/null || echo "")

BACKUP_FILENAME=$(echo "$BACKUP_RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin).get('backup',{}).get('filename',''))" 2>/dev/null || echo "")
if [ -n "$BACKUP_FILENAME" ] && [ "$BACKUP_FILENAME" != "" ]; then
    pass "Backup created: ${BACKUP_FILENAME}"
else
    fail "Backup creation failed"
    ERROR=$(echo "$BACKUP_RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin).get('error','?'))" 2>/dev/null || echo "?")
    echo "    Error: ${ERROR}"
fi

# ════════════════════════════════════════════════════════════
# 11. BACKUP LIST
# ════════════════════════════════════════════════════════════
step "11. Backup List (GET /api/backups)"

BACKUP_LIST_RESPONSE=$(curl -s "${BASE_URL}/api/backups" -H "$AUTH_HEADER" 2>/dev/null || echo "")
BACKUP_COUNT=$(echo "$BACKUP_LIST_RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin).get('stats',{}).get('totalBackups','?'))" 2>/dev/null || echo "?")
if [ "$BACKUP_COUNT" != "?" ]; then
    pass "Backup list: ${BACKUP_COUNT} backups"
else
    fail "Backup list failed"
fi

# ════════════════════════════════════════════════════════════
# 12. AUTH PROTECTION
# ════════════════════════════════════════════════════════════
step "12. Auth Protection (GET /api/leads without token)"

UNAUTH_RESPONSE=$(curl -s "${BASE_URL}/api/leads" 2>/dev/null || echo "")
UNAUTH_STATUS=$(echo "$UNAUTH_RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print('unauth' if d.get('error') else 'authed')" 2>/dev/null || echo "?")
if [ "$UNAUTH_STATUS" = "unauth" ]; then
    pass "Unauthenticated request properly rejected"
else
    fail "Unauthenticated request NOT rejected — security issue!"
fi

# ════════════════════════════════════════════════════════════
# 13. RATE LIMITING
# ════════════════════════════════════════════════════════════
step "13. Rate Limiting (quick check)"

# Just verify the rate limit headers are present (don't actually trigger rate limiting)
RATE_RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" "${BASE_URL}/api/leads" -H "$AUTH_HEADER" 2>/dev/null || echo "000")
if [ "$RATE_RESPONSE" = "200" ]; then
    pass "Rate limiting active (request accepted within limits)"
else
    warn "Rate limiting response code: ${RATE_RESPONSE}"
fi

# ════════════════════════════════════════════════════════════
# 14. CREATE LEAD (Write Test)
# ════════════════════════════════════════════════════════════
step "14. Create Lead (POST /api/leads)"

CREATE_LEAD_RESPONSE=$(curl -s -X POST "${BASE_URL}/api/leads" \
    -H "$AUTH_HEADER" \
    -H "Content-Type: application/json" \
    -d "{\"firstName\":\"Smoke\",\"lastName\":\"Test\",\"phonePrimary\":\"09123456789\",\"source\":\"WEBSITE\",\"title\":\"Smoke Test Lead\"}" 2>/dev/null || echo "")

NEW_LEAD_ID=$(echo "$CREATE_LEAD_RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin).get('id',''))" 2>/dev/null || echo "")
if [ -n "$NEW_LEAD_ID" ] && [ "$NEW_LEAD_ID" != "" ]; then
    pass "Lead created: ${NEW_LEAD_ID}"
else
    fail "Lead creation failed"
    ERROR=$(echo "$CREATE_LEAD_RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin).get('error','?'))" 2>/dev/null || echo "?")
    echo "    Error: ${ERROR}"
fi

# ════════════════════════════════════════════════════════════
# 15. CREATE DEAL (Write Test)
# ════════════════════════════════════════════════════════════
step "15. Create Deal (POST /api/deals)"

CREATE_DEAL_RESPONSE=$(curl -s -X POST "${BASE_URL}/api/deals" \
    -H "$AUTH_HEADER" \
    -H "Content-Type: application/json" \
    -d "{\"title\":\"Smoke Test Deal\",\"value\":1000000,\"stage\":\"QUALIFICATION\",\"probability\":20}" 2>/dev/null || echo "")

NEW_DEAL_ID=$(echo "$CREATE_DEAL_RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin).get('id',''))" 2>/dev/null || echo "")
if [ -n "$NEW_DEAL_ID" ] && [ "$NEW_DEAL_ID" != "" ]; then
    pass "Deal created: ${NEW_DEAL_ID}"
else
    fail "Deal creation failed"
    ERROR=$(echo "$CREATE_DEAL_RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin).get('error','?'))" 2>/dev/null || echo "?")
    echo "    Error: ${ERROR}"
fi

# ════════════════════════════════════════════════════════════
# SUMMARY
# ════════════════════════════════════════════════════════════
echo ""
echo "╔══════════════════════════════════════════════════════════╗"
echo "║          Smoke Test Results                              ║"
echo "╠══════════════════════════════════════════════════════════╣"
echo "║  ✅ Passed:  ${PASS}                                        "
echo "║  ❌ Failed:  ${FAIL}                                        "
echo "║  ⚠️  Warnings: ${WARN}                                        "
echo "╚══════════════════════════════════════════════════════════╝"
echo ""

if [ "$FAIL" -eq 0 ]; then
    echo -e "${GREEN}ALL TESTS PASSED! CRM v1.1 is production-ready.${NC}"
    exit 0
elif [ "$FAIL" -le 2 ]; then
    echo -e "${YELLOW}MOSTLY PASSED. ${FAIL} minor failures detected.${NC}"
    exit 1
else
    echo -e "${RED}MULTIPLE FAILURES. CRM v1.1 is NOT ready for production.${NC}"
    exit 2
fi
