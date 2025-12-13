# Cloud Run Deployment - Ready to Deploy! 🚀

Your Storybook Weaver application is fully configured for Google Cloud Run deployment.

## ✅ Setup Complete

All required files and scripts have been created and verified. Your setup includes:

- ✅ Dockerfile optimized for Next.js standalone mode
- ✅ Cloud Build configuration for automated deployments
- ✅ Health check endpoint (`/api/health`)
- ✅ Secret Manager integration
- ✅ Redis setup scripts (Cloud Memorystore & Upstash)
- ✅ Environment variable management
- ✅ Deployment scripts with multiple options
- ✅ Comprehensive documentation

## 🚀 Quick Start

### Option 1: Interactive Setup (Recommended)

The easiest way to deploy - guides you through everything:

```bash
./scripts/setup-and-deploy.sh
```

This interactive script will:
1. Verify your setup
2. Help configure secrets
3. Set up Redis
4. Configure environment variables
5. Deploy to Cloud Run
6. Complete post-deployment setup

### Option 2: Manual Setup

Follow the step-by-step guide:

```bash
# 1. Verify setup
./scripts/verify-cloudrun-setup.sh

# 2. Set your project
export GCP_PROJECT_ID=your-project-id

# 3. Set up secrets (optional)
./scripts/setup-cloudrun-secrets.sh create

# 4. Deploy
./deploy.sh cloudbuild --secrets
```

## 📚 Documentation

- **[CLOUDRUN_QUICKSTART.md](./CLOUDRUN_QUICKSTART.md)** - Quick reference guide
- **[CLOUDRUN_DEPLOYMENT.md](./CLOUDRUN_DEPLOYMENT.md)** - Comprehensive deployment guide
- **[DEPLOYMENT_CHECKLIST.md](./DEPLOYMENT_CHECKLIST.md)** - Pre-deployment checklist
- **[CLOUDRUN_SETUP_SUMMARY.md](./CLOUDRUN_SETUP_SUMMARY.md)** - Architecture overview

## 🛠️ Available Scripts

| Script | Purpose |
|--------|---------|
| `./scripts/setup-and-deploy.sh` | Interactive complete setup and deployment |
| `./scripts/verify-cloudrun-setup.sh` | Verify all files and prerequisites |
| `./scripts/setup-cloudrun-secrets.sh` | Set up Secret Manager |
| `./scripts/setup-redis-cloudmemorystore.sh` | Set up Cloud Memorystore Redis |
| `./deploy.sh` | Deploy to Cloud Run |

## 📋 Current Status

Based on the verification, your setup is **ready to deploy**! 

✅ All required files present  
✅ Configuration verified  
✅ Prerequisites met  
⚠️  Minor warnings (Docker not running - not needed for Cloud Build)

## 🎯 Next Steps

1. **Run the interactive setup** (easiest):
   ```bash
   ./scripts/setup-and-deploy.sh
   ```

2. **Or follow the manual process**:
   - Review [CLOUDRUN_QUICKSTART.md](./CLOUDRUN_QUICKSTART.md)
   - Use [DEPLOYMENT_CHECKLIST.md](./DEPLOYMENT_CHECKLIST.md) as a guide

3. **After deployment**:
   - Update Supabase redirect URLs
   - Update `NEXT_PUBLIC_SITE_URL` with your Cloud Run URL
   - Test the health endpoint: `curl https://your-url.run.app/api/health`

## 🔧 Configuration Files

- `env.cloudrun.template` - Environment variables template
- `cloudrun-env-vars.yaml` - Non-sensitive environment variables (generated)
- `cloudrun-secrets.yaml` - Secret Manager references (generated)

## 📞 Need Help?

- Check the [troubleshooting section](./CLOUDRUN_DEPLOYMENT.md#troubleshooting) in the deployment guide
- Review logs: `gcloud run services logs read storybook-weaver --region us-central1`
- Verify health: `curl https://your-service-url.run.app/api/health`

---

**Ready to deploy?** Run `./scripts/setup-and-deploy.sh` to get started! 🚀

