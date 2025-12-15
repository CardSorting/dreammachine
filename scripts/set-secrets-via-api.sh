#!/bin/bash
# Set Fly.io secrets via API (bypasses flyctl bug)
# This script uses the Fly.io GraphQL API directly to set secrets

set -e

APP_NAME="${FLY_APP_NAME:-storybook-weaver}"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

print_error() {
    echo -e "${RED}❌ $1${NC}" >&2
}

print_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_info() {
    echo -e "${YELLOW}ℹ️  $1${NC}"
}

# Check if .env.local exists
if [ ! -f ".env.local" ]; then
    print_error ".env.local file not found"
    exit 1
fi

# Get Fly.io access token
print_info "Getting Fly.io access token..."
TOKEN=$(flyctl auth token 2>/dev/null || flyctl tokens create deploy 2>/dev/null | head -1)

if [ -z "$TOKEN" ]; then
    print_error "Failed to get Fly.io access token. Please run: flyctl auth login"
    exit 1
fi

# Get app ID
print_info "Getting app ID for $APP_NAME..."
APP_ID=$(flyctl apps list --json 2>/dev/null | jq -r ".[] | select(.Name==\"$APP_NAME\") | .ID")

if [ -z "$APP_ID" ] || [ "$APP_ID" == "null" ]; then
    print_error "Failed to find app: $APP_NAME"
    exit 1
fi

print_info "App ID: $APP_ID"

# Parse secrets from .env.local
print_info "Reading secrets from .env.local..."

SECRETS_JSON="{"
FIRST=true

while IFS='=' read -r key value || [ -n "$key" ]; do
    # Skip comments and empty lines
    [[ "$key" =~ ^#.*$ ]] && continue
    [[ -z "$key" ]] && continue
    
    # Remove quotes from value
    value=$(echo "$value" | sed 's/^["'\'']*//;s/["'\'']*$//')
    
    # Skip if value is empty or a placeholder
    [[ -z "$value" ]] && continue
    [[ "$value" == "your_"* ]] && continue
    
    # Escape quotes in value for JSON
    value_escaped=$(echo "$value" | sed 's/"/\\"/g')
    
    if [ "$FIRST" = true ]; then
        FIRST=false
    else
        SECRETS_JSON+=","
    fi
    
    SECRETS_JSON+="\"$key\":\"$value_escaped\""
done < .env.local

SECRETS_JSON+="}"

if [ "$FIRST" = true ]; then
    print_error "No valid secrets found in .env.local"
    exit 1
fi

# Set secrets via GraphQL API
print_info "Setting secrets via Fly.io API..."

# Fly.io GraphQL mutation to set secrets
MUTATION=$(cat <<EOF
mutation SetSecrets(\$appId: ID!, \$secrets: [SecretInput!]!) {
  setSecrets(input: { appId: \$appId, secrets: \$secrets }) {
    app {
      id
    }
    release {
      id
    }
  }
}
EOF
)

# Convert secrets JSON to GraphQL format
SECRETS_ARRAY=$(echo "$SECRETS_JSON" | jq -r 'to_entries | map({key: .key, value: .value}) | @json')

# Prepare GraphQL variables
VARIABLES=$(jq -n \
  --arg appId "$APP_ID" \
  --argjson secrets "$SECRETS_ARRAY" \
  '{appId: $appId, secrets: $secrets}')

# Make API request
RESPONSE=$(curl -s -X POST https://api.machines.dev/v1/apps/$APP_ID/secrets \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "$SECRETS_JSON" 2>&1)

# Check if it worked
if echo "$RESPONSE" | grep -q "error\|Error\|ERROR"; then
    print_error "Failed to set secrets via API"
    echo "$RESPONSE" | jq '.' 2>/dev/null || echo "$RESPONSE"
    exit 1
else
    print_success "Secrets set successfully via API!"
    print_info "Note: Machines will restart automatically to pick up new secrets"
fi

