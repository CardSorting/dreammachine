# Vercel Deployment Guide

This guide covers deploying the Storybook Weaver Next.js application to Vercel.

## Prerequisites

1. **Vercel Account**: Sign up at [vercel.com](https://vercel.com)
2. **Vercel CLI** (optional): Install for CLI deployments
   ```bash
   npm i -g vercel
   ```
3. **Git Repository**: Your code should be in a Git repository (GitHub, GitLab, or Bitbucket)

## Quick Start

### Option 1: Deploy via Vercel Dashboard (Recommended)

1. **Import Project**
   - Go to [vercel.com/new](https://vercel.com/new)
   - Import your Git repository
   - Vercel will auto-detect Next.js

2. **Configure Project**
   - Framework Preset: Next.js (auto-detected)
   - Root Directory: `./` (default)
   - Build Command: `npm run build` (default)
   - Output Directory: `.next` (default)
   - Install Command: `npm install` (default)

3. **Set Environment Variables**
   - Go to Project Settings > Environment Variables
   - Add all variables from `env.vercel.template`
   - **Important**: Set `NEXT_PUBLIC_*` variables for all environments (Production, Preview, Development)

4. **Deploy**
   - Click "Deploy"
   - Wait for build to complete
   - Your app will be live at `https://your-project.vercel.app`

### Option 2: Deploy via CLI

1. **Install Vercel CLI**
   ```bash
   npm i -g vercel
   ```

2. **Login**
   ```bash
   vercel login
   ```

3. **Deploy**
   ```bash
   vercel
   ```
   - Follow the prompts to link your project
   - For production: `vercel --prod`

4. **Set Environment Variables**
   ```bash
   # Set a single variable
   vercel env add DATABASE_URL
   
   # Or use the script
   ./scripts/deploy-vercel.sh env
   ```

## Environment Variables

### Required Variables

Set these in Vercel Dashboard (Project Settings > Environment Variables):

- `DATABASE_URL` - Neon PostgreSQL connection string
- `BETTER_AUTH_SECRET` - Authentication secret (generate with `openssl rand -base64 32`)
- `NEXT_PUBLIC_SITE_URL` - Your Vercel app URL (e.g., `https://your-app.vercel.app`)
- `NEXT_PUBLIC_GEMINI_API_KEY` - Google Gemini API key
- `NEXT_PUBLIC_REPLICATE_API_TOKEN` - Replicate API token

### Optional Variables

- `REDIS_URL` or `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` - Redis configuration
- `B2_ENDPOINT`, `B2_REGION`, `B2_BUCKET`, `B2_KEY_ID`, `B2_APP_KEY` - Backblaze B2 storage
- `QUEUE_WORKER_CONCURRENCY` - Worker concurrency (default: 5)

### Environment-Specific Variables

Vercel supports different values for:
- **Production**: Production deployments
- **Preview**: Pull request and branch previews
- **Development**: Local development with `vercel dev`

Set `NEXT_PUBLIC_*` variables for all environments since they're used at build time.

## Configuration Files

### `vercel.json`

The project includes a `vercel.json` configuration file with:
- Build and dev commands
- Function timeout settings (300s for API routes)
- Security headers
- Region configuration (US East - `iad1`)

### `next.config.ts`

Updated for Vercel:
- Removed `output: 'standalone'` (Vercel uses its own optimized build)
- Server-only packages marked as external
- Large body size limits for video uploads (350MB)

## Important Notes

### Worker Process

**The worker process does NOT run on Vercel.** Vercel is a serverless platform and doesn't support long-running processes.

**Options for workers:**
1. **Keep on Fly.io** (recommended if already set up)
   - Deploy worker separately: `./deploy.sh deploy-worker`
   - Workers can continue running on Fly.io

2. **Use Vercel Cron Jobs** (for scheduled tasks)
   - Configure in `vercel.json` for periodic tasks

3. **Use External Service**
   - Railway, Render, or other platforms that support long-running processes

### Build Time vs Runtime Variables

- `NEXT_PUBLIC_*` variables are available at **build time** and **runtime**
  - Must be set in Vercel for all environments
  - Used in client-side code
  
- Private variables (without `NEXT_PUBLIC_`) are **server-side only**
  - Available only in API routes and server components
  - More secure for sensitive data

### Function Timeouts

- Default: 10 seconds (Hobby plan)
- Pro plan: Up to 60 seconds
- Enterprise: Up to 900 seconds (15 minutes)

The `vercel.json` configures API routes with 300s (5 minutes) timeout. Adjust based on your plan.

### Region Selection

Default region is `iad1` (US East). Change in `vercel.json`:
```json
{
  "regions": ["iad1"]  // Change to your preferred region
}
```

Available regions:
- `iad1` - Washington, D.C., USA
- `sfo1` - San Francisco, USA
- `hnd1` - Tokyo, Japan
- `syd1` - Sydney, Australia
- And more...

## Deployment Scripts

### Using the Deployment Script

```bash
# Deploy to Vercel
./scripts/deploy-vercel.sh deploy

# Set environment variables from .env.local
./scripts/deploy-vercel.sh env

# Link project
./scripts/deploy-vercel.sh link
```

## Troubleshooting

### Build Failures

1. **Check Build Logs**
   - Go to Vercel Dashboard > Deployments > Select deployment > View logs

2. **Common Issues**
   - Missing environment variables (especially `NEXT_PUBLIC_*`)
   - Memory issues during build (increase in `package.json` if needed)
   - TypeScript errors (fix before deploying)

### Runtime Errors

1. **Check Function Logs**
   - Vercel Dashboard > Functions tab
   - Real-time logs available

2. **Database Connection Issues**
   - Verify `DATABASE_URL` is correct
   - Check Neon connection pooling settings
   - Ensure IP allowlist includes Vercel IPs (if required)

### Environment Variable Issues

1. **Variables Not Available**
   - Ensure `NEXT_PUBLIC_*` variables are set for all environments
   - Redeploy after adding new variables
   - Check variable names (case-sensitive)

2. **Build-Time vs Runtime**
   - `NEXT_PUBLIC_*` variables must be set before build
   - Private variables are available at runtime only

## Migration from Fly.io

If migrating from Fly.io:

1. **Export Environment Variables**
   ```bash
   # From Fly.io
   flyctl secrets list --app storybook-weaver > fly-secrets.txt
   ```

2. **Import to Vercel**
   - Copy variables from `fly-secrets.txt`
   - Add to Vercel Dashboard > Environment Variables

3. **Update NEXT_PUBLIC_SITE_URL**
   - Change from `https://storybook-weaver.fly.dev` to your Vercel URL

4. **Keep Workers on Fly.io**
   - Workers can continue running on Fly.io
   - No changes needed to worker deployment

5. **Test Deployment**
   - Deploy to preview environment first
   - Test all functionality
   - Deploy to production when ready

## Custom Domain

1. **Add Domain in Vercel**
   - Project Settings > Domains
   - Add your custom domain

2. **Configure DNS**
   - Follow Vercel's DNS instructions
   - Add CNAME or A records as directed

3. **Update Environment Variables**
   - Update `NEXT_PUBLIC_SITE_URL` to your custom domain
   - Redeploy

## Monitoring and Analytics

- **Vercel Analytics**: Enable in Project Settings
- **Function Logs**: Available in Vercel Dashboard
- **Real User Monitoring**: Available on Pro plan and above

## Support

- **Vercel Documentation**: [vercel.com/docs](https://vercel.com/docs)
- **Vercel Support**: [vercel.com/support](https://vercel.com/support)
- **Community**: [github.com/vercel/vercel/discussions](https://github.com/vercel/vercel/discussions)

