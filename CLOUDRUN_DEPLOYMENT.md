# Cloud Run Deployment Guide

This guide will help you deploy the Storybook Weaver application to Google Cloud Run.

## Prerequisites

1. **Google Cloud Account**: Sign up at [cloud.google.com](https://cloud.google.com)
2. **gcloud CLI**: Install the [Google Cloud SDK](https://cloud.google.com/sdk/docs/install)
3. **Docker**: Ensure Docker is installed (for local testing)
4. **Project Setup**: Create a new GCP project or use an existing one

## Step 1: Initial Setup

### 1.1 Install and Authenticate gcloud CLI

```bash
# Install gcloud CLI (if not already installed)
# macOS: brew install google-cloud-sdk
# Or download from: https://cloud.google.com/sdk/docs/install

# Authenticate
gcloud auth login

# Set your project
gcloud config set project YOUR_PROJECT_ID
```

### 1.2 Enable Required APIs

```bash
# Enable Cloud Run API
gcloud services enable run.googleapis.com

# Enable Cloud Build API
gcloud services enable cloudbuild.googleapis.com

# Enable Container Registry API
gcloud services enable containerregistry.googleapis.com

# Enable Artifact Registry API (if using Artifact Registry)
gcloud services enable artifactregistry.googleapis.com
```

## Step 2: Configure Environment Variables

### 2.1 Using Secret Manager (Recommended for Production)

For production deployments, use Google Cloud Secret Manager for sensitive values:

```bash
# Set your project
export GCP_PROJECT_ID=your-project-id

# Run the setup script to create secrets
./scripts/setup-cloudrun-secrets.sh create
```

This script will:
- Read values from `.env.local` (if present)
- Create secrets in Secret Manager
- Generate `cloudrun-env-vars.yaml` for non-sensitive variables
- Generate `cloudrun-secrets.yaml` for Secret Manager references

**Manual Secret Creation:**

```bash
# Create a secret
echo -n "your-secret-value" | gcloud secrets create secret-name --data-file=-

# Grant Cloud Run access
gcloud secrets add-iam-policy-binding secret-name \
  --member="serviceAccount:PROJECT_NUMBER-compute@developer.gserviceaccount.com" \
  --role="roles/secretmanager.secretAccessor"
```

### 2.2 Environment Variables Template

See `env.cloudrun.template` for a complete list of all environment variables. Copy and fill in your values:

```bash
# Copy the template
cp env.cloudrun.template .env.cloudrun

# Edit with your values
nano .env.cloudrun
```

**Required Environment Variables:**

- `NEXT_PUBLIC_SUPABASE_URL` - Your Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` - Supabase public key
- `SUPABASE_SERVICE_ROLE_KEY` - Supabase service role key (SECRET - use Secret Manager)
- `NEXT_PUBLIC_SITE_URL` - Your Cloud Run service URL (update after first deployment)
- `NEXT_PUBLIC_GEMINI_API_KEY` - Google Gemini API key (SECRET - use Secret Manager)
- `NEXT_PUBLIC_REPLICATE_API_TOKEN` - Replicate API token (SECRET - use Secret Manager)
- Redis configuration (see Step 2.3)

### 2.3 Redis Configuration

You have three options for Redis:

#### Option A: Google Cloud Memorystore (Recommended for GCP)

```bash
# Set up Cloud Memorystore Redis
./scripts/setup-redis-cloudmemorystore.sh create
```

This creates a Redis instance and VPC connector. Then use the connection info from `redis-connection-info.txt`.

#### Option B: Upstash Redis (Serverless, No VPC Required)

```bash
# Set these environment variables:
UPSTASH_REDIS_REST_URL=https://your-upstash-redis.upstash.io
UPSTASH_REDIS_REST_TOKEN=your-upstash-token
```

#### Option C: External Redis

```bash
# Set Redis URL
REDIS_URL=redis://your-redis-host:6379
# OR with TLS
REDIS_URL=rediss://your-redis-host:6379
```

### 2.4 Set Environment Variables via gcloud

You can set environment variables during deployment or update them later:

```bash
# Update existing service with environment variables file
gcloud run services update storybook-weaver \
  --region=us-central1 \
  --update-env-vars-file=cloudrun-env-vars.yaml

# Or set individual variables
gcloud run services update storybook-weaver \
  --region=us-central1 \
  --set-env-vars="NEXT_PUBLIC_SUPABASE_URL=https://szpzgfxjsytpdqxcoame.supabase.co"
```

## Step 3: Deploy to Cloud Run

### Option A: Using the Deployment Script (Recommended)

The easiest way to deploy is using the provided script:

```bash
# Set your project ID
export GCP_PROJECT_ID=your-project-id

# Deploy using Cloud Build (default)
./deploy.sh cloudbuild

# Or deploy with Secret Manager support
./deploy.sh cloudbuild --secrets

# Or deploy manually
./deploy.sh manual

# Or deploy from source
./deploy.sh source
```

The script automatically:
- Checks prerequisites
- Enables required APIs
- Builds and deploys the application
- Configures health checks
- Shows the service URL

### Option B: Deploy using Cloud Build (Manual)

This uses the `cloudbuild.yaml` file for automated builds and deployments:

```bash
# Submit build to Cloud Build
gcloud builds submit --config cloudbuild.yaml

# The build will automatically:
# 1. Build the Docker image
# 2. Push to Container Registry
# 3. Deploy to Cloud Run with health checks
```

### Option C: Manual Deployment

```bash
# Build the Docker image
docker build -t gcr.io/YOUR_PROJECT_ID/storybook-weaver:latest .

# Push to Container Registry
docker push gcr.io/YOUR_PROJECT_ID/storybook-weaver:latest

# Deploy to Cloud Run with health checks
gcloud run deploy storybook-weaver \
  --image gcr.io/YOUR_PROJECT_ID/storybook-weaver:latest \
  --region us-central1 \
  --platform managed \
  --allow-unauthenticated \
  --port 3000 \
  --memory 2Gi \
  --cpu 2 \
  --min-instances 0 \
  --max-instances 10 \
  --timeout 300 \
  --concurrency 80 \
  --health-check-path /api/health \
  --update-env-vars-file cloudrun-env-vars.yaml \
  --update-secrets-file cloudrun-secrets.yaml
```

### Option D: Deploy from Source (Direct)

Cloud Run can build directly from source:

```bash
gcloud run deploy storybook-weaver \
  --source . \
  --region us-central1 \
  --platform managed \
  --allow-unauthenticated \
  --port 3000 \
  --memory 2Gi \
  --cpu 2 \
  --health-check-path /api/health
```

## Step 4: Post-Deployment Configuration

### 4.1 Update Supabase Redirect URLs

After deployment, update your Supabase project with the production URL:

1. Go to [Supabase Dashboard](https://app.supabase.com)
2. Navigate to Authentication > URL Configuration
3. Add your Cloud Run URL to the redirect URLs:
   ```
   https://your-service-url.run.app/auth/callback
   ```

### 4.2 Update NEXT_PUBLIC_SITE_URL

After getting your Cloud Run service URL, update the environment variable:

```bash
# Get your service URL
SERVICE_URL=$(gcloud run services describe storybook-weaver \
  --region us-central1 \
  --format 'value(status.url)')

# Update the environment variable
gcloud run services update storybook-weaver \
  --region us-central1 \
  --set-env-vars="NEXT_PUBLIC_SITE_URL=$SERVICE_URL"
```

### 4.3 Verify Health Check

Test the health check endpoint:

```bash
# Get service URL
SERVICE_URL=$(gcloud run services describe storybook-weaver \
  --region us-central1 \
  --format 'value(status.url)')

# Test health endpoint
curl $SERVICE_URL/api/health
```

You should see a JSON response with health status for API, Redis, and queues.

## Step 5: Verify Deployment

```bash
# Get the service URL
gcloud run services describe storybook-weaver --region us-central1 --format 'value(status.url)'

# Visit the URL in your browser
# The service should be accessible at: https://your-service-url.run.app
```

## Step 6: Set Up Continuous Deployment (Optional)

### Using Cloud Build Triggers

1. Connect your repository to Cloud Build:
   ```bash
   gcloud builds triggers create github \
     --repo-name=YOUR_REPO \
     --repo-owner=YOUR_GITHUB_USERNAME \
     --branch-pattern="^main$" \
     --build-config=cloudbuild.yaml
   ```

2. Or create a trigger from the [Cloud Console](https://console.cloud.google.com/cloud-build/triggers)

## Configuration Options

### Resource Allocation

Adjust resources based on your needs:

- **Memory**: 512Mi (minimum) to 8Gi (for heavy workloads)
- **CPU**: 1 to 4 CPUs
- **Concurrency**: Number of concurrent requests per instance (default: 80)
- **Min Instances**: Keep instances warm (0 = scale to zero, 1+ = always running)
- **Max Instances**: Maximum number of instances (default: 10)

### Example: High-Performance Configuration

```bash
gcloud run services update storybook-weaver \
  --region us-central1 \
  --memory 4Gi \
  --cpu 4 \
  --min-instances 1 \
  --max-instances 20 \
  --concurrency 100
```

## Troubleshooting

### View Logs

```bash
# View recent logs
gcloud run services logs read storybook-weaver --region us-central1 --limit 50

# Follow logs in real-time
gcloud run services logs tail storybook-weaver --region us-central1
```

### Common Issues

1. **Build Fails**: Check that all dependencies are in `package.json` and `package-lock.json` is committed
2. **Runtime Errors**: Check logs for missing environment variables
3. **Redis Connection Issues**: Verify Redis credentials and network access
4. **Timeout Errors**: Increase timeout value or optimize slow operations

### Debug Locally

Test the Docker image locally before deploying:

```bash
# Build locally
docker build -t storybook-weaver:local .

# Run locally with environment variables
docker run -p 3000:3000 \
  -e NEXT_PUBLIC_SUPABASE_URL=your_url \
  -e NEXT_PUBLIC_SUPABASE_ANON_KEY=your_key \
  storybook-weaver:local
```

## Cost Optimization

- Use **min-instances: 0** to scale to zero when not in use
- Adjust **max-instances** based on expected traffic
- Use **CPU allocation** only during request processing for cost savings
- Monitor usage in [Cloud Console](https://console.cloud.google.com/run)

## Security Best Practices

1. **Use Secret Manager** for sensitive environment variables:
   ```bash
   # Create a secret
   echo -n "your-secret-value" | gcloud secrets create my-secret --data-file=-
   
   # Grant access to Cloud Run
   gcloud secrets add-iam-policy-binding my-secret \
     --member="serviceAccount:PROJECT_NUMBER-compute@developer.gserviceaccount.com" \
     --role="roles/secretmanager.secretAccessor"
   
   # Use in deployment
   gcloud run services update storybook-weaver \
     --update-secrets=SUPABASE_SERVICE_ROLE_KEY=my-secret:latest
   ```

2. **Enable Authentication** if needed (remove `--allow-unauthenticated`)
3. **Set up VPC Connector** if connecting to private resources
4. **Use IAM** to control who can deploy and manage services

## Next Steps

- Set up custom domain: [Cloud Run Custom Domains](https://cloud.google.com/run/docs/mapping-custom-domains)
- Enable monitoring: [Cloud Run Monitoring](https://cloud.google.com/run/docs/monitoring)
- Set up alerts: [Cloud Monitoring Alerts](https://cloud.google.com/monitoring/alerts)

## Support

For issues or questions:
- [Cloud Run Documentation](https://cloud.google.com/run/docs)
- [Next.js Deployment Guide](https://nextjs.org/docs/deployment)
- [Cloud Run Pricing](https://cloud.google.com/run/pricing)

