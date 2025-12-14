#!/bin/bash

# Sync Fly.io secrets to .env.local for build args
# This script helps you get NEXT_PUBLIC_* secrets from Fly.io into .env.local
# Note: Fly.io doesn't allow reading secret values, so you'll need to provide them

set -e

APP_NAME="${FLY_APP_NAME:-storybook-weaver}"

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}🔄 Fly.io Secrets Sync for Build Args${NC}"
echo ""

# Check if flyctl is available
if ! command -v flyctl &> /dev/null && ! command -v fly &> /dev/null; then
    echo -e "${RED}Error: flyctl is not installed${NC}"
    echo "Install it from: https://fly.io/docs/hands-on/install-flyctl/"
    exit 1
fi

# Check if logged in
if ! flyctl auth whoami &> /dev/null 2>&1; then
    echo -e "${RED}Error: Not logged in to Fly.io${NC}"
    echo "Run: flyctl auth login"
    exit 1
fi

# Get secrets list from Fly.io
echo -e "${YELLOW}Fetching secrets from Fly.io...${NC}"
SECRETS_LIST=$(flyctl secrets list --app "$APP_NAME" 2>/dev/null || echo "")

if [ -z "$SECRETS_LIST" ]; then
    echo -e "${RED}Error: Could not fetch secrets or no secrets found${NC}"
    exit 1
fi

# Required NEXT_PUBLIC_* variables for build
REQUIRED_VARS=(
    "NEXT_PUBLIC_SUPABASE_URL"
    "NEXT_PUBLIC_SUPABASE_ANON_KEY"
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"
    "NEXT_PUBLIC_SITE_URL"
)

OPTIONAL_VARS=(
    "NEXT_PUBLIC_GEMINI_API_KEY"
    "NEXT_PUBLIC_REPLICATE_API_TOKEN"
)

# Check which NEXT_PUBLIC_* secrets exist in Fly.io
EXISTING_IN_FLY=()
MISSING_IN_FLY=()

echo ""
echo -e "${BLUE}Checking which NEXT_PUBLIC_* secrets exist in Fly.io...${NC}"
echo ""

for var in "${REQUIRED_VARS[@]}" "${OPTIONAL_VARS[@]}"; do
    if echo "$SECRETS_LIST" | grep -q "^$var"; then
        EXISTING_IN_FLY+=("$var")
        echo -e "${GREEN}✓${NC} $var (exists in Fly.io)"
    else
        if [[ " ${REQUIRED_VARS[@]} " =~ " ${var} " ]]; then
            MISSING_IN_FLY+=("$var")
            echo -e "${RED}✗${NC} $var (missing in Fly.io)"
        else
            echo -e "${YELLOW}○${NC} $var (optional, not in Fly.io)"
        fi
    fi
done

# Check .env.local
HAS_ENV_LOCAL=false
if [ -f ".env.local" ]; then
    HAS_ENV_LOCAL=true
    echo ""
    echo -e "${BLUE}Checking .env.local...${NC}"
    
    for var in "${REQUIRED_VARS[@]}" "${OPTIONAL_VARS[@]}"; do
        if grep -q "^${var}=" .env.local 2>/dev/null; then
            value=$(grep "^${var}=" .env.local | cut -d'=' -f2- | sed 's/^["'\'']*//;s/["'\'']*$//')
            if [[ -n "$value" ]] && [[ "$value" != "your_"* ]]; then
                echo -e "${GREEN}✓${NC} $var (has value in .env.local)"
            else
                echo -e "${YELLOW}⚠${NC}  $var (placeholder in .env.local)"
            fi
        else
            if [[ " ${REQUIRED_VARS[@]} " =~ " ${var} " ]]; then
                echo -e "${RED}✗${NC} $var (missing in .env.local)"
            fi
        fi
    done
else
    echo ""
    echo -e "${YELLOW}.env.local not found${NC}"
fi

echo ""
echo -e "${BLUE}Summary:${NC}"
echo ""

# Determine what needs to be done
NEEDS_SYNC=false
NEEDS_CREATE=false

if [ ${#EXISTING_IN_FLY[@]} -gt 0 ]; then
    echo -e "${YELLOW}⚠️  IMPORTANT:${NC}"
    echo "  Fly.io secrets exist but cannot be read directly (security restriction)."
    echo "  You need to manually add them to .env.local for build args."
    echo ""
    
    if [ "$HAS_ENV_LOCAL" = false ]; then
        NEEDS_CREATE=true
        echo -e "${YELLOW}Action needed:${NC}"
        echo "  1. Create .env.local"
        echo "  2. Add your NEXT_PUBLIC_* values from your local environment"
        echo ""
        echo "  You can copy from env.fly.template:"
        echo "    cp env.fly.template .env.local"
        echo ""
    else
        # Check if .env.local has the values
        MISSING_IN_ENV=()
        for var in "${EXISTING_IN_FLY[@]}"; do
            if ! grep -q "^${var}=" .env.local 2>/dev/null; then
                MISSING_IN_ENV+=("$var")
            else
                value=$(grep "^${var}=" .env.local | cut -d'=' -f2- | sed 's/^["'\'']*//;s/["'\'']*$//')
                if [[ -z "$value" ]] || [[ "$value" == "your_"* ]]; then
                    MISSING_IN_ENV+=("$var")
                fi
            fi
        done
        
        if [ ${#MISSING_IN_ENV[@]} -gt 0 ]; then
            NEEDS_SYNC=true
            echo -e "${YELLOW}Action needed:${NC}"
            echo "  Add these variables to .env.local with their actual values:"
            for var in "${MISSING_IN_ENV[@]}"; do
                echo "    - $var"
            done
            echo ""
        fi
    fi
fi

# Check for missing required vars
if [ ${#MISSING_IN_FLY[@]} -gt 0 ]; then
    echo -e "${RED}Missing required secrets in Fly.io:${NC}"
    for var in "${MISSING_IN_FLY[@]}"; do
        echo "  - $var"
    done
    echo ""
    echo "Set them with:"
    echo "  flyctl secrets set $var=value --app $APP_NAME"
    echo ""
fi

# Generate .env.local template if needed
if [ "$NEEDS_CREATE" = true ] || [ "$NEEDS_SYNC" = true ]; then
    echo -e "${BLUE}Would you like to create/update .env.local interactively? (y/N)${NC}"
    read -r response
    
    if [[ "$response" =~ ^[Yy]$ ]]; then
        if [ "$NEEDS_CREATE" = true ]; then
            # Create from template
            if [ -f "env.fly.template" ]; then
                cp env.fly.template .env.local
                echo -e "${GREEN}Created .env.local from template${NC}"
            else
                touch .env.local
                echo -e "${GREEN}Created empty .env.local${NC}"
            fi
        fi
        
        # Prompt for missing values
        echo ""
        echo -e "${YELLOW}Enter values for NEXT_PUBLIC_* variables:${NC}"
        echo "(Press Enter to skip if already set)"
        echo ""
        
        for var in "${REQUIRED_VARS[@]}" "${OPTIONAL_VARS[@]}"; do
            # Skip if already has a good value
            if grep -q "^${var}=" .env.local 2>/dev/null; then
                value=$(grep "^${var}=" .env.local | cut -d'=' -f2- | sed 's/^["'\'']*//;s/["'\'']*$//')
                if [[ -n "$value" ]] && [[ "$value" != "your_"* ]]; then
                    continue
                fi
            fi
            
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
            
            read -p "$var: " value
            
            if [[ -n "$value" ]]; then
                # Update or add to .env.local
                if grep -q "^${var}=" .env.local 2>/dev/null; then
                    # Update existing
                    if [[ "$OSTYPE" == "darwin"* ]]; then
                        # macOS
                        sed -i '' "s|^${var}=.*|${var}=${value}|" .env.local
                    else
                        # Linux
                        sed -i "s|^${var}=.*|${var}=${value}|" .env.local
                    fi
                else
                    # Add new
                    echo "${var}=${value}" >> .env.local
                fi
            fi
        done
        
        echo ""
        echo -e "${GREEN}✓ .env.local updated${NC}"
        echo ""
        echo "You can now deploy with:"
        echo "  ./deploy.sh deploy"
    fi
fi

echo ""
echo -e "${BLUE}Next steps:${NC}"
echo "  1. Ensure .env.local has all NEXT_PUBLIC_* variables with actual values"
echo "  2. Run: ./deploy.sh deploy"
echo ""
echo -e "${YELLOW}Note:${NC} Fly.io secrets are runtime-only. NEXT_PUBLIC_* variables"
echo "must be in .env.local (or passed as --build-arg) for the build to work."

