# Migration from Fly.io to Cloud Run

This document provides a comprehensive guide for migrating the Storybook Weaver application from Fly.io to Google Cloud Run.

## Overview

Cloud Run is a fully managed serverless platform that automatically scales your containers. It's well-suited for:
- Next.js web applications
- Background worker processes
- Auto-scaling based on traffic
- Pay-per-use pricing model

## Prerequisites

1. **Google Cloud Account**: Sign up at https://cloud.google.com
2. **gcloud CLI**: Install from https://cloud.google.com/sdk/docs/install
3. **Docker**: Required for building images locally
4. **Project Setup**: Create a Google Cloud project

## Initial Setup

### 1. Install gcloud CLI

```bash
# macOS
brew install --cask google-cloud-sdk

# Linux
curl https://sdk.cloud.google.com | bash
```

### 2. Authenticate and Set Project

```bash
# Login to Google Cloud
gcloud auth login

# Create a new project (or use existing)
gcloud projects create storybook-weaver --name="Storybook Weaver"

# Set the project
gcloud config set project storybook-weaver

# Enable required APIs
gcloud services enable cloudbuild.googleapis.com run.googleapis.com containerregistry.googleapis.com
```

### 3. Configure Environment Variables

Copy the Cloud Run template and fill in your values:

```bash
cp env.cloudrun.template .env.local
```

Edit `.env.local` and set:
- `GCP_PROJECT_ID`: Your Google Cloud project ID
- `GCP_REGION`: Cloud Run region (e.g., `us-central1`)
- `DATABASE_URL`: Neon PostgreSQL connection string
- `BETTER_AUTH_SECRET`: Authentication secret
- `NEXT_PUBLIC_SITE_URL`: Will be updated after first deployment
- `NEXT_PUBLIC_GEMINI_API_KEY`: Google Gemini API key
- `NEXT_PUBLIC_REPLICATE_API_TOKEN`: Replicate API token
- Redis configuration (Upstash or self-hosted)
- Backblaze B2 storage configuration

## Deployment

### Quick Start

Deploy both web and worker services:

```bash
./deploy-cloudrun.sh deploy
```

This will:
1. Build the Docker image
2. Push to Google Container Registry
3. Deploy web service to Cloud Run
4. Deploy worker service to Cloud Run

### Deploy Individual Services

```bash
# Deploy only web service
./deploy-cloudrun.sh deploy-web

# Deploy only worker service
./deploy-cloudrun.sh deploy-worker
```

### Manual Deployment Steps

If you prefer to deploy manually:

```bash
# 1. Build and push image
./deploy-cloudrun.sh build
./deploy-cloudrun.sh push

# 2. Deploy web service
gcloud run deploy storybook-weaver \
  --image gcr.io/YOUR_PROJECT_ID/storybook-weaver:latest \
  --region us-central1 \
  --platform managed \
  --allow-unauthenticated \
  --memory 2Gi \
  --cpu 2 \
  --timeout 300 \
  --max-instances 10 \
  --min-instances 1 \
  --port 8080

# 3. Deploy worker service
gcloud run deploy storybook-weaver-worker \
  --image gcr.io/YOUR_PROJECT_ID/storybook-weaver:latest \
  --region us-central1 \
  --platform managed \
  --no-allow-unauthenticated \
  --command node_modules/.bin/tsx \
  --args scripts/worker-production.ts \
  --memory 1Gi \
  --cpu 1 \
  --timeout 3600 \
  --max-instances 5 \
  --min-instances 1 \
  --port 8080
```

## Configuration Files

### Service Configuration

- `cloudrun-web.yaml`: Web service configuration (Knative YAML)
- `cloudrun-worker.yaml`: Worker service configuration (Knative YAML)
- `cloudbuild.yaml`: Cloud Build configuration for CI/CD

### Environment Variables

Set environment variables via gcloud:

```bash
# Set environment variables for web service
gcloud run services update storybook-weaver \
  --update-env-vars DATABASE_URL=...,BETTER_AUTH_SECRET=... \
  --region us-central1

# Set environment variables for worker service
gcloud run services update storybook-weaver-worker \
  --update-env-vars DATABASE_URL=...,REDIS_URL=... \
  --region us-central1
```

### Using Secret Manager (Recommended)

For sensitive values, use Google Secret Manager:

```bash
# Create secrets
echo -n "your-secret-value" | gcloud secrets create DATABASE_URL --data-file=-
echo -n "your-secret-value" | gcloud secrets create BETTER_AUTH_SECRET --data-file=-

# Grant Cloud Run access
gcloud secrets add-iam-policy-binding DATABASE_URL \
  --member serviceAccount:YOUR_SERVICE_ACCOUNT \
  --role roles/secretmanager.secretAccessor

# Reference secrets in service
gcloud run services update storybook-weaver \
  --update-secrets DATABASE_URL=DATABASE_URL:latest,BETTER_AUTH_SECRET=BETTER_AUTH_SECRET:latest \
  --region us-central1
```

## Key Differences: Fly.io vs Cloud Run

| Feature | Fly.io | Cloud Run |
|---------|--------|-----------|
| **Deployment** | `flyctl deploy` | `gcloud run deploy` |
| **Configuration** | `fly.toml` | `cloudrun-web.yaml` / `cloudrun-worker.yaml` |
| **Secrets** | `flyctl secrets set` | Secret Manager or env vars |
| **Scaling** | Manual (`flyctl scale`) | Automatic (based on traffic) |
| **Pricing** | Per machine | Pay-per-request |
| **Port** | 3000 (configurable) | 8080 (default) |
| **Health Checks** | `fly.toml` http_service.checks | startupProbe/livenessProbe |
| **Logs** | `flyctl logs` | `gcloud run services logs read` |
| **SSH Access** | `flyctl ssh console` | Not available (serverless) |

## Port Configuration

Cloud Run uses port 8080 by default. The application automatically detects Cloud Run via `K_SERVICE` environment variable and adjusts accordingly.

For the web service, ensure `PORT=8080` is set in the service configuration.

## Health Checks

Cloud Run performs health checks using:
- **Startup Probe**: Checks `/api/health` (web) or `/health` (worker) during startup
- **Liveness Probe**: Periodically checks health to restart unhealthy instances

The health endpoints return:
- `200 OK`: Service is healthy
- `503 Service Unavailable`: Service is unhealthy

## Monitoring and Logs

### View Logs

```bash
# Web service logs
./deploy-cloudrun.sh logs

# Worker service logs
./deploy-cloudrun.sh logs-worker

# Follow logs in real-time
gcloud run services logs read storybook-weaver --region us-central1 --follow
```

### View Service Status

```bash
./deploy-cloudrun.sh status
```

### Get Service URL

```bash
./deploy-cloudrun.sh url
```

## Scaling Configuration

Cloud Run automatically scales based on traffic. Configure in service YAML:

```yaml
annotations:
  autoscaling.knative.dev/minScale: "1"  # Keep at least 1 instance
  autoscaling.knative.dev/maxScale: "10"  # Scale up to 10 instances
```

Or via gcloud:

```bash
gcloud run services update storybook-weaver \
  --min-instances 1 \
  --max-instances 10 \
  --region us-central1
```

## Cost Optimization

1. **Min Instances**: Set to 0 for development to avoid charges when idle
2. **Max Instances**: Limit to prevent unexpected costs
3. **CPU Allocation**: Use "CPU only during requests" for non-worker services
4. **Memory**: Right-size memory allocation (2Gi for web, 1Gi for worker)

## Troubleshooting

### Service Won't Start

1. Check logs: `gcloud run services logs read storybook-weaver --region us-central1`
2. Verify environment variables are set correctly
3. Check health endpoint: `curl https://YOUR_SERVICE_URL/api/health`
4. Verify Docker image builds successfully: `./deploy-cloudrun.sh build`

### Worker Not Processing Jobs

1. Check worker logs: `./deploy-cloudrun.sh logs-worker`
2. Verify Redis connection is configured
3. Check worker health: `curl https://YOUR_WORKER_URL/health`
4. Ensure worker service has correct environment variables

### Build Failures

1. Verify build args are passed correctly (NEXT_PUBLIC_* variables)
2. Check Docker build locally: `docker build -t test .`
3. Review Cloud Build logs in Google Cloud Console

### Port Issues

- Cloud Run expects port 8080 by default
- Ensure `PORT=8080` is set in service configuration
- The application automatically detects Cloud Run and uses the correct port

## Migration Checklist

- [ ] Create Google Cloud project
- [ ] Install and configure gcloud CLI
- [ ] Enable required APIs (Cloud Run, Cloud Build, Container Registry)
- [ ] Copy and configure `env.cloudrun.template` to `.env.local`
- [ ] Set up Secret Manager (optional but recommended)
- [ ] Build and push Docker image
- [ ] Deploy web service
- [ ] Deploy worker service
- [ ] Update `NEXT_PUBLIC_SITE_URL` with Cloud Run URL
- [ ] Verify health checks are passing
- [ ] Test application functionality
- [ ] Monitor logs and metrics
- [ ] Update DNS/CNAME if using custom domain
- [ ] Configure IAM permissions for service accounts
- [ ] Set up Cloud Build triggers for CI/CD (optional)

## CI/CD with Cloud Build

Use `cloudbuild.yaml` for automated deployments:

```bash
# Submit build
gcloud builds submit --config cloudbuild.yaml \
  --substitutions _REGION=us-central1,_NEXT_PUBLIC_SITE_URL=https://...

# Or set up trigger
gcloud builds triggers create github \
  --repo-name=storybook-weaver \
  --repo-owner=YOUR_GITHUB_USERNAME \
  --branch-pattern="^main$" \
  --build-config=cloudbuild.yaml
```

## Rollback

To rollback to a previous revision:

```bash
# List revisions
gcloud run revisions list --service storybook-weaver --region us-central1

# Rollback to specific revision
gcloud run services update-traffic storybook-weaver \
  --to-revisions REVISION_NAME=100 \
  --region us-central1
```

## Additional Resources

- [Cloud Run Documentation](https://cloud.google.com/run/docs)
- [Cloud Run Pricing](https://cloud.google.com/run/pricing)
- [Secret Manager](https://cloud.google.com/secret-manager/docs)
- [Cloud Build](https://cloud.google.com/build/docs)

## Support

For issues or questions:
1. Check Cloud Run logs
2. Review service status in Google Cloud Console
3. Check application logs for errors
4. Verify environment variables and secrets are set correctly

