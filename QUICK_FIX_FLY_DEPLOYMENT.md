# Quick Fix: Fly.io Deployment Build Args Issue

## The Problem

You're seeing this error after deployment:
```
[Supabase Client] Placeholder config detected
[Supabase Client] Deployment fix: Pass NEXT_PUBLIC_* variables as --build-arg during flyctl deploy
```

This happens because `NEXT_PUBLIC_*` variables weren't passed as build args during deployment.

## Quick Fix (5 minutes)

### Step 1: Create/Update .env.local

```bash
# If .env.local doesn't exist, create it from template
cp env.fly.template .env.local

# Edit .env.local and add your actual values:
# - NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
# - NEXT_PUBLIC_SUPABASE_ANON_KEY=your-actual-anon-key
# - NEXT_PUBLIC_SITE_URL=https://your-app.fly.dev
# - NEXT_PUBLIC_GEMINI_API_KEY=your-gemini-key
# - NEXT_PUBLIC_REPLICATE_API_TOKEN=your-replicate-token
```

### Step 2: Deploy

```bash
# The deploy script will automatically:
# 1. Read NEXT_PUBLIC_* from .env.local
# 2. Pass them as --build-arg to flyctl deploy
# 3. Set other secrets in Fly.io
./deploy.sh deploy
```

That's it! The deployment should now work correctly.

## If Secrets Already Exist in Fly.io

If you already have `NEXT_PUBLIC_*` secrets in Fly.io but they're not in `.env.local`:

```bash
# Run the sync script to help set up .env.local
./scripts/sync-fly-secrets-for-build.sh

# Then deploy
./deploy.sh deploy
```

**Note**: Fly.io doesn't allow reading secret values, so you'll need to provide them from your local environment or password manager.

## Verify the Fix

After deployment, check your browser console. You should **NOT** see:
- `[Supabase Client] Placeholder config detected`

If you still see this error, the build args weren't passed correctly. Check:
1. `.env.local` has actual values (not placeholders like "your_*")
2. The deploy script output shows "Found X NEXT_PUBLIC_* variables"
3. The build args are shown in the deployment log

## What Changed

The deployment has been fixed to:
1. ✅ Automatically extract `NEXT_PUBLIC_*` from `.env.local`
2. ✅ Pass them as `--build-arg` during Docker build
3. ✅ Validate that required variables are present
4. ✅ Provide helpful error messages if something is missing
5. ✅ Support all `NEXT_PUBLIC_*` variables (Supabase, Gemini, Replicate, etc.)

## Troubleshooting

### Error: "Missing required NEXT_PUBLIC_* variables"

**Fix**: Ensure `.env.local` has:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` (or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`)
- `NEXT_PUBLIC_SITE_URL`

### Error: "Placeholder config detected" after deployment

**Fix**: 
1. Check `.env.local` has actual values (not "your_*" placeholders)
2. Redeploy: `./deploy.sh deploy`
3. Verify build args were passed (check deploy output)

### Secrets exist in Fly.io but not in .env.local

**Fix**: Run `./scripts/sync-fly-secrets-for-build.sh` to help sync them.

## Need More Help?

See detailed documentation:
- `FLY_DEPLOYMENT_BUILD_ARGS_FIX.md` - Complete guide
- `FLY_BUILD_ARGS_INVESTIGATION.md` - Technical deep dive

