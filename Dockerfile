# syntax=docker/dockerfile:1.4
# Use the official Node.js runtime as base image
# Pin to specific version for reproducibility and smaller image size
FROM node:20-alpine3.19 AS base

# Install system dependencies only when needed
FROM base AS deps
# Check https://github.com/nodejs/docker-node/tree/b4117f9333da4138b03a546ec926ef50a31506c3#nodealpine to understand why libc6-compat might be needed.
# Install minimal build dependencies (only if any packages need native compilation)
# Note: canvas and node-webcodecs have been removed from package.json as they're unused
# The application uses browser APIs (HTMLCanvasElement, VideoEncoder) not Node.js packages
RUN apk add --no-cache libc6-compat && \
    apk add --no-cache --virtual .build-deps || true

WORKDIR /app

# Copy package files first for better layer caching
# Using --link for better BuildKit caching (fallback compatible if BuildKit not available)
COPY --link package.json package-lock.json* ./

# Install ALL dependencies (including devDependencies for tsx)
# We need tsx for running TypeScript workers in production
RUN --mount=type=cache,target=/root/.npm,id=npm-cache \
    --mount=type=cache,target=/app/.npm,id=npm-work \
    npm ci --prefer-offline --no-audit --progress=false --loglevel=error --cache=/app/.npm || \
    (echo "npm ci failed, retrying..." && npm ci --prefer-offline --no-audit --progress=false --loglevel=error --cache=/app/.npm) && \
    npm cache clean --force || true

# Rebuild the source code only when needed
FROM base AS builder
WORKDIR /app

# Copy dependencies from deps stage
COPY --from=deps /app/node_modules ./node_modules

# Copy package files first (for better caching when dependencies don't change)
COPY --link package.json package-lock.json* ./

# Copy configuration files that affect build (grouped for better caching)
# These files are required for the build to succeed
COPY --link next.config.ts tsconfig.json tailwind.config.ts postcss.config.js ./
# Copy data directory (required for style registry and other data files)
COPY --link data/ ./data/

# Copy source code - grouped by change frequency for optimal caching
# Core application code (changes frequently)
COPY --link app/ ./app/
COPY --link components/ ./components/
# Library and utility code (changes less frequently)
COPY --link lib/ ./lib/
COPY --link hooks/ ./hooks/
COPY --link contexts/ ./contexts/
COPY --link utils/ ./utils/
COPY --link services/ ./services/
# Worker scripts (needed for production worker process)
COPY --link scripts/ ./scripts/
# Static assets and configuration (changes rarely)
COPY --link public/ ./public/
COPY --link middleware.ts instrumentation.ts types.ts ./

# Build-time environment variables for Next.js
# These are required for NEXT_PUBLIC_* variables that are inlined during build
# Using empty string defaults to prevent build failures if not provided
ARG NEXT_PUBLIC_SUPABASE_URL=""
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY=""
ARG NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=""
ARG NEXT_PUBLIC_SITE_URL=""
ARG NEXT_PUBLIC_GEMINI_API_KEY=""
ARG NEXT_PUBLIC_REPLICATE_API_TOKEN=""

# Combine all environment variables in a single layer for efficiency
# Set build-time optimizations and flags for consistent builds
ENV NEXT_PUBLIC_SUPABASE_URL=${NEXT_PUBLIC_SUPABASE_URL} \
    NEXT_PUBLIC_SUPABASE_ANON_KEY=${NEXT_PUBLIC_SUPABASE_ANON_KEY} \
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY} \
    NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL} \
    NEXT_PUBLIC_GEMINI_API_KEY=${NEXT_PUBLIC_GEMINI_API_KEY} \
    NEXT_PUBLIC_REPLICATE_API_TOKEN=${NEXT_PUBLIC_REPLICATE_API_TOKEN} \
    NODE_OPTIONS="--max-old-space-size=3072" \
    NEXT_TELEMETRY_DISABLED=1 \
    SKIP_ENV_VALIDATION=1 \
    CI=true \
    NEXT_PHASE=phase-production-build \
    NODE_ENV=production

# Build the application with optimizations
# Use BuildKit cache mounts for Next.js cache and node_modules/.cache
# Verify critical directories exist before build for better error messages
RUN --mount=type=cache,target=/app/.next/cache,id=nextjs-cache \
    --mount=type=cache,target=/app/node_modules/.cache,id=node-modules-cache \
    sh -c 'test -d data/styles && npm run build'

# Production image, copy all the files and run next
FROM base AS runner
WORKDIR /app

# Set production environment variables in a single layer
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME="0.0.0.0"

# Create user and group in a single layer
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs && \
    mkdir -p .next && \
    chown -R nextjs:nodejs .next

# Copy the public folder (contains static assets)
COPY --from=builder --chown=nextjs:nodejs /app/public ./public

# Automatically leverage output traces to reduce image size
# https://nextjs.org/docs/advanced-features/output-file-tracing
# Copy standalone output (includes server.js and minimal node_modules)
# Verify standalone output exists before copying (better error messages)
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
# Copy static files (required for Next.js to serve static assets)
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
# Ensure server.js exists (created by Next.js standalone output)
RUN test -f server.js || (echo "Error: server.js not found in standalone output" && exit 1)

# Copy worker files and dependencies for the worker process
# These are needed when running the worker in the same container
COPY --from=builder --chown=nextjs:nodejs /app/scripts ./scripts
COPY --from=builder --chown=nextjs:nodejs /app/lib ./lib
COPY --from=builder --chown=nextjs:nodejs /app/services ./services
COPY --from=builder --chown=nextjs:nodejs /app/utils ./utils
COPY --from=builder --chown=nextjs:nodejs /app/tsconfig.json ./tsconfig.json
# Copy full node_modules for worker (includes tsx for TypeScript execution)
COPY --from=deps --chown=nextjs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nextjs:nodejs /app/package.json ./package.json

# Switch to non-root user for security
USER nextjs

EXPOSE 3000

# Add healthcheck for better container orchestration
# Only applies to the web process
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
    CMD node -e "require('http').get('http://localhost:3000/api/health', (r) => {process.exit(r.statusCode === 200 ? 0 : 1)})"

# Default command runs the Next.js web server
# The worker process is started separately via fly.toml process configuration
# server.js is created by next build from the standalone output
# https://nextjs.org/docs/pages/api-reference/next-config-js/output
# Use exec form for better signal handling
CMD ["node", "server.js"]

