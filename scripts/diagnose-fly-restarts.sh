#!/bin/bash

# Fly.io Restart Diagnostics Script
# This script helps diagnose why machines are restarting frequently

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Get app name from fly.toml or use default
APP_NAME=$(grep -E '^app\s*=' fly.toml 2>/dev/null | sed "s/app\s*=\s*['\"]\(.*\)['\"]/\1/" | tr -d " " || echo "storybook-weaver")

print_error() {
    echo -e "${RED}❌ $1${NC}" >&2
}

print_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

print_info() {
    echo -e "${BLUE}ℹ️  $1${NC}"
}

print_header() {
    echo ""
    echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
    echo -e "${BLUE}$1${NC}"
    echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
    echo ""
}

check_secrets() {
    print_header "Checking Environment Variables (Secrets)"
    
    local missing_vars=()
    local invalid_vars=()
    
    # Required for web process
    print_info "Checking web process secrets..."
    
    if ! flyctl secrets list --app "$APP_NAME" 2>/dev/null | grep -q "DATABASE_URL"; then
        missing_vars+=("DATABASE_URL")
        print_error "DATABASE_URL is missing (REQUIRED for web process)"
    else
        print_success "DATABASE_URL is set"
    fi
    
    if ! flyctl secrets list --app "$APP_NAME" 2>/dev/null | grep -q "BETTER_AUTH_SECRET"; then
        missing_vars+=("BETTER_AUTH_SECRET")
        print_error "BETTER_AUTH_SECRET is missing (REQUIRED for web process)"
    else
        print_success "BETTER_AUTH_SECRET is set"
    fi
    
    if ! flyctl secrets list --app "$APP_NAME" 2>/dev/null | grep -q "NEXT_PUBLIC_SITE_URL"; then
        print_warning "NEXT_PUBLIC_SITE_URL is missing (should be set as build arg)"
    else
        print_success "NEXT_PUBLIC_SITE_URL is set"
    fi
    
    # Required for worker process
    print_info "Checking worker process secrets..."
    
    local has_redis_url=false
    local has_upstash=false
    
    if flyctl secrets list --app "$APP_NAME" 2>/dev/null | grep -q "REDIS_URL"; then
        has_redis_url=true
        print_success "REDIS_URL is set"
    fi
    
    if flyctl secrets list --app "$APP_NAME" 2>/dev/null | grep -q "UPSTASH_REDIS_REST_URL"; then
        has_upstash=true
        print_success "UPSTASH_REDIS_REST_URL is set"
    fi
    
    if flyctl secrets list --app "$APP_NAME" 2>/dev/null | grep -q "UPSTASH_REDIS_REST_TOKEN"; then
        if [ "$has_upstash" = true ]; then
            print_success "UPSTASH_REDIS_REST_TOKEN is set"
        else
            print_warning "UPSTASH_REDIS_REST_TOKEN is set but UPSTASH_REDIS_REST_URL is missing"
        fi
    fi
    
    if [ "$has_redis_url" = false ] && [ "$has_upstash" = false ]; then
        missing_vars+=("REDIS_URL or UPSTASH_REDIS_REST_URL+TOKEN")
        print_error "Redis configuration is missing (REQUIRED for worker process - will cause crashes!)"
    fi
    
    # Optional but recommended
    print_info "Checking optional secrets..."
    
    if ! flyctl secrets list --app "$APP_NAME" 2>/dev/null | grep -q "B2_ENDPOINT"; then
        print_warning "B2_ENDPOINT is missing (optional, but required if using file storage)"
    else
        print_success "B2_ENDPOINT is set"
    fi
    
    if ! flyctl secrets list --app "$APP_NAME" 2>/dev/null | grep -q "B2_BUCKET"; then
        print_warning "B2_BUCKET is missing (optional, but required if using file storage)"
    else
        print_success "B2_BUCKET is set"
    fi
    
    # Summary
    echo ""
    if [ ${#missing_vars[@]} -gt 0 ]; then
        print_error "Missing required environment variables:"
        for var in "${missing_vars[@]}"; do
            echo "  - $var"
        done
        echo ""
        print_error "These missing variables will cause application crashes!"
        return 1
    else
        print_success "All required environment variables are set"
        return 0
    fi
}

check_logs() {
    print_header "Checking Recent Logs"
    
    print_info "Fetching last 50 log lines..."
    echo ""
    
    local logs=$(flyctl logs --app "$APP_NAME" 2>/dev/null | tail -50)
    
    if [ -z "$logs" ]; then
        print_warning "No logs found. The app might not be running."
        return
    fi
    
    # Check for common error patterns
    local error_count=0
    
    if echo "$logs" | grep -qi "redis.*not.*configur"; then
        print_error "Found Redis configuration error in logs"
        error_count=$((error_count + 1))
    fi
    
    if echo "$logs" | grep -qi "database.*not.*configur\|DATABASE_URL.*required"; then
        print_error "Found database configuration error in logs"
        error_count=$((error_count + 1))
    fi
    
    if echo "$logs" | grep -qi "exit code 1\|process exited"; then
        print_error "Found process exit/crash in logs"
        error_count=$((error_count + 1))
    fi
    
    if echo "$logs" | grep -qi "error\|exception\|failed"; then
        print_warning "Found error messages in logs (check details below)"
    fi
    
    echo ""
    print_info "Recent log output:"
    echo "$logs" | tail -20
    
    if [ $error_count -gt 0 ]; then
        echo ""
        print_error "Found $error_count critical error pattern(s) in logs"
        return 1
    fi
    
    return 0
}

check_machine_status() {
    print_header "Checking Machine Status"
    
    local status=$(flyctl status --app "$APP_NAME" 2>/dev/null)
    
    if [ -z "$status" ]; then
        print_error "Could not get machine status. Is the app deployed?"
        return 1
    fi
    
    echo "$status"
    echo ""
    
    # Check for restart indicators
    if echo "$status" | grep -qi "restart\|crash\|unhealthy"; then
        print_warning "Machines appear to be restarting or unhealthy"
        return 1
    fi
    
    print_success "Machines appear to be running normally"
    return 0
}

check_health_endpoint() {
    print_header "Checking Health Endpoint"
    
    local health_url="https://${APP_NAME}.fly.dev/api/health"
    
    print_info "Testing: $health_url"
    
    local response=$(curl -s -w "\n%{http_code}" "$health_url" 2>/dev/null || echo -e "\n000")
    local body=$(echo "$response" | head -n -1)
    local code=$(echo "$response" | tail -n 1)
    
    if [ "$code" = "200" ]; then
        print_success "Health endpoint returned 200 OK"
        echo ""
        echo "$body" | jq '.' 2>/dev/null || echo "$body"
        return 0
    elif [ "$code" = "000" ]; then
        print_error "Could not connect to health endpoint (app might be down)"
        return 1
    else
        print_error "Health endpoint returned HTTP $code"
        echo ""
        echo "$body"
        return 1
    fi
}

main() {
    echo ""
    print_header "Fly.io Restart Diagnostics"
    print_info "App: $APP_NAME"
    echo ""
    
    local issues_found=0
    
    # Run checks
    if ! check_secrets; then
        issues_found=$((issues_found + 1))
    fi
    
    echo ""
    if ! check_logs; then
        issues_found=$((issues_found + 1))
    fi
    
    echo ""
    if ! check_machine_status; then
        issues_found=$((issues_found + 1))
    fi
    
    echo ""
    if ! check_health_endpoint; then
        issues_found=$((issues_found + 1))
    fi
    
    # Summary
    echo ""
    print_header "Diagnostic Summary"
    
    if [ $issues_found -eq 0 ]; then
        print_success "No critical issues found!"
        echo ""
        print_info "If machines are still restarting, check:"
        echo "  1. Fly.io dashboard: https://fly.io/apps/$APP_NAME"
        echo "  2. Logs from previous starts (in dashboard)"
        echo "  3. Machine metrics for memory/CPU issues"
    else
        print_error "Found $issues_found issue(s) that could cause restarts"
        echo ""
        print_info "Next steps:"
        echo "  1. Fix missing environment variables (see above)"
        echo "  2. Set secrets: ./deploy.sh secrets"
        echo "  3. Restart app: flyctl apps restart $APP_NAME"
        echo "  4. Monitor logs: flyctl logs --app $APP_NAME"
    fi
    
    echo ""
}

# Check if flyctl is available
if ! command -v flyctl &> /dev/null && ! command -v fly &> /dev/null; then
    print_error "flyctl CLI is not installed"
    echo "Install with: brew install flyctl"
    exit 1
fi

# Run diagnostics
main
