#!/bin/sh
# ──────────────────────────────────────────────────────────────
# CRM v1.1 — Docker Entrypoint Script
# Runs Prisma migrations before starting the Next.js server
# ──────────────────────────────────────────────────────────────
set -e

echo "=== CRM v1.1 Docker Entrypoint ==="
echo "NODE_ENV: $NODE_ENV"

# ── Determine Prisma schema ──
SCHEMA_FLAG=""
if [ -f "/app/prisma/schema.production.prisma" ]; then
  SCHEMA_FLAG="--schema prisma/schema.production.prisma"
  echo "Using production schema: prisma/schema.production.prisma"
else
  echo "Using default schema: prisma/schema.prisma"
fi

# ── Wait for PostgreSQL to be ready ──
if echo "$DATABASE_URL" | grep -q "postgresql"; then
  echo "Waiting for PostgreSQL to be ready..."
  max_retries=30
  retry=0
  while [ $retry -lt $max_retries ]; do
    if npx prisma db execute $SCHEMA_FLAG --stdin <<< "SELECT 1;" > /dev/null 2>&1; then
      echo "PostgreSQL is ready!"
      break
    fi
    retry=$((retry + 1))
    echo "PostgreSQL not ready yet (attempt $retry/$max_retries). Waiting 2s..."
    sleep 2
  done

  if [ $retry -eq $max_retries ]; then
    echo "ERROR: PostgreSQL is not ready after $max_retries attempts. Exiting."
    exit 1
  fi
fi

# ── Run Prisma migrations ──
echo "Running Prisma migrations..."
npx prisma migrate deploy $SCHEMA_FLAG
echo "Migrations completed successfully."

# ── Generate Prisma client (ensure it's up to date) ──
echo "Generating Prisma client..."
npx prisma generate $SCHEMA_FLAG
echo "Prisma client generated."

# ── Start the application ──
echo "Starting CRM v1.1 on port ${PORT:-3000}..."
exec "$@"
