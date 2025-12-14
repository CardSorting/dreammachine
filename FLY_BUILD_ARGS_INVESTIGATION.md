# Fly.io Build Args Investigation: Secrets at Build Time

## Problem Statement

When deploying to Fly.io, `NEXT_PUBLIC_*` environment variables are not available during the Docker build process, causing the application to fall back to placeholder values. The error message indicates:

```
[Supabase Client] Placeholder config detected
[Supabase Client] Deployment fix: Pass NEXT_PUBLIC_* variables as --build-arg during flyctl deploy
```

## Root Cause Analysis

### 1. Next.js Build-Time Inlining

Next.js **inlines** `NEXT_PUBLIC_*` environment variables into the client-side JavaScript bundle **during the build process**. This means:

- These variables must be available when `npm run build` executes
- They become part of the compiled JavaScript code
- They cannot be changed at runtime without rebuilding

### 2. Fly.io Secrets Are Runtime-Only

Fly.io's secret management system is designed for **runtime security**:

- Secrets are encrypted and stored securely
- Secrets are injected as environment variables when the container **starts**
- Secrets are **NOT** available during the Docker build process
- Fly.io does not provide a way to read secret values back (security by design)

### 3. The Build Process

When you run `flyctl deploy`:

1. **Build Phase**: Docker builds the image
   - `Dockerfile` runs `npm run build`
   - Next.js needs `NEXT_PUBLIC_*` variables at this point
   - If not provided, Next.js uses empty strings or placeholders
   - These placeholders get inlined into `client.js`

2. **Runtime Phase**: Container starts
   - Fly.io injects secrets as environment variables
   - But it's too late - the client bundle already has placeholders

### 4. Why Secrets Can't Be Used During Build

Fly.io's architecture separates build-time and runtime:

- **Build machines**: Run Docker builds, don't have access to runtime secrets
- **Runtime machines**: Run your app, have access to secrets
- This separation is by design for security

## Investigation Findings

### Attempted Solutions

1. **Using Fly.io Secrets Directly**: ❌ Not possible
   - Secrets are not available during build
   - `flyctl secrets list` shows names, not values (security)

2. **Reading Secrets via API**: ❌ Not possible
   - Fly.io API doesn't expose secret values
   - This is intentional for security

3. **Build Secrets Feature**: ⚠️ Limited
   - Fly.io doesn't have a dedicated "build secrets" feature
   - Build args must be passed explicitly

### Working Solutions

1. **Build Args from .env.local**: ✅ Works
   - Read values from local file
   - Pass as `--build-arg` during deploy
   - Values are available during build

2. **Manual Build Args**: ✅ Works
   - Pass `--build-arg KEY=value` directly
   - Works but tedious for many variables

3. **Sync Script**: ✅ New Solution
   - Checks which secrets exist in Fly.io
   - Helps sync them to `.env.local`
   - Guides user through the process

## Solution Implementation

### 1. Enhanced Deploy Script

The `deploy.sh` script now:

- Validates that `NEXT_PUBLIC_*` variables exist in `.env.local`
- Provides clear error messages if missing
- Checks if secrets exist in Fly.io and suggests syncing
- Automatically passes build args from `.env.local`

### 2. Sync Script

Created `scripts/sync-fly-secrets-for-build.sh`:

- Lists all `NEXT_PUBLIC_*` secrets in Fly.io
- Compares with `.env.local`
- Identifies missing or placeholder values
- Provides interactive prompts to add values
- Guides users through the sync process

### 3. Documentation

Updated documentation to explain:

- Why build args are necessary
- How Fly.io secrets work
- Step-by-step solutions
- Troubleshooting guide

## Usage

### If Secrets Already Exist in Fly.io

```bash
# 1. Sync secrets to .env.local
./scripts/sync-fly-secrets-for-build.sh
# OR
./deploy.sh sync-secrets

# 2. Deploy
./deploy.sh deploy
```

### If Starting Fresh

```bash
# 1. Create .env.local
cp env.fly.template .env.local
# Edit with your values

# 2. Deploy (script handles everything)
./deploy.sh deploy
```

## Technical Details

### Dockerfile Build Args

```dockerfile
ARG NEXT_PUBLIC_SUPABASE_URL=""
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY=""

ENV NEXT_PUBLIC_SUPABASE_URL=${NEXT_PUBLIC_SUPABASE_URL} \
    NEXT_PUBLIC_SUPABASE_ANON_KEY=${NEXT_PUBLIC_SUPABASE_ANON_KEY}
```

These ARGs must be provided via `--build-arg` during `flyctl deploy`.

### Deploy Command

```bash
flyctl deploy \
  --build-arg NEXT_PUBLIC_SUPABASE_URL=https://... \
  --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY=...
```

### Why .env.local?

- `.env.local` is gitignored (safe for secrets)
- Easy to manage locally
- Can be synced with Fly.io secrets manually
- Works with the deploy script automatically

## Security Considerations

### ✅ Safe to Store in .env.local

- `NEXT_PUBLIC_*` variables are **public by design**
- They're inlined into client JavaScript
- Anyone can see them in the browser
- Supabase anon keys are meant to be public

### ❌ Never Store in .env.local

- `SUPABASE_SERVICE_ROLE_KEY` (server-only secret)
- `DEEPGRAM_API_KEY` (server-only secret)
- Any non-public API keys

These should only be in Fly.io secrets, never in `.env.local`.

## Alternative Approaches Considered

### 1. Runtime Injection

**Idea**: Inject `NEXT_PUBLIC_*` values at runtime via server-side rendering.

**Problem**: 
- Next.js inlines these at build time
- Client bundle is static
- Would require rebuilding anyway

### 2. Build at Runtime

**Idea**: Build the Next.js app when the container starts.

**Problem**:
- Very slow startup time (minutes)
- High memory usage during build
- Not practical for production

### 3. Fly.io Build Secrets API

**Idea**: Use a hypothetical Fly.io API to fetch secrets during build.

**Problem**:
- Doesn't exist
- Would be a security risk
- Fly.io intentionally doesn't support this

## Conclusion

The issue is a fundamental architectural constraint:

- **Next.js requires** `NEXT_PUBLIC_*` at build time
- **Fly.io secrets** are runtime-only
- **Solution**: Use `.env.local` for build args, Fly.io secrets for runtime

The sync script bridges this gap by helping users manage both sources of configuration.

## References

- [Next.js Environment Variables](https://nextjs.org/docs/app/guides/environment-variables)
- [Fly.io Secrets](https://fly.io/docs/reference/secrets/)
- [Fly.io Build Args](https://fly.io/docs/reference/configuration/#build-args)
- [Docker Build Args](https://docs.docker.com/engine/reference/commandline/build/#build-arg)

