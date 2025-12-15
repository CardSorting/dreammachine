#!/bin/bash

# Quick script to set Fly.io secrets for Neon migration
# This script sets all the required secrets based on your Neon migration

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

APP_NAME="${FLY_APP_NAME:-storybook-weaver}"

print_info() {
    echo -e "${YELLOW}ℹ️  $1${NC}"
}

print_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_error() {
    echo -e "${RED}❌ $1${NC}" >&2
}

print_step() {
    echo -e "${BLUE}📋 $1${NC}"
}

# Check prerequisites
if ! command -v flyctl &> /dev/null && ! command -v fly &> /dev/null; then
    print_error "flyctl CLI is not installed"
    echo "Install with: curl -L https://fly.io/install.sh | sh"
    exit 1
fi

if ! flyctl auth whoami &> /dev/null 2>&1; then
    print_error "Not logged in to Fly.io. Please run: flyctl auth login"
    exit 1
fi

echo ""
print_info "🔐 Setting Fly.io Secrets for Neon Migration"
print_info "App: $APP_NAME"
echo ""

# Neon Database URL (from migration docs)
DATABASE_URL="REDACTED_SECRET"

# Neon Auth URL (from migration docs)
NEON_AUTH_URL="https://ep-shiny-shape-aehw9yv3.neonauth.c-2.us-east-2.aws.neon.tech/neondb/auth"

# Generate BETTER_AUTH_SECRET if not provided
if [ -z "$BETTER_AUTH_SECRET" ]; then
    print_step "Generating BETTER_AUTH_SECRET..."
    BETTER_AUTH_SECRET=$(openssl rand -base64 32)
    print_success "Generated BETTER_AUTH_SECRET"
fi

# Prompt for required values
print_step "Please provide the following values:"
echo ""

read -p "NEXT_PUBLIC_SITE_URL [https://storybook-weaver.fly.dev]: " SITE_URL
SITE_URL=${SITE_URL:-https://storybook-weaver.fly.dev}

read -sp "NEXT_PUBLIC_GEMINI_API_KEY: " GEMINI_KEY
echo ""

read -sp "NEXT_PUBLIC_REPLICATE_API_TOKEN: " REPLICATE_TOKEN
echo ""

echo ""
read -p "Set optional Redis/Upstash secrets? (y/n) [n]: " SET_REDIS
SET_REDIS=${SET_REDIS:-n}

REDIS_URL=""
UPSTASH_URL=""
UPSTASH_TOKEN=""

if [ "$SET_REDIS" = "y" ] || [ "$SET_REDIS" = "Y" ]; then
    read -p "UPSTASH_REDIS_REST_URL (or press Enter to skip): " UPSTASH_URL
    if [ -n "$UPSTASH_URL" ]; then
        read -sp "UPSTASH_REDIS_REST_TOKEN: " UPSTASH_TOKEN
        echo ""
    else
        read -p "REDIS_URL (or press Enter to skip): " REDIS_URL
    fi
fi

echo ""
read -p "Set optional Backblaze B2 secrets? (y/n) [n]: " SET_B2
SET_B2=${SET_B2:-n}

B2_ENDPOINT=""
B2_REGION=""
B2_BUCKET=""
B2_PUBLIC_URL=""
B2_KEY_ID=""
B2_APP_KEY=""

if [ "$SET_B2" = "y" ] || [ "$SET_B2" = "Y" ]; then
    read -p "B2_ENDPOINT: " B2_ENDPOINT
    read -p "B2_REGION: " B2_REGION
    read -p "B2_BUCKET: " B2_BUCKET
    read -p "B2_PUBLIC_URL: " B2_PUBLIC_URL
    read -sp "B2_KEY_ID: " B2_KEY_ID
    echo ""
    read -sp "B2_APP_KEY: " B2_APP_KEY
    echo ""
fi

# Build secrets command
print_step "Setting secrets on Fly.io..."

SECRETS_CMD="flyctl secrets set"

# Required secrets
SECRETS_CMD="$SECRETS_CMD DATABASE_URL=\"$DATABASE_URL\""
SECRETS_CMD="$SECRETS_CMD NEON_AUTH_URL=\"$NEON_AUTH_URL\""
SECRETS_CMD="$SECRETS_CMD BETTER_AUTH_SECRET=\"$BETTER_AUTH_SECRET\""
SECRETS_CMD="$SECRETS_CMD NEXT_PUBLIC_SITE_URL=\"$SITE_URL\""
SECRETS_CMD="$SECRETS_CMD NEXT_PUBLIC_GEMINI_API_KEY=\"$GEMINI_KEY\""
SECRETS_CMD="$SECRETS_CMD NEXT_PUBLIC_REPLICATE_API_TOKEN=\"$REPLICATE_TOKEN\""

# Optional Redis
if [ -n "$UPSTASH_URL" ]; then
    SECRETS_CMD="$SECRETS_CMD UPSTASH_REDIS_REST_URL=\"$UPSTASH_URL\""
    if [ -n "$UPSTASH_TOKEN" ]; then
        SECRETS_CMD="$SECRETS_CMD UPSTASH_REDIS_REST_TOKEN=\"$UPSTASH_TOKEN\""
    fi
elif [ -n "$REDIS_URL" ]; then
    SECRETS_CMD="$SECRETS_CMD REDIS_URL=\"$REDIS_URL\""
fi

# Optional B2
if [ -n "$B2_ENDPOINT" ]; then
    SECRETS_CMD="$SECRETS_CMD B2_ENDPOINT=\"$B2_ENDPOINT\""
    SECRETS_CMD="$SECRETS_CMD B2_REGION=\"$B2_REGION\""
    SECRETS_CMD="$SECRETS_CMD B2_BUCKET=\"$B2_BUCKET\""
    SECRETS_CMD="$SECRETS_CMD B2_PUBLIC_URL=\"$B2_PUBLIC_URL\""
    SECRETS_CMD="$SECRETS_CMD B2_KEY_ID=\"$B2_KEY_ID\""
    SECRETS_CMD="$SECRETS_CMD B2_APP_KEY=\"$B2_APP_KEY\""
fi

SECRETS_CMD="$SECRETS_CMD --app $APP_NAME"

# Execute
echo ""
print_info "Executing: $SECRETS_CMD"
echo ""

eval $SECRETS_CMD

print_success "Secrets set successfully!"
echo ""

print_step "Verifying secrets..."
flyctl secrets list --app "$APP_NAME"

echo ""
print_success "🎉 Done!"
echo ""
print_info "⚠️  IMPORTANT: NEXT_PUBLIC_* variables must be passed as build args during deployment!"
print_info "Use: ./deploy.sh deploy"
print_info "Or manually: flyctl deploy --build-arg NEXT_PUBLIC_SITE_URL=... --build-arg NEXT_PUBLIC_GEMINI_API_KEY=... --build-arg NEXT_PUBLIC_REPLICATE_API_TOKEN=..."
echo ""
