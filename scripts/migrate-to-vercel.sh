#!/bin/bash

# Migration script from Fly.io to Vercel
# This script helps migrate environment variables and set up Vercel deployment

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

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
    print_step "Checking prerequisites..."
    
    # Check if vercel CLI is installed
    if ! command -v vercel &> /dev/null; then
        print_error "Vercel CLI is not installed. Please install it:"
        echo ""
        echo "  npm i -g vercel"
        exit 1
    fi
    
    # Check if logged in to Vercel
    if ! vercel whoami &> /dev/null 2>&1; then
        print_error "Not logged in to Vercel. Please run: vercel login"
        exit 1
    fi
    
    print_success "Prerequisites check passed"
}

check_env_file() {
    if [ ! -f ".env.local" ]; then
        print_error ".env.local file not found"
        echo ""
        echo "Please create .env.local with your environment variables."
        echo "You can copy from template:"
        echo "  cp env.vercel.template .env.local"
        exit 1
    fi
    print_success "Found .env.local"
}

link_project() {
    print_step "Linking project to Vercel..."
    
    if [ -f ".vercel/project.json" ]; then
        print_info "Project already linked"
        local current_project=$(cat .vercel/project.json | grep -o '"name":"[^"]*' | cut -d'"' -f4)
        if [ -n "$current_project" ]; then
            print_info "Current project: $current_project"
            read -p "Link to a different project? (y/N): " -n 1 -r
            echo
            if [[ $REPLY =~ ^[Yy]$ ]]; then
                vercel link
            fi
        fi
    else
        print_info "Linking project for the first time..."
        vercel link
    fi
    
    print_success "Project linked"
}

export_fly_secrets() {
    print_step "Exporting secrets from Fly.io (optional)..."
    
    if command -v flyctl &> /dev/null || command -v fly &> /dev/null; then
        local fly_cmd=$(command -v flyctl || command -v fly)
        local app_name="${FLY_APP_NAME:-storybook-weaver}"
        
        if $fly_cmd auth whoami &> /dev/null 2>&1; then
            print_info "Found Fly.io CLI. Exporting secrets list..."
            $fly_cmd secrets list --app "$app_name" > fly-secrets-list.txt 2>/dev/null || true
            if [ -f "fly-secrets-list.txt" ] && [ -s "fly-secrets-list.txt" ]; then
                print_success "Exported Fly.io secrets list to fly-secrets-list.txt"
                print_info "Note: Fly.io doesn't expose secret values. Use .env.local for values."
            fi
        fi
    else
        print_info "Fly.io CLI not found. Skipping Fly.io export."
    fi
}

set_vercel_env_vars() {
    print_step "Setting environment variables in Vercel..."
    
    check_env_file
    
    print_info "Reading environment variables from .env.local..."
    print_warning "This will set variables in Vercel. NEXT_PUBLIC_* variables will be set for all environments."
    echo ""
    read -p "Continue? (Y/n): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Nn]$ ]]; then
        print_info "Skipped. You can set variables manually in Vercel Dashboard."
        return 1
    fi
    
    local vars_set=0
    local vars_skipped=0
    local next_public_vars=()
    local private_vars=()
    
    # First pass: collect variables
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
        
        if [[ "$key" == NEXT_PUBLIC_* ]]; then
            next_public_vars+=("$key=$value")
        else
            private_vars+=("$key=$value")
        fi
    done < .env.local
    
    # Set NEXT_PUBLIC_* variables for all environments
    if [ ${#next_public_vars[@]} -gt 0 ]; then
        print_info "Setting NEXT_PUBLIC_* variables for all environments (Production, Preview, Development)..."
        for var_pair in "${next_public_vars[@]}"; do
            local key="${var_pair%%=*}"
            local value="${var_pair#*=}"
            
            # Escape value for shell
            value_escaped=$(printf '%s' "$value" | sed "s/'/'\"'\"'/g")
            
            print_info "Setting $key..."
            if echo "$value" | vercel env add "$key" production preview development 2>/dev/null; then
                print_success "  ✓ Set $key"
                ((vars_set++))
            else
                print_warning "  ⚠ Failed to set $key (may already exist)"
                ((vars_skipped++))
            fi
        done
    fi
    
    # Set private variables (once for all environments)
    if [ ${#private_vars[@]} -gt 0 ]; then
        print_info "Setting private variables (server-side only)..."
        for var_pair in "${private_vars[@]}"; do
            local key="${var_pair%%=*}"
            local value="${var_pair#*=}"
            
            # Escape value for shell
            value_escaped=$(printf '%s' "$value" | sed "s/'/'\"'\"'/g")
            
            print_info "Setting $key..."
            if echo "$value" | vercel env add "$key" production preview development 2>/dev/null; then
                print_success "  ✓ Set $key"
                ((vars_set++))
            else
                print_warning "  ⚠ Failed to set $key (may already exist)"
                ((vars_skipped++))
            fi
        done
    fi
    
    echo ""
    if [ $vars_set -gt 0 ]; then
        print_success "Set $vars_set environment variable(s)"
    fi
    if [ $vars_skipped -gt 0 ]; then
        print_warning "$vars_skipped variable(s) may already exist or failed to set"
        print_info "Check Vercel Dashboard: Project Settings > Environment Variables"
    fi
    
    if [ $vars_set -eq 0 ] && [ $vars_skipped -gt 0 ]; then
        print_warning "No new variables were set. They may already exist in Vercel."
        print_info "To update existing variables, use Vercel Dashboard or:"
        print_info "  vercel env rm <VAR_NAME>"
        print_info "  vercel env add <VAR_NAME>"
    fi
}

verify_env_vars() {
    print_step "Verifying environment variables in Vercel..."
    
    local required_vars=(
        "DATABASE_URL"
        "BETTER_AUTH_SECRET"
        "NEXT_PUBLIC_GEMINI_API_KEY"
        "NEXT_PUBLIC_REPLICATE_API_TOKEN"
        "NEXT_PUBLIC_SITE_URL"
    )
    
    print_info "Checking required variables..."
    local missing=0
    
    for var in "${required_vars[@]}"; do
        if vercel env ls | grep -q "^$var"; then
            print_success "  ✓ $var"
        else
            print_error "  ✗ $var (missing)"
            ((missing++))
        fi
    done
    
    if [ $missing -gt 0 ]; then
        print_warning "Some required variables are missing."
        print_info "Set them in Vercel Dashboard: Project Settings > Environment Variables"
        return 1
    else
        print_success "All required variables are set!"
        return 0
    fi
}

update_site_url() {
    print_step "Updating NEXT_PUBLIC_SITE_URL..."
    
    # Get current Vercel project URL
    local project_info=$(vercel inspect 2>/dev/null || echo "")
    local vercel_url=""
    
    if [ -f ".vercel/project.json" ]; then
        local project_name=$(cat .vercel/project.json | grep -o '"name":"[^"]*' | cut -d'"' -f4)
        if [ -n "$project_name" ]; then
            vercel_url="https://${project_name}.vercel.app"
            print_info "Detected Vercel URL: $vercel_url"
            
            # Check if NEXT_PUBLIC_SITE_URL needs updating
            local current_url=$(grep "^NEXT_PUBLIC_SITE_URL=" .env.local 2>/dev/null | cut -d'=' -f2- | sed 's/^["'\'']*//;s/["'\'']*$//' || echo "")
            
            if [[ "$current_url" != *"vercel.app"* ]] && [[ "$current_url" != *"vercel"* ]]; then
                print_warning "NEXT_PUBLIC_SITE_URL in .env.local may need updating"
                print_info "Current: $current_url"
                print_info "Suggested: $vercel_url"
                echo ""
                read -p "Update NEXT_PUBLIC_SITE_URL in Vercel to $vercel_url? (Y/n): " -n 1 -r
                echo
                if [[ ! $REPLY =~ ^[Nn]$ ]]; then
                    if echo "$vercel_url" | vercel env rm NEXT_PUBLIC_SITE_URL production preview development 2>/dev/null; then
                        echo "$vercel_url" | vercel env add NEXT_PUBLIC_SITE_URL production preview development
                        print_success "Updated NEXT_PUBLIC_SITE_URL to $vercel_url"
                    else
                        echo "$vercel_url" | vercel env add NEXT_PUBLIC_SITE_URL production preview development
                        print_success "Set NEXT_PUBLIC_SITE_URL to $vercel_url"
                    fi
                fi
            else
                print_info "NEXT_PUBLIC_SITE_URL appears to be set correctly"
            fi
        fi
    else
        print_warning "Could not detect Vercel project URL. Update NEXT_PUBLIC_SITE_URL manually."
    fi
}

show_summary() {
    print_step "Migration Summary"
    echo ""
    print_info "Next steps:"
    echo "  1. Review environment variables in Vercel Dashboard"
    echo "  2. Update NEXT_PUBLIC_SITE_URL if needed (after first deployment)"
    echo "  3. Deploy to Vercel:"
    echo "     ./scripts/deploy-vercel.sh deploy-prod"
    echo "     or via Dashboard: vercel.com"
    echo ""
    print_info "View your project:"
    echo "  vercel dashboard"
    echo ""
    print_info "List environment variables:"
    echo "  vercel env ls"
    echo ""
    print_warning "Remember: Workers still run on Fly.io (Vercel doesn't support long-running processes)"
}

# Main execution
main() {
    local command="${1:-all}"
    
    echo ""
    print_info "🚀 Fly.io to Vercel Migration"
    echo ""
    
    check_prerequisites
    
    case "$command" in
        all)
            export_fly_secrets
            link_project
            set_vercel_env_vars
            update_site_url
            verify_env_vars || true
            show_summary
            ;;
        link)
            link_project
            ;;
        env)
            check_env_file
            set_vercel_env_vars
            verify_env_vars || true
            ;;
        verify)
            verify_env_vars
            ;;
        export-fly)
            export_fly_secrets
            ;;
        update-url)
            update_site_url
            ;;
        help|--help|-h)
            echo "Usage: ./scripts/migrate-to-vercel.sh [command]"
            echo ""
            echo "Commands:"
            echo "  all         - Full migration (link project, set env vars, verify)"
            echo "  link        - Link project to Vercel"
            echo "  env         - Set environment variables from .env.local"
            echo "  verify      - Verify required environment variables"
            echo "  export-fly  - Export Fly.io secrets list (optional)"
            echo "  update-url  - Update NEXT_PUBLIC_SITE_URL to Vercel URL"
            echo "  help        - Show this help message"
            echo ""
            echo "Examples:"
            echo "  ./scripts/migrate-to-vercel.sh all      # Full migration"
            echo "  ./scripts/migrate-to-vercel.sh env      # Set environment variables only"
            echo "  ./scripts/migrate-to-vercel.sh verify   # Verify variables"
            echo ""
            exit 0
            ;;
        *)
            print_error "Unknown command: $command"
            echo "Run './scripts/migrate-to-vercel.sh help' for usage"
            exit 1
            ;;
    esac
    
    echo ""
    print_success "🎉 Migration setup complete!"
}

# Run main function
main "$@"

