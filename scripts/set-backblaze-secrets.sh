#!/bin/bash

# Script to set Backblaze B2 secrets on Fly.io
# Usage: ./scripts/set-backblaze-secrets.sh

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Get app name from fly.toml or use default
APP_NAME=$(grep -E '^app = ' fly.toml | sed 's/app = "\(.*\)"/\1/' || echo "storybook-weaver")

echo -e "${GREEN}Setting Backblaze B2 secrets for Fly.io app: ${APP_NAME}${NC}"
echo ""

# Check if .env.local exists
if [ ! -f ".env.local" ]; then
    echo -e "${YELLOW}Warning: .env.local not found.${NC}"
    echo "Please create .env.local with the following variables:"
    echo "  B2_ENDPOINT=https://s3.us-east-005.backblazeb2.com"
    echo "  B2_REGION=us-east-005"
    echo "  B2_BUCKET=your-bucket-name"
    echo "  B2_PUBLIC_URL=https://f005.backblazeb2.com/file/your-bucket-name"
    echo "  B2_KEY_ID=your_key_id"
    echo "  B2_APP_KEY=your_app_key"
    echo ""
    read -p "Do you want to set secrets interactively? (y/n) " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        exit 1
    fi
    
    # Interactive mode
    read -p "B2_ENDPOINT: " B2_ENDPOINT
    read -p "B2_REGION: " B2_REGION
    read -p "B2_BUCKET: " B2_BUCKET
    read -p "B2_PUBLIC_URL: " B2_PUBLIC_URL
    read -p "B2_KEY_ID: " B2_KEY_ID
    read -s -p "B2_APP_KEY: " B2_APP_KEY
    echo
    
    flyctl secrets set \
        B2_ENDPOINT="$B2_ENDPOINT" \
        B2_REGION="$B2_REGION" \
        B2_BUCKET="$B2_BUCKET" \
        B2_PUBLIC_URL="$B2_PUBLIC_URL" \
        B2_KEY_ID="$B2_KEY_ID" \
        B2_APP_KEY="$B2_APP_KEY" \
        --app "$APP_NAME"
else
    # Read from .env.local
    echo "Reading secrets from .env.local..."
    
    # Extract B2 variables
    B2_ENDPOINT=$(grep "^B2_ENDPOINT=" .env.local | cut -d '=' -f2- | tr -d '"' | tr -d "'")
    B2_REGION=$(grep "^B2_REGION=" .env.local | cut -d '=' -f2- | tr -d '"' | tr -d "'")
    B2_BUCKET=$(grep "^B2_BUCKET=" .env.local | cut -d '=' -f2- | tr -d '"' | tr -d "'")
    B2_PUBLIC_URL=$(grep "^B2_PUBLIC_URL=" .env.local | cut -d '=' -f2- | tr -d '"' | tr -d "'")
    B2_KEY_ID=$(grep "^B2_KEY_ID=" .env.local | cut -d '=' -f2- | tr -d '"' | tr -d "'")
    B2_APP_KEY=$(grep "^B2_APP_KEY=" .env.local | cut -d '=' -f2- | tr -d '"' | tr -d "'")
    
    # Check if all variables are set
    if [ -z "$B2_ENDPOINT" ] || [ -z "$B2_REGION" ] || [ -z "$B2_BUCKET" ] || \
       [ -z "$B2_PUBLIC_URL" ] || [ -z "$B2_KEY_ID" ] || [ -z "$B2_APP_KEY" ]; then
        echo -e "${RED}Error: Missing required B2 variables in .env.local${NC}"
        echo "Required variables:"
        echo "  B2_ENDPOINT"
        echo "  B2_REGION"
        echo "  B2_BUCKET"
        echo "  B2_PUBLIC_URL"
        echo "  B2_KEY_ID"
        echo "  B2_APP_KEY"
        exit 1
    fi
    
    # Set secrets
    echo "Setting secrets on Fly.io..."
    flyctl secrets set \
        B2_ENDPOINT="$B2_ENDPOINT" \
        B2_REGION="$B2_REGION" \
        B2_BUCKET="$B2_BUCKET" \
        B2_PUBLIC_URL="$B2_PUBLIC_URL" \
        B2_KEY_ID="$B2_KEY_ID" \
        B2_APP_KEY="$B2_APP_KEY" \
        --app "$APP_NAME"
fi

echo ""
echo -e "${GREEN}✓ Backblaze B2 secrets set successfully!${NC}"
echo ""
echo "To verify, run: flyctl secrets list --app $APP_NAME"
echo "To restart your app: flyctl apps restart $APP_NAME"
