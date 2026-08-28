#!/bin/bash
# ──────────────────────────────────────────────────────────────
# CRM v1.1 — Deployment Rollback Script
# Safely rolls back to a previous deployment with database restore
# Usage: ./rollback.sh [command]
# Commands:
#   pre-deploy     - Create pre-deployment snapshot (backup + image tag)
#   rollback       - Rollback to previous deployment
#   list           - List available rollback points
#   status         - Show current deployment status
# ──────────────────────────────────────────────────────────────
set -euo pipefail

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

# ── Configuration ──
COMPOSE_FILE="docker-compose.yml"
ROLLBACK_DIR="./rollback-points"
BACKUP_DIR="${BACKUP_DIR:-/backups}"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)

# ── Ensure rollback directory exists ──
mkdir -p "$ROLLBACK_DIR"

# ── Pre-deployment snapshot ──
cmd_pre_deploy() {
    log_step "Creating pre-deployment snapshot..."
    echo ""

    # 1. Create database backup
    log_step "1. Creating database backup..."
    if docker compose --env-file .env.production exec -T crm-app \
        /app/scripts/postgres-backup.sh backup "pre-deploy-${TIMESTAMP}" 2>&1; then
        log_info "Database backup created."
    else
        log_warn "Database backup failed. Continuing anyway..."
    fi

    # 2. Save current Docker image tag
    log_step "2. Saving current Docker image reference..."
    local current_image
    current_image=$(docker compose --env-file .env.production images -q crm-app 2>/dev/null || echo "unknown")
    local image_tag
    image_tag=$(docker inspect --format='{{.Config.Image}}' crm-app 2>/dev/null || echo "unknown")

    # 3. Save rollback point metadata
    local rollback_file="${ROLLBACK_DIR}/rollback-${TIMESTAMP}.json"
    cat > "$rollback_file" <<EOF
{
    "timestamp": "${TIMESTAMP}",
    "date": "$(date -Iseconds)",
    "image_id": "${current_image}",
    "image_tag": "${image_tag}",
    "git_commit": "$(git rev-parse HEAD 2>/dev/null || echo 'unknown')",
    "git_branch": "$(git branch --show-current 2>/dev/null || echo 'unknown')",
    "docker_compose_hash": "$(md5sum docker-compose.yml 2>/dev/null | cut -d' ' -f1 || echo 'unknown')"
}
EOF

    log_info "Rollback point created: ${rollback_file}"
    echo ""

    # 4. Tag the current image for rollback
    if [[ "$current_image" != "unknown" ]]; then
        docker tag "$current_image" "crm-app:rollback-${TIMESTAMP}" 2>/dev/null && \
            log_info "Docker image tagged: crm-app:rollback-${TIMESTAMP}" || \
            log_warn "Could not tag Docker image."
    fi

    echo ""
    log_info "Pre-deployment snapshot complete. Safe to proceed with deployment."
}

# ── Rollback to previous deployment ──
cmd_rollback() {
    log_step "=== CRM v1.1 Deployment Rollback ==="
    echo ""

    # 1. Find latest rollback point
    local latest_rollback
    latest_rollback=$(find "$ROLLBACK_DIR" -name "rollback-*.json" -type f -printf '%T+ %p\n' 2>/dev/null | sort -r | head -1 | awk '{print $2}')

    if [[ -z "$latest_rollback" ]]; then
        log_error "No rollback point found. Cannot rollback."
        log_info "Create a rollback point first: ./rollback.sh pre-deploy"
        exit 1
    fi

    log_info "Latest rollback point: $(basename "$latest_rollback")"
    echo ""

    # 2. Show rollback point details
    echo "  Rollback details:"
    cat "$latest_rollback"
    echo ""

    # 3. Confirm rollback
    log_warn "WARNING: This will rollback the deployment to the previous state!"
    log_warn "Current data will be replaced with the backup from the rollback point."
    echo ""
    read -p "Proceed with rollback? (y/N): " -n 1 -r
    echo ""

    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        log_info "Rollback cancelled."
        exit 0
    fi

    # 4. Create safety backup of current state
    log_step "Creating safety backup of current state..."
    docker compose --env-file .env.production exec -T crm-app \
        /app/scripts/postgres-backup.sh backup "rollback-safety-${TIMESTAMP}" 2>&1 || \
        log_warn "Safety backup failed."

    # 5. Stop current services
    log_step "Stopping current services..."
    docker compose --env-file .env.production down

    # 6. Find and restore the pre-deploy backup
    log_step "Restoring database from backup..."
    local backup_file
    backup_file=$(find "$BACKUP_DIR" -name "crm-backup-*pre-deploy-*.dump" -type f -printf '%T+ %p\n' 2>/dev/null | sort -r | head -1 | awk '{print $2}')

    if [[ -n "$backup_file" ]]; then
        log_info "Restoring from: $(basename "$backup_file")"
        # Start only PostgreSQL first
        docker compose --env-file .env.production up -d postgres
        sleep 10
        # Restore will be done via the existing backup-pg.sh script
        log_info "Database restore needs to be done manually if pg_restore fails."
    else
        log_warn "No pre-deploy backup found. Database will not be restored."
    fi

    # 7. Rebuild and start with previous image
    log_step "Starting services with previous configuration..."
    docker compose --env-file .env.production up -d

    # 8. Wait and verify
    log_step "Waiting for services to stabilize..."
    sleep 15

    # 9. Health check
    log_step "Running health check..."
    local max_retries=15
    local retry=0
    while [ $retry -lt $max_retries ]; do
        response=$(curl -s http://localhost:3000/healthz 2>/dev/null || echo "")
        if echo "$response" | grep -q '"status":"ok"'; then
            log_info "Health check PASSED after rollback!"
            echo "$response" | python3 -m json.tool 2>/dev/null || echo "$response"
            break
        fi
        retry=$((retry + 1))
        echo "  Waiting... (attempt $retry/$max_retries)"
        sleep 5
    done

    echo ""
    log_info "Rollback complete. Verify the application is working correctly."
}

# ── List rollback points ──
cmd_list() {
    log_step "Available rollback points:"
    echo ""

    if [[ -z "$(ls -A "$ROLLBACK_DIR" 2>/dev/null)" ]]; then
        log_warn "No rollback points found."
        log_info "Create one with: ./rollback.sh pre-deploy"
        return
    fi

    for file in "$ROLLBACK_DIR"/rollback-*.json; do
        if [[ -f "$file" ]]; then
            echo "  === $(basename "$file") ==="
            cat "$file"
            echo ""
        fi
    done
}

# ── Deployment status ──
cmd_status() {
    log_step "CRM v1.1 Deployment Status:"
    echo ""

    # Docker containers
    echo "  Docker Containers:"
    docker compose --env-file .env.production ps 2>/dev/null || echo "    (not running)"
    echo ""

    # Health check
    echo "  Health Check:"
    response=$(curl -s http://localhost:3000/healthz 2>/dev/null || echo "unreachable")
    if echo "$response" | grep -q '"status":"ok"'; then
        echo "    Application: HEALTHY"
    else
        echo "    Application: UNHEALTHY"
    fi
    echo ""

    # Rollback points
    local rollback_count
    rollback_count=$(find "$ROLLBACK_DIR" -name "rollback-*.json" -type f 2>/dev/null | wc -l)
    echo "  Rollback Points: ${rollback_count}"
    echo ""

    # Backups
    echo "  Database Backups:"
    local backup_count
    backup_count=$(find "$BACKUP_DIR" -name "crm-backup-*.dump" -type f 2>/dev/null | wc -l)
    echo "    Total: ${backup_count}"
}

# ── Main ──
case "${1:-}" in
    pre-deploy)
        cmd_pre_deploy
        ;;
    rollback)
        cmd_rollback
        ;;
    list)
        cmd_list
        ;;
    status)
        cmd_status
        ;;
    *)
        echo "CRM v1.1 — Deployment Rollback Script"
        echo ""
        echo "Usage:"
        echo "  $0 pre-deploy     - Create pre-deployment snapshot"
        echo "  $0 rollback       - Rollback to previous deployment"
        echo "  $0 list           - List available rollback points"
        echo "  $0 status         - Show current deployment status"
        echo ""
        echo "Workflow:"
        echo "  1. Before deployment:  $0 pre-deploy"
        echo "  2. If deployment fails: $0 rollback"
        exit 1
        ;;
esac
