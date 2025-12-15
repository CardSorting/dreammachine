# Fly.io Secrets Setup Guide - Neon Migration

This guide will help you set all required secrets on Fly.io after migrating to Neon.

## Prerequisites

1. **Install Fly CLI** (if not already installed):
   ```bash
   curl -L https://fly.io/install.sh | sh
   ```

2. **Login to Fly.io**:
   ```bash
   flyctl auth login
   ```

3. **Verify your app name**:
   ```bash
   flyctl apps list
   ```
   Default app name: `storybook-weaver`

## Required Secrets

Based on your Neon migration, here are the secrets you need to set:

### 1. Neon Database Connection

**DATABASE_URL** (from your Neon migration):
```bash
flyctl secrets set DATABASE_URL="REDACTED_SECRET" --app storybook-weaver
```

### 2. Neon Auth URL

**NEON_AUTH_URL** (optional, but recommended):
```bash
flyctl secrets set NEON_AUTH_URL="https://ep-shiny-shape-aehw9yv3.neonauth.c-2.us-east-2.aws.neon.tech/neondb/auth" --app storybook-weaver
```

### 3. Better Auth Secret

**BETTER_AUTH_SECRET** (generate a new one):
```bash
# Generate a secure secret
openssl rand -base64 32

# Then set it (replace YOUR_GENERATED_SECRET with the output above)
flyctl secrets set BETTER_AUTH_SECRET="YOUR_GENERATED_SECRET" --app storybook-weaver
```

### 4. Site URL

**NEXT_PUBLIC_SITE_URL** (update with your actual Fly.io URL):
```bash
flyctl secrets set NEXT_PUBLIC_SITE_URL="https://storybook-weaver.fly.dev" --app storybook-weaver
```

### 5. API Keys

**NEXT_PUBLIC_GEMINI_API_KEY**:
```bash
flyctl secrets set NEXT_PUBLIC_GEMINI_API_KEY="your_gemini_api_key" --app storybook-weaver
```

**NEXT_PUBLIC_REPLICATE_API_TOKEN**:
```bash
flyctl secrets set NEXT_PUBLIC_REPLICATE_API_TOKEN="your_replicate_token" --app storybook-weaver
```

### 6. Optional: Redis Configuration

If you're using Redis, choose one:

**Option A: Upstash Redis (Recommended for Fly.io)**:
```bash
flyctl secrets set UPSTASH_REDIS_REST_URL="https://your-upstash-redis.upstash.io" --app storybook-weaver
flyctl secrets set UPSTASH_REDIS_REST_TOKEN="your-upstash-token" --app storybook-weaver
```

**Option B: Standard Redis URL**:
```bash
flyctl secrets set REDIS_URL="redis://your-redis-host:6379" --app storybook-weaver
```

### 7. Optional: Backblaze B2 Storage

If you're using Backblaze B2 for storage:
```bash
flyctl secrets set B2_ENDPOINT="https://s3.us-east-005.backblazeb2.com" --app storybook-weaver
flyctl secrets set B2_REGION="us-east-005" --app storybook-weaver
flyctl secrets set B2_BUCKET="your-bucket-name" --app storybook-weaver
flyctl secrets set B2_PUBLIC_URL="https://f005.backblazeb2.com/file/your-bucket-name" --app storybook-weaver
flyctl secrets set B2_KEY_ID="your_b2_key_id" --app storybook-weaver
flyctl secrets set B2_APP_KEY="your_b2_app_key" --app storybook-weaver
```

## Quick Setup: Set All Secrets at Once

You can set multiple secrets in one command:

```bash
flyctl secrets set \
  DATABASE_URL="REDACTED_SECRET" \
  NEON_AUTH_URL="https://ep-shiny-shape-aehw9yv3.neonauth.c-2.us-east-2.aws.neon.tech/neondb/auth" \
  BETTER_AUTH_SECRET="$(openssl rand -base64 32)" \
  NEXT_PUBLIC_SITE_URL="https://storybook-weaver.fly.dev" \
  NEXT_PUBLIC_GEMINI_API_KEY="your_gemini_api_key" \
  NEXT_PUBLIC_REPLICATE_API_TOKEN="your_replicate_token" \
  --app storybook-weaver
```

**Note**: Replace `your_gemini_api_key` and `your_replicate_token` with your actual values.

## Using the Setup Script

Alternatively, you can use the provided setup script:

1. **Create a `.env.local` file** with your secrets:
   ```bash
   cp env.fly.template .env.local
   # Edit .env.local and fill in your values
   ```

2. **Run the setup script**:
   ```bash
   ./scripts/setup-fly-secrets.sh set
   ```

This script will read from `.env.local` and set all secrets automatically.

## Verify Secrets

List all your secrets to verify they're set correctly:

```bash
flyctl secrets list --app storybook-weaver
```

## Important Notes

### Build-Time vs Runtime Secrets

⚠️ **CRITICAL**: `NEXT_PUBLIC_*` variables must be available at **build time**, not just runtime!

Fly.io secrets are runtime-only. For `NEXT_PUBLIC_*` variables, you have two options:

1. **Use the deploy script** (recommended):
   ```bash
   ./deploy.sh deploy
   ```
   This automatically passes `NEXT_PUBLIC_*` variables as build arguments.

2. **Pass build args manually**:
   ```bash
   flyctl deploy \
     --build-arg NEXT_PUBLIC_SITE_URL="https://storybook-weaver.fly.dev" \
     --build-arg NEXT_PUBLIC_GEMINI_API_KEY="your_key" \
     --build-arg NEXT_PUBLIC_REPLICATE_API_TOKEN="your_token" \
     --app storybook-weaver
   ```

### Secret Updates

After setting secrets, you may need to restart your app:

```bash
flyctl apps restart storybook-weaver
```

## Troubleshooting

### Check if secrets are set:
```bash
flyctl secrets list --app storybook-weaver
```

### View app logs:
```bash
flyctl logs --app storybook-weaver
```

### Remove a secret:
```bash
flyctl secrets unset SECRET_NAME --app storybook-weaver
```

### Test database connection:
Check your app logs after deployment to ensure the database connection is successful.

## Next Steps

1. ✅ Set all required secrets (see above)
2. ✅ Deploy your app: `./deploy.sh deploy`
3. ✅ Verify the deployment: `flyctl status --app storybook-weaver`
4. ✅ Check logs: `flyctl logs --app storybook-weaver`
5. ✅ Test your app at: `https://storybook-weaver.fly.dev`

---

**Migration Details**:
- Project ID: `shy-river-55214380`
- Database: `neondb`
- Region: `us-east-2` (AWS)
- Neon Console: https://console.neon.tech/app/projects/shy-river-55214380
