#!/bin/bash

# Cloud Run Deployment Script
# This script helps deploy the Storybook Weaver app to Google Cloud Run

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
PROJECT_ID="${GCP_PROJECT_ID:-}"
REGION="${GCP_REGION:-us-central1}"
SERVICE_NAME="storybook-weaver"
IMAGE_NAME="gcr.io/${PROJECT_ID}/${SERVICE_NAME}"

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

check_prerequisites() {
    print_info "Checking prerequisites..."
    
    # Check if gcloud is installed
    if ! command -v gcloud &> /dev/null; then
        print_error "gcloud CLI is not installed. Please install it from https://cloud.google.com/sdk/docs/install"
        exit 1
    fi
    
    # Check if Docker is installed
    if ! command -v docker &> /dev/null; then
        print_error "Docker is not installed. Please install Docker to build the image."
        exit 1
    fi
    
    # Check if PROJECT_ID is set
    if [ -z "$PROJECT_ID" ]; then
        print_error "GCP_PROJECT_ID is not set. Please set it:"
        echo "  export GCP_PROJECT_ID=your-project-id"
        echo "  Or run: gcloud config set project YOUR_PROJECT_ID"
        exit 1
    fi
    
    # Verify project
    CURRENT_PROJECT=$(gcloud config get-value project 2>/dev/null)
    if [ "$CURRENT_PROJECT" != "$PROJECT_ID" ]; then
        print_info "Setting project to $PROJECT_ID"
        gcloud config set project "$PROJECT_ID"
    fi
    
    print_success "Prerequisites check passed"
}

enable_apis() {
    print_info "Enabling required Google Cloud APIs..."
    
    gcloud services enable run.googleapis.com --quiet
    gcloud services enable cloudbuild.googleapis.com --quiet
    gcloud services enable containerregistry.googleapis.com --quiet
    
    print_success "APIs enabled"
}

build_and_deploy() {
    local deployment_method="${1:-cloudbuild}"
    local use_secrets="${2:-false}"
    
    # Build deployment arguments
    local deploy_args=(
        "--region" "$REGION"
        "--platform" "managed"
        "--allow-unauthenticated"
        "--port" "3000"
        "--memory" "2Gi"
        "--cpu" "2"
        "--min-instances" "0"
        "--max-instances" "10"
        "--timeout" "300"
        "--concurrency" "80"
        "--set-env-vars" "PORT=3000,NODE_ENV=production,NEXT_TELEMETRY_DISABLED=1"
    )
    
    # Add health check configuration
    deploy_args+=(
        "--health-check-path" "/api/health"
        "--health-check-interval" "10"
        "--health-check-timeout" "5"
        "--health-check-retries" "3"
    )
    
    # Note: Secrets and env vars are handled separately after initial deployment
    # because gcloud run deploy doesn't support --update-secrets-file directly
    
    if [ "$deployment_method" = "cloudbuild" ]; then
        print_info "Deploying using Cloud Build..."
        
        if [ ! -f "cloudbuild.yaml" ]; then
            print_error "cloudbuild.yaml not found"
            exit 1
        fi
        
        # Read NEXT_PUBLIC_* variables from .env.local for build-time substitutions
        local supabase_url=""
        local supabase_anon_key=""
        local supabase_publishable_key=""
        local site_url=""
        
        if [ -f ".env.local" ]; then
            supabase_url=$(grep "^NEXT_PUBLIC_SUPABASE_URL=" .env.local | cut -d '=' -f2-)
            supabase_anon_key=$(grep "^NEXT_PUBLIC_SUPABASE_ANON_KEY=" .env.local | cut -d '=' -f2-)
            supabase_publishable_key=$(grep "^NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=" .env.local | cut -d '=' -f2-)
            site_url=$(grep "^NEXT_PUBLIC_SITE_URL=" .env.local | cut -d '=' -f2-)
        fi
        
        # Build substitutions for Cloud Build
        local substitutions="_NEXT_PUBLIC_SUPABASE_URL=${supabase_url},_NEXT_PUBLIC_SUPABASE_ANON_KEY=${supabase_anon_key},_NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${supabase_publishable_key},_NEXT_PUBLIC_SITE_URL=${site_url}"
        
        gcloud builds submit --config cloudbuild.yaml --substitutions="${substitutions}"
        print_success "Deployment completed via Cloud Build"
        
        # Update service with additional configuration
        local update_args=()
        
        if [ "$use_secrets" = "true" ] && [ -f "cloudrun-secrets.yaml" ]; then
            print_info "Updating service with Secret Manager references..."
            update_args+=("--update-secrets-file" "cloudrun-secrets.yaml")
        fi
        
        if [ -f "cloudrun-env-vars.yaml" ]; then
            print_info "Updating service with environment variables..."
            update_args+=("--update-env-vars-file" "cloudrun-env-vars.yaml")
        fi
        
        if [ ${#update_args[@]} -gt 0 ]; then
            gcloud run services update "$SERVICE_NAME" \
                --region "$REGION" \
                "${update_args[@]}"
            print_success "Service configuration updated"
        fi
        
    elif [ "$deployment_method" = "manual" ]; then
        print_info "Building Docker image..."
        docker build -t "${IMAGE_NAME}:latest" .
        
        print_info "Pushing image to Container Registry..."
        docker push "${IMAGE_NAME}:latest"
        
        print_info "Deploying to Cloud Run..."
        gcloud run deploy "$SERVICE_NAME" \
            --image "${IMAGE_NAME}:latest" \
            "${deploy_args[@]}"
        
        # Update with secrets and env vars if provided
        local update_args=()
        
        if [ "$use_secrets" = "true" ] && [ -f "cloudrun-secrets.yaml" ]; then
            print_info "Updating service with Secret Manager references..."
            update_args+=("--update-secrets-file" "cloudrun-secrets.yaml")
        fi
        
        if [ -f "cloudrun-env-vars.yaml" ]; then
            print_info "Updating service with environment variables..."
            update_args+=("--update-env-vars-file" "cloudrun-env-vars.yaml")
        fi
        
        if [ ${#update_args[@]} -gt 0 ]; then
            gcloud run services update "$SERVICE_NAME" \
                --region "$REGION" \
                "${update_args[@]}"
        fi
        
        print_success "Deployment completed"
        
    elif [ "$deployment_method" = "source" ]; then
        print_info "Deploying directly from source..."
        gcloud run deploy "$SERVICE_NAME" \
            --source . \
            "${deploy_args[@]}"
        
        # Update with secrets and env vars if provided
        local update_args=()
        
        if [ "$use_secrets" = "true" ] && [ -f "cloudrun-secrets.yaml" ]; then
            print_info "Updating service with Secret Manager references..."
            update_args+=("--update-secrets-file" "cloudrun-secrets.yaml")
        fi
        
        if [ -f "cloudrun-env-vars.yaml" ]; then
            print_info "Updating service with environment variables..."
            update_args+=("--update-env-vars-file" "cloudrun-env-vars.yaml")
        fi
        
        if [ ${#update_args[@]} -gt 0 ]; then
            gcloud run services update "$SERVICE_NAME" \
                --region "$REGION" \
                "${update_args[@]}"
        fi
        
        print_success "Deployment completed from source"
    else
        print_error "Unknown deployment method: $deployment_method"
        exit 1
    fi
}

get_service_url() {
    local url=$(gcloud run services describe "$SERVICE_NAME" \
        --region "$REGION" \
        --format 'value(status.url)' 2>/dev/null)
    
    if [ -n "$url" ]; then
        print_success "Service URL: $url"
        echo ""
        print_info "Don't forget to:"
        echo "  1. Set environment variables in Cloud Run"
        echo "  2. Update Supabase redirect URLs with: $url/auth/callback"
        echo "  3. Update NEXT_PUBLIC_SITE_URL to: $url"
    fi
}

# Main execution
main() {
    echo ""
    print_info "🚀 Storybook Weaver Cloud Run Deployment"
    echo ""
    
    check_prerequisites
    enable_apis
    
    # Determine deployment method
    DEPLOYMENT_METHOD="${1:-cloudbuild}"
    
    if [ "$DEPLOYMENT_METHOD" = "help" ] || [ "$DEPLOYMENT_METHOD" = "-h" ] || [ "$DEPLOYMENT_METHOD" = "--help" ]; then
        echo "Usage: ./deploy.sh [method] [--secrets]"
        echo ""
        echo "Methods:"
        echo "  cloudbuild  - Use Cloud Build with cloudbuild.yaml (default)"
        echo "  manual      - Build and push Docker image manually"
        echo "  source      - Deploy directly from source"
        echo ""
        echo "Options:"
        echo "  --secrets   - Use Secret Manager for sensitive values (requires cloudrun-secrets.yaml)"
        echo ""
        echo "Environment variables:"
        echo "  GCP_PROJECT_ID - Your Google Cloud Project ID"
        echo "  GCP_REGION     - Deployment region (default: us-central1)"
        echo ""
        echo "Configuration files:"
        echo "  cloudrun-env-vars.yaml  - Environment variables (non-sensitive)"
        echo "  cloudrun-secrets.yaml   - Secret Manager references (sensitive)"
        echo ""
        echo "Setup scripts:"
        echo "  ./scripts/setup-cloudrun-secrets.sh create  - Create secrets and config files"
        echo ""
        exit 0
    fi
    
    # Check for --secrets flag
    USE_SECRETS="false"
    if [[ "$*" == *"--secrets"* ]]; then
        USE_SECRETS="true"
    fi
    
    build_and_deploy "$DEPLOYMENT_METHOD" "$USE_SECRETS"
    get_service_url
    
    echo ""
    print_success "🎉 Deployment complete!"
    print_info "View logs: gcloud run services logs read $SERVICE_NAME --region $REGION"
}

# Run main function
main "$@"

