# Fly.io Deployment with Automated Environment Variable Management

## Investigation Summary

This document outlines how to deploy to Fly.io with fully automated environment variable handling, covering both build-time and runtime requirements.

## Current State Analysis

### Existing Setup

1. **Deployment Script** (`deploy.sh`):
   - Reads secrets from `.env.local`
   - Sets Fly.io secrets using `flyctl secrets set`
   - Passes `NEXT_PUBLIC_*` variables as build args
   - Handles deployment with remote or local builds

2. **Configuration Files**:
   - `fly.toml`: Contains app configuration and build args placeholders
   - `Dockerfile`: Accepts build args for `NEXT_PUBLIC_*` variables
   - `env.fly.template`: Template for required environment variables

3. **Secrets Management**:
   - Script `scripts/setup-fly-secrets.sh` for manual secret management
   - Secrets stored securely in Fly.io's secrets API

### Key Requirements

1. **Build-Time Variables** (`NEXT_PUBLIC_*`):
   - Must be passed as Docker build args
   - Inlined into client JavaScript during Next.js build
   - Required for proper client-side functionality

2. **Runtime Secrets** (non-public):
   - Stored in Fly.io secrets API
   - Available as environment variables at runtime
   - Examples: `SUPABASE_SERVICE_ROLE_KEY`, `DEEPGRAM_API_KEY`

3. **Non-Sensitive Config**:
   - Can be stored in `fly.toml` `[env]` section
   - Examples: `NODE_ENV`, `PORT`, `NEXT_TELEMETRY_DISABLED`

## Automated Deployment Strategies

### Strategy 1: Enhanced Deployment Script (Recommended for Manual Deployments)

**Pros:**
- Full control over deployment process
- Works well for manual deployments
- Can validate environment before deployment

**Implementation:**
- Enhanced `deploy.sh` with:
  - Environment validation
  - Automatic secret sync
  - Build arg extraction
  - Health check verification

### Strategy 2: GitHub Actions CI/CD (Recommended for Automated Deployments)

**Pros:**
- Fully automated on git push
- Consistent deployment process
- Integration with GitHub secrets
- Supports multiple environments (staging/production)

**Implementation:**
- Create `.github/workflows/deploy.yml`
- Use GitHub Actions secrets for sensitive values
- Use Fly.io secrets for runtime environment
- Pass build args during deployment

### Strategy 3: Fly.io Machine API with Environment Files

**Pros:**
- Can use environment files directly
- Good for complex environment configurations
- Supports multi-environment setups

**Cons:**
- More complex setup
- Requires managing environment files securely

## Recommended Implementation

### Option A: Single Environment (Production)

For a single production environment, use the enhanced deployment script:

```bash
# Automated deployment with full environment handling
./deploy.sh deploy

# What it does:
# 1. Validates .env.local exists and has required variables
# 2. Sets Fly.io secrets from .env.local (runtime secrets)
# 3. Extracts NEXT_PUBLIC_* variables for build args
# 4. Deploys with build args automatically passed
# 5. Verifies deployment health
```

### Option B: Multi-Environment (Staging + Production)

For staging and production environments:

```bash
# Deploy to staging
FLY_APP_NAME=storybook-weaver-staging ./deploy.sh deploy

# Deploy to production
FLY_APP_NAME=storybook-weaver ./deploy.sh deploy
```

### Option C: CI/CD with GitHub Actions (Fully Automated)

For automatic deployments on git push:

1. Set up GitHub Secrets:
   - `FLY_API_TOKEN`: Your Fly.io API token
   - Optionally: Individual secrets for each environment

2. Use GitHub Actions workflow (see `.github/workflows/deploy.yml`)

3. Push to `main` branch triggers automatic deployment

## Environment Variable Categories

### Category 1: Build-Time (NEXT_PUBLIC_*)

**Required during Docker build:**
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_SITE_URL`
- `NEXT_PUBLIC_GEMINI_API_KEY`
- `NEXT_PUBLIC_REPLICATE_API_TOKEN`

**Handling:**
- Passed as Docker build args: `--build-arg KEY=value`
- Set in Dockerfile as `ARG` and `ENV`
- Inlined into client bundle by Next.js

### Category 2: Runtime Secrets (Sensitive)

**Stored in Fly.io Secrets:**
- `SUPABASE_SERVICE_ROLE_KEY`
- `DEEPGRAM_API_KEY`
- `UPSTASH_REDIS_REST_URL` (if sensitive)
- `UPSTASH_REDIS_REST_TOKEN`

**Handling:**
- Set via `flyctl secrets set KEY=value`
- Available as environment variables at runtime
- Not exposed in client code

### Category 3: Runtime Non-Sensitive Config

**Stored in fly.toml [env] section:**
- `PORT=3000`
- `NODE_ENV=production`
- `NEXT_TELEMETRY_DISABLED=1`
- `HOSTNAME=0.0.0.0`

**Handling:**
- Committed to version control
- Set in `fly.toml` configuration

## Best Practices

### 1. Separation of Concerns

- **Build-time variables**: Only `NEXT_PUBLIC_*` that must be inlined
- **Runtime secrets**: All sensitive data via Fly.io secrets
- **Non-sensitive config**: In `fly.toml` for transparency

### 2. Validation

- Validate required variables before deployment
- Check for placeholder values (e.g., `your_*`)
- Verify secrets are set before deploying

### 3. Security

- Never commit `.env.local` to version control
- Use Fly.io secrets API for all sensitive data
- Rotate secrets periodically
- Use different secrets per environment

### 4. Automation

- Automate secret syncing from `.env.local`
- Use CI/CD for consistent deployments
- Implement health checks after deployment
- Set up monitoring and alerting

### 5. Documentation

- Keep `env.fly.template` up to date
- Document required vs optional variables
- Provide examples for common configurations

## Implementation Steps

### Step 1: Enhanced Deployment Script

1. Improve `deploy.sh` with:
   - Better validation
   - Automatic secret detection and categorization
   - Health check verification
   - Rollback capability

### Step 2: GitHub Actions Workflow

1. Create `.github/workflows/deploy.yml`
2. Set up GitHub Secrets
3. Configure branch-based deployments
4. Add deployment notifications

### Step 3: Multi-Environment Support

1. Create separate Fly.io apps (staging/production)
2. Use environment-specific secrets
3. Configure branch-based deployments

### Step 4: Monitoring and Alerts

1. Set up Fly.io health checks
2. Configure deployment notifications
3. Monitor application logs

## Troubleshooting

### Common Issues

1. **Build fails with missing NEXT_PUBLIC_* variables**
   - Ensure build args are passed correctly
   - Check Dockerfile ARG definitions
   - Verify .env.local has required variables

2. **Runtime errors with missing secrets**
   - Verify secrets are set: `flyctl secrets list`
   - Check secret names match application code
   - Ensure secrets are set for correct app

3. **Deployment succeeds but app doesn't work**
   - Check application logs: `flyctl logs`
   - Verify health endpoint: `/api/health`
   - Check machine status: `flyctl status`

### Debugging Commands

```bash
# Check secrets
flyctl secrets list --app storybook-weaver

# View logs
flyctl logs --app storybook-weaver

# Check status
flyctl status --app storybook-weaver

# SSH into machine
flyctl ssh console --app storybook-weaver

# View environment variables (non-secrets)
flyctl ssh console --app storybook-weaver -C "printenv"
```

## Migration Guide

### From Manual to Automated

1. Ensure `.env.local` exists with all required variables
2. Run enhanced `deploy.sh` to set up secrets
3. Verify deployment works correctly
4. Set up GitHub Actions for automated deployments
5. Remove manual deployment steps

### Adding New Environment Variables

1. Add to `env.fly.template` with documentation
2. Add to `.env.local` locally
3. If `NEXT_PUBLIC_*`: Add to Dockerfile ARG
4. If sensitive: Add to Fly.io secrets
5. If non-sensitive: Add to `fly.toml` [env]
6. Update deployment scripts if needed
7. Test in staging before production

## References

- [Fly.io Secrets Documentation](https://fly.io/docs/apps/secrets/)
- [Fly.io Deploy Documentation](https://fly.io/docs/flyctl/deploy/)
- [GitHub Actions for Fly.io](https://fly.io/docs/launch/continuous-deployment-with-github-actions/)
- [Next.js Environment Variables](https://nextjs.org/docs/basic-features/environment-variables)

