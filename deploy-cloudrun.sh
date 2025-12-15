#!/bin/bash

# Cloud Run Deployment Script
# This script helps deploy the Storybook Weaver app to Google Cloud Run

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
PROJECT_ID="${GCP_PROJECT_ID:-}"
REGION="${GCP_REGION:-us-central1}"
SERVICE_NAME="${CLOUD_RUN_SERVICE_NAME:-storybook-weaver}"
WORKER_SERVICE_NAME="${CLOUD_RUN_WORKER_SERVICE_NAME:-storybook-weaver-worker}"
IMAGE_NAME="gcr.io/${PROJECT_ID}/storybook-weaver"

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

print_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

print_step() {
    echo -e "${BLUE}📋 $1${NC}"
}

check_prerequisites() {
    print_info "Checking prerequisites..."
    
    # Check if gcloud is installed
    if ! command -v gcloud &> /dev/null; then
        print_error "gcloud CLI is not installed. Please install it from https://cloud.google.com/sdk/docs/install"
        echo ""
        echo "Install with:"
        echo "  curl https://sdk.cloud.google.com | bash"
        echo ""
        echo "Or on macOS:"
        echo "  brew install --cask google-cloud-sdk"
        exit 1
    fi
    
    # Check if Docker is installed
    if ! command -v docker &> /dev/null; then
        print_error "Docker is required for building images. Please install Docker Desktop."
        exit 1
    fi
    
    # Check if logged in to GCP
    if ! gcloud auth list --filter=status:ACTIVE --format="value(account)" | grep -q .; then
        print_error "Not logged in to Google Cloud. Please run: gcloud auth login"
        exit 1
    fi
    
    # Check if project is set
    if [ -z "$PROJECT_ID" ]; then
        print_error "GCP_PROJECT_ID is not set. Please set it:"
        echo "  export GCP_PROJECT_ID=your-project-id"
        echo ""
        echo "Or set it in .env.local:"
        echo "  GCP_PROJECT_ID=your-project-id"
        exit 1
    fi
    
    # Verify project exists
    if ! gcloud projects describe "$PROJECT_ID" &> /dev/null; then
        print_error "Project $PROJECT_ID not found or you don't have access to it."
        exit 1
    fi
    
    # Set the project
    gcloud config set project "$PROJECT_ID" &> /dev/null
    
    # Enable required APIs
    print_info "Enabling required Google Cloud APIs..."
    gcloud services enable cloudbuild.googleapis.com run.googleapis.com containerregistry.googleapis.com --project="$PROJECT_ID" 2>/dev/null || true
    
    print_success "Prerequisites check passed"
}

validate_env_file() {
    if [ ! -f ".env.local" ]; then
        print_error ".env.local file not found. Please create it with your secrets."
        echo ""
        echo "You can copy the template:"
        echo "  cp env.cloudrun.template .env.local"
        echo ""
        echo "Required variables:"
        echo "  GCP_PROJECT_ID"
        echo "  DATABASE_URL"
        echo "  BETTER_AUTH_SECRET"
        echo "  NEXT_PUBLIC_GEMINI_API_KEY"
        echo "  NEXT_PUBLIC_REPLICATE_API_TOKEN"
        echo "  NEXT_PUBLIC_SITE_URL"
        exit 1
    fi
    
    # Load PROJECT_ID from .env.local if not set
    if [ -z "$PROJECT_ID" ]; then
        if grep -q "^GCP_PROJECT_ID=" .env.local 2>/dev/null; then
            PROJECT_ID=$(grep "^GCP_PROJECT_ID=" .env.local | cut -d'=' -f2- | sed 's/^["'\'']*//;s/["'\'']*$//')
            IMAGE_NAME="gcr.io/${PROJECT_ID}/storybook-weaver"
        fi
    fi
    
    # Validate required variables
    local missing_vars=()
    local required_vars=(
        "DATABASE_URL"
        "BETTER_AUTH_SECRET"
        "NEXT_PUBLIC_GEMINI_API_KEY"
        "NEXT_PUBLIC_REPLICATE_API_TOKEN"
        "NEXT_PUBLIC_SITE_URL"
    )
    
    for var in "${required_vars[@]}"; do
        if ! grep -q "^${var}=" .env.local 2>/dev/null; then
            missing_vars+=("$var")
        else
            # Check if value is placeholder or empty
            local value=$(grep "^${var}=" .env.local | cut -d'=' -f2- | sed 's/^["'\'']*//;s/["'\'']*$//')
            if [[ -z "$value" || "$value" == "your_"* || "$value" == *"XXXXXX"* ]]; then
                missing_vars+=("$var")
            fi
        done
    done
    
    if [ ${#missing_vars[@]} -gt 0 ]; then
        print_error "Missing or invalid required variables in .env.local:"
        for var in "${missing_vars[@]}"; do
            echo "  - $var"
        done
        exit 1
    fi
    
    print_success "Environment file validation passed"
}

extract_build_args() {
    local build_args=""
    local build_arg_count=0
    
    if [ ! -f ".env.local" ]; then
        print_error ".env.local not found!"
        exit 1
    fi
    
    # Extract NEXT_PUBLIC_* variables from .env.local for build args
    print_info "Extracting NEXT_PUBLIC_* variables from .env.local for build args..."
    while IFS='=' read -r key value || [ -n "$key" ]; do
        # Skip comments and empty lines
        [[ "$key" =~ ^#.*$ ]] && continue
        [[ -z "$key" ]] && continue
        
        # Only include NEXT_PUBLIC_* variables as build args
        if [[ "$key" == NEXT_PUBLIC_* ]]; then
            # Remove quotes from value
            value="${value%\"}"
            value="${value#\"}"
            value="${value%\'}"
            value="${value#\'}"
            
            [[ -z "$value" ]] && continue
            [[ "$value" == "your_"* ]] && continue
            [[ "$value" == *"XXXXXX"* ]] && continue
            
            build_args+="--build-arg $key='$value' "
            build_arg_count=$((build_arg_count + 1))
        fi
    done < .env.local
    
    if [ $build_arg_count -gt 0 ]; then
        print_success "Found $build_arg_count NEXT_PUBLIC_* variables from .env.local"
    fi
    
    EXTRACTED_BUILD_ARGS="$build_args"
    EXTRACTED_BUILD_ARG_COUNT=$build_arg_count
}

build_image() {
    print_step "Building Docker image..."
    
    extract_build_args
    local build_args="$EXTRACTED_BUILD_ARGS"
    
    # Get short SHA for tagging
    local short_sha=$(git rev-parse --short HEAD 2>/dev/null || echo "latest")
    
    print_info "Building image: ${IMAGE_NAME}:${short_sha}"
    
    # Build the image
    if [ -n "$build_args" ]; then
        eval "docker build $build_args --tag ${IMAGE_NAME}:${short_sha} --tag ${IMAGE_NAME}:latest -f Dockerfile ."
    else
        docker build --tag "${IMAGE_NAME}:${short_sha}" --tag "${IMAGE_NAME}:latest" -f Dockerfile .
    fi
    
    print_success "Image built successfully"
}

push_image() {
    print_step "Pushing Docker image to Container Registry..."
    
    local short_sha=$(git rev-parse --short HEAD 2>/dev/null || echo "latest")
    
    # Configure Docker to use gcloud as a credential helper
    gcloud auth configure-docker --quiet 2>/dev/null || true
    
    print_info "Pushing ${IMAGE_NAME}:${short_sha}..."
    docker push "${IMAGE_NAME}:${short_sha}"
    
    print_info "Pushing ${IMAGE_NAME}:latest..."
    docker push "${IMAGE_NAME}:latest"
    
    print_success "Image pushed successfully"
}

deploy_web() {
    print_step "Deploying web service to Cloud Run..."
    
    validate_env_file
    
    local short_sha=$(git rev-parse --short HEAD 2>/dev/null || echo "latest")
    local image="${IMAGE_NAME}:${short_sha}"
    
    # Read environment variables from .env.local
    local env_vars=""
    while IFS='=' read -r key value || [ -n "$key" ]; do
        # Skip comments, empty lines, and NEXT_PUBLIC_* (handled at build time)
        [[ "$key" =~ ^#.*$ ]] && continue
        [[ -z "$key" ]] && continue
        [[ "$key" == NEXT_PUBLIC_* ]] && continue
        [[ "$key" == GCP_* ]] && continue
        
        # Remove quotes from value
        value="${value%\"}"
        value="${value#\"}"
        value="${value%\'}"
        value="${value#\'}"
        
        [[ -z "$value" ]] && continue
        [[ "$value" == "your_"* ]] && continue
        [[ "$value" == *"XXXXXX"* ]] && continue
        
        env_vars+="$key=$value,"
    done < .env.local
    
    # Remove trailing comma
    env_vars="${env_vars%,}"
    
    # Check if service exists
    if gcloud run services describe "$SERVICE_NAME" --region="$REGION" --project="$PROJECT_ID" &> /dev/null; then
        print_info "Updating existing service: $SERVICE_NAME"
        
        if [ -n "$env_vars" ]; then
            gcloud run services update "$SERVICE_NAME" \
                --image="$image" \
                --region="$REGION" \
                --platform=managed \
                --allow-unauthenticated \
                --update-env-vars="$env_vars" \
                --project="$PROJECT_ID"
        else
            gcloud run services update "$SERVICE_NAME" \
                --image="$image" \
                --region="$REGION" \
                --platform=managed \
                --allow-unauthenticated \
                --project="$PROJECT_ID"
        fi
    else
        print_info "Creating new service: $SERVICE_NAME"
        
        if [ -n "$env_vars" ]; then
            gcloud run deploy "$SERVICE_NAME" \
                --image="$image" \
                --region="$REGION" \
                --platform=managed \
                --allow-unauthenticated \
                --memory=2Gi \
                --cpu=2 \
                --timeout=300 \
                --max-instances=10 \
                --min-instances=1 \
                --port=8080 \
                --set-env-vars="$env_vars" \
                --project="$PROJECT_ID"
        else
            gcloud run deploy "$SERVICE_NAME" \
                --image="$image" \
                --region="$REGION" \
                --platform=managed \
                --allow-unauthenticated \
                --memory=2Gi \
                --cpu=2 \
                --timeout=300 \
                --max-instances=10 \
                --min-instances=1 \
                --port=8080 \
                --project="$PROJECT_ID"
        fi
    fi
    
    print_success "Web service deployed successfully"
}

deploy_worker() {
    print_step "Deploying worker service to Cloud Run..."
    
    validate_env_file
    
    local short_sha=$(git rev-parse --short HEAD 2>/dev/null || echo "latest")
    local image="${IMAGE_NAME}:${short_sha}"
    
    # Read environment variables from .env.local
    local env_vars=""
    while IFS='=' read -r key value || [ -n "$key" ]; do
        # Skip comments, empty lines, and NEXT_PUBLIC_* (handled at build time)
        [[ "$key" =~ ^#.*$ ]] && continue
        [[ -z "$key" ]] && continue
        [[ "$key" == NEXT_PUBLIC_* ]] && continue
        [[ "$key" == GCP_* ]] && continue
        
        # Remove quotes from value
        value="${value%\"}"
        value="${value#\"}"
        value="${value%\'}"
        value="${value#\'}"
        
        [[ -z "$value" ]] && continue
        [[ "$value" == "your_"* ]] && continue
        [[ "$value" == *"XXXXXX"* ]] && continue
        
        env_vars+="$key=$value,"
    done < .env.local
    
    # Add worker-specific env vars
    env_vars+="HEALTH_PORT=8080,"
    
    # Remove trailing comma
    env_vars="${env_vars%,}"
    
    # Check if service exists
    if gcloud run services describe "$WORKER_SERVICE_NAME" --region="$REGION" --project="$PROJECT_ID" &> /dev/null; then
        print_info "Updating existing service: $WORKER_SERVICE_NAME"
        
        if [ -n "$env_vars" ]; then
            gcloud run services update "$WORKER_SERVICE_NAME" \
                --image="$image" \
                --region="$REGION" \
                --platform=managed \
                --no-allow-unauthenticated \
                --update-env-vars="$env_vars" \
                --command="node_modules/.bin/tsx" \
                --args="scripts/worker-production.ts" \
                --memory=1Gi \
                --cpu=1 \
                --timeout=3600 \
                --max-instances=5 \
                --min-instances=1 \
                --port=8080 \
                --project="$PROJECT_ID"
        else
            gcloud run services update "$WORKER_SERVICE_NAME" \
                --image="$image" \
                --region="$REGION" \
                --platform=managed \
                --no-allow-unauthenticated \
                --command="node_modules/.bin/tsx" \
                --args="scripts/worker-production.ts" \
                --memory=1Gi \
                --cpu=1 \
                --timeout=3600 \
                --max-instances=5 \
                --min-instances=1 \
                --port=8080 \
                --project="$PROJECT_ID"
        fi
    else
        print_info "Creating new service: $WORKER_SERVICE_NAME"
        
        if [ -n "$env_vars" ]; then
            gcloud run deploy "$WORKER_SERVICE_NAME" \
                --image="$image" \
                --region="$REGION" \
                --platform=managed \
                --no-allow-unauthenticated \
                --set-env-vars="$env_vars" \
                --command="node_modules/.bin/tsx" \
                --args="scripts/worker-production.ts" \
                --memory=1Gi \
                --cpu=1 \
                --timeout=3600 \
                --max-instances=5 \
                --min-instances=1 \
                --port=8080 \
                --project="$PROJECT_ID"
        else
            gcloud run services deploy "$WORKER_SERVICE_NAME" \
                --image="$image" \
                --region="$REGION" \
                --platform=managed \
                --no-allow-unauthenticated \
                --command="node_modules/.bin/tsx" \
                --args="scripts/worker-production.ts" \
                --memory=1Gi \
                --cpu=1 \
                --timeout=3600 \
                --max-instances=5 \
                --min-instances=1 \
                --port=8080 \
                --project="$PROJECT_ID"
        fi
    fi
    
    print_success "Worker service deployed successfully"
}

get_service_url() {
    local service_name="${1:-$SERVICE_NAME}"
    local url=$(gcloud run services describe "$service_name" --region="$REGION" --project="$PROJECT_ID" --format="value(status.url)" 2>/dev/null)
    
    if [ -n "$url" ]; then
        echo "$url"
    else
        echo ""
    fi
}

verify_deployment() {
    print_step "Verifying deployment..."
    
    local max_attempts=12
    local attempt=1
    local web_url=$(get_service_url "$SERVICE_NAME")
    
    if [ -z "$web_url" ]; then
        print_warning "Could not get service URL. Service may still be deploying."
        return 1
    fi
    
    local health_url="${web_url}/api/health"
    
    print_info "Checking health endpoint: $health_url"
    
    while [ $attempt -le $max_attempts ]; do
        if curl -sf "$health_url" > /dev/null 2>&1; then
            print_success "Deployment verified - health check passed!"
            return 0
        fi
        
        print_info "Health check attempt $attempt/$max_attempts failed, retrying in 10s..."
        sleep 10
        ((attempt++))
    done
    
    print_error "Health check failed after $max_attempts attempts"
    print_info "Service may still be starting up. Check logs with: gcloud run services logs read $SERVICE_NAME --region=$REGION"
    return 1
}

show_logs() {
    local service="${1:-$SERVICE_NAME}"
    print_info "Streaming logs for $service..."
    gcloud run services logs read "$service" --region="$REGION" --project="$PROJECT_ID" --follow
}

show_status() {
    print_info "Web service status:"
    gcloud run services describe "$SERVICE_NAME" --region="$REGION" --project="$PROJECT_ID" --format="table(status.url,status.conditions)" 2>/dev/null || print_warning "Web service not found"
    
    echo ""
    print_info "Worker service status:"
    gcloud run services describe "$WORKER_SERVICE_NAME" --region="$REGION" --project="$PROJECT_ID" --format="table(status.url,status.conditions)" 2>/dev/null || print_warning "Worker service not found"
}

# Main execution
main() {
    local command="${1:-deploy}"
    
    echo ""
    print_info "🚀 Storybook Weaver Cloud Run Deployment"
    echo ""
    
    case "$command" in
        deploy)
            check_prerequisites
            validate_env_file
            build_image
            push_image
            deploy_web
            deploy_worker
            verify_deployment || true
            local web_url=$(get_service_url "$SERVICE_NAME")
            if [ -n "$web_url" ]; then
                print_success "Web service URL: $web_url"
                print_info "Don't forget to update NEXT_PUBLIC_SITE_URL in .env.local with: $web_url"
            fi
            ;;
        deploy-web)
            check_prerequisites
            validate_env_file
            build_image
            push_image
            deploy_web
            verify_deployment || true
            local web_url=$(get_service_url "$SERVICE_NAME")
            if [ -n "$web_url" ]; then
                print_success "Web service URL: $web_url"
            fi
            ;;
        deploy-worker)
            check_prerequisites
            validate_env_file
            build_image
            push_image
            deploy_worker
            print_info "Worker service deployed. Check logs with: ./deploy-cloudrun.sh logs-worker"
            ;;
        build)
            check_prerequisites
            validate_env_file
            build_image
            ;;
        push)
            check_prerequisites
            push_image
            ;;
        logs)
            check_prerequisites
            show_logs "${2:-$SERVICE_NAME}"
            ;;
        logs-worker)
            check_prerequisites
            show_logs "$WORKER_SERVICE_NAME"
            ;;
        status)
            check_prerequisites
            show_status
            ;;
        url)
            check_prerequisites
            local web_url=$(get_service_url "$SERVICE_NAME")
            if [ -n "$web_url" ]; then
                print_success "Web service URL: $web_url"
            else
                print_error "Could not get service URL"
            fi
            ;;
        help|--help|-h)
            echo "Usage: ./deploy-cloudrun.sh [command]"
            echo ""
            echo "Commands:"
            echo "  deploy          - Full deployment (build, push, deploy web and worker)"
            echo "  deploy-web      - Deploy only the web service"
            echo "  deploy-worker   - Deploy only the worker service"
            echo "  build           - Build Docker image locally"
            echo "  push            - Push Docker image to Container Registry"
            echo "  logs [service]  - Stream logs (default: web service)"
            echo "  logs-worker     - Stream worker service logs"
            echo "  status          - Show status for both services"
            echo "  url             - Show web service URL"
            echo "  help            - Show this help message"
            echo ""
            echo "Environment variables:"
            echo "  GCP_PROJECT_ID                    - Google Cloud Project ID (required)"
            echo "  GCP_REGION                        - Cloud Run region (default: us-central1)"
            echo "  CLOUD_RUN_SERVICE_NAME            - Web service name (default: storybook-weaver)"
            echo "  CLOUD_RUN_WORKER_SERVICE_NAME     - Worker service name (default: storybook-weaver-worker)"
            echo ""
            echo "Examples:"
            echo "  ./deploy-cloudrun.sh deploy       # Full deployment"
            echo "  ./deploy-cloudrun.sh deploy-web   # Deploy only web"
            echo "  ./deploy-cloudrun.sh deploy-worker # Deploy only worker"
            echo "  ./deploy-cloudrun.sh logs          # Stream web logs"
            echo "  ./deploy-cloudrun.sh logs-worker   # Stream worker logs"
            echo ""
            exit 0
            ;;
        *)
            print_error "Unknown command: $command"
            echo "Run './deploy-cloudrun.sh help' for usage"
            exit 1
            ;;
    esac
    
    echo ""
    print_success "🎉 Done!"
    print_info "Cloud Run Console: https://console.cloud.google.com/run?project=${PROJECT_ID}"
}

# Run main function
main "$@"

