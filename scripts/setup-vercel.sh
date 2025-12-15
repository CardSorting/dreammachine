#!/bin/bash

# Quick setup script for Vercel migration
# This script guides you through the migration process step by step

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}🚀 Vercel Migration Setup${NC}"
echo ""

# Step 1: Check login
echo -e "${YELLOW}Step 1: Checking Vercel login...${NC}"
if vercel whoami &> /dev/null 2>&1; then
    echo -e "${GREEN}✓ Already logged in to Vercel${NC}"
    VERCEL_USER=$(vercel whoami)
    echo -e "${GREEN}  Logged in as: $VERCEL_USER${NC}"
else
    echo -e "${YELLOW}⚠ Not logged in to Vercel${NC}"
    echo ""
    echo "Please run: ${BLUE}vercel login${NC}"
    echo "This will open your browser to authenticate."
    echo ""
    read -p "Press Enter after you've logged in, or Ctrl+C to cancel..."
    
    if ! vercel whoami &> /dev/null 2>&1; then
        echo -e "${RED}Still not logged in. Please run 'vercel login' and try again.${NC}"
        exit 1
    fi
    VERCEL_USER=$(vercel whoami)
    echo -e "${GREEN}✓ Logged in as: $VERCEL_USER${NC}"
fi

echo ""

# Step 2: Link project
echo -e "${YELLOW}Step 2: Linking project to Vercel...${NC}"
if [ -f ".vercel/project.json" ]; then
    PROJECT_NAME=$(cat .vercel/project.json | grep -o '"name":"[^"]*' | cut -d'"' -f4 2>/dev/null || echo "unknown")
    echo -e "${GREEN}✓ Project already linked: $PROJECT_NAME${NC}"
    read -p "Link to a different project? (y/N): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        vercel link
    fi
else
    echo "Linking project to Vercel..."
    vercel link
    echo -e "${GREEN}✓ Project linked${NC}"
fi

echo ""

# Step 3: Set environment variables
echo -e "${YELLOW}Step 3: Setting environment variables...${NC}"
if [ ! -f ".env.local" ]; then
    echo -e "${RED}✗ .env.local not found${NC}"
    echo "Please create .env.local with your environment variables."
    echo "You can copy from template: cp env.vercel.template .env.local"
    exit 1
fi

echo -e "${GREEN}✓ Found .env.local${NC}"
echo ""
echo "This will set environment variables from .env.local to Vercel."
echo "NEXT_PUBLIC_* variables will be set for all environments."
echo ""
read -p "Continue? (Y/n): " -n 1 -r
echo

if [[ ! $REPLY =~ ^[Nn]$ ]]; then
    # Run the env setup from migrate script
    ./scripts/migrate-to-vercel.sh env
else
    echo -e "${YELLOW}Skipped. Set variables manually in Vercel Dashboard.${NC}"
fi

echo ""
echo -e "${GREEN}✅ Setup complete!${NC}"
echo ""
echo "Next steps:"
echo "  1. Review environment variables: ${BLUE}vercel env ls${NC}"
echo "  2. Deploy to Vercel: ${BLUE}./scripts/deploy-vercel.sh deploy-prod${NC}"
echo "  3. Or deploy via Dashboard: ${BLUE}vercel dashboard${NC}"

