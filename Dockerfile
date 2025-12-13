# Use the official Node.js runtime as base image
FROM node:20-alpine AS base

# Install dependencies only when needed
FROM base AS deps
# Check https://github.com/nodejs/docker-node/tree/b4117f9333da4138b03a546ec926ef50a31506c3#nodealpine to understand why libc6-compat might be needed.
# Install build dependencies for native modules
# Note: canvas and node-webcodecs are in devDependencies (likely only for tests)
# but npm ci installs devDependencies, so we need to support their compilation
# - node-webcodecs requires: Python, build tools, FFmpeg, pkg-config
# - canvas requires: Cairo, Pango, Pixman, and other graphics libraries
RUN apk add --no-cache \
    libc6-compat \
    python3 \
    make \
    g++ \
    git \
    pkgconfig \
    # FFmpeg for node-webcodecs
    ffmpeg-dev \
    ffmpeg-libs \
    # Cairo/Pango/Pixman for canvas (complete set)
    cairo-dev \
    pango-dev \
    pixman-dev \
    jpeg-dev \
    giflib-dev \
    librsvg-dev \
    # Additional Cairo dependencies
    fontconfig-dev \
    freetype-dev \
    # Additional image format support
    libpng-dev \
    libjpeg-turbo-dev
WORKDIR /app

# Install dependencies based on the preferred package manager
COPY package.json package-lock.json* ./
RUN npm ci

# Rebuild the source code only when needed
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Next.js collects completely anonymous telemetry data about general usage.
# Learn more here: https://nextjs.org/telemetry
# Uncomment the following line in case you want to disable telemetry during the build.
ENV NEXT_TELEMETRY_DISABLED 1

# Build the application
RUN npm run build

# Production image, copy all the files and run next
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

# Install runtime libraries for native modules (if included in standalone output)
# Note: These may not be needed if canvas/node-webcodecs are only in devDependencies
# and not included in the production build. However, it's safer to include them.
RUN apk add --no-cache \
    cairo \
    pango \
    pixman \
    jpeg \
    giflib \
    librsvg \
    fontconfig \
    freetype \
    libpng \
    libjpeg-turbo \
    ffmpeg

RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

# Copy the standalone build output
COPY --from=builder /app/public ./public

# Set the correct permission for prerender cache
RUN mkdir .next
RUN chown nextjs:nodejs .next

# Automatically leverage output traces to reduce image size
# https://nextjs.org/docs/advanced-features/output-file-tracing
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3000

ENV PORT 3000
# set hostname to localhost
ENV HOSTNAME "0.0.0.0"

# server.js is created by next build from the standalone output
# https://nextjs.org/docs/pages/api-reference/next-config-js/output
CMD ["node", "server.js"]

