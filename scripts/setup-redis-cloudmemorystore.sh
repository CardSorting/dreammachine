#!/bin/bash

# Google Cloud Memorystore for Redis Setup Script
# This script helps you create a Redis instance in Google Cloud Memorystore
# for use with Cloud Run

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
REDIS_INSTANCE_NAME="${REDIS_INSTANCE_NAME:-storybook-weaver-redis}"
REDIS_TIER="${REDIS_TIER:-BASIC}"
REDIS_SIZE="${REDIS_SIZE:-1}"
NETWORK="${NETWORK:-default}"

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
    
    gcloud config set project "$PROJECT_ID" --quiet
    
    print_success "Prerequisites check passed"
}

enable_apis() {
    print_step "Enabling required APIs..."
    gcloud services enable redis.googleapis.com --quiet
    gcloud services enable servicenetworking.googleapis.com --quiet
    print_success "APIs enabled"
}

create_redis_instance() {
    print_step "Creating Redis instance: $REDIS_INSTANCE_NAME"
    
    # Check if instance already exists
    if gcloud redis instances describe "$REDIS_INSTANCE_NAME" --region="$REGION" --project="$PROJECT_ID" &>/dev/null; then
        print_info "Redis instance already exists"
        return
    fi
    
    # Create the instance
    gcloud redis instances create "$REDIS_INSTANCE_NAME" \
        --size="$REDIS_SIZE" \
        --tier="$REDIS_TIER" \
        --region="$REGION" \
        --network="$NETWORK" \
        --project="$PROJECT_ID" \
        --redis-version="REDIS_7_0" \
        --display-name="Storybook Weaver Redis"
    
    print_success "Redis instance created"
}

get_redis_info() {
    print_step "Retrieving Redis connection information..."
    
    local redis_info=$(gcloud redis instances describe "$REDIS_INSTANCE_NAME" \
        --region="$REGION" \
        --project="$PROJECT_ID" \
        --format="json")
    
    local host=$(echo "$redis_info" | jq -r '.host')
    local port=$(echo "$redis_info" | jq -r '.port')
    local auth_enabled=$(echo "$redis_info" | jq -r '.authEnabled // false')
    
    echo ""
    print_success "Redis instance information:"
    echo "  Host: $host"
    echo "  Port: $port"
    echo "  Auth Enabled: $auth_enabled"
    echo ""
    
    if [ "$auth_enabled" = "true" ]; then
        print_info "To get the AUTH string, run:"
        echo "  gcloud redis instances get-auth-string $REDIS_INSTANCE_NAME --region=$REGION"
        echo ""
        print_info "Then set REDIS_URL as:"
        echo "  redis://:$AUTH_STRING@$host:$port"
    else
        print_info "Set REDIS_URL as:"
        echo "  redis://$host:$port"
    fi
    
    # Save to file
    cat > redis-connection-info.txt <<EOF
# Redis Connection Information
# Generated: $(date)

REDIS_HOST=$host
REDIS_PORT=$port
REDIS_URL=redis://$host:$port
REDIS_TLS_ENABLED=false

# If auth is enabled, get the AUTH string with:
# gcloud redis instances get-auth-string $REDIS_INSTANCE_NAME --region=$REGION
EOF

    print_success "Connection info saved to redis-connection-info.txt"
}

setup_vpc_connector() {
    print_step "Setting up VPC Connector for Cloud Run..."
    
    local connector_name="storybook-weaver-connector"
    local connector_region="${REGION}"
    
    # Check if connector exists
    if gcloud compute networks vpc-access connectors describe "$connector_name" \
        --region="$connector_region" \
        --project="$PROJECT_ID" &>/dev/null; then
        print_info "VPC Connector already exists"
        return
    fi
    
    print_info "Creating VPC Connector..."
    gcloud compute networks vpc-access connectors create "$connector_name" \
        --region="$connector_region" \
        --network="$NETWORK" \
        --range="10.8.0.0/28" \
        --min-instances=2 \
        --max-instances=3 \
        --machine-type=e2-micro \
        --project="$PROJECT_ID"
    
    print_success "VPC Connector created: $connector_name"
    print_info "Update your Cloud Run service to use this connector:"
    echo "  gcloud run services update storybook-weaver --vpc-connector=$connector_name --region=$REGION"
}

main() {
    local command="${1:-create}"
    
    echo ""
    print_info "🔴 Google Cloud Memorystore for Redis Setup"
    echo ""
    
    check_prerequisites
    enable_apis
    
    case "$command" in
        create)
            create_redis_instance
            get_redis_info
            setup_vpc_connector
            ;;
        info)
            get_redis_info
            ;;
        connector)
            setup_vpc_connector
            ;;
        help|--help|-h)
            echo "Usage: ./setup-redis-cloudmemorystore.sh [command]"
            echo ""
            echo "Commands:"
            echo "  create    - Create Redis instance and VPC connector (default)"
            echo "  info      - Get connection information for existing instance"
            echo "  connector - Create VPC connector only"
            echo ""
            echo "Environment variables:"
            echo "  GCP_PROJECT_ID        - Your Google Cloud Project ID"
            echo "  GCP_REGION            - Region for Redis instance (default: us-central1)"
            echo "  REDIS_INSTANCE_NAME   - Name of Redis instance (default: storybook-weaver-redis)"
            echo "  REDIS_TIER            - Redis tier: BASIC or STANDARD_HA (default: BASIC)"
            echo "  REDIS_SIZE            - Redis size in GB (default: 1)"
            echo "  NETWORK               - VPC network name (default: default)"
            echo ""
            exit 0
            ;;
        *)
            print_error "Unknown command: $command"
            echo "Run './setup-redis-cloudmemorystore.sh help' for usage"
            exit 1
            ;;
    esac
    
    echo ""
    print_success "🎉 Setup complete!"
    print_info "Next steps:"
    echo "  1. Update your Cloud Run service with the Redis connection info"
    echo "  2. Configure VPC connector if using private IP"
    echo "  3. Set REDIS_URL environment variable in Cloud Run"
}

main "$@"

