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
WORKER_APP_NAME="${FLY_WORKER_APP_NAME:-storybook-weaver-worker}"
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
    local app_name="${1:-$APP_NAME}"
    print_step "Creating Fly.io app if it doesn't exist: $app_name..."
    
    if flyctl apps list | grep -q "^$app_name"; then
        print_info "App $app_name already exists"
    else
        print_info "Creating app $app_name in region $REGION..."
        flyctl apps create "$app_name" --org personal
        print_success "App created: $app_name"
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
        echo "  DATABASE_URL"
        echo "  BETTER_AUTH_SECRET"
        echo "  NEXT_PUBLIC_GEMINI_API_KEY"
        echo "  NEXT_PUBLIC_REPLICATE_API_TOKEN"
        echo "  NEXT_PUBLIC_SITE_URL"
        echo ""
        echo "Optional variables:"
        echo "  REDIS_URL"
        echo "  UPSTASH_REDIS_REST_URL"
        echo "  UPSTASH_REDIS_REST_TOKEN"
        exit 1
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
    local app_name="${1:-$APP_NAME}"
    print_step "Setting secrets from .env.local for $app_name..."
    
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
        print_info "Setting secrets in Fly.io for $app_name (this may take a moment)..."
        echo "$secrets" | xargs flyctl secrets set --app "$app_name"
        print_success "Secrets set successfully for $app_name"
    else
        print_info "No secrets to set"
    fi
}

# Helper function to extract build args from .env.local
extract_build_args() {
    local build_args=""
    local build_arg_count=0
    # Pre-flight check: Ensure .env.local exists or offer to create it
    if [ ! -f ".env.local" ]; then
        print_info ".env.local not found. Checking if we can create it from template..."
        if [ -f "env.fly.template" ]; then
            print_info "Creating .env.local from template..."
            cp env.fly.template .env.local
            print_warning "⚠️  Please edit .env.local with your actual values before deploying!"
            print_info "Required variables:"
            print_info "  - DATABASE_URL"
            print_info "  - BETTER_AUTH_SECRET"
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
    
    # Note: NEXT_PUBLIC_* variables are optional build args
    # They're only needed if your app uses them at build time
    if [ $build_arg_count -eq 0 ] && [ "$1" = "web" ]; then
        print_info "No NEXT_PUBLIC_* variables found in .env.local"
        print_info "This is fine if your app doesn't need build-time environment variables"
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
    local app_name="${3:-$APP_NAME}"
    local config_file="${4:-fly.toml}"
    
    print_step "Deploying to Fly.io app: $app_name..."
    
    # Extract build args
    extract_build_args "$process"
    local build_args="$EXTRACTED_BUILD_ARGS"
    local build_arg_count=$EXTRACTED_BUILD_ARG_COUNT
    
    # Show what will be deployed
    echo ""
    print_info "Deployment configuration:"
    print_info "  App: $app_name"
    print_info "  Config: $config_file"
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
        deploy_cmd="flyctl deploy --local-only --config $config_file --app $app_name"
    else
        print_info "Building on Fly.io remote builders (with BuildKit)..."
        deploy_cmd="flyctl deploy --config $config_file --app $app_name"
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
    deploy "$build_type" "web" "$APP_NAME" "fly.toml"
}

deploy_worker() {
    local build_type="${1:-remote}"
    print_step "Deploying worker process to Fly.io..."
    deploy "$build_type" "worker" "$WORKER_APP_NAME" "fly.toml.worker"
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
            create_app "$APP_NAME"
            create_app "$WORKER_APP_NAME"
            set_secrets "$APP_NAME"
            set_secrets "$WORKER_APP_NAME"
            deploy "${2:-remote}" "" "$APP_NAME" "fly.toml"
            verify_deployment || true
            get_app_url
            print_info "Note: Worker is deployed separately. Use './deploy.sh deploy-worker' to deploy worker."
            ;;
        deploy-only)
            check_prerequisites
            deploy "${2:-remote}" "" "$APP_NAME" "fly.toml"
            verify_deployment || true
            get_app_url
            ;;
        deploy-web)
            check_prerequisites
            create_app "$APP_NAME"
            deploy_web "${2:-remote}"
            verify_deployment || true
            get_app_url
            ;;
        deploy-worker)
            check_prerequisites
            create_app "$WORKER_APP_NAME"
            deploy_worker "${2:-remote}"
            print_info "Worker process deployed. Check logs with: flyctl logs --app $WORKER_APP_NAME"
            ;;
        secrets)
            check_prerequisites
            set_secrets "$APP_NAME"
            set_secrets "$WORKER_APP_NAME"
            print_info "Secrets set for both apps: $APP_NAME and $WORKER_APP_NAME"
            ;;
        secrets-web)
            check_prerequisites
            set_secrets "$APP_NAME"
            ;;
        secrets-worker)
            check_prerequisites
            set_secrets "$WORKER_APP_NAME"
            ;;
        scale)
            check_prerequisites
            scale_app "${2:-1}" "${3:-2048}"
            ;;
        logs)
            check_prerequisites
            local app="${2:-$APP_NAME}"
            print_info "Showing logs for: $app"
            flyctl logs --app "$app"
            ;;
        logs-worker)
            check_prerequisites
            print_info "Showing logs for worker: $WORKER_APP_NAME"
            flyctl logs --app "$WORKER_APP_NAME"
            ;;
        status)
            check_prerequisites
            show_status
            print_info ""
            print_info "Worker app status:"
            flyctl status --app "$WORKER_APP_NAME" || print_warning "Worker app may not exist yet"
            ;;
        ssh)
            check_prerequisites
            ssh_console
            ;;
        ssh-worker)
            check_prerequisites
            print_info "Opening SSH console to worker..."
            flyctl ssh console --app "$WORKER_APP_NAME"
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
            echo "  deploy [local|remote]  - Full deployment (create apps, set secrets, deploy web)"
            echo "  deploy-only [local|remote] - Deploy web without updating secrets"
            echo "  deploy-web [local|remote]  - Deploy only the web app"
            echo "  deploy-worker [local|remote] - Deploy only the worker app"
            echo "  secrets                - Set secrets from .env.local for both apps"
            echo "  secrets-web            - Set secrets for web app only"
            echo "  secrets-worker         - Set secrets for worker app only"
            echo "  sync-secrets           - Sync Fly.io secrets to .env.local for build args"
            echo "  scale [count] [memory] - Scale web machines (default: 1 machine, 2048MB)"
            echo "  logs [app]             - Stream application logs (default: web app)"
            echo "  logs-worker            - Stream worker app logs"
            echo "  status                 - Show status for both apps"
            echo "  ssh                    - Open SSH console to web app"
            echo "  ssh-worker             - Open SSH console to worker app"
            echo "  url                    - Show app URL"
            echo "  help                   - Show this help message"
            echo ""
            echo "Build options:"
            echo "  local   - Build locally with Docker (faster if you have Docker)"
            echo "  remote  - Build on Fly.io remote builders (default)"
            echo ""
            echo "Environment variables:"
            echo "  FLY_APP_NAME        - Web app name (default: storybook-weaver)"
            echo "  FLY_WORKER_APP_NAME - Worker app name (default: storybook-weaver-worker)"
            echo "  FLY_REGION          - Primary region (default: sjc)"
            echo ""
            echo "Examples:"
            echo "  ./deploy.sh                    # Full deploy web with remote build"
            echo "  ./deploy.sh deploy local        # Full deploy web with local Docker build"
            echo "  ./deploy.sh deploy-only         # Deploy web without updating secrets"
            echo "  ./deploy.sh deploy-web          # Deploy only web app"
            echo "  ./deploy.sh deploy-worker       # Deploy only worker app"
            echo "  ./deploy.sh secrets             # Set secrets for both apps"
            echo "  ./deploy.sh secrets-worker      # Set secrets for worker app only"
            echo "  ./deploy.sh scale 2 4096       # Scale web to 2 machines with 4GB RAM"
            echo "  ./deploy.sh logs                # Stream web app logs"
            echo "  ./deploy.sh logs-worker         # Stream worker app logs"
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
    print_info "Web app dashboard: https://fly.io/apps/$APP_NAME"
    print_info "Worker app dashboard: https://fly.io/apps/$WORKER_APP_NAME"
    print_info "View web logs: flyctl logs --app $APP_NAME"
    print_info "View worker logs: flyctl logs --app $WORKER_APP_NAME"
}

# Run main function
main "$@"
