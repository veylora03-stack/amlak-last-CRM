#!/bin/bash
# ──────────────────────────────────────────────────────────────
# CRM v1.1 — External Backup Upload Script
# Uploads database backups to external storage (S3, SFTP, or local)
# Usage: ./backup-upload.sh [command]
# Commands:
#   upload [file]     - Upload latest or specific backup
#   list              - List remote backups
#   verify            - Verify upload configuration
# ──────────────────────────────────────────────────────────────
set -euo pipefail

# ── Configuration ──
BACKUP_DIR="${BACKUP_DIR:-/backups}"

# ── S3 Compatible Storage ──
# Set these in .env.production or environment
S3_ENDPOINT="${S3_ENDPOINT:-}"          # e.g., https://s3.ir-thr-at1.arvanstorage.com
S3_BUCKET="${S3_BUCKET:-}"              # e.g., crm-backups
S3_ACCESS_KEY="${S3_ACCESS_KEY:-}"
S3_SECRET_KEY="${S3_SECRET_KEY:-}"
S3_REGION="${S3_REGION:-default}"

# ── SFTP Remote Server ──
# Set these in .env.production or environment
SFTP_HOST="${SFTP_HOST:-}"
SFTP_PORT="${SFTP_PORT:-22}"
SFTP_USER="${SFTP_USER:-}"
SFTP_PATH="${SFTP_PATH:-/backups/crm}"

# ── Local Copy (fallback) ──
LOCAL_COPY_DIR="${LOCAL_COPY_DIR:-/mnt/backup-drive/crm}"

# ── Colors ──
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

log_info()  { echo -e "${GREEN}[INFO]${NC} $*"; }
log_warn()  { echo -e "${YELLOW}[WARN]${NC} $*"; }
log_error() { echo -e "${RED}[ERROR]${NC} $*"; }
log_step()  { echo -e "${BLUE}[STEP]${NC} $*"; "

# ── Determine upload method ──
get_upload_method() {
    if [[ -n "$S3_ENDPOINT" && -n "$S3_BUCKET" && -n "$S3_ACCESS_KEY" && -n "$S3_SECRET_KEY" ]]; then
        echo "s3"
    elif [[ -n "$SFTP_HOST" && -n "$SFTP_USER" ]]; then
        echo "sftp"
    else
        echo "local"
    fi
}

# ── Find latest backup ──
find_latest_backup() {
    local latest
    latest=$(find "$BACKUP_DIR" -name "crm-backup-*.dump" -type f -printf '%T+ %p\n' 2>/dev/null | sort -r | head -1 | awk '{print $2}')
    if [[ -z "$latest" ]]; then
        # Try .sql.gz format too
        latest=$(find "$BACKUP_DIR" -name "crm-backup-*.sql.gz" -type f -printf '%T+ %p\n' 2>/dev/null | sort -r | head -1 | awk '{print $2}')
    fi
    echo "$latest"
}

# ── Upload to S3 ──
upload_to_s3() {
    local filepath="$1"
    local filename=$(basename "$filepath")

    log_step "Uploading to S3: ${S3_BUCKET}/${filename}"

    if ! command -v aws &> /dev/null; then
        log_error "AWS CLI not installed. Install with: apt-get install awscli"
        log_info "Alternatively, use the Python boto3 library."
        return 1
    fi

    # Configure AWS CLI for S3-compatible storage
    export AWS_ACCESS_KEY_ID="$S3_ACCESS_KEY"
    export AWS_SECRET_ACCESS_KEY="$S3_SECRET_KEY"
    export AWS_DEFAULT_REGION="$S3_REGION"

    local s3_path="s3://${S3_BUCKET}/crm-backups/$(date +%Y/%m)/${filename}"

    if aws s3 cp "$filepath" "$s3_path" \
        --endpoint-url="$S3_ENDPOINT" \
        --no-progress 2>&1; then
        log_info "Upload to S3 successful: ${s3_path}"
        return 0
    else
        log_error "S3 upload failed."
        return 1
    fi
}

# ── Upload via SFTP ──
upload_to_sftp() {
    local filepath="$1"
    local filename=$(basename "$filepath")

    log_step "Uploading to SFTP: ${SFTP_HOST}:${SFTP_PATH}/${filename}"

    # Create remote directory if needed
    ssh -p "$SFTP_PORT" -o StrictHostKeyChecking=accept-new \
        "${SFTP_USER}@${SFTP_HOST}" \
        "mkdir -p ${SFTP_PATH}/$(date +%Y/%m)" 2>/dev/null || true

    # Upload file
    if scp -P "$SFTP_PORT" \
        -o StrictHostKeyChecking=accept-new \
        "$filepath" \
        "${SFTP_USER}@${SFTP_HOST}:${SFTP_PATH}/$(date +%Y/%m)/${filename}" 2>&1; then
        log_info "Upload to SFTP successful."
        return 0
    else
        log_error "SFTP upload failed."
        return 1
    fi
}

# ── Local copy ──
upload_to_local() {
    local filepath="$1"
    local filename=$(basename "$filepath")

    log_step "Copying to local backup: ${LOCAL_COPY_DIR}/${filename}"

    mkdir -p "$LOCAL_COPY_DIR"

    if cp "$filepath" "${LOCAL_COPY_DIR}/${filename}" 2>&1; then
        log_info "Local copy successful."
        return 0
    else
        log_error "Local copy failed."
        return 1
    fi
}

# ── Upload command ──
cmd_upload() {
    local filepath="${1:-}"

    if [[ -z "$filepath" ]]; then
        filepath=$(find_latest_backup)
        if [[ -z "$filepath" ]]; then
            log_error "No backup found to upload."
            exit 1
        fi
        log_info "Using latest backup: $(basename "$filepath")"
    fi

    if [[ ! -f "$filepath" ]]; then
        log_error "Backup file not found: $filepath"
        exit 1
    fi

    local method
    method=$(get_upload_method)

    case "$method" in
        s3)
            log_info "Upload method: S3 Compatible (${S3_ENDPOINT})"
            upload_to_s3 "$filepath"
            ;;
        sftp)
            log_info "Upload method: SFTP (${SFTP_HOST})"
            upload_to_sftp "$filepath"
            ;;
        local)
            log_info "Upload method: Local copy (${LOCAL_COPY_DIR})"
            upload_to_local "$filepath"
            ;;
    esac
}

# ── List remote backups ──
cmd_list() {
    local method
    method=$(get_upload_method)

    case "$method" in
        s3)
            log_info "Listing S3 backups..."
            if command -v aws &> /dev/null; then
                export AWS_ACCESS_KEY_ID="$S3_ACCESS_KEY"
                export AWS_SECRET_ACCESS_KEY="$S3_SECRET_KEY"
                export AWS_DEFAULT_REGION="$S3_REGION"
                aws s3 ls "s3://${S3_BUCKET}/crm-backups/" \
                    --endpoint-url="$S3_ENDPOINT" \
                    --recursive 2>&1 || log_warn "Failed to list S3 backups."
            else
                log_warn "AWS CLI not available."
            fi
            ;;
        sftp)
            log_info "Listing SFTP backups..."
            ssh -p "$SFTP_PORT" "${SFTP_USER}@${SFTP_HOST}" \
                "ls -lh ${SFTP_PATH}/" 2>&1 || log_warn "Failed to list SFTP backups."
            ;;
        local)
            log_info "Listing local backup copies..."
            ls -lh "$LOCAL_COPY_DIR" 2>&1 || log_warn "No local backup directory."
            ;;
    esac
}

# ── Verify configuration ──
cmd_verify() {
    local method
    method=$(get_upload_method)

    echo "=== External Backup Configuration ==="
    echo ""
    echo "  Upload method: ${method}"

    case "$method" in
        s3)
            echo "  S3 Endpoint:   ${S3_ENDPOINT:-not set}"
            echo "  S3 Bucket:     ${S3_BUCKET:-not set}"
            echo "  S3 Access Key: ${S3_ACCESS_KEY:+set (hidden)}"
            echo "  S3 Secret Key: ${S3_SECRET_KEY:+set (hidden)}"
            echo "  S3 Region:     ${S3_REGION:-default}"
            echo ""
            if command -v aws &> /dev/null; then
                echo "  AWS CLI:       installed"
            else
                echo "  AWS CLI:       NOT installed"
                echo "  Install:       apt-get install awscli"
            fi
            ;;
        sftp)
            echo "  SFTP Host:     ${SFTP_HOST:-not set}"
            echo "  SFTP Port:     ${SFTP_PORT:-22}"
            echo "  SFTP User:     ${SFTP_USER:-not set}"
            echo "  SFTP Path:     ${SFTP_PATH:-/backups/crm}"
            ;;
        local)
            echo "  Local Dir:     ${LOCAL_COPY_DIR}"
            echo ""
            if [[ -d "$LOCAL_COPY_DIR" ]]; then
                echo "  Directory:     exists"
            else
                echo "  Directory:     does NOT exist (will be created)"
            fi
            ;;
    esac

    echo ""
    echo "  Status: $(
        case "$method" in
            s3)   echo 'S3 credentials configured' ;;
            sftp) echo 'SFTP configured' ;;
            local) echo 'No external storage configured — using local copy fallback' ;;
        esac
    )"
}

# ── Main ──
case "${1:-}" in
    upload)
        cmd_upload "${2:-}"
        ;;
    list)
        cmd_list
        ;;
    verify)
        cmd_verify
        ;;
    *)
        echo "CRM v1.1 — External Backup Upload"
        echo ""
        echo "Usage:"
        echo "  $0 upload [file]     - Upload latest or specific backup"
        echo "  $0 list              - List remote backups"
        echo "  $0 verify            - Verify upload configuration"
        echo ""
        echo "Configuration (set in .env.production):"
        echo "  S3_ENDPOINT     - S3-compatible endpoint URL"
        echo "  S3_BUCKET       - S3 bucket name"
        echo "  S3_ACCESS_KEY   - S3 access key"
        echo "  S3_SECRET_KEY   - S3 secret key"
        echo "  SFTP_HOST       - SFTP server hostname"
        echo "  SFTP_USER       - SFTP username"
        echo "  SFTP_PATH       - SFTP remote path"
        exit 1
        ;;
esac
