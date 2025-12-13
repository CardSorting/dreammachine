#!/bin/bash

# Fully Automated Cloud Run Deployment Script
# This script automates the entire deployment process with minimal prompts
# Uses existing .env.local for configuration when available

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Configuration
PROJECT_ID="${GCP_PROJECT_ID:-}"
REGION="${GCP_REGION:-us-central1}"
SERVICE_NAME="storybook-weaver"
SKIP_SECRETS="${SKIP_SECRETS:-false}"
SKIP_REDIS="${SKIP_REDIS:-false}"
AUTO_APPROVE="${AUTO_APPROVE:-false}"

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

print_header() {
    echo -e "${CYAN}"
    echo "════════════════════════════════════════════════════════════"
    echo "$1"
    echo "════════════════════════════════════════════════════════════"
    echo -e "${NC}"
}

# Get project ID
get_project_id() {
    if [ -z "$PROJECT_ID" ]; then
        CURRENT_PROJECT=$(gcloud config get-value project 2>/dev/null || echo "")
        if [ -n "$CURRENT_PROJECT" ]; then
            PROJECT_ID="$CURRENT_PROJECT"
            print_info "Using current gcloud project: $PROJECT_ID"
        else
            print_error "GCP_PROJECT_ID not set and no default project configured"
            print_info "Set it with: export GCP_PROJECT_ID=your-project-id"
            exit 1
        fi
    fi
    
    gcloud config set project "$PROJECT_ID" --quiet
    export GCP_PROJECT_ID="$PROJECT_ID"
    print_success "Project: $PROJECT_ID"
}

# Step 1: Verify prerequisites
step1_verify() {
    print_header "Step 1: Verifying Prerequisites"
    
    if ! ./scripts/verify-cloudrun-setup.sh 2>&1 | grep -q "All required checks passed"; then
        print_error "Prerequisites check failed"
        exit 1
    fi
    
    print_success "Prerequisites verified"
    echo ""
}

# Step 2: Enable APIs
step2_enable_apis() {
    print_header "Step 2: Enabling Required APIs"
    
    print_step "Enabling Cloud Run API..."
    gcloud services enable run.googleapis.com --quiet || true
    
    print_step "Enabling Cloud Build API..."
    gcloud services enable cloudbuild.googleapis.com --quiet || true
    
    print_step "Enabling Container Registry API..."
    gcloud services enable containerregistry.googleapis.com --quiet || true
    
    print_success "APIs enabled"
    echo ""
}

# Step 3: Set up secrets (optional)
step3_setup_secrets() {
    if [ "$SKIP_SECRETS" = "true" ]; then
        print_info "Skipping Secret Manager setup (SKIP_SECRETS=true)"
        USE_SECRETS="false"
        return 0
    fi
    
    print_header "Step 3: Setting Up Secret Manager"
    
    if [ ! -f ".env.local" ]; then
        print_info "No .env.local found. Skipping secret setup."
        print_info "You can set up secrets later with: ./scripts/setup-cloudrun-secrets.sh create"
        USE_SECRETS="false"
        return 0
    fi
    
    print_step "Creating secrets from .env.local..."
    if ./scripts/setup-cloudrun-secrets.sh create 2>&1 | tee /tmp/secret-setup.log; then
        if grep -q "All secrets created" /tmp/secret-setup.log; then
            print_success "Secrets configured"
            USE_SECRETS="true"
        else
            print_info "Secret setup completed with warnings (continuing)"
            USE_SECRETS="true"
        fi
    else
        print_info "Secret setup had issues, continuing without secrets"
        USE_SECRETS="false"
    fi
    
    echo ""
}

# Step 4: Create environment variables file
step4_create_env_file() {
    print_header "Step 4: Configuring Environment Variables"
    
    if [ -f "cloudrun-env-vars.yaml" ]; then
        print_success "Found existing cloudrun-env-vars.yaml"
    else
        print_step "Creating cloudrun-env-vars.yaml..."
        
        # Read from .env.local if it exists
        if [ -f ".env.local" ]; then
            source .env.local
            
            cat > cloudrun-env-vars.yaml <<EOF
# Cloud Run Environment Variables
# Generated automatically from .env.local

# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL: "${NEXT_PUBLIC_SUPABASE_URL:-https://szpzgfxjsytpdqxcoame.supabase.co}"
NEXT_PUBLIC_SITE_URL: "${NEXT_PUBLIC_SITE_URL:-}"

# Redis Configuration (if not using secrets)
${REDIS_URL:+REDIS_URL: \"${REDIS_URL}\"}
${REDIS_HOST:+REDIS_HOST: \"${REDIS_HOST}\"}
${REDIS_PORT:+REDIS_PORT: \"${REDIS_PORT:-6379}\"}
${REDIS_TLS_ENABLED:+REDIS_TLS_ENABLED: \"${REDIS_TLS_ENABLED:-false}\"}
${UPSTASH_REDIS_REST_URL:+UPSTASH_REDIS_REST_URL: \"${UPSTASH_REDIS_REST_URL}\"}

# Queue Configuration
QUEUE_WORKER_CONCURRENCY: "${QUEUE_WORKER_CONCURRENCY:-5}"
EOF
            print_success "Created cloudrun-env-vars.yaml from .env.local"
        else
            # Create from template
            if [ -f "env.cloudrun.template" ]; then
                cp env.cloudrun.template cloudrun-env-vars.yaml
                print_success "Created cloudrun-env-vars.yaml from template"
                print_info "⚠️  Please review and update cloudrun-env-vars.yaml with your values"
            else
                print_error "No .env.local or env.cloudrun.template found"
                exit 1
            fi
        fi
    fi
    
    echo ""
}

# Step 5: Deploy
step5_deploy() {
    print_header "Step 5: Deploying to Cloud Run"
    
    print_step "Starting deployment..."
    
    DEPLOY_METHOD="cloudbuild"
    
    if [ "$USE_SECRETS" = "true" ]; then
        print_info "Deploying with Secret Manager support..."
        ./deploy.sh "$DEPLOY_METHOD" --secrets
    else
        print_info "Deploying without Secret Manager..."
        ./deploy.sh "$DEPLOY_METHOD"
    fi
    
    if [ $? -eq 0 ]; then
        print_success "Deployment completed!"
    else
        print_error "Deployment failed"
        exit 1
    fi
    
    echo ""
}

# Step 6: Post-deployment
step6_post_deployment() {
    print_header "Step 6: Post-Deployment Configuration"
    
    print_step "Getting service URL..."
    SERVICE_URL=$(gcloud run services describe "$SERVICE_NAME" \
        --region "$REGION" \
        --format 'value(status.url)' 2>/dev/null || echo "")
    
    if [ -z "$SERVICE_URL" ]; then
        print_error "Could not retrieve service URL"
        return 1
    fi
    
    print_success "Service URL: $SERVICE_URL"
    echo ""
    
    # Update NEXT_PUBLIC_SITE_URL
    print_step "Updating NEXT_PUBLIC_SITE_URL..."
    gcloud run services update "$SERVICE_NAME" \
        --region "$REGION" \
        --set-env-vars="NEXT_PUBLIC_SITE_URL=$SERVICE_URL" \
        --quiet
    
    print_success "Updated NEXT_PUBLIC_SITE_URL"
    echo ""
    
    # Wait a bit for service to be ready
    print_step "Waiting for service to be ready..."
    sleep 10
    
    # Test health endpoint
    print_step "Testing health endpoint..."
    if curl -sf "$SERVICE_URL/api/health" > /dev/null 2>&1; then
        HEALTH_RESPONSE=$(curl -s "$SERVICE_URL/api/health")
        print_success "Health endpoint is accessible"
        echo ""
        print_info "Health check response:"
        echo "$HEALTH_RESPONSE" | python3 -m json.tool 2>/dev/null || echo "$HEALTH_RESPONSE"
    else
        print_info "Health endpoint not yet ready (service may still be starting)"
    fi
    
    echo ""
    
    # Print next steps
    print_info "📋 Next Steps:"
    echo ""
    echo "1. Update Supabase redirect URLs:"
    echo "   Go to: https://app.supabase.com → Authentication → URL Configuration"
    echo "   Add: $SERVICE_URL/auth/callback"
    echo ""
    echo "2. Visit your service:"
    echo "   $SERVICE_URL"
    echo ""
    echo "3. View logs:"
    echo "   gcloud run services logs read $SERVICE_NAME --region $REGION"
    echo ""
    echo "4. Test health endpoint:"
    echo "   curl $SERVICE_URL/api/health"
    echo ""
}

# Main execution
main() {
    print_header "🚀 Automated Cloud Run Deployment"
    echo ""
    
    # Parse arguments
    while [[ $# -gt 0 ]]; do
        case $1 in
            --project-id)
                PROJECT_ID="$2"
                shift 2
                ;;
            --region)
                REGION="$2"
                shift 2
                ;;
            --skip-secrets)
                SKIP_SECRETS="true"
                shift
                ;;
            --skip-redis)
                SKIP_REDIS="true"
                shift
                ;;
            --auto-approve)
                AUTO_APPROVE="true"
                shift
                ;;
            --help|-h)
                echo "Usage: ./scripts/automated-deploy.sh [options]"
                echo ""
                echo "Options:"
                echo "  --project-id ID    Google Cloud Project ID"
                echo "  --region REGION    Deployment region (default: us-central1)"
                echo "  --skip-secrets     Skip Secret Manager setup"
                echo "  --skip-redis       Skip Redis setup prompts"
                echo "  --auto-approve     Skip all confirmation prompts"
                echo ""
                echo "Environment variables:"
                echo "  GCP_PROJECT_ID     Google Cloud Project ID"
                echo "  GCP_REGION         Deployment region"
                echo "  SKIP_SECRETS       Skip Secret Manager (true/false)"
                exit 0
                ;;
            *)
                print_error "Unknown option: $1"
                echo "Run with --help for usage"
                exit 1
                ;;
        esac
    done
    
    # Get project ID
    get_project_id
    echo ""
    
    # Run all steps
    step1_verify
    step2_enable_apis
    step3_setup_secrets
    step4_create_env_file
    step5_deploy
    step6_post_deployment
    
    print_header "🎉 Deployment Complete!"
    print_success "Your application has been deployed to Cloud Run!"
    echo ""
    print_info "Service URL: $SERVICE_URL"
    echo ""
}

# Run main function
main "$@"

