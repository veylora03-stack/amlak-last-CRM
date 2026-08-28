# ──────────────────────────────────────────────────────────────
# CRM v1.1 — Production Dockerfile (Next.js 16 Standalone)
# Multi-stage build: deps → builder → runner
# ──────────────────────────────────────────────────────────────

# ── Stage 1: Dependencies ──
FROM node:20-alpine AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app

# Copy package files
COPY package.json package-lock.json* ./

# Install dependencies (including devDependencies for build)
RUN npm ci --ignore-scripts=false

# ── Stage 2: Builder ──
FROM node:20-alpine AS builder
WORKDIR /app

# Copy dependencies from deps stage
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Generate Prisma client using the production schema (PostgreSQL)
# This ensures the generated client is compatible with PostgreSQL
ENV PRISMA_SCHEMA=prisma/schema.production.prisma
RUN npx prisma generate --schema prisma/schema.production.prisma

# Set environment variables for build
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production

# Build the Next.js application
# The build script already handles: cp -r .next/static .next/standalone/.next/ && cp -r public .next/standalone/
RUN npm run build

# ── Stage 3: Runner (Production) ──
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PRISMA_SCHEMA=prisma/schema.production.prisma

# Install PostgreSQL client tools for backup/restore
RUN apk add --no-cache postgresql-client

# Create non-root user for security
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

# Copy the standalone output from builder
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public

# Copy Prisma schema and migrations for runtime migrations
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma ./node_modules/@prisma
COPY --from=builder /app/node_modules/prisma ./node_modules/prisma

# Copy all scripts (backup, monitoring, resource monitor) from builder
COPY --from=builder /app/scripts/backup-pg.sh /app/scripts/backup-pg.sh
COPY --from=builder /app/scripts/postgres-backup.sh /app/scripts/postgres-backup.sh
COPY --from=builder /app/scripts/resource-monitor.sh /app/scripts/resource-monitor.sh
RUN chmod +x /app/scripts/backup-pg.sh /app/scripts/postgres-backup.sh /app/scripts/resource-monitor.sh

# Copy entrypoint script from builder
COPY --from=builder /app/docker-entrypoint.sh /app/docker-entrypoint.sh
RUN chmod +x /app/docker-entrypoint.sh

# Create directories and set ownership
RUN mkdir -p /app/backups /app/public/uploads && \
    chown -R nextjs:nodejs /app/backups /app/public/uploads

# Switch to non-root user
USER nextjs

EXPOSE 3000

ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/healthz || exit 1

ENTRYPOINT ["/app/docker-entrypoint.sh"]

# The standalone server.js is at /app/server.js
# NOTE: The package.json start script uses `bun` to launch server.js,
# but this Dockerfile uses `node` since bun is not installed in the image.
# If bun runtime is needed, add a bun base image and update CMD accordingly.
CMD ["node", "server.js"]
