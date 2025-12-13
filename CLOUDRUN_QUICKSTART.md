# Cloud Run Quick Start Guide

This is a quick start guide for deploying Storybook Weaver to Google Cloud Run. For detailed information, see [CLOUDRUN_DEPLOYMENT.md](./CLOUDRUN_DEPLOYMENT.md).

## Prerequisites

- Google Cloud account with billing enabled
- `gcloud` CLI installed and authenticated
- Docker installed (for local testing)

## Quick Deployment Options

### Option A: Interactive Setup (Recommended for First Time)

Use the interactive setup script that guides you through everything:

```bash
# Run the interactive setup script
./scripts/setup-and-deploy.sh
```

This script will:
1. ✅ Verify prerequisites
2. 🔐 Set up Secret Manager (optional)
3. 🔴 Configure Redis
4. ⚙️  Configure environment variables
5. 🚀 Deploy to Cloud Run
6. 📋 Post-deployment configuration

### Option B: Manual Setup (5 Steps)

#### 1. Set Your Project

```bash
export GCP_PROJECT_ID=your-project-id
gcloud config set project $GCP_PROJECT_ID
```

#### 2. Set Up Secrets (Optional but Recommended)

```bash
# Create secrets from .env.local
./scripts/setup-cloudrun-secrets.sh create
```

This creates:
- Secrets in Google Cloud Secret Manager
- `cloudrun-env-vars.yaml` - Non-sensitive environment variables
- `cloudrun-secrets.yaml` - Secret Manager references

#### 3. Set Up Redis

Choose one option:

**Option A: Upstash (Easiest - No VPC Required)**
```bash
# Add to cloudrun-env-vars.yaml:
UPSTASH_REDIS_REST_URL=https://your-upstash-redis.upstash.io
UPSTASH_REDIS_REST_TOKEN=your-token
```

**Option B: Cloud Memorystore**
```bash
./scripts/setup-redis-cloudmemorystore.sh create
# Then update cloudrun-env-vars.yaml with the connection info
```

#### 4. Deploy

```bash
# Deploy with Cloud Build
./deploy.sh cloudbuild

# Or with Secret Manager support
./deploy.sh cloudbuild --secrets
```

### 5. Update Configuration

```bash
# Get your service URL
SERVICE_URL=$(gcloud run services describe storybook-weaver \
  --region us-central1 \
  --format 'value(status.url)')

# Update NEXT_PUBLIC_SITE_URL
gcloud run services update storybook-weaver \
  --region us-central1 \
  --set-env-vars="NEXT_PUBLIC_SITE_URL=$SERVICE_URL"

# Update Supabase redirect URLs
# Go to: https://app.supabase.com → Authentication → URL Configuration
# Add: $SERVICE_URL/auth/callback
```

## Verify Deployment

```bash
# Get service URL
SERVICE_URL=$(gcloud run services describe storybook-weaver \
  --region us-central1 \
  --format 'value(status.url)')

# Test health endpoint
curl $SERVICE_URL/api/health

# Visit in browser
open $SERVICE_URL
```

## Environment Variables

See `env.cloudrun.template` for all available environment variables.

**Required:**
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (use Secret Manager)
- `NEXT_PUBLIC_SITE_URL` (update after deployment)
- `NEXT_PUBLIC_GEMINI_API_KEY` (use Secret Manager)
- `NEXT_PUBLIC_REPLICATE_API_TOKEN` (use Secret Manager)
- Redis configuration (see Step 3)

## Troubleshooting

### View Logs
```bash
gcloud run services logs read storybook-weaver --region us-central1 --limit 50
```

### Check Health
```bash
curl https://your-service-url.run.app/api/health
```

### Common Issues

1. **Build fails**: Check that all dependencies are in `package.json`
2. **Runtime errors**: Check logs for missing environment variables
3. **Redis connection fails**: Verify Redis credentials and network access
4. **Health check fails**: Ensure `/api/health` endpoint is accessible

## Next Steps

- Set up custom domain: [Cloud Run Custom Domains](https://cloud.google.com/run/docs/mapping-custom-domains)
- Enable monitoring: [Cloud Run Monitoring](https://cloud.google.com/run/docs/monitoring)
- Review detailed guide: [CLOUDRUN_DEPLOYMENT.md](./CLOUDRUN_DEPLOYMENT.md)

