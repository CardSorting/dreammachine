# Cloud Run Setup - Complete Implementation Summary

This document summarizes all the files and configurations created for deploying Storybook Weaver to Google Cloud Run.

## Files Created

### Core Deployment Files

1. **Dockerfile** - Multi-stage Docker build optimized for Next.js standalone mode
   - Uses Node.js 20 Alpine for smaller image size
   - Implements proper security (non-root user)
   - Configured for Cloud Run (port 3000, hostname 0.0.0.0)

2. **.dockerignore** - Excludes unnecessary files from Docker builds
   - Reduces build time and image size
   - Excludes node_modules, .next, tests, docs, etc.

3. **cloudbuild.yaml** - Google Cloud Build configuration
   - Automated build and deployment pipeline
   - Includes health check configuration
   - Builds and pushes to Container Registry
   - Deploys to Cloud Run with proper settings

4. **cloudrun-service.yaml** - Knative service configuration
   - Complete Cloud Run service specification
   - Health check probes (startup, liveness, readiness)
   - Resource limits and autoscaling configuration

### Deployment Scripts

5. **deploy.sh** - Main deployment script
   - Supports multiple deployment methods (cloudbuild, manual, source)
   - Automatic health check configuration
   - Secret Manager integration
   - Environment variable management
   - Prerequisites checking

6. **scripts/setup-cloudrun-secrets.sh** - Secret Manager setup
   - Creates secrets from .env.local
   - Generates configuration files
   - Grants Cloud Run access to secrets
   - Supports manual secret creation

7. **scripts/setup-redis-cloudmemorystore.sh** - Redis setup
   - Creates Cloud Memorystore Redis instance
   - Sets up VPC connector for private IP access
   - Generates connection information
   - Supports multiple Redis tiers

### Configuration Templates

8. **env.cloudrun.template** - Environment variables template
   - Complete list of all environment variables
   - Documentation for each variable
   - Security recommendations
   - Redis configuration options

9. **cloudrun-env-vars.yaml** (generated) - Non-sensitive environment variables
   - Created by setup-cloudrun-secrets.sh
   - Used during deployment

10. **cloudrun-secrets.yaml** (generated) - Secret Manager references
    - Created by setup-cloudrun-secrets.sh
    - Maps environment variable names to secret names

### Application Code

11. **app/api/health/route.ts** - Health check endpoint
    - Returns 200 if healthy, 503 if unhealthy
    - Checks API, Redis, and queue system
    - Used by Cloud Run for health probes
    - Includes response time metrics

### Documentation

12. **CLOUDRUN_DEPLOYMENT.md** - Comprehensive deployment guide
    - Step-by-step instructions
    - All configuration options
    - Troubleshooting guide
    - Security best practices
    - Cost optimization tips

13. **CLOUDRUN_QUICKSTART.md** - Quick start guide
    - 5-step deployment process
    - Essential commands only
    - Quick reference

14. **CLOUDRUN_SETUP_SUMMARY.md** - This file
    - Overview of all components
    - Architecture summary

## Architecture

### Deployment Flow

```
Developer → deploy.sh → Cloud Build → Container Registry → Cloud Run
                ↓
         Secret Manager (optional)
                ↓
         Environment Variables
                ↓
         Health Checks (/api/health)
```

### Components

1. **Cloud Run Service**
   - Runs Next.js application
   - Auto-scales based on traffic
   - Health checks ensure availability
   - Supports up to 10 concurrent instances

2. **Secret Manager** (Optional)
   - Stores sensitive credentials
   - Integrated with Cloud Run
   - Automatic access management

3. **Redis** (Required for queues)
   - Options: Cloud Memorystore, Upstash, or external
   - Used by BullMQ for job queues
   - Required for image generation, story processing, word timing

4. **Health Check Endpoint**
   - `/api/health` - Monitors service health
   - Checks Redis connection
   - Checks queue system
   - Used by Cloud Run probes

## Environment Variables

### Required

- `NEXT_PUBLIC_SUPABASE_URL` - Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` - Supabase public key
- `SUPABASE_SERVICE_ROLE_KEY` - Supabase service role key (SECRET)
- `NEXT_PUBLIC_SITE_URL` - Cloud Run service URL
- `NEXT_PUBLIC_GEMINI_API_KEY` - Google Gemini API key (SECRET)
- `NEXT_PUBLIC_REPLICATE_API_TOKEN` - Replicate API token (SECRET)
- Redis configuration (one of):
  - `REDIS_URL` - Redis connection URL
  - `REDIS_HOST` + `REDIS_PORT` - Individual parameters
  - `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` - Upstash credentials

### Optional

- `DEEPGRAM_API_KEY` - Deepgram API key for transcription
- `QUEUE_WORKER_CONCURRENCY` - Queue worker concurrency (default: 5)
- Image generation configuration variables

## Quick Deployment Commands

```bash
# 1. Set project
export GCP_PROJECT_ID=your-project-id

# 2. Set up secrets (optional)
./scripts/setup-cloudrun-secrets.sh create

# 3. Deploy
./deploy.sh cloudbuild --secrets

# 4. Get service URL
gcloud run services describe storybook-weaver \
  --region us-central1 \
  --format 'value(status.url)'

# 5. Update NEXT_PUBLIC_SITE_URL
gcloud run services update storybook-weaver \
  --region us-central1 \
  --set-env-vars="NEXT_PUBLIC_SITE_URL=<service-url>"
```

## Health Check

The health check endpoint is available at `/api/health` and returns:

```json
{
  "status": "healthy" | "unhealthy",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "uptime": 12345,
  "responseTime": "50ms",
  "checks": {
    "api": { "healthy": true },
    "redis": { "healthy": true },
    "queues": { "healthy": true }
  }
}
```

Cloud Run uses this endpoint for:
- Startup probe - Ensures container is ready
- Liveness probe - Ensures container is still running
- Readiness probe - Ensures container can accept traffic

## Security Features

1. **Secret Manager Integration**
   - Sensitive values stored securely
   - Automatic access management
   - Version control for secrets

2. **Non-root User**
   - Dockerfile runs as non-root user
   - Reduced attack surface

3. **Environment Variable Validation**
   - Application validates all required variables
   - Clear error messages for missing variables

4. **Health Checks**
   - Prevents serving traffic if unhealthy
   - Automatic container restart on failure

## Monitoring

### View Logs
```bash
gcloud run services logs read storybook-weaver --region us-central1
```

### Check Health
```bash
curl https://your-service-url.run.app/api/health
```

### Monitor Metrics
- Cloud Console: https://console.cloud.google.com/run
- Cloud Monitoring: Automatic metrics collection

## Cost Optimization

1. **Scale to Zero** - `min-instances: 0` (default)
2. **CPU Throttling** - CPU only allocated during requests
3. **Resource Limits** - 2Gi memory, 2 CPU (adjustable)
4. **Concurrency** - 80 concurrent requests per instance

## Next Steps

1. Set up custom domain (optional)
2. Configure monitoring alerts
3. Set up CI/CD pipeline
4. Review and optimize resource allocation
5. Set up backup strategy for Redis

## Support

- [Cloud Run Documentation](https://cloud.google.com/run/docs)
- [Next.js Deployment Guide](https://nextjs.org/docs/deployment)
- [Cloud Run Pricing](https://cloud.google.com/run/pricing)
- [Secret Manager Documentation](https://cloud.google.com/secret-manager/docs)

