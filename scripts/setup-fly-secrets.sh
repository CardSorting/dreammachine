#!/bin/bash

# Fly.io Secrets Setup Script
# This script helps you manage secrets in Fly.io for secure environment variable management

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
APP_NAME="${FLY_APP_NAME:-storybook-weaver}"

# Functions
print_error() {
    echo -e "${RED}❌ $1${NC}" >&2
}

print_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_info() {
    echo -e "${YELLOW}ℹ️  $1${NC}"
}

print_step() {
    echo -e "${BLUE}📋 $1${NC}"
}

check_prerequisites() {
    print_info "Checking prerequisites..."
    
    if ! command -v flyctl &> /dev/null && ! command -v fly &> /dev/null; then
        print_error "flyctl CLI is not installed"
        echo "Install with: curl -L https://fly.io/install.sh | sh"
        exit 1
    fi
    
    if ! flyctl auth whoami &> /dev/null 2>&1; then
        print_error "Not logged in to Fly.io. Please run: flyctl auth login"
        exit 1
    fi
    
    print_success "Prerequisites check passed"
}

set_secret() {
    local secret_name=$1
    local secret_value=$2
    
    if [ -z "$secret_value" ]; then
        print_info "Skipping $secret_name (no value provided)"
        return
    fi
    
    print_step "Setting secret: $secret_name"
    flyctl secrets set "$secret_name=$secret_value" --app "$APP_NAME" --stage
    print_success "Staged secret: $secret_name"
}

set_all_secrets() {
    print_step "Setting secrets from environment variables..."
    
    # Read from .env.local if it exists
    if [ -f ".env.local" ]; then
        print_info "Reading secrets from .env.local"
        
        # Stage all secrets
        local secrets=""
        while IFS='=' read -r key value || [ -n "$key" ]; do
            # Skip comments and empty lines
            [[ "$key" =~ ^#.*$ ]] && continue
            [[ -z "$key" ]] && continue
            
            # Remove quotes from value
            value="${value%\"}"
            value="${value#\"}"
            value="${value%\'}"
            value="${value#\'}"
            
            # Skip if value is empty or a placeholder
            [[ -z "$value" ]] && continue
            [[ "$value" == "your_"* ]] && continue
            
            secrets+="$key=$value "
        done < .env.local
        
        if [ -n "$secrets" ]; then
            echo "$secrets" | xargs flyctl secrets set --app "$APP_NAME"
            print_success "All secrets set and deployed"
        else
            print_info "No secrets to set"
        fi
    else
        print_info "No .env.local found. Setting secrets interactively..."
        
        # Interactive mode
        read -p "NEXT_PUBLIC_SUPABASE_URL: " SUPABASE_URL
        read -p "NEXT_PUBLIC_SUPABASE_ANON_KEY: " SUPABASE_ANON_KEY
        read -sp "SUPABASE_SERVICE_ROLE_KEY: " SUPABASE_SERVICE_ROLE
        echo ""
        read -sp "NEXT_PUBLIC_GEMINI_API_KEY: " GEMINI_KEY
        echo ""
        read -sp "NEXT_PUBLIC_REPLICATE_API_TOKEN: " REPLICATE_TOKEN
        echo ""
        read -sp "DEEPGRAM_API_KEY (optional): " DEEPGRAM_KEY
        echo ""
        read -p "REDIS_URL (optional): " REDIS_URL_VAL
        read -p "UPSTASH_REDIS_REST_URL (optional): " UPSTASH_URL
        read -sp "UPSTASH_REDIS_REST_TOKEN (optional): " UPSTASH_TOKEN
        echo ""
        read -p "NEXT_PUBLIC_SITE_URL: " SITE_URL
        
        local secrets=""
        [ -n "$SUPABASE_URL" ] && secrets+="NEXT_PUBLIC_SUPABASE_URL=$SUPABASE_URL "
        [ -n "$SUPABASE_ANON_KEY" ] && secrets+="NEXT_PUBLIC_SUPABASE_ANON_KEY=$SUPABASE_ANON_KEY "
        [ -n "$SUPABASE_SERVICE_ROLE" ] && secrets+="SUPABASE_SERVICE_ROLE_KEY=$SUPABASE_SERVICE_ROLE "
        [ -n "$GEMINI_KEY" ] && secrets+="NEXT_PUBLIC_GEMINI_API_KEY=$GEMINI_KEY "
        [ -n "$REPLICATE_TOKEN" ] && secrets+="NEXT_PUBLIC_REPLICATE_API_TOKEN=$REPLICATE_TOKEN "
        [ -n "$DEEPGRAM_KEY" ] && secrets+="DEEPGRAM_API_KEY=$DEEPGRAM_KEY "
        [ -n "$REDIS_URL_VAL" ] && secrets+="REDIS_URL=$REDIS_URL_VAL "
        [ -n "$UPSTASH_URL" ] && secrets+="UPSTASH_REDIS_REST_URL=$UPSTASH_URL "
        [ -n "$UPSTASH_TOKEN" ] && secrets+="UPSTASH_REDIS_REST_TOKEN=$UPSTASH_TOKEN "
        [ -n "$SITE_URL" ] && secrets+="NEXT_PUBLIC_SITE_URL=$SITE_URL "
        
        if [ -n "$secrets" ]; then
            echo "$secrets" | xargs flyctl secrets set --app "$APP_NAME"
            print_success "Secrets set successfully"
        fi
    fi
}

list_secrets() {
    print_step "Listing secrets for $APP_NAME..."
    flyctl secrets list --app "$APP_NAME"
}

unset_secret() {
    local secret_name=$1
    
    if [ -z "$secret_name" ]; then
        print_error "Please provide a secret name"
        exit 1
    fi
    
    print_step "Removing secret: $secret_name"
    flyctl secrets unset "$secret_name" --app "$APP_NAME"
    print_success "Secret removed: $secret_name"
}

generate_env_template() {
    print_step "Generating environment template..."
    
    cat > env.fly.template <<'EOF'
# Fly.io Environment Variables Template
# Copy this file to .env.local and fill in your values

# =============================================================================
# SUPABASE CONFIGURATION
# =============================================================================
# Required: Your Supabase project URL
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co

# Required: Supabase anon/publishable key (public, safe to expose)
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key_here

# Required: Supabase service role key (SECRET)
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here

# Required: Your Fly.io app URL (update after first deployment)
# Format: https://your-app-name.fly.dev
NEXT_PUBLIC_SITE_URL=https://storybook-weaver.fly.dev

# =============================================================================
# REDIS CONFIGURATION
# =============================================================================
# Choose ONE of the following Redis configuration options:

# Option 1: Redis URL (for self-hosted or cloud Redis)
# REDIS_URL=redis://your-redis-host:6379

# Option 2: Upstash Redis (REST API - recommended for Fly.io)
UPSTASH_REDIS_REST_URL=https://your-upstash-redis.upstash.io
UPSTASH_REDIS_REST_TOKEN=your-upstash-token

# Optional: Queue worker concurrency (default: 5)
QUEUE_WORKER_CONCURRENCY=5

# =============================================================================
# API KEYS
# =============================================================================
# Required: Google Gemini API key for story generation
NEXT_PUBLIC_GEMINI_API_KEY=your_gemini_api_key_here

# Required: Replicate API token for image generation
NEXT_PUBLIC_REPLICATE_API_TOKEN=your_replicate_token_here

# Optional: Deepgram API key for speech-to-text transcription
DEEPGRAM_API_KEY=your_deepgram_api_key_here

# =============================================================================
# OPTIONAL: IMAGE GENERATION CONFIGURATION
# =============================================================================
# NEXT_PUBLIC_IMAGE_GENERATION_TIMEOUT=300000
# NEXT_PUBLIC_IMAGE_GENERATION_MAX_RETRIES=3
# NEXT_PUBLIC_IMAGE_GENERATION_RETRY_DELAY=2000
# NEXT_PUBLIC_IMAGE_GENERATION_POLLING_INTERVAL=1000
# NEXT_PUBLIC_IMAGE_GENERATION_MAX_POLLING_DURATION=600000
# NEXT_PUBLIC_IMAGE_GENERATION_BATCH_SIZE=10
# NEXT_PUBLIC_IMAGE_GENERATION_USE_QUEUE=true

# =============================================================================
# NOTES
# =============================================================================
# 1. After first deployment, update NEXT_PUBLIC_SITE_URL with your actual Fly.io URL
# 2. Update Supabase redirect URLs to include: https://your-app.fly.dev/auth/callback
# 3. Fly.io automatically manages secrets - no need for external secret managers
# 4. Use 'flyctl secrets set' to securely add secrets to your app
EOF

    print_success "Generated env.fly.template"
    print_info "Copy to .env.local and fill in your values"
}

main() {
    local command="${1:-help}"
    
    echo ""
    print_info "🔐 Fly.io Secrets Management"
    echo ""
    
    case "$command" in
        set)
            check_prerequisites
            set_all_secrets
            ;;
        list)
            check_prerequisites
            list_secrets
            ;;
        unset)
            check_prerequisites
            unset_secret "$2"
            ;;
        template)
            generate_env_template
            ;;
        help|--help|-h)
            echo "Usage: ./setup-fly-secrets.sh [command]"
            echo ""
            echo "Commands:"
            echo "  set       - Set all secrets from .env.local (or interactively)"
            echo "  list      - List all secrets for the app"
            echo "  unset NAME - Remove a specific secret"
            echo "  template  - Generate env.fly.template file"
            echo ""
            echo "Environment variables:"
            echo "  FLY_APP_NAME - Your Fly.io app name (default: storybook-weaver)"
            echo ""
            echo "Examples:"
            echo "  ./setup-fly-secrets.sh set           # Set secrets from .env.local"
            echo "  ./setup-fly-secrets.sh list          # List current secrets"
            echo "  ./setup-fly-secrets.sh unset API_KEY # Remove a secret"
            echo ""
            exit 0
            ;;
        *)
            print_error "Unknown command: $command"
            echo "Run './setup-fly-secrets.sh help' for usage"
            exit 1
            ;;
    esac
    
    echo ""
    print_success "🎉 Done!"
}

main "$@"

