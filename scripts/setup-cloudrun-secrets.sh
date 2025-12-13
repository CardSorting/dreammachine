#!/bin/bash

# Cloud Run Secret Manager Setup Script
# This script helps you create and manage secrets in Google Cloud Secret Manager
# for secure environment variable management in Cloud Run

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
PROJECT_ID="${GCP_PROJECT_ID:-}"
SERVICE_ACCOUNT_EMAIL="${SERVICE_ACCOUNT_EMAIL:-}"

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
    
    if ! command -v gcloud &> /dev/null; then
        print_error "gcloud CLI is not installed"
        exit 1
    fi
    
    if [ -z "$PROJECT_ID" ]; then
        CURRENT_PROJECT=$(gcloud config get-value project 2>/dev/null)
        if [ -z "$CURRENT_PROJECT" ]; then
            print_error "GCP_PROJECT_ID is not set and no default project is configured"
            exit 1
        fi
        PROJECT_ID="$CURRENT_PROJECT"
        print_info "Using project: $PROJECT_ID"
    fi
    
    # Verify project
    gcloud config set project "$PROJECT_ID" --quiet
    
    print_success "Prerequisites check passed"
}

enable_secret_manager() {
    print_step "Enabling Secret Manager API..."
    gcloud services enable secretmanager.googleapis.com --quiet
    print_success "Secret Manager API enabled"
}

get_service_account() {
    if [ -z "$SERVICE_ACCOUNT_EMAIL" ]; then
        # Get the default compute service account
        PROJECT_NUMBER=$(gcloud projects describe "$PROJECT_ID" --format="value(projectNumber)")
        SERVICE_ACCOUNT_EMAIL="${PROJECT_NUMBER}-compute@developer.gserviceaccount.com"
        print_info "Using default compute service account: $SERVICE_ACCOUNT_EMAIL"
    fi
}

create_secret() {
    local secret_name=$1
    local secret_value=$2
    local description=$3
    
    print_step "Creating secret: $secret_name"
    
    # Check if secret already exists
    if gcloud secrets describe "$secret_name" --project="$PROJECT_ID" &>/dev/null; then
        print_info "Secret $secret_name already exists. Adding new version..."
        echo -n "$secret_value" | gcloud secrets versions add "$secret_name" --data-file=-
        print_success "Added new version to secret: $secret_name"
    else
        echo -n "$secret_value" | gcloud secrets create "$secret_name" \
            --data-file=- \
            --replication-policy="automatic" \
            --project="$PROJECT_ID"
        print_success "Created secret: $secret_name"
    fi
}

grant_secret_access() {
    local secret_name=$1
    
    print_step "Granting Cloud Run access to secret: $secret_name"
    
    get_service_account
    
    gcloud secrets add-iam-policy-binding "$secret_name" \
        --member="serviceAccount:${SERVICE_ACCOUNT_EMAIL}" \
        --role="roles/secretmanager.secretAccessor" \
        --project="$PROJECT_ID" \
        --quiet
    
    print_success "Granted access to secret: $secret_name"
}

create_all_secrets() {
    print_step "Creating secrets from environment variables..."
    
    # Read from .env.local if it exists
    if [ -f ".env.local" ]; then
        print_info "Reading secrets from .env.local"
        source .env.local
    else
        print_info "No .env.local found. You'll need to provide values interactively."
    fi
    
    # List of secrets to create (using array of name:value pairs)
    local secrets=(
        "supabase-service-role-key:${SUPABASE_SERVICE_ROLE_KEY:-}"
        "supabase-anon-key:${NEXT_PUBLIC_SUPABASE_ANON_KEY:-}"
        "gemini-api-key:${NEXT_PUBLIC_GEMINI_API_KEY:-}"
        "replicate-api-token:${NEXT_PUBLIC_REPLICATE_API_TOKEN:-}"
        "deepgram-api-key:${DEEPGRAM_API_KEY:-}"
        "redis-url:${REDIS_URL:-}"
        "redis-password:${REDIS_PASSWORD:-}"
        "upstash-redis-rest-token:${UPSTASH_REDIS_REST_TOKEN:-}"
    )
    
    for secret_pair in "${secrets[@]}"; do
        local secret_name="${secret_pair%%:*}"
        local secret_value="${secret_pair#*:}"
        
        if [ -z "$secret_value" ]; then
            print_info "Skipping $secret_name (no value provided)"
            continue
        fi
        
        create_secret "$secret_name" "$secret_value" "Secret for $secret_name"
        grant_secret_access "$secret_name"
    done
    
    print_success "All secrets created"
}

generate_cloudrun_env_vars() {
    print_step "Generating Cloud Run environment variable configuration..."
    
    cat > cloudrun-env-vars.yaml <<EOF
# Cloud Run Environment Variables Configuration
# Use this file with: gcloud run services update storybook-weaver --update-env-vars-file=cloudrun-env-vars.yaml

# Supabase Configuration (Public - safe to expose)
NEXT_PUBLIC_SUPABASE_URL: "${NEXT_PUBLIC_SUPABASE_URL:-https://szpzgfxjsytpdqxcoame.supabase.co}"
NEXT_PUBLIC_SITE_URL: "${NEXT_PUBLIC_SITE_URL:-}"

# Redis Configuration (if not using secrets)
REDIS_HOST: "${REDIS_HOST:-}"
REDIS_PORT: "${REDIS_PORT:-6379}"
REDIS_TLS_ENABLED: "${REDIS_TLS_ENABLED:-false}"
UPSTASH_REDIS_REST_URL: "${UPSTASH_REDIS_REST_URL:-}"

# Queue Configuration
QUEUE_WORKER_CONCURRENCY: "${QUEUE_WORKER_CONCURRENCY:-5}"

# Optional: Image Generation Configuration
NEXT_PUBLIC_IMAGE_GENERATION_TIMEOUT: "${NEXT_PUBLIC_IMAGE_GENERATION_TIMEOUT:-}"
NEXT_PUBLIC_IMAGE_GENERATION_MAX_RETRIES: "${NEXT_PUBLIC_IMAGE_GENERATION_MAX_RETRIES:-}"
EOF

    print_success "Generated cloudrun-env-vars.yaml"
    print_info "Edit this file and use it with: gcloud run services update storybook-weaver --update-env-vars-file=cloudrun-env-vars.yaml"
}

generate_secret_references() {
    print_step "Generating Secret Manager reference configuration..."
    
    cat > cloudrun-secrets.yaml <<EOF
# Cloud Run Secret Manager References
# Use this file with: gcloud run services update storybook-weaver --update-secrets-file=cloudrun-secrets.yaml

# Supabase
SUPABASE_SERVICE_ROLE_KEY=supabase-service-role-key:latest
NEXT_PUBLIC_SUPABASE_ANON_KEY=supabase-anon-key:latest

# API Keys
NEXT_PUBLIC_GEMINI_API_KEY=gemini-api-key:latest
NEXT_PUBLIC_REPLICATE_API_TOKEN=replicate-api-token:latest
DEEPGRAM_API_KEY=deepgram-api-key:latest

# Redis (if using URL or password)
REDIS_URL=redis-url:latest
REDIS_PASSWORD=redis-password:latest
UPSTASH_REDIS_REST_TOKEN=upstash-redis-rest-token:latest
EOF

    print_success "Generated cloudrun-secrets.yaml"
    print_info "Use this file with: gcloud run services update storybook-weaver --update-secrets-file=cloudrun-secrets.yaml"
}

main() {
    local command="${1:-help}"
    
    echo ""
    print_info "🔐 Cloud Run Secret Manager Setup"
    echo ""
    
    check_prerequisites
    enable_secret_manager
    
    case "$command" in
        create)
            create_all_secrets
            generate_cloudrun_env_vars
            generate_secret_references
            ;;
        env-vars)
            generate_cloudrun_env_vars
            ;;
        secrets)
            generate_secret_references
            ;;
        grant)
            if [ -z "$2" ]; then
                print_error "Please provide a secret name"
                exit 1
            fi
            grant_secret_access "$2"
            ;;
        help|--help|-h)
            echo "Usage: ./setup-cloudrun-secrets.sh [command]"
            echo ""
            echo "Commands:"
            echo "  create     - Create all secrets from .env.local and generate config files"
            echo "  env-vars   - Generate environment variables configuration file"
            echo "  secrets    - Generate Secret Manager references configuration file"
            echo "  grant NAME - Grant Cloud Run access to a specific secret"
            echo ""
            echo "Environment variables:"
            echo "  GCP_PROJECT_ID         - Your Google Cloud Project ID"
            echo "  SERVICE_ACCOUNT_EMAIL  - Service account email (default: compute service account)"
            echo ""
            exit 0
            ;;
        *)
            print_error "Unknown command: $command"
            echo "Run './setup-cloudrun-secrets.sh help' for usage"
            exit 1
            ;;
    esac
    
    echo ""
    print_success "🎉 Setup complete!"
}

main "$@"

