# Cloud Run Deployment Checklist

Use this checklist to ensure a successful deployment to Google Cloud Run.

## Pre-Deployment

### Prerequisites
- [ ] Google Cloud account created
- [ ] Billing enabled on GCP project
- [ ] `gcloud` CLI installed and authenticated
- [ ] Project ID identified
- [ ] Docker installed (for local testing, optional)

### Verification
- [ ] Run `./scripts/verify-cloudrun-setup.sh` - All checks pass
- [ ] All required files present (Dockerfile, cloudbuild.yaml, etc.)
- [ ] Health check endpoint created (`app/api/health/route.ts`)

## Configuration

### Environment Variables
- [ ] `NEXT_PUBLIC_SUPABASE_URL` - Supabase project URL
- [ ] `NEXT_PUBLIC_SUPABASE_ANON_KEY` or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` - Supabase public key
- [ ] `SUPABASE_SERVICE_ROLE_KEY` - Supabase service role key (SECRET)
- [ ] `NEXT_PUBLIC_SITE_URL` - Will be set after deployment
- [ ] `NEXT_PUBLIC_GEMINI_API_KEY` - Google Gemini API key (SECRET)
- [ ] `NEXT_PUBLIC_REPLICATE_API_TOKEN` - Replicate API token (SECRET)
- [ ] `DEEPGRAM_API_KEY` - Deepgram API key (optional, SECRET)

### Redis Configuration
Choose one:
- [ ] **Upstash Redis**: `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` configured
- [ ] **Cloud Memorystore**: Instance created and connection info configured
- [ ] **External Redis**: `REDIS_URL` or `REDIS_HOST`/`REDIS_PORT` configured

### Secret Manager (Recommended)
- [ ] Secret Manager API enabled
- [ ] Secrets created for sensitive values
- [ ] Cloud Run service account granted access to secrets
- [ ] `cloudrun-secrets.yaml` generated and reviewed

### Environment Files
- [ ] `cloudrun-env-vars.yaml` created and filled with non-sensitive values
- [ ] `cloudrun-secrets.yaml` created (if using Secret Manager)
- [ ] All values reviewed and correct

## Deployment

### Pre-Deployment Steps
- [ ] Project ID set: `export GCP_PROJECT_ID=your-project-id`
- [ ] Required APIs enabled (Cloud Run, Cloud Build, Container Registry)
- [ ] Deployment method chosen (Cloud Build, manual, or source)

### Deployment Execution
- [ ] Run deployment: `./deploy.sh cloudbuild` (or chosen method)
- [ ] Build completes successfully
- [ ] Image pushed to Container Registry
- [ ] Service deployed to Cloud Run
- [ ] Service URL obtained

### Post-Deployment Verification
- [ ] Service is accessible at the Cloud Run URL
- [ ] Health endpoint responds: `curl https://your-url.run.app/api/health`
- [ ] Health check returns 200 status
- [ ] Redis connection healthy (check health endpoint response)
- [ ] Application loads in browser

## Post-Deployment Configuration

### Supabase
- [ ] Supabase redirect URLs updated:
  - Go to: https://app.supabase.com → Authentication → URL Configuration
  - Add: `https://your-service-url.run.app/auth/callback`
- [ ] OAuth providers configured (if using)

### Environment Variables
- [ ] `NEXT_PUBLIC_SITE_URL` updated with actual Cloud Run URL
- [ ] All environment variables verified in Cloud Run console

### Monitoring
- [ ] Logs accessible: `gcloud run services logs read storybook-weaver --region us-central1`
- [ ] Monitoring dashboard checked
- [ ] Alerts configured (optional)

## Testing

### Functional Tests
- [ ] Homepage loads
- [ ] Authentication works (sign in/sign up)
- [ ] Story creation works
- [ ] Image generation works
- [ ] Video export works (if applicable)
- [ ] Queue processing works (check logs)

### Performance Tests
- [ ] Response times acceptable
- [ ] Health check response time < 1 second
- [ ] No timeout errors
- [ ] Memory usage within limits

## Security

### Security Checklist
- [ ] Sensitive values in Secret Manager (not environment variables)
- [ ] Service account permissions minimal
- [ ] HTTPS enforced (automatic with Cloud Run)
- [ ] CORS configured correctly (if needed)
- [ ] Rate limiting configured (if applicable)

## Optimization (Optional)

### Cost Optimization
- [ ] `min-instances` set appropriately (0 for cost savings)
- [ ] `max-instances` set based on expected traffic
- [ ] Resource limits appropriate (memory, CPU)
- [ ] CPU throttling enabled (default)

### Performance Optimization
- [ ] Health check intervals appropriate
- [ ] Timeout values configured correctly
- [ ] Concurrency settings optimized
- [ ] Caching configured (if applicable)

## Documentation

- [ ] Deployment process documented
- [ ] Environment variables documented
- [ ] Troubleshooting guide reviewed
- [ ] Team members informed of deployment

## Rollback Plan

- [ ] Previous version tagged in Container Registry
- [ ] Rollback procedure documented
- [ ] Test rollback process (optional)

## Success Criteria

✅ Deployment is successful when:
- Service is accessible and responding
- Health checks pass
- All critical features work
- No errors in logs
- Performance is acceptable

---

## Quick Commands Reference

```bash
# Verify setup
./scripts/verify-cloudrun-setup.sh

# Interactive setup
./scripts/setup-and-deploy.sh

# Set up secrets
./scripts/setup-cloudrun-secrets.sh create

# Set up Redis
./scripts/setup-redis-cloudmemorystore.sh create

# Deploy
./deploy.sh cloudbuild --secrets

# Get service URL
gcloud run services describe storybook-weaver \
  --region us-central1 \
  --format 'value(status.url)'

# View logs
gcloud run services logs read storybook-weaver \
  --region us-central1 \
  --limit 50

# Test health
curl https://your-service-url.run.app/api/health
```

