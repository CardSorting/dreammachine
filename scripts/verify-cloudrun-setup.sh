#!/bin/bash

# Cloud Run Setup Verification Script
# This script verifies that all required files and configurations are in place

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

ERRORS=0
WARNINGS=0

check_file() {
    local file=$1
    local required=${2:-true}
    
    if [ -f "$file" ]; then
        print_success "Found: $file"
        return 0
    else
        if [ "$required" = "true" ]; then
            print_error "Missing required file: $file"
            ((ERRORS++))
        else
            print_info "Optional file not found: $file"
            ((WARNINGS++))
        fi
        return 1
    fi
}

check_executable() {
    local file=$1
    
    if [ -x "$file" ]; then
        print_success "Executable: $file"
        return 0
    else
        print_error "Not executable: $file (run: chmod +x $file)"
        ((ERRORS++))
        return 1
    fi
}

echo ""
print_step "🔍 Cloud Run Setup Verification"
echo ""

# Check required files
print_step "Checking required files..."

check_file "Dockerfile" true
check_file ".dockerignore" true
check_file "cloudbuild.yaml" true
check_file "deploy.sh" true
check_file "app/api/health/route.ts" true
check_file "next.config.ts" true
check_file "package.json" true

# Check optional but recommended files
print_step "Checking optional files..."

check_file "env.cloudrun.template" false
check_file "CLOUDRUN_DEPLOYMENT.md" false
check_file "CLOUDRUN_QUICKSTART.md" false
check_file "scripts/setup-cloudrun-secrets.sh" false
check_file "scripts/setup-redis-cloudmemorystore.sh" false

# Check executables
print_step "Checking executable permissions..."

if [ -f "deploy.sh" ]; then
    check_executable "deploy.sh"
fi

if [ -f "scripts/setup-cloudrun-secrets.sh" ]; then
    check_executable "scripts/setup-cloudrun-secrets.sh"
fi

if [ -f "scripts/setup-redis-cloudmemorystore.sh" ]; then
    check_executable "scripts/setup-redis-cloudmemorystore.sh"
fi

# Check Dockerfile content
print_step "Verifying Dockerfile configuration..."

if [ -f "Dockerfile" ]; then
    if grep -q "EXPOSE 3000" Dockerfile; then
        print_success "Dockerfile exposes port 3000"
    else
        print_error "Dockerfile missing EXPOSE 3000"
        ((ERRORS++))
    fi
    
    if grep -q "ENV PORT 3000" Dockerfile; then
        print_success "Dockerfile sets PORT=3000"
    else
        print_error "Dockerfile missing PORT environment variable"
        ((ERRORS++))
    fi
    
    if grep -q "standalone" Dockerfile; then
        print_success "Dockerfile configured for Next.js standalone mode"
    else
        print_info "Dockerfile may not be using standalone mode (check next.config.ts)"
    fi
fi

# Check next.config.ts
print_step "Verifying Next.js configuration..."

if [ -f "next.config.ts" ]; then
    if grep -q "output.*standalone" next.config.ts || grep -q "'standalone'" next.config.ts; then
        print_success "next.config.ts has standalone output mode"
    else
        print_error "next.config.ts missing standalone output mode (required for Docker)"
        ((ERRORS++))
    fi
fi

# Check health check route
print_step "Verifying health check endpoint..."

if [ -f "app/api/health/route.ts" ]; then
    if grep -q "healthCheck" app/api/health/route.ts; then
        print_success "Health check route includes Redis health check"
    else
        print_error "Health check route missing Redis health check"
        ((ERRORS++))
    fi
    
    if grep -q "GET" app/api/health/route.ts; then
        print_success "Health check route exports GET handler"
    else
        print_error "Health check route missing GET handler"
        ((ERRORS++))
    fi
fi

# Check package.json
print_step "Verifying package.json..."

if [ -f "package.json" ]; then
    if grep -q '"build"' package.json; then
        print_success "package.json has build script"
    else
        print_error "package.json missing build script"
        ((ERRORS++))
    fi
    
    if grep -q '"start"' package.json; then
        print_success "package.json has start script"
    else
        print_error "package.json missing start script"
        ((ERRORS++))
    fi
fi

# Check gcloud CLI
print_step "Checking prerequisites..."

if command -v gcloud &> /dev/null; then
    print_success "gcloud CLI is installed"
    
    # Check if authenticated
    if gcloud auth list --filter=status:ACTIVE --format="value(account)" &>/dev/null; then
        print_success "gcloud is authenticated"
        
        # Check if project is set
        PROJECT_ID=$(gcloud config get-value project 2>/dev/null)
        if [ -n "$PROJECT_ID" ]; then
            print_success "gcloud project is set: $PROJECT_ID"
        else
            print_info "gcloud project not set (run: gcloud config set project YOUR_PROJECT_ID)"
            ((WARNINGS++))
        fi
    else
        print_info "gcloud not authenticated (run: gcloud auth login)"
        ((WARNINGS++))
    fi
else
    print_error "gcloud CLI is not installed"
    ((ERRORS++))
fi

# Check Docker
if command -v docker &> /dev/null; then
    print_success "Docker is installed"
    
    # Check if Docker is running
    if docker info &>/dev/null; then
        print_success "Docker is running"
    else
        print_info "Docker is installed but not running"
        ((WARNINGS++))
    fi
else
    print_info "Docker is not installed (optional for local testing)"
    ((WARNINGS++))
fi

# Check for environment files
print_step "Checking environment configuration..."

if [ -f ".env.local" ]; then
    print_success "Found .env.local (can be used for secret setup)"
    
    # Check for required variables
    REQUIRED_VARS=(
        "NEXT_PUBLIC_SUPABASE_URL"
        "NEXT_PUBLIC_SUPABASE_ANON_KEY"
        "NEXT_PUBLIC_GEMINI_API_KEY"
        "NEXT_PUBLIC_REPLICATE_API_TOKEN"
    )
    
    for var in "${REQUIRED_VARS[@]}"; do
        if grep -q "^${var}=" .env.local; then
            print_success "Found $var in .env.local"
        else
            print_info "Missing $var in .env.local"
            ((WARNINGS++))
        fi
    done
else
    print_info ".env.local not found (create it or use Secret Manager)"
    ((WARNINGS++))
fi

# Summary
echo ""
print_step "📊 Verification Summary"
echo ""

if [ $ERRORS -eq 0 ] && [ $WARNINGS -eq 0 ]; then
    print_success "✅ All checks passed! Ready to deploy."
    echo ""
    print_info "Next steps:"
    echo "  1. Set GCP_PROJECT_ID: export GCP_PROJECT_ID=your-project-id"
    echo "  2. Run: ./deploy.sh cloudbuild"
    exit 0
elif [ $ERRORS -eq 0 ]; then
    print_success "✅ All required checks passed!"
    print_info "⚠️  $WARNINGS warning(s) - review above"
    echo ""
    print_info "You can proceed with deployment, but review the warnings first."
    exit 0
else
    print_error "❌ $ERRORS error(s) found - please fix before deploying"
    if [ $WARNINGS -gt 0 ]; then
        print_info "⚠️  $WARNINGS warning(s) - review above"
    fi
    echo ""
    print_info "Fix the errors above before proceeding with deployment."
    exit 1
fi

