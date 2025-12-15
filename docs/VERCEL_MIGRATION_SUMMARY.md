# Migration from Fly.io to Vercel - Summary

This document summarizes the changes made to migrate the Next.js application from Fly.io to Vercel.

## What Changed

### Configuration Files

1. **`vercel.json`** (NEW)
   - Vercel configuration file
   - Sets build commands, function timeouts, security headers
   - Configures region (US East - `iad1`)

2. **`next.config.ts`** (UPDATED)
   - Removed `output: 'standalone'` (not needed for Vercel)
   - Vercel uses its own optimized build system
   - All other configurations remain the same

3. **`.vercelignore`** (NEW)
   - Excludes Fly.io-specific files from Vercel deployments
   - Keeps deployment artifacts clean

### Environment Variables

1. **`env.vercel.template`** (NEW)
   - Template for Vercel environment variables
   - Similar to `env.fly.template` but with Vercel-specific notes
   - Update `NEXT_PUBLIC_SITE_URL` to your Vercel URL

### Deployment Scripts

1. **`scripts/deploy-vercel.sh`** (NEW)
   - Vercel deployment script
   - Similar functionality to `deploy.sh` but for Vercel
   - Commands: `deploy`, `deploy-prod`, `env`, `link`, `logs`, `status`

### Documentation

1. **`docs/VERCEL_DEPLOYMENT.md`** (NEW)
   - Complete Vercel deployment guide
   - Environment variable setup
   - Troubleshooting tips
   - Migration notes

2. **`README.md`** (UPDATED)
   - Added Vercel deployment section
   - Updated environment template reference
   - Notes about worker process separation

## What Stayed the Same

- **Worker Process**: Still runs on Fly.io (or another service)
  - Vercel is serverless and doesn't support long-running processes
  - Workers need to run separately
  - No changes needed to worker deployment

- **Application Code**: No code changes required
  - All application logic remains the same
  - API routes work the same way
  - Database connections unchanged

- **Environment Variables**: Same variables, different platform
  - All environment variables remain the same
  - Just need to set them in Vercel Dashboard instead of Fly.io

## Migration Steps

### 1. Export Environment Variables from Fly.io

```bash
# List all secrets
flyctl secrets list --app storybook-weaver > fly-secrets.txt
```

### 2. Set Up Vercel Project

**Option A: Via Dashboard (Recommended)**
1. Go to [vercel.com/new](https://vercel.com/new)
2. Import your Git repository
3. Vercel will auto-detect Next.js

**Option B: Via CLI**
```bash
npm i -g vercel
vercel login
vercel
```

### 3. Set Environment Variables in Vercel

1. Go to Project Settings > Environment Variables
2. Add all variables from `fly-secrets.txt` or `env.vercel.template`
3. **Important**: Set `NEXT_PUBLIC_*` variables for all environments (Production, Preview, Development)
4. Update `NEXT_PUBLIC_SITE_URL` to your Vercel URL

### 4. Deploy

```bash
# Via Dashboard: Click "Deploy"
# Via CLI:
vercel --prod
```

### 5. Update Worker Configuration (if needed)

If your workers reference the web app URL:
- Update any worker environment variables that point to the web app
- Workers can continue running on Fly.io

### 6. Test

- Verify all functionality works
- Check API routes
- Test authentication
- Verify database connections

## Key Differences: Fly.io vs Vercel

| Feature | Fly.io | Vercel |
|---------|--------|--------|
| **Deployment Model** | Persistent machines | Serverless functions |
| **Build Output** | Standalone mode | Optimized build |
| **Environment Variables** | `flyctl secrets set` | Dashboard or CLI |
| **Build Args** | `--build-arg` flags | Environment variables |
| **Workers** | Supported | Not supported (use external service) |
| **Function Timeout** | Configurable (up to 45s) | 10s (Hobby), 60s (Pro), 900s (Enterprise) |
| **Scaling** | Manual scaling | Automatic |
| **Cost Model** | Per machine | Per function invocation |

## Important Notes

### Workers

**Workers do NOT run on Vercel.** You have two options:

1. **Keep workers on Fly.io** (recommended)
   - No changes needed
   - Workers continue running separately
   - Web app on Vercel, workers on Fly.io

2. **Move workers elsewhere**
   - Railway, Render, or other platforms
   - Update worker deployment scripts
   - Update environment variables

### Environment Variables

- **`NEXT_PUBLIC_*` variables**: Must be set for all environments in Vercel
  - These are used at build time
  - Set in: Production, Preview, Development

- **Private variables**: Only available server-side
  - Set once for all environments
  - More secure for sensitive data

### Function Timeouts

- Default: 10 seconds (Hobby plan)
- Pro plan: Up to 60 seconds
- Enterprise: Up to 900 seconds (15 minutes)
- Configured in `vercel.json` for API routes (300s)

### Build Configuration

- Vercel auto-detects Next.js
- No need for `output: 'standalone'`
- Build command: `npm run build` (default)
- Install command: `npm install` (default)

## Rollback Plan

If you need to rollback to Fly.io:

1. **Keep Fly.io deployment active** during migration
2. **Test Vercel deployment** on preview/branch
3. **Switch DNS/domain** when ready
4. **Keep Fly.io as backup** for a few days

Or simply:
```bash
# Redeploy to Fly.io
./deploy.sh deploy-prod
```

## Support

- **Vercel Documentation**: [vercel.com/docs](https://vercel.com/docs)
- **Vercel Support**: [vercel.com/support](https://vercel.com/support)
- **Migration Guide**: [docs/VERCEL_DEPLOYMENT.md](./VERCEL_DEPLOYMENT.md)

## Files Reference

### New Files
- `vercel.json` - Vercel configuration
- `.vercelignore` - Files to exclude from Vercel
- `env.vercel.template` - Environment variable template
- `scripts/deploy-vercel.sh` - Deployment script
- `docs/VERCEL_DEPLOYMENT.md` - Deployment guide
- `docs/VERCEL_MIGRATION_SUMMARY.md` - This file

### Updated Files
- `next.config.ts` - Removed standalone output
- `README.md` - Added Vercel deployment section

### Unchanged Files (Still Used)
- `fly.toml` - Keep for worker deployment
- `fly.toml.worker` - Keep for worker deployment
- `Dockerfile` - Keep for worker deployment
- `deploy.sh` - Keep for worker deployment
- All application code - No changes needed

