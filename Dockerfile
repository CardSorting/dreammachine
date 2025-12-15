# Dockerfile for Next.js standalone deployment on Fly.io
# Uses Next.js standalone output mode for optimized production builds
# Optimized for Fly.io's deployment platform with graceful shutdown and health checks
#
# Fly.io Compatibility Features:
# - Dynamic PORT handling (Fly.io sets PORT env var)
# - Graceful shutdown support (SIGTERM handling)
# - Health check ready (/api/health endpoint)
# - Non-root user execution
# - Optimized layer caching for faster builds

# ============================================================================
# BUILD STAGE
# ============================================================================
FROM node:20-alpine AS base

# Install dependencies only when needed
FROM base AS deps
# Check https://github.com/nodejs/docker-node/tree/b4117f9333da4138b03a546ec926ef50a31506c3#nodealpine to understand why libc6-compat might be needed.
RUN apk add --no-cache libc6-compat
WORKDIR /app

# Install dependencies based on the preferred package manager
# Copy package files first for better layer caching
# Install all dependencies (including devDependencies) as builder needs them
# Use BuildKit cache mount for npm cache (faster rebuilds)
COPY package.json package-lock.json* ./
RUN --mount=type=cache,target=/root/.npm \
    npm ci --ignore-scripts && \
    npm cache clean --force

# ============================================================================
# BUILDER STAGE
# ============================================================================
FROM base AS builder
WORKDIR /app

# Copy dependencies from deps stage (better caching)
COPY --from=deps /app/node_modules ./node_modules

# Copy source code
COPY . .

# Set build-time environment variables for NEXT_PUBLIC_* variables
# These are passed as --build-arg during docker build
# Default to empty strings to prevent build failures if not provided
ARG NEXT_PUBLIC_SITE_URL=""
ARG NEXT_PUBLIC_GEMINI_API_KEY=""
ARG NEXT_PUBLIC_REPLICATE_API_TOKEN=""

# Set them as environment variables for the build
# Fly.io requires these at build time since they're inlined into client JS
ENV NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL}
ENV NEXT_PUBLIC_GEMINI_API_KEY=${NEXT_PUBLIC_GEMINI_API_KEY}
ENV NEXT_PUBLIC_REPLICATE_API_TOKEN=${NEXT_PUBLIC_REPLICATE_API_TOKEN}

# Disable telemetry during build
ENV NEXT_TELEMETRY_DISABLED=1

# Build the Next.js application
# Using the same memory settings as package.json
# Fly.io build machines have 6GB memory configured in fly.toml
# Use BuildKit cache mount for Next.js cache (faster rebuilds)
RUN --mount=type=cache,target=/app/.next/cache \
    NODE_OPTIONS='--max-old-space-size=3072' npm run build

# Verify standalone build was created (fail fast if build failed)
RUN test -f /app/.next/standalone/server.js || (echo "ERROR: standalone build failed - server.js not found" && exit 1)

# ============================================================================
# RUNNER STAGE
# ============================================================================
FROM base AS runner
WORKDIR /app

# Install curl for health checks (lightweight, ~200KB)
RUN apk add --no-cache curl

# Add metadata labels for better tracking and organization
LABEL org.opencontainers.image.title="Storybook Weaver"
LABEL org.opencontainers.image.description="Next.js application for Fly.io"
LABEL org.opencontainers.image.vendor="Storybook Weaver"
LABEL fly.platform.version="2"

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

# Fly.io uses PORT environment variable dynamically
# Default to 3000 for local testing, but Fly.io will override at runtime
# HOSTNAME must be 0.0.0.0 to accept connections from Fly.io's proxy
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# Create a non-root user for security (Fly.io best practice)
# This reduces attack surface and follows security best practices
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

# Copy necessary files from builder
# Next.js standalone output includes everything needed to run the app
COPY --from=builder /app/public ./public

# Set the correct permission for prerender cache
# Create .next directory with proper permissions before copying
# Also create cache directory for Next.js runtime cache
RUN mkdir -p .next .next/cache && \
    chown -R nextjs:nodejs .next

# Copy the standalone build output
# This includes server.js and all necessary dependencies
# The standalone build is self-contained and optimized for production
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

# Verify server.js exists (safety check)
RUN test -f server.js || (echo "ERROR: server.js not found in standalone build" && exit 1)

# Copy node_modules for worker process (needed for tsx and other worker dependencies)
# The standalone build may not include all dependencies needed by workers
# Note: We copy with chown but will fix execute permissions afterward
COPY --from=deps --chown=nextjs:nodejs /app/node_modules ./node_modules

# Copy lib directory for worker process (contains workers, redis, queues, etc.)
# The worker script imports from ../lib/workers, so this is required
COPY --from=builder --chown=nextjs:nodejs /app/lib ./lib

# Copy services directory for worker process
# lib/queues imports from services (image-generation, shared, etc.)
COPY --from=builder --chown=nextjs:nodejs /app/services ./services

# Copy scripts directory for worker process
COPY --from=builder --chown=nextjs:nodejs /app/scripts ./scripts

# Copy utils directory for worker process (contains imageUtils, etc.)
# Required by services/shared/storage/clientUtils.ts and other modules
COPY --from=builder --chown=nextjs:nodejs /app/utils ./utils

# Copy data directory for worker process (contains styles/registry, etc.)
# Required by lib/queues/processors/story/storyGenerationOrchestrator.ts
COPY --from=builder --chown=nextjs:nodejs /app/data ./data

# Copy TypeScript config for worker process (tsx may need it for path resolution)
COPY --from=builder --chown=nextjs:nodejs /app/tsconfig.json ./tsconfig.json

# Copy root types.ts file (used by @/types path alias)
COPY --from=builder --chown=nextjs:nodejs /app/types.ts ./types.ts

# Copy package.json (may be needed for module resolution)
COPY --from=builder --chown=nextjs:nodejs /app/package.json ./package.json

# Ensure all copied files have correct ownership and permissions
# Set read permissions for all files and execute permissions for scripts
# Preserve execute permissions for node binaries and scripts
# Fix permissions for esbuild and other nested binaries (tsx uses esbuild)
# Strategy: Set ownership first, then fix binary permissions explicitly
# IMPORTANT: esbuild binaries must be executable for tsx to work
RUN chown -R nextjs:nodejs /app && \
    find /app -type d -exec chmod 755 {} \; && \
    find /app -type f -exec chmod 644 {} \; && \
    find /app/node_modules/.bin -type f -exec chmod 755 {} \; 2>/dev/null || true && \
    find /app/node_modules/@esbuild -type f -exec chmod 755 {} \; 2>/dev/null || true && \
    find /app/node_modules -type f -path "*/esbuild/bin/esbuild" -exec chmod 755 {} \; 2>/dev/null || true && \
    find /app/node_modules -type f -name "esbuild" -exec chmod 755 {} \; 2>/dev/null || true && \
    find /app/node_modules -type f -path "*/bin/*" -exec chmod 755 {} \; 2>/dev/null || true && \
    find /app/node_modules/tsx/dist -type f -name "*.mjs" -exec chmod 755 {} \; 2>/dev/null || true && \
    find /app/scripts -type f -exec chmod 755 {} \; 2>/dev/null || true && \
    chmod 755 /app/server.js 2>/dev/null || true && \
    test -x /app/node_modules/.bin/tsx || chmod 755 /app/node_modules/.bin/tsx 2>/dev/null || true

# Switch to non-root user for security
# This must be done before CMD to ensure the process runs as non-root
USER nextjs

# Expose the port (Fly.io will use PORT env var, but this helps with documentation)
# Fly.io's http_service.internal_port in fly.toml should match this (3000)
EXPOSE 3000

# Docker HEALTHCHECK instruction (optional - Fly.io uses its own health checks)
# This provides an additional layer of health monitoring for local Docker testing
# Fly.io's health checks in fly.toml take precedence in production
# Uses curl to check the health endpoint (matches Fly.io's health check path)
# Note: Uses port 3000 (default) - Fly.io will use its own health checks with dynamic PORT
# start-period allows time for Next.js server to start (40s is generous for cold starts)
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD curl -f http://localhost:3000/api/health || exit 1

# Use exec form to ensure proper signal handling for graceful shutdown
# Fly.io sends SIGTERM for zero-downtime deployments, which Node.js handles gracefully
# The server.js file is in the standalone output and respects PORT env var
# Exec form ensures signals are properly forwarded to the Node.js process
# Next.js standalone server.js automatically handles SIGTERM/SIGINT for graceful shutdown
# The application code also has shutdown handlers registered in instrumentation.ts
CMD ["node", "server.js"]

# ============================================================================
# NOTES FOR FLY.IO DEPLOYMENT
# ============================================================================
# 1. Build args: NEXT_PUBLIC_* variables must be passed at build time
# 2. Runtime secrets: Set via flyctl secrets set (DATABASE_URL, BETTER_AUTH_SECRET, etc.)
# 3. Health checks: Configured in fly.toml (http_service.checks)
# 4. Process groups: web (server.js) and worker (tsx scripts/worker-production.ts)
# 5. Graceful shutdown: Handled automatically by Next.js and application code
# 6. Port binding: Fly.io sets PORT env var, server.js uses it automatically
# 7. Worker process: Requires full node_modules (includes tsx dev dependency)
