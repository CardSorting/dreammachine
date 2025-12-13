#!/bin/bash

# Complete Cloud Run Setup and Deployment Script
# This script guides you through the entire setup and deployment process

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

prompt_yes_no() {
    local prompt="$1"
    local default="${2:-n}"
    local response
    
    while true; do
        read -p "$(echo -e "${YELLOW}$prompt${NC} (y/n) [${default}]: ")" response
        response=${response:-$default}
        case "$response" in
            [Yy]* ) return 0;;
            [Nn]* ) return 1;;
            * ) echo "Please answer yes or no.";;
        esac
    done
}

get_project_id() {
    if [ -z "$PROJECT_ID" ]; then
        CURRENT_PROJECT=$(gcloud config get-value project 2>/dev/null)
        if [ -n "$CURRENT_PROJECT" ]; then
            PROJECT_ID="$CURRENT_PROJECT"
            print_info "Using current gcloud project: $PROJECT_ID"
        else
            echo ""
            read -p "$(echo -e "${YELLOW}Enter your Google Cloud Project ID:${NC} ")" PROJECT_ID
        fi
    fi
    
    if [ -z "$PROJECT_ID" ]; then
        print_error "Project ID is required"
        exit 1
    fi
    
    gcloud config set project "$PROJECT_ID" --quiet
    export GCP_PROJECT_ID="$PROJECT_ID"
    print_success "Project set to: $PROJECT_ID"
}

step1_verify_prerequisites() {
    print_header "Step 1: Verify Prerequisites"
    
    print_step "Running setup verification..."
    if ./scripts/verify-cloudrun-setup.sh; then
        print_success "Prerequisites verified!"
    else
        print_error "Prerequisites check failed. Please fix the errors above."
        exit 1
    fi
    
    echo ""
}

step2_setup_secrets() {
    print_header "Step 2: Set Up Secrets (Optional but Recommended)"
    
    if [ ! -f ".env.local" ]; then
        print_info "No .env.local file found. Skipping secret setup."
        print_info "You can set up secrets manually later using: ./scripts/setup-cloudrun-secrets.sh"
        return 0
    fi
    
    if prompt_yes_no "Do you want to set up Secret Manager for sensitive values?" "y"; then
        print_step "Setting up Secret Manager..."
        ./scripts/setup-cloudrun-secrets.sh create
        
        if [ $? -eq 0 ]; then
            print_success "Secrets configured!"
            USE_SECRETS="true"
        else
            print_error "Secret setup failed. Continuing without secrets..."
            USE_SECRETS="false"
        fi
    else
        print_info "Skipping Secret Manager setup. Using environment variables directly."
        USE_SECRETS="false"
    fi
    
    echo ""
}

step3_setup_redis() {
    print_header "Step 3: Set Up Redis"
    
    echo "Redis is required for queue processing. Choose an option:"
    echo ""
    echo "1) Use Upstash Redis (Easiest - No VPC required)"
    echo "2) Use Google Cloud Memorystore (Requires VPC setup)"
    echo "3) Use existing Redis instance (Manual configuration)"
    echo "4) Skip for now (Configure later)"
    echo ""
    
    read -p "$(echo -e "${YELLOW}Enter your choice (1-4):${NC} ")" redis_choice
    
    case "$redis_choice" in
        1)
            print_step "Setting up Upstash Redis..."
            print_info "You'll need to:"
            echo "  1. Create an account at https://upstash.com"
            echo "  2. Create a Redis database"
            echo "  3. Get the REST URL and token"
            echo ""
            read -p "$(echo -e "${YELLOW}Enter UPSTASH_REDIS_REST_URL:${NC} ")" upstash_url
            read -p "$(echo -e "${YELLOW}Enter UPSTASH_REDIS_REST_TOKEN:${NC} ")" upstash_token
            
            # Add to cloudrun-env-vars.yaml if it exists
            if [ -f "cloudrun-env-vars.yaml" ]; then
                echo "UPSTASH_REDIS_REST_URL: \"$upstash_url\"" >> cloudrun-env-vars.yaml
                echo "UPSTASH_REDIS_REST_TOKEN: \"$upstash_token\"" >> cloudrun-env-vars.yaml
                print_success "Added Upstash configuration to cloudrun-env-vars.yaml"
            else
                print_info "Create cloudrun-env-vars.yaml with:"
                echo "  UPSTASH_REDIS_REST_URL: \"$upstash_url\""
                echo "  UPSTASH_REDIS_REST_TOKEN: \"$upstash_token\""
            fi
            ;;
        2)
            if prompt_yes_no "Do you want to create a Cloud Memorystore Redis instance now?" "y"; then
                print_step "Creating Cloud Memorystore Redis instance..."
                ./scripts/setup-redis-cloudmemorystore.sh create
            else
                print_info "You can set up Cloud Memorystore later using: ./scripts/setup-redis-cloudmemorystore.sh"
            fi
            ;;
        3)
            print_info "You'll need to configure Redis manually:"
            echo "  - Set REDIS_URL or REDIS_HOST/REDIS_PORT in cloudrun-env-vars.yaml"
            echo "  - Or use environment variables during deployment"
            ;;
        4)
            print_info "Skipping Redis setup. Configure it later before deploying."
            ;;
        *)
            print_info "Invalid choice. Skipping Redis setup."
            ;;
    esac
    
    echo ""
}

step4_configure_environment() {
    print_header "Step 4: Configure Environment Variables"
    
    if [ -f "cloudrun-env-vars.yaml" ]; then
        print_success "Found cloudrun-env-vars.yaml"
        print_info "Review and update the file if needed:"
        echo "  - NEXT_PUBLIC_SITE_URL (update after deployment)"
        echo "  - Redis configuration"
    else
        print_info "Creating cloudrun-env-vars.yaml from template..."
        
        if [ -f "env.cloudrun.template" ]; then
            cp env.cloudrun.template cloudrun-env-vars.yaml
            print_success "Created cloudrun-env-vars.yaml from template"
            print_info "Please edit cloudrun-env-vars.yaml with your values"
        else
            print_error "env.cloudrun.template not found"
        fi
    fi
    
    echo ""
    if prompt_yes_no "Do you want to edit cloudrun-env-vars.yaml now?" "n"; then
        ${EDITOR:-nano} cloudrun-env-vars.yaml
    fi
    
    echo ""
}

step5_deploy() {
    print_header "Step 5: Deploy to Cloud Run"
    
    print_info "Deployment options:"
    echo "  1) Cloud Build (Recommended - Automated)"
    echo "  2) Manual Docker build and push"
    echo "  3) Deploy from source (Direct)"
    echo ""
    
    read -p "$(echo -e "${YELLOW}Choose deployment method (1-3):${NC} ")" deploy_method
    
    case "$deploy_method" in
        1)
            METHOD="cloudbuild"
            ;;
        2)
            METHOD="manual"
            ;;
        3)
            METHOD="source"
            ;;
        *)
            print_error "Invalid choice. Using Cloud Build."
            METHOD="cloudbuild"
            ;;
    esac
    
    print_step "Deploying using method: $METHOD"
    
    if [ "$USE_SECRETS" = "true" ]; then
        ./deploy.sh "$METHOD" --secrets
    else
        ./deploy.sh "$METHOD"
    fi
    
    if [ $? -eq 0 ]; then
        print_success "Deployment completed!"
    else
        print_error "Deployment failed. Check the logs above."
        exit 1
    fi
    
    echo ""
}

step6_post_deployment() {
    print_header "Step 6: Post-Deployment Configuration"
    
    print_step "Getting service URL..."
    SERVICE_URL=$(gcloud run services describe storybook-weaver \
        --region "$REGION" \
        --format 'value(status.url)' 2>/dev/null || echo "")
    
    if [ -n "$SERVICE_URL" ]; then
        print_success "Service URL: $SERVICE_URL"
        echo ""
        
        print_step "Updating NEXT_PUBLIC_SITE_URL..."
        gcloud run services update storybook-weaver \
            --region "$REGION" \
            --set-env-vars="NEXT_PUBLIC_SITE_URL=$SERVICE_URL" \
            --quiet
        
        print_success "Updated NEXT_PUBLIC_SITE_URL"
        echo ""
        
        print_step "Testing health endpoint..."
        if curl -s "$SERVICE_URL/api/health" > /dev/null; then
            print_success "Health endpoint is accessible"
        else
            print_info "Health endpoint check failed (service may still be starting)"
        fi
        echo ""
        
        print_info "📋 Next steps:"
        echo "  1. Update Supabase redirect URLs:"
        echo "     Go to: https://app.supabase.com → Authentication → URL Configuration"
        echo "     Add: $SERVICE_URL/auth/callback"
        echo ""
        echo "  2. Visit your service: $SERVICE_URL"
        echo ""
        echo "  3. View logs: gcloud run services logs read storybook-weaver --region $REGION"
    else
        print_info "Could not retrieve service URL. Check deployment status manually."
    fi
    
    echo ""
}

main() {
    print_header "🚀 Cloud Run Complete Setup and Deployment"
    echo ""
    
    # Check if help requested
    if [ "${1:-}" = "help" ] || [ "${1:-}" = "-h" ] || [ "${1:-}" = "--help" ]; then
        echo "Usage: ./setup-and-deploy.sh"
        echo ""
        echo "This script guides you through the complete Cloud Run setup:"
        echo "  1. Verify prerequisites"
        echo "  2. Set up Secret Manager (optional)"
        echo "  3. Configure Redis"
        echo "  4. Configure environment variables"
        echo "  5. Deploy to Cloud Run"
        echo "  6. Post-deployment configuration"
        echo ""
        echo "Environment variables:"
        echo "  GCP_PROJECT_ID - Your Google Cloud Project ID"
        echo "  GCP_REGION     - Deployment region (default: us-central1)"
        exit 0
    fi
    
    # Get project ID
    get_project_id
    echo ""
    
    # Run setup steps
    step1_verify_prerequisites
    step2_setup_secrets
    step3_setup_redis
    step4_configure_environment
    
    if prompt_yes_no "Ready to deploy? This will build and deploy your application." "y"; then
        step5_deploy
        step6_post_deployment
        
        print_header "🎉 Setup Complete!"
        print_success "Your application has been deployed to Cloud Run!"
        echo ""
        print_info "For more information, see:"
        echo "  - CLOUDRUN_QUICKSTART.md - Quick reference"
        echo "  - CLOUDRUN_DEPLOYMENT.md - Detailed guide"
    else
        print_info "Deployment cancelled. You can deploy later using: ./deploy.sh"
    fi
}

main "$@"

