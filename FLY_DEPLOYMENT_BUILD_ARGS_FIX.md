# Fly.io Deployment: NEXT_PUBLIC_* Build Args Fix

## Problem

When deploying to Fly.io, you may see this error:

```
[Supabase Client] Placeholder config detected
[Supabase Client] Deployment fix: Pass NEXT_PUBLIC_* variables as --build-arg during flyctl deploy
[Supabase Client] Creating client with placeholder values - Supabase operations will fail
```

This happens because:

1. **Next.js inlines `NEXT_PUBLIC_*` variables at BUILD TIME** into the client-side JavaScript bundle
2. **Fly.io secrets are only available at RUNTIME**, not during the Docker build
3. If build args aren't passed, the Dockerfile uses empty placeholders, which get inlined into the client bundle

## Solution

You **MUST** pass `NEXT_PUBLIC_*` variables as `--build-arg` during deployment. Fly.io secrets are runtime-only and cannot be used during the build. There are several ways to handle this:

### Option 1: Sync Fly.io Secrets to .env.local (Recommended if secrets already exist)

If you already have `NEXT_PUBLIC_*` secrets in Fly.io, use the sync script:

```bash
# This script checks Fly.io secrets and helps you sync them to .env.local
./scripts/sync-fly-secrets-for-build.sh
```

The script will:
- Check which `NEXT_PUBLIC_*` secrets exist in Fly.io
- Compare with your `.env.local` file
- Help you add missing values interactively
- Note: Fly.io doesn't allow reading secret values, so you'll need to provide them

Then deploy:
```bash
./deploy.sh deploy
```

### Option 2: Use the Deploy Script (Recommended for new setups)

The `deploy.sh` script automatically reads from `.env.local` and passes build args:

```bash
# 1. Create .env.local with your NEXT_PUBLIC_* variables
cp env.fly.template .env.local
# Edit .env.local with your actual values

# 2. Deploy using the script
./deploy.sh deploy
```

The script will:
- Read `NEXT_PUBLIC_*` variables from `.env.local`
- Pass them as `--build-arg` to `flyctl deploy`
- Set all other secrets in Fly.io

### Option 3: Pass Build Args Manually

If you don't want to use `.env.local`, pass build args directly:

```bash
flyctl deploy \
  --build-arg NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co \
  --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key \
  --build-arg NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key \
  --build-arg NEXT_PUBLIC_SITE_URL=https://your-app.fly.dev \
  --build-arg NEXT_PUBLIC_GEMINI_API_KEY=your-gemini-key \
  --build-arg NEXT_PUBLIC_REPLICATE_API_TOKEN=your-replicate-token
```

### Option 4: Use a Helper Script to Generate Command

Create a script that reads from your local environment and generates the deploy command:

```bash
#!/bin/bash
# deploy-with-build-args.sh

source .env.local 2>/dev/null || true

flyctl deploy \
  --build-arg NEXT_PUBLIC_SUPABASE_URL="$NEXT_PUBLIC_SUPABASE_URL" \
  --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY="$NEXT_PUBLIC_SUPABASE_ANON_KEY" \
  --build-arg NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="$NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY" \
  --build-arg NEXT_PUBLIC_SITE_URL="$NEXT_PUBLIC_SITE_URL" \
  --build-arg NEXT_PUBLIC_GEMINI_API_KEY="$NEXT_PUBLIC_GEMINI_API_KEY" \
  --build-arg NEXT_PUBLIC_REPLICATE_API_TOKEN="$NEXT_PUBLIC_REPLICATE_API_TOKEN"
```

## Why This Is Necessary

### Build Time vs Runtime

- **Build Time**: When Docker builds your Next.js app, Next.js compiles your code and inlines `NEXT_PUBLIC_*` variables into the client bundle
- **Runtime**: When your app runs on Fly.io, secrets are available as environment variables, but it's too late - the client bundle was already built with placeholder values

### What Happens Without Build Args

1. Dockerfile receives empty `ARG` values (from `fly.toml` or defaults)
2. Next.js build process inlines these empty/placeholder values into `client.js`
3. Client bundle contains: `NEXT_PUBLIC_SUPABASE_URL = ""` or placeholder
4. At runtime, even though Fly.io secrets exist, the client bundle already has the wrong values
5. Supabase client fails to initialize

## Required NEXT_PUBLIC_* Variables

These variables **MUST** be passed as build args:

- `NEXT_PUBLIC_SUPABASE_URL` - Your Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` - Supabase public key
- `NEXT_PUBLIC_SITE_URL` - Your app's public URL (e.g., `https://your-app.fly.dev`)
- `NEXT_PUBLIC_GEMINI_API_KEY` - Google Gemini API key (if using)
- `NEXT_PUBLIC_REPLICATE_API_TOKEN` - Replicate API token (if using)

## Verification

After deployment, check the browser console. You should **NOT** see:

```
[Supabase Client] Placeholder config detected
```

If you see this error, the build args weren't passed correctly.

## Troubleshooting

### Error: "Placeholder config detected"

**Cause**: Build args weren't passed during deployment

**Fix**: 
1. Check if `.env.local` exists and has `NEXT_PUBLIC_*` variables
2. Redeploy using `./deploy.sh deploy` or pass build args manually
3. Verify the values in `.env.local` are not placeholders (not starting with "your_")

### Error: "Missing required NEXT_PUBLIC_* variables"

**Cause**: `.env.local` is missing or has invalid values

**Fix**:
1. Create/update `.env.local` with all required `NEXT_PUBLIC_*` variables
2. Ensure values are not empty or placeholders
3. Run `./deploy.sh deploy` again

### Secrets Exist in Fly.io But Still Getting Placeholders

**Cause**: Fly.io secrets are runtime-only, not build-time

**Fix**: You **must** have `NEXT_PUBLIC_*` values in `.env.local` or pass them as `--build-arg`. Fly.io secrets cannot be used for build args.

## Best Practices

1. **Always use `.env.local`** for `NEXT_PUBLIC_*` variables (it's gitignored)
2. **Use the deploy script** (`./deploy.sh deploy`) - it handles everything automatically
3. **Keep `.env.local` in sync** with your Fly.io secrets for non-`NEXT_PUBLIC_*` variables
4. **Never commit `.env.local`** - it contains sensitive values

## Security Note

`NEXT_PUBLIC_*` variables are **public** - they're inlined into the client bundle and visible to anyone. Only use them for values that are safe to expose publicly (like Supabase anon keys, which are designed to be public).

For sensitive values (like service role keys), use regular environment variables (without `NEXT_PUBLIC_` prefix) and set them as Fly.io secrets only.

