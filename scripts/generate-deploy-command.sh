#!/bin/bash

# Generate flyctl deploy command with build args from .env.local
# This script helps you create the correct deploy command with all NEXT_PUBLIC_* build args

set -e

APP_NAME="${FLY_APP_NAME:-storybook-weaver}"

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

echo -e "${YELLOW}Generating flyctl deploy command with build args...${NC}"
echo ""

if [ ! -f ".env.local" ]; then
    echo -e "${RED}Error: .env.local not found${NC}"
    echo ""
    echo "Please create .env.local with your NEXT_PUBLIC_* variables:"
    echo "  cp env.fly.template .env.local"
    echo "  # Edit .env.local with your actual values"
    exit 1
fi

# Build the deploy command
DEPLOY_CMD="flyctl deploy --app $APP_NAME"

# Required NEXT_PUBLIC_* variables
REQUIRED_VARS=(
    "NEXT_PUBLIC_SUPABASE_URL"
    "NEXT_PUBLIC_SUPABASE_ANON_KEY"
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"
    "NEXT_PUBLIC_SITE_URL"
)

# Optional NEXT_PUBLIC_* variables
OPTIONAL_VARS=(
    "NEXT_PUBLIC_GEMINI_API_KEY"
    "NEXT_PUBLIC_REPLICATE_API_TOKEN"
)

MISSING_REQUIRED=()
BUILD_ARGS_COUNT=0

# Process required variables
for var in "${REQUIRED_VARS[@]}"; do
    # Skip publishable key if anon key exists
    if [[ "$var" == "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY" ]]; then
        if grep -q "^NEXT_PUBLIC_SUPABASE_ANON_KEY=" .env.local 2>/dev/null; then
            continue
        fi
    fi
    
    # Skip anon key if publishable key exists
    if [[ "$var" == "NEXT_PUBLIC_SUPABASE_ANON_KEY" ]]; then
        if grep -q "^NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=" .env.local 2>/dev/null; then
            continue
        fi
    fi
    
    value=$(grep "^${var}=" .env.local 2>/dev/null | cut -d'=' -f2- | sed 's/^["'\'']*//;s/["'\'']*$//' || echo "")
    
    if [[ -z "$value" ]] || [[ "$value" == "your_"* ]]; then
        if [[ "$var" != "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY" ]] && [[ "$var" != "NEXT_PUBLIC_SUPABASE_ANON_KEY" ]]; then
            MISSING_REQUIRED+=("$var")
        fi
    else
        # Escape special characters
        escaped_value=$(printf '%s' "$value" | sed "s/'/'\"'\"'/g")
        DEPLOY_CMD+=" --build-arg $var='$escaped_value'"
        BUILD_ARGS_COUNT=$((BUILD_ARGS_COUNT + 1))
    fi
done

# Check if we have at least one Supabase key
if ! echo "$DEPLOY_CMD" | grep -q "NEXT_PUBLIC_SUPABASE_ANON_KEY\|NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"; then
    MISSING_REQUIRED+=("NEXT_PUBLIC_SUPABASE_ANON_KEY or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY")
fi

# Process optional variables
for var in "${OPTIONAL_VARS[@]}"; do
    value=$(grep "^${var}=" .env.local 2>/dev/null | cut -d'=' -f2- | sed 's/^["'\'']*//;s/["'\'']*$//' || echo "")
    
    if [[ -n "$value" ]] && [[ "$value" != "your_"* ]]; then
        escaped_value=$(printf '%s' "$value" | sed "s/'/'\"'\"'/g")
        DEPLOY_CMD+=" --build-arg $var='$escaped_value'"
        BUILD_ARGS_COUNT=$((BUILD_ARGS_COUNT + 1))
    fi
done

# Check for missing required variables
if [ ${#MISSING_REQUIRED[@]} -gt 0 ]; then
    echo -e "${RED}Error: Missing required variables in .env.local:${NC}"
    for var in "${MISSING_REQUIRED[@]}"; do
        echo "  - $var"
    done
    echo ""
    echo "Please update .env.local with these variables and try again."
    exit 1
fi

echo -e "${GREEN}✓ Found $BUILD_ARGS_COUNT NEXT_PUBLIC_* variables${NC}"
echo ""
echo "Deploy command:"
echo ""
echo "$DEPLOY_CMD"
echo ""
echo -e "${YELLOW}To deploy, run:${NC}"
echo "$DEPLOY_CMD"
echo ""
echo -e "${YELLOW}Or use the deploy script:${NC}"
echo "  ./deploy.sh deploy"
echo ""

