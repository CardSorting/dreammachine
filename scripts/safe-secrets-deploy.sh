#!/bin/bash
# Safe secrets deploy script that works around flyctl bug
# This script checks if secrets are already set and skips deployment if they are
# Use this instead of 'flyctl secrets deploy' to avoid the goroutine pool bug

set -e

APP_NAME="${FLY_APP_NAME:-storybook-weaver}"

echo "Checking if secrets need to be deployed for $APP_NAME..."

# Check if secrets are already set
if flyctl secrets list --app "$APP_NAME" &>/dev/null; then
    SECRET_COUNT=$(flyctl secrets list --app "$APP_NAME" | grep -v "^NAME" | grep -v "^---" | wc -l | tr -d ' ')
    
    if [ "$SECRET_COUNT" -gt 0 ]; then
        echo "✅ Secrets are already set ($SECRET_COUNT secrets found)"
        echo "Skipping secrets deploy (secrets are already configured)"
        echo ""
        echo "If you need to update secrets, use:"
        echo "  flyctl secrets set KEY=value --app $APP_NAME"
        echo ""
        echo "Or set them via the web dashboard:"
        echo "  https://fly.io/apps/$APP_NAME/secrets"
        exit 0
    fi
fi

# If we get here, secrets might need to be deployed
# But due to the flyctl bug, we'll skip the deploy and suggest manual setup
echo "⚠️  flyctl secrets deploy is currently broken due to a bug in flyctl v0.3.231"
echo ""
echo "Please set secrets manually using one of these methods:"
echo ""
echo "1. Via web dashboard:"
echo "   https://fly.io/apps/$APP_NAME/secrets"
echo ""
echo "2. Via CLI (set individually to avoid the bug):"
echo "   flyctl secrets set KEY=value --app $APP_NAME"
echo ""
echo "3. Wait for flyctl update, then use:"
echo "   flyctl secrets deploy --app $APP_NAME"
echo ""
exit 0

