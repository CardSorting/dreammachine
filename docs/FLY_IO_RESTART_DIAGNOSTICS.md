# Fly.io Machine Restart Diagnostics

## Problem: Machines Restarting Frequently

If your Fly.io machines are restarting frequently, this indicates a stability problem with your application. This guide helps you identify and fix the root cause.

## Quick Diagnosis Steps

### 1. Check Logs from Previous Starts

```bash
# View logs from the last restart
flyctl logs --app storybook-weaver

# View logs with timestamps
flyctl logs --app storybook-weaver --timestamps

# View logs for a specific process
flyctl logs --app storybook-weaver --process web
flyctl logs --app storybook-weaver --process worker
```

**Look for:**
- Error messages right before restarts
- Missing environment variable errors
- Database connection failures
- Redis connection failures
- Application crashes (exit codes)

### 2. Check Machine Status

```bash
# Check machine status
flyctl status --app storybook-weaver

# Check machine details
flyctl machine status <machine-id> --app storybook-weaver
```

### 3. Verify Environment Variables

The most common cause of restarts is **missing or invalid environment variables**.

#### Required for Web Process

```bash
# Check if these are set
flyctl secrets list --app storybook-weaver | grep -E "(DATABASE_URL|BETTER_AUTH_SECRET|NEXT_PUBLIC_SITE_URL|NEXT_PUBLIC_GEMINI_API_KEY|NEXT_PUBLIC_REPLICATE_API_TOKEN)"
```

**Required variables:**
- `DATABASE_URL` - Neon PostgreSQL connection string (MUST be valid URL)
- `BETTER_AUTH_SECRET` - Authentication secret
- `NEXT_PUBLIC_SITE_URL` - Your app URL (e.g., `https://storybook-weaver.fly.dev`)
- `NEXT_PUBLIC_GEMINI_API_KEY` - Google Gemini API key
- `NEXT_PUBLIC_REPLICATE_API_TOKEN` - Replicate API token

#### Required for Worker Process

```bash
# Check if Redis is configured
flyctl secrets list --app storybook-weaver | grep -E "(REDIS_URL|UPSTASH_REDIS_REST_URL|UPSTASH_REDIS_REST_TOKEN)"
```

**Required variables (choose ONE option):**
- **Option 1:** `REDIS_URL` - Direct Redis connection URL
- **Option 2:** `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` - Upstash REST API credentials

**⚠️ CRITICAL:** The worker process **WILL CRASH** if neither Redis option is configured. The worker validates Redis on startup and exits with code 1 if it's missing.

#### Optional but Recommended

- `B2_ENDPOINT` - Backblaze B2 endpoint (required if using file storage)
- `B2_BUCKET` - Backblaze B2 bucket name (required if using file storage)
- `B2_KEY_ID` - Backblaze B2 key ID
- `B2_APP_KEY` - Backblaze B2 application key

## Common Causes and Fixes

### Cause 1: Missing Redis Configuration (Worker Process)

**Symptoms:**
- Worker machines restarting frequently
- Logs show: `Redis connection not configured` or `Redis configuration error`
- Exit code 1 in logs

**Fix:**

```bash
# Option 1: Set REDIS_URL directly
flyctl secrets set REDIS_URL=redis://your-redis-host:6379 --app storybook-weaver

# Option 2: Set Upstash credentials (recommended for Fly.io)
flyctl secrets set \
  UPSTASH_REDIS_REST_URL=https://your-redis.upstash.io \
  UPSTASH_REDIS_REST_TOKEN=your-token \
  --app storybook-weaver
```

**Verify:**
```bash
flyctl secrets list --app storybook-weaver | grep REDIS
```

### Cause 2: Missing or Invalid DATABASE_URL (Web Process)

**Symptoms:**
- Web machines restarting frequently
- Logs show: `Invalid Neon environment variables` or `DATABASE_URL must be a valid PostgreSQL connection string`
- Application crashes on startup

**Fix:**

```bash
# Set DATABASE_URL (get from Neon Console)
flyctl secrets set DATABASE_URL=postgresql://user:password@host/database?sslmode=require --app storybook-weaver
```

**Verify:**
```bash
# Check the secret is set
flyctl secrets list --app storybook-weaver | grep DATABASE_URL

# Test database connection (SSH into machine)
flyctl ssh console --app storybook-weaver
# Then inside the machine:
echo $DATABASE_URL
```

### Cause 3: Missing NEXT_PUBLIC_* Variables

**Symptoms:**
- Build succeeds but app crashes at runtime
- Logs show placeholder values or undefined errors
- Client-side features not working

**Fix:**

These variables must be set as **build arguments** during deployment, not just as secrets:

```bash
# Use the deploy script which handles build args automatically
./deploy.sh deploy

# Or manually pass build args
flyctl deploy \
  --build-arg NEXT_PUBLIC_SITE_URL=https://storybook-weaver.fly.dev \
  --build-arg NEXT_PUBLIC_GEMINI_API_KEY=your-key \
  --build-arg NEXT_PUBLIC_REPLICATE_API_TOKEN=your-token \
  --app storybook-weaver
```

**Note:** `NEXT_PUBLIC_*` variables are inlined into client JavaScript at build time, so they must be provided as build arguments, not just runtime secrets.

### Cause 4: Invalid Environment Variable Values

**Symptoms:**
- App starts but crashes when trying to use a service
- Connection errors in logs
- Validation errors

**Fix:**

Check that all environment variables have valid values:

```bash
# List all secrets
flyctl secrets list --app storybook-weaver

# Verify DATABASE_URL format
# Should be: postgresql://user:password@host:port/database?sslmode=require

# Verify REDIS_URL format
# Should be: redis://host:port or rediss://host:port (for TLS)

# Verify NEXT_PUBLIC_SITE_URL format
# Should be: https://your-app.fly.dev (no trailing slash)
```

### Cause 5: Memory Issues

**Symptoms:**
- Machines restart with OOM (Out of Memory) errors
- Logs show memory warnings
- Machines using 100% memory

**Fix:**

Increase machine memory in `fly.toml`:

```toml
[[vm]]
  memory = '2gb'  # Increase from 1gb
  cpu_kind = 'shared'
  cpus = 1
  processes = ['web']
```

Then redeploy:
```bash
flyctl deploy --app storybook-weaver
```

## Diagnostic Checklist

Use this checklist to systematically identify the issue:

- [ ] Check logs for error messages: `flyctl logs --app storybook-weaver`
- [ ] Verify DATABASE_URL is set and valid: `flyctl secrets list --app storybook-weaver | grep DATABASE_URL`
- [ ] Verify Redis is configured (for worker): `flyctl secrets list --app storybook-weaver | grep -E "(REDIS|UPSTASH)"`
- [ ] Verify BETTER_AUTH_SECRET is set: `flyctl secrets list --app storybook-weaver | grep BETTER_AUTH_SECRET`
- [ ] Verify NEXT_PUBLIC_* variables were passed as build args (check deployment logs)
- [ ] Check machine memory usage: `flyctl status --app storybook-weaver`
- [ ] Test health endpoint: `curl https://storybook-weaver.fly.dev/api/health`
- [ ] Check if specific process is crashing: `flyctl logs --app storybook-weaver --process web` or `--process worker`

## Quick Fix Script

If you have a `.env.local` file with all your secrets, you can sync them:

```bash
# Sync all secrets from .env.local
./deploy.sh secrets

# Or use the Neon-specific script
./scripts/set-fly-secrets-neon.sh
```

## After Fixing

1. **Restart the app:**
   ```bash
   flyctl apps restart storybook-weaver
   ```

2. **Monitor logs:**
   ```bash
   flyctl logs --app storybook-weaver
   ```

3. **Check health:**
   ```bash
   curl https://storybook-weaver.fly.dev/api/health
   ```

4. **Verify machines are stable:**
   ```bash
   flyctl status --app storybook-weaver
   ```

## Getting Help

If the issue persists after checking all of the above:

1. **Collect diagnostic information:**
   ```bash
   # Save logs to file
   flyctl logs --app storybook-weaver > logs.txt
   
   # Save machine status
   flyctl status --app storybook-weaver > status.txt
   
   # Save secrets list (redacted)
   flyctl secrets list --app storybook-weaver > secrets-list.txt
   ```

2. **Check Fly.io dashboard:**
   - Go to https://fly.io/apps/storybook-weaver
   - Check the "Logs from Previous Starts" tab
   - Review machine metrics

3. **Common error patterns:**
   - `Error: Redis connection not configured` → Missing Redis
   - `Error: Invalid Neon environment variables` → Missing/invalid DATABASE_URL
   - `Error: B2_ENDPOINT environment variable is required` → Missing Backblaze config (only if using storage)
   - `Exit code 1` → Application crash (check logs for specific error)

## Prevention

To prevent future issues:

1. **Use the deployment script** (`./deploy.sh`) which validates environment variables
2. **Keep `.env.local` up to date** with all required variables
3. **Test locally** before deploying: `npm run build && npm start`
4. **Monitor logs** after deployment: `flyctl logs --app storybook-weaver`
