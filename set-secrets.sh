#!/bin/bash
# Script to set Fly.io secrets
# This script will work once the flyctl bug is fixed
# For now, use the Fly.io web dashboard: https://fly.io/apps/storybook-weaver/secrets

set -e

APP_NAME="storybook-weaver"

echo "Setting secrets for $APP_NAME..."
echo ""

# Read secrets from .env.local and set them
if [ ! -f ".env.local" ]; then
    echo "Error: .env.local not found"
    exit 1
fi

# Build secrets string
secrets=""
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
    echo "Setting secrets..."
    echo "$secrets" | xargs flyctl secrets set --app "$APP_NAME"
    echo ""
    echo "✅ Secrets set successfully!"
else
    echo "No secrets to set"
fi

