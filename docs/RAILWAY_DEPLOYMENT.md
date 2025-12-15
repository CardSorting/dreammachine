# Railway Deployment Guide

This guide covers deploying the Storybook Weaver Next.js application to Railway.

## Prerequisites

1. **Railway Account**: Sign up at [railway.app](https://railway.app)
2. **Railway CLI** (optional): Install for CLI deployments
   ```bash
   npm i -g @railway/cli
   ```
3. **Git Repository**: Your code should be in a Git repository (GitHub, GitLab, or Bitbucket)

## Quick Start

### Option 1: Deploy via Railway Dashboard (Recommended)

1. **Create New Project**
   - Go to [railway.app](https://railway.app)
   - Click "New Project"
   - Select "Deploy from GitHub repo" (or GitLab/Bitbucket)
   - Choose your repository

2. **Configure Service**
   - Railway will auto-detect the Dockerfile
   - The `railway.json` configuration will be automatically used
   - No additional build configuration needed

3. **Set Environment Variables**
   - Go to your service > Settings > Variables
   - Add all variables from `env.railway.template`
   - **Important**: Mark `NEXT_PUBLIC_*` variables as "Build-time" variables
     - This ensures they're available during Docker build
     - Railway will pass them as `--build-arg` automatically

4. **Deploy**
   - Railway will automatically build and deploy
   - Your app will be live at `https://your-project.up.railway.app`
   - Update `NEXT_PUBLIC_SITE_URL` with your Railway URL after first deployment

### Option 2: Deploy via Railway CLI

1. **Install Railway CLI**
   ```bash
   npm i -g @railway/cli
   ```

2. **Login**
   ```bash
   railway login
   ```

3. **Initialize Project**
   ```bash
   railway init
   ```
   - Follow prompts to create/link a project

4. **Set Environment Variables**
   ```bash
   # Set variables from your .env.local file
   railway variables set DATABASE_URL="your-database-url"
   railway variables set BETTER_AUTH_SECRET="your-secret"
   railway variables set NEXT_PUBLIC_SITE_URL="https://your-app.up.railway.app"
   railway variables set NEXT_PUBLIC_GEMINI_API_KEY="your-key"
   railway variables set NEXT_PUBLIC_REPLICATE_API_TOKEN="your-token"
   
   # Mark NEXT_PUBLIC_* as build-time variables
   railway variables set NEXT_PUBLIC_GEMINI_API_KEY="your-key" --build
   railway variables set NEXT_PUBLIC_REPLICATE_API_TOKEN="your-token" --build
   railway variables set NEXT_PUBLIC_SITE_URL="https://your-app.up.railway.app" --build
   ```

5. **Deploy**
   ```bash
   railway up
   ```

## Environment Variables

### Required Variables

Set these in Railway Dashboard (Service > Settings > Variables):

#### Runtime Variables
- `DATABASE_URL` - Neon PostgreSQL connection string
- `BETTER_AUTH_SECRET` - Authentication secret (generate with `openssl rand -base64 32`)
- `UPSTASH_REDIS_REST_URL` - Upstash Redis REST URL (or `REDIS_URL` for standard Redis)
- `UPSTASH_REDIS_REST_TOKEN` - Upstash Redis token (if using Upstash)
- `B2_ENDPOINT` - Backblaze B2 S3-compatible endpoint
- `B2_REGION` - Backblaze B2 region
- `B2_BUCKET` - Backblaze B2 bucket name
- `B2_PUBLIC_URL` - Backblaze B2 public URL
- `B2_KEY_ID` - Backblaze B2 application key ID
- `B2_APP_KEY` - Backblaze B2 application key

#### Build-time Variables (Mark as "Build-time" in Railway)
- `NEXT_PUBLIC_SITE_URL` - Your Railway app URL (e.g., `https://your-app.up.railway.app`)
- `NEXT_PUBLIC_GEMINI_API_KEY` - Google Gemini API key
- `NEXT_PUBLIC_REPLICATE_API_TOKEN` - Replicate API token

**Important**: `NEXT_PUBLIC_*` variables must be marked as "Build-time" variables in Railway. This ensures they're available during the Docker build process, as they're inlined into the client JavaScript bundle.

### Setting Build-time Variables in Railway Dashboard

1. Go to your service > Settings > Variables
2. Click "New Variable"
3. Enter the variable name and value
4. **Check the "Build-time" checkbox** for `NEXT_PUBLIC_*` variables
5. Click "Add"

## Docker Build Configuration

The Dockerfile is configured to accept build arguments for `NEXT_PUBLIC_*` variables:

```dockerfile
ARG NEXT_PUBLIC_SITE_URL=""
ARG NEXT_PUBLIC_GEMINI_API_KEY=""
ARG NEXT_PUBLIC_REPLICATE_API_TOKEN=""
```

Railway automatically passes build-time variables as Docker build arguments, so no additional configuration is needed.

## Health Checks

Railway uses the health check endpoint configured in `railway.json`:
- **Path**: `/api/health`
- **Timeout**: 10000ms (10 seconds) - allows time for Redis/queue checks
- **Interval**: Automatically managed by Railway
- **Note**: The health endpoint checks Redis and queue connectivity, so a longer timeout ensures reliable health checks

The Dockerfile also includes a HEALTHCHECK instruction for local Docker testing.

## Port Configuration

Railway automatically sets the `PORT` environment variable. The Dockerfile is configured to:
- Default to port 3000 for local testing
- Use the `PORT` environment variable at runtime (Railway sets this automatically)
- Bind to `0.0.0.0` to accept connections from Railway's proxy

## Worker Process

If you need to run background workers (e.g., queue processing), you can:

1. **Add a separate service** in Railway for the worker
2. **Use the same Dockerfile** but with a different start command:
   ```bash
   tsx scripts/worker-production.ts
   ```
3. **Share environment variables** between services using Railway's variable sharing

## Troubleshooting

### Build Fails with Missing NEXT_PUBLIC_* Variables

**Solution**: Ensure `NEXT_PUBLIC_*` variables are marked as "Build-time" variables in Railway.

### App Fails to Start

**Check logs**:
```bash
railway logs
```

Common issues:
- Missing `DATABASE_URL` - Ensure it's set in Railway variables
- Port binding issues - Railway sets PORT automatically, no manual configuration needed
- Missing environment variables - Check all required variables are set

### Health Check Fails

The health check endpoint is at `/api/health`. Verify:
1. The endpoint exists and returns 200 OK
2. The service is running and accessible
3. Railway's health check timeout is sufficient (default: 100ms)

## Updating Environment Variables

1. Go to Railway Dashboard > Your Service > Settings > Variables
2. Edit or add variables
3. Railway will automatically redeploy with new variables

## Custom Domain

Railway provides a default domain: `https://your-project.up.railway.app`

To add a custom domain:
1. Go to your service > Settings > Networking
2. Click "Custom Domain"
3. Add your domain
4. Follow DNS configuration instructions
5. Update `NEXT_PUBLIC_SITE_URL` with your custom domain

## Monitoring and Logs

- **View Logs**: Railway Dashboard > Your Service > Deployments > View Logs
- **CLI Logs**: `railway logs`
- **Metrics**: Railway Dashboard provides CPU, memory, and network metrics

## Cost Optimization

Railway charges based on:
- Compute usage (CPU and memory)
- Data transfer
- Storage (if using Railway's database)

Tips:
- Use Railway's sleep feature for development environments
- Monitor resource usage in the dashboard
- Consider using Railway's database service instead of external Neon (optional)

## Additional Resources

- [Railway Documentation](https://docs.railway.app)
- [Railway Discord](https://discord.gg/railway)
- [Dockerfile Documentation](./Dockerfile) - See comments in Dockerfile for deployment notes

