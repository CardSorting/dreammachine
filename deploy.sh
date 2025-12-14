#!/bin/bash

# Fly.io Deployment Script
# This script helps deploy the Storybook Weaver app to Fly.io

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
APP_NAME="${FLY_APP_NAME:-storybook-weaver}"
REGION="${FLY_REGION:-sjc}"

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
    
    # Check if flyctl is installed
    if ! command -v flyctl &> /dev/null && ! command -v fly &> /dev/null; then
        print_error "flyctl CLI is not installed. Please install it from https://fly.io/docs/hands-on/install-flyctl/"
        echo ""
        echo "Install with:"
        echo "  curl -L https://fly.io/install.sh | sh"
        echo ""
        echo "Or on macOS:"
        echo "  brew install flyctl"
        exit 1
    fi
    
    # Check if Docker is installed (optional for remote builds)
    if ! command -v docker &> /dev/null; then
        print_info "Docker not found. Will use Fly.io remote builders."
    fi
    
    # Check if logged in to Fly.io
    if ! flyctl auth whoami &> /dev/null 2>&1; then
        print_error "Not logged in to Fly.io. Please run: flyctl auth login"
        exit 1
    fi
    
    print_success "Prerequisites check passed"
}

create_app() {
    print_step "Creating Fly.io app if it doesn't exist..."
    
    if flyctl apps list | grep -q "^$APP_NAME"; then
        print_info "App $APP_NAME already exists"
    else
        print_info "Creating app $APP_NAME in region $REGION..."
        flyctl apps create "$APP_NAME" --org personal
        print_success "App created: $APP_NAME"
    fi
}

validate_env_file() {
    if [ ! -f ".env.local" ]; then
        print_error ".env.local file not found. Please create it with your secrets."
        echo ""
        echo "You can copy the template:"
        echo "  cp env.fly.template .env.local"
        echo ""
        echo "Required variables:"
        echo "  NEXT_PUBLIC_SUPABASE_URL"
        echo "  NEXT_PUBLIC_SUPABASE_ANON_KEY"
        echo "  SUPABASE_SERVICE_ROLE_KEY"
        echo "  NEXT_PUBLIC_GEMINI_API_KEY"
        echo "  NEXT_PUBLIC_REPLICATE_API_TOKEN"
        echo "  NEXT_PUBLIC_SITE_URL"
        echo ""
        echo "Optional variables:"
        echo "  DEEPGRAM_API_KEY"
        echo "  REDIS_URL"
        echo "  UPSTASH_REDIS_REST_URL"
        echo "  UPSTASH_REDIS_REST_TOKEN"
        exit 1
    fi
    
    # Validate required variables
    local missing_vars=()
    local required_vars=(
        "NEXT_PUBLIC_SUPABASE_URL"
        "NEXT_PUBLIC_SUPABASE_ANON_KEY"
        "SUPABASE_SERVICE_ROLE_KEY"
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
            if [[ -z "$value" || "$value" == "your_"* ]]; then
                missing_vars+=("$var")
            fi
        fi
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

set_secrets() {
    print_step "Setting secrets from .env.local..."
    
    validate_env_file
    
    # Read secrets from .env.local and set them
    print_info "Reading secrets from .env.local..."
    
    # Build secrets string (all variables, not just NEXT_PUBLIC_*)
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
        print_info "Setting secrets in Fly.io (this may take a moment)..."
        echo "$secrets" | xargs flyctl secrets set --app "$APP_NAME"
        print_success "Secrets set successfully"
    else
        print_info "No secrets to set"
    fi
}

# Helper function to extract build args from .env.local
extract_build_args() {
    local build_args=""
    local build_arg_count=0
    local has_supabase_url=false
    local has_supabase_key=false
    
    # Pre-flight check: Ensure .env.local exists or offer to create it
    if [ ! -f ".env.local" ]; then
        print_info ".env.local not found. Checking if we can create it from template..."
        if [ -f "env.fly.template" ]; then
            print_info "Creating .env.local from template..."
            cp env.fly.template .env.local
            print_warning "⚠️  Please edit .env.local with your actual values before deploying!"
            print_info "Required variables:"
            print_info "  - NEXT_PUBLIC_SUPABASE_URL"
            print_info "  - NEXT_PUBLIC_SUPABASE_ANON_KEY (or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)"
            print_info "  - NEXT_PUBLIC_SITE_URL"
            echo ""
            read -p "Press Enter to continue after editing .env.local, or Ctrl+C to cancel..."
        else
            print_error ".env.local not found and no template available!"
            print_info "Please create .env.local with your NEXT_PUBLIC_* variables"
            exit 1
        fi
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
            
            # Track critical variables
            if [[ "$key" == "NEXT_PUBLIC_SUPABASE_URL" ]]; then
                has_supabase_url=true
            fi
            if [[ "$key" == "NEXT_PUBLIC_SUPABASE_ANON_KEY" ]] || [[ "$key" == "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY" ]]; then
                has_supabase_key=true
            fi
            
            # Escape special characters in value for shell
            value=$(printf '%s' "$value" | sed "s/'/'\"'\"'/g")
            build_args+="--build-arg $key='$value' "
            build_arg_count=$((build_arg_count + 1))
        fi
    done < .env.local
    
    if [ $build_arg_count -gt 0 ]; then
        print_success "Found $build_arg_count NEXT_PUBLIC_* variables from .env.local"
        print_info "Build args will be passed to Docker build"
    fi
    
    # Validate that we have critical variables (only for web process)
    if [ "$1" = "web" ] && ([ "$has_supabase_url" = false ] || [ "$has_supabase_key" = false ]); then
        print_error "Missing required NEXT_PUBLIC_* variables for build!"
        echo ""
        print_info "NEXT_PUBLIC_* variables MUST be available at BUILD TIME because Next.js"
        print_info "inlines them into the client-side JavaScript bundle."
        echo ""
        print_info "Fly.io secrets are only available at RUNTIME, not build time."
        echo ""
        
        # Check if secrets exist in Fly.io
        local secrets_list=$(flyctl secrets list --app "$APP_NAME" 2>/dev/null || echo "")
        local has_fly_secrets=false
        
        if echo "$secrets_list" | grep -q "NEXT_PUBLIC_SUPABASE"; then
            has_fly_secrets=true
            print_info "⚠️  Found NEXT_PUBLIC_* secrets in Fly.io, but they're runtime-only."
            print_info "   You need to sync them to .env.local for build args."
            echo ""
            print_info "Quick fix: Run the sync script to help set up .env.local:"
            print_info "  ./scripts/sync-fly-secrets-for-build.sh"
            echo ""
        fi
        
        print_info "You must provide these values in one of these ways:"
        echo ""
        print_info "Option 1: Use .env.local (recommended)"
        if [ "$has_fly_secrets" = true ]; then
            print_info "  Run: ./scripts/sync-fly-secrets-for-build.sh"
            print_info "  This will help you sync Fly.io secrets to .env.local"
        else
            print_info "  Create .env.local with:"
            print_info "    NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co"
            print_info "    NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key"
        fi
        print_info "  Then run: ./deploy.sh deploy-web"
        echo ""
        print_info "Option 2: Pass build args directly"
        print_info "  flyctl deploy --process web \\"
        print_info "    --build-arg NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co \\"
        print_info "    --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key"
        echo ""
        
        exit 1
    fi
    
    # Return build args via global variable (bash limitation)
    EXTRACTED_BUILD_ARGS="$build_args"
    EXTRACTED_BUILD_ARG_COUNT=$build_arg_count
}

deploy() {
    local build_type="${1:-remote}"
    local process="${2:-}"
    
    print_step "Deploying to Fly.io..."
    
    # Extract build args
    extract_build_args "$process"
    local build_args="$EXTRACTED_BUILD_ARGS"
    local build_arg_count=$EXTRACTED_BUILD_ARG_COUNT
    
    # Show what will be deployed
    echo ""
    print_info "Deployment configuration:"
    print_info "  Build type: $build_type"
    if [ -n "$process" ]; then
        print_info "  Process: $process"
    fi
    print_info "  Build args: $build_arg_count NEXT_PUBLIC_* variables"
    if [ -n "$build_args" ]; then
        print_info "  Variables: $(echo "$build_args" | grep -o 'NEXT_PUBLIC_[^=]*' | tr '\n' ' ')"
    fi
    echo ""
    
    # Build the deploy command
    local deploy_cmd=""
    if [ "$build_type" = "local" ]; then
        print_info "Building locally with Docker BuildKit..."
        export DOCKER_BUILDKIT=1
        export COMPOSE_DOCKER_CLI_BUILD=1
        deploy_cmd="flyctl deploy --local-only"
    else
        print_info "Building on Fly.io remote builders (with BuildKit)..."
        deploy_cmd="flyctl deploy"
    fi
    
    # Add process-groups flag if specified
    if [ -n "$process" ]; then
        deploy_cmd="$deploy_cmd --process-groups $process"
    fi
    
    # Execute deploy with build args
    if [ -n "$build_args" ]; then
        print_info "Executing: $deploy_cmd $build_args"
        eval "$deploy_cmd $build_args"
    else
        if [ "$process" = "web" ]; then
            print_warning "No build args to pass - this may cause placeholder values in the build!"
        fi
        print_info "Executing: $deploy_cmd"
        eval "$deploy_cmd"
    fi
    
    print_success "Deployment completed!"
}

deploy_web() {
    local build_type="${1:-remote}"
    print_step "Deploying web process to Fly.io..."
    deploy "$build_type" "web"
}

deploy_worker() {
    local build_type="${1:-remote}"
    print_step "Deploying worker process to Fly.io..."
    deploy "$build_type" "worker"
}

verify_deployment() {
    print_step "Verifying deployment..."
    
    local max_attempts=12
    local attempt=1
    local health_url="https://$APP_NAME.fly.dev/api/health"
    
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
    print_info "App may still be starting up. Check logs with: flyctl logs --app $APP_NAME"
    return 1
}

get_app_url() {
    local url=$(flyctl apps list | grep "^$APP_NAME" | awk '{print $2}')
    
    if [ -n "$url" ]; then
        print_success "App URL: https://$APP_NAME.fly.dev"
        echo ""
        print_info "Don't forget to:"
        echo "  1. Update Supabase redirect URLs with: https://$APP_NAME.fly.dev/auth/callback"
        echo "  2. Update NEXT_PUBLIC_SITE_URL to: https://$APP_NAME.fly.dev"
    else
        flyctl status --app "$APP_NAME"
    fi
}

scale_app() {
    local count="${1:-1}"
    local memory="${2:-2048}"
    
    print_step "Scaling app to $count machines with ${memory}MB memory..."
    
    flyctl scale count "$count" --app "$APP_NAME"
    flyctl scale memory "$memory" --app "$APP_NAME"
    
    print_success "Scaling complete"
}

show_logs() {
    print_info "Streaming logs..."
    flyctl logs --app "$APP_NAME"
}

show_status() {
    print_info "App status:"
    flyctl status --app "$APP_NAME"
}

ssh_console() {
    print_info "Opening SSH console..."
    flyctl ssh console --app "$APP_NAME"
}

# Main execution
main() {
    local command="${1:-deploy}"
    
    echo ""
    print_info "🚀 Storybook Weaver Fly.io Deployment"
    echo ""
    
    case "$command" in
        deploy)
            check_prerequisites
            create_app
            set_secrets
            deploy "${2:-remote}"
            verify_deployment || true
            get_app_url
            ;;
        deploy-only)
            check_prerequisites
            deploy "${2:-remote}"
            verify_deployment || true
            get_app_url
            ;;
        deploy-web)
            check_prerequisites
            deploy_web "${2:-remote}"
            verify_deployment || true
            get_app_url
            ;;
        deploy-worker)
            check_prerequisites
            deploy_worker "${2:-remote}"
            print_info "Worker process deployed. Check logs with: flyctl logs --app $APP_NAME --process worker"
            ;;
        secrets)
            check_prerequisites
            set_secrets
            ;;
        scale)
            check_prerequisites
            scale_app "${2:-1}" "${3:-2048}"
            ;;
        logs)
            check_prerequisites
            show_logs
            ;;
        status)
            check_prerequisites
            show_status
            ;;
        ssh)
            check_prerequisites
            ssh_console
            ;;
        url)
            get_app_url
            ;;
        sync-secrets)
            check_prerequisites
            if [ -f "scripts/sync-fly-secrets-for-build.sh" ]; then
                ./scripts/sync-fly-secrets-for-build.sh
            else
                print_error "Sync script not found: scripts/sync-fly-secrets-for-build.sh"
                exit 1
            fi
            ;;
        help|--help|-h)
            echo "Usage: ./deploy.sh [command] [options]"
            echo ""
            echo "Commands:"
            echo "  deploy [local|remote]  - Full deployment (create app, set secrets, deploy)"
            echo "  deploy-only [local|remote] - Deploy without updating secrets"
            echo "  deploy-web [local|remote]  - Deploy only the web process"
            echo "  deploy-worker [local|remote] - Deploy only the worker process"
            echo "  secrets                - Set secrets from .env.local"
            echo "  sync-secrets           - Sync Fly.io secrets to .env.local for build args"
            echo "  scale [count] [memory] - Scale machines (default: 1 machine, 2048MB)"
            echo "  logs                   - Stream application logs"
            echo "  status                 - Show app status"
            echo "  ssh                    - Open SSH console to a machine"
            echo "  url                    - Show app URL"
            echo "  help                   - Show this help message"
            echo ""
            echo "Build options:"
            echo "  local   - Build locally with Docker (faster if you have Docker)"
            echo "  remote  - Build on Fly.io remote builders (default)"
            echo ""
            echo "Environment variables:"
            echo "  FLY_APP_NAME  - App name (default: storybook-weaver)"
            echo "  FLY_REGION    - Primary region (default: sjc)"
            echo ""
            echo "Examples:"
            echo "  ./deploy.sh                    # Full deploy with remote build"
            echo "  ./deploy.sh deploy local       # Full deploy with local Docker build"
            echo "  ./deploy.sh deploy-only        # Deploy without updating secrets"
            echo "  ./deploy.sh deploy-web         # Deploy only web process"
            echo "  ./deploy.sh deploy-worker      # Deploy only worker process"
            echo "  ./deploy.sh scale 2 4096       # Scale to 2 machines with 4GB RAM"
            echo "  ./deploy.sh logs               # Stream logs"
            echo ""
            exit 0
            ;;
        *)
            print_error "Unknown command: $command"
            echo "Run './deploy.sh help' for usage"
            exit 1
            ;;
    esac
    
    echo ""
    print_success "🎉 Done!"
    print_info "View logs: flyctl logs --app $APP_NAME"
    print_info "App dashboard: https://fly.io/apps/$APP_NAME"
}

# Run main function
main "$@"
