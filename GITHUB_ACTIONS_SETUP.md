# GitHub Actions Setup for Fly.io Deployment

This guide explains how to set up automated deployments to Fly.io using GitHub Actions.

## Overview

GitHub Actions workflows automatically deploy your application to Fly.io when you push to specific branches. The workflows handle:

1. **Build-time variables** (`NEXT_PUBLIC_*`): Passed as Docker build args
2. **Runtime secrets**: Set in Fly.io secrets API
3. **Deployment verification**: Health checks after deployment

## Prerequisites

1. Fly.io account and CLI installed
2. GitHub repository with Actions enabled
3. Fly.io API token

## Setup Steps

### Step 1: Generate Fly.io API Token

```bash
# Generate a Fly.io API token
flyctl auth token

# Copy the token - you'll need it in the next step
```

### Step 2: Add GitHub Secrets

Go to your GitHub repository → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**

Add the following secrets:

#### Required Secrets

1. **FLY_API_TOKEN**
   - Value: Your Fly.io API token from Step 1
   - Used for: Authenticating with Fly.io API

#### Build-Time Variables (NEXT_PUBLIC_*)

These are passed as Docker build args and inlined into the client bundle:

2. **NEXT_PUBLIC_SUPABASE_URL**
   - Your Supabase project URL
   - Example: `https://your-project.supabase.co`

3. **NEXT_PUBLIC_SUPABASE_ANON_KEY**
   - Supabase anonymous/public key

4. **NEXT_PUBLIC_SITE_URL**
   - Your Fly.io app URL
   - Example: `https://storybook-weaver.fly.dev`

5. **NEXT_PUBLIC_GEMINI_API_KEY**
   - Google Gemini API key

6. **NEXT_PUBLIC_REPLICATE_API_TOKEN**
   - Replicate API token

#### Runtime Secrets (Non-Public)

These are set in Fly.io secrets API and available at runtime:

7. **SUPABASE_SERVICE_ROLE_KEY**
   - Supabase service role key (SECRET)

8. **DEEPGRAM_API_KEY** (Optional)
   - Deepgram API key for speech-to-text

9. **REDIS_URL** (Optional)
   - Redis connection URL

10. **UPSTASH_REDIS_REST_URL** (Optional)
    - Upstash Redis REST URL

11. **UPSTASH_REDIS_REST_TOKEN** (Optional)
    - Upstash Redis REST token

### Step 3: Staging Environment Secrets (Optional)

If you want separate staging and production environments, add staging-specific secrets with `STAGING_` prefix:

- `STAGING_NEXT_PUBLIC_SUPABASE_URL`
- `STAGING_NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `STAGING_SUPABASE_SERVICE_ROLE_KEY`
- etc.

The workflow will use staging secrets if available, otherwise fall back to main secrets.

### Step 4: Verify Workflow Files

The following workflow files should be in your repository:

- `.github/workflows/deploy.yml` - Deploys to production on `main` branch
- `.github/workflows/deploy-staging.yml` - Deploys to staging on `develop` or `staging` branch

## How It Works

### Production Deployment (deploy.yml)

**Trigger:** Push to `main` branch

**Steps:**
1. Checks out code
2. Sets up Fly.io CLI
3. Authenticates with Fly.io
4. Extracts `NEXT_PUBLIC_*` variables from GitHub secrets
5. Sets runtime secrets in Fly.io
6. Deploys with build args
7. Verifies deployment with health check

### Staging Deployment (deploy-staging.yml)

**Trigger:** Push to `develop` or `staging` branch

**Steps:**
1. Same as production, but:
   - Uses `storybook-weaver-staging` app name
   - Uses staging-specific secrets if available
   - Falls back to main secrets if staging secrets don't exist

## Manual Deployment

You can manually trigger deployments from the GitHub Actions tab:

1. Go to **Actions** tab in your repository
2. Select the workflow you want to run
3. Click **Run workflow**
4. Select branch and click **Run workflow**

## Troubleshooting

### Deployment Fails with "Not authenticated"

- Verify `FLY_API_TOKEN` secret is set correctly
- Regenerate token: `flyctl auth token`
- Update the secret in GitHub

### Build Fails with Missing Build Args

- Verify all `NEXT_PUBLIC_*` secrets are set in GitHub
- Check workflow logs for which variable is missing

### Runtime Errors with Missing Secrets

- Verify runtime secrets are set in Fly.io: `flyctl secrets list`
- Check that secrets match what your code expects
- Ensure secrets are set for the correct Fly.io app

### Health Check Fails

- App may still be starting (wait a few minutes)
- Check application logs: `flyctl logs`
- Verify health endpoint exists: `/api/health`

## Environment Variable Categories

### Category 1: Build-Time (NEXT_PUBLIC_*)

**Stored in:** GitHub Secrets  
**Passed as:** Docker build args (`--build-arg KEY=value`)  
**Why:** Inlined into client JavaScript bundle by Next.js

**Variables:**
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_SITE_URL`
- `NEXT_PUBLIC_GEMINI_API_KEY`
- `NEXT_PUBLIC_REPLICATE_API_TOKEN`

### Category 2: Runtime Secrets

**Stored in:** Fly.io Secrets API (via GitHub Secrets → workflow → flyctl)  
**Available as:** Environment variables at runtime  
**Why:** Not exposed in client code, only available server-side

**Variables:**
- `SUPABASE_SERVICE_ROLE_KEY`
- `DEEPGRAM_API_KEY`
- `REDIS_URL`
- `UPSTASH_REDIS_REST_URL`
- `UPSTASH_REDIS_REST_TOKEN`

### Category 3: Non-Sensitive Config

**Stored in:** `fly.toml` `[env]` section  
**Available as:** Environment variables  
**Why:** Safe to commit to version control

**Variables:**
- `PORT=3000`
- `NODE_ENV=production`
- `NEXT_TELEMETRY_DISABLED=1`
- `HOSTNAME=0.0.0.0`

## Best Practices

1. **Separate Environments**: Use different Fly.io apps and secrets for staging/production
2. **Secret Rotation**: Regularly rotate sensitive secrets
3. **Review Workflows**: Check workflow files are secure (no hardcoded secrets)
4. **Monitor Deployments**: Set up notifications for deployment status
5. **Test First**: Test in staging before deploying to production

## Security Considerations

- ✅ Secrets are encrypted in GitHub and Fly.io
- ✅ Secrets are never exposed in logs (GitHub Actions masks them)
- ✅ Build args are passed securely to Docker
- ✅ Runtime secrets only available server-side
- ⚠️ Never commit secrets to repository
- ⚠️ Never print secrets in workflow logs
- ⚠️ Use least privilege (separate tokens for staging/production if needed)

## Additional Resources

- [GitHub Actions Documentation](https://docs.github.com/en/actions)
- [Fly.io GitHub Actions Setup](https://fly.io/docs/launch/continuous-deployment-with-github-actions/)
- [Fly.io Secrets Documentation](https://fly.io/docs/apps/secrets/)
- [Next.js Environment Variables](https://nextjs.org/docs/basic-features/environment-variables)

