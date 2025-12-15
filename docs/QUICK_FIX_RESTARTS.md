# Quick Fix: Machines Restarting Frequently

## Immediate Action Steps

### Step 1: Run Diagnostics

```bash
./scripts/diagnose-fly-restarts.sh
```

This script will automatically check:
- Missing environment variables
- Recent error logs
- Machine status
- Health endpoint

### Step 2: Check Logs Manually

```bash
# View recent logs
flyctl logs --app storybook-weaver --timestamps

# View logs for specific process
flyctl logs --app storybook-weaver --process web
flyctl logs --app storybook-weaver --process worker
```

**Look for these error patterns:**
- `Redis connection not configured` → Missing Redis
- `Invalid Neon environment variables` → Missing/invalid DATABASE_URL
- `Exit code 1` → Application crash

### Step 3: Verify Required Secrets

```bash
# List all secrets
flyctl secrets list --app storybook-weaver
```

**Required for Web Process:**
- ✅ `DATABASE_URL` - Must be a valid PostgreSQL connection string
- ✅ `BETTER_AUTH_SECRET` - Authentication secret
- ✅ `NEXT_PUBLIC_SITE_URL` - Your app URL (must be set as build arg too)

**Required for Worker Process:**
- ✅ `REDIS_URL` OR (`UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`)

**⚠️ CRITICAL:** If the worker process is missing Redis configuration, it **WILL crash immediately** on startup, causing constant restarts.

### Step 4: Fix Missing Secrets

#### If Redis is Missing (Worker Process)

```bash
# Option 1: Set REDIS_URL directly
flyctl secrets set REDIS_URL=redis://your-redis-host:6379 --app storybook-weaver

# Option 2: Set Upstash credentials (recommended for Fly.io)
flyctl secrets set \
  UPSTASH_REDIS_REST_URL=https://your-redis.upstash.io \
  UPSTASH_REDIS_REST_TOKEN=your-token \
  --app storybook-weaver
```

#### If DATABASE_URL is Missing (Web Process)

```bash
# Get your DATABASE_URL from Neon Console: https://console.neon.tech
flyctl secrets set DATABASE_URL=postgresql://user:password@host/database?sslmode=require --app storybook-weaver
```

#### If Other Secrets are Missing

If you have a `.env.local` file with all secrets:

```bash
# Sync all secrets from .env.local
./deploy.sh secrets
```

### Step 5: Restart and Monitor

```bash
# Restart the app
flyctl apps restart storybook-weaver

# Monitor logs in real-time
flyctl logs --app storybook-weaver

# Check machine status
flyctl status --app storybook-weaver

# Test health endpoint
curl https://storybook-weaver.fly.dev/api/health
```

## Most Common Issues

### Issue 1: Worker Process Missing Redis

**Symptom:** Worker machines restarting every few seconds

**Fix:**
```bash
# Set Upstash Redis (easiest for Fly.io)
flyctl secrets set \
  UPSTASH_REDIS_REST_URL=https://your-redis.upstash.io \
  UPSTASH_REDIS_REST_TOKEN=your-token \
  --app storybook-weaver

# Restart
flyctl apps restart storybook-weaver
```

### Issue 2: Web Process Missing DATABASE_URL

**Symptom:** Web machines restarting, logs show "Invalid Neon environment variables"

**Fix:**
```bash
# Set DATABASE_URL from Neon Console
flyctl secrets set DATABASE_URL=postgresql://... --app storybook-weaver

# Restart
flyctl apps restart storybook-weaver
```

### Issue 3: NEXT_PUBLIC_* Variables Not Set as Build Args

**Symptom:** App builds but client-side features don't work, or app crashes

**Fix:**
```bash
# Redeploy with build args (use deploy script)
./deploy.sh deploy

# Or manually
flyctl deploy \
  --build-arg NEXT_PUBLIC_SITE_URL=https://storybook-weaver.fly.dev \
  --build-arg NEXT_PUBLIC_GEMINI_API_KEY=your-key \
  --build-arg NEXT_PUBLIC_REPLICATE_API_TOKEN=your-token \
  --app storybook-weaver
```

## Verification Checklist

After fixing secrets, verify:

- [ ] All required secrets are set: `flyctl secrets list --app storybook-weaver`
- [ ] App restarted: `flyctl apps restart storybook-weaver`
- [ ] No errors in logs: `flyctl logs --app storybook-weaver`
- [ ] Health endpoint works: `curl https://storybook-weaver.fly.dev/api/health`
- [ ] Machines are stable: `flyctl status --app storybook-weaver`

## Still Having Issues?

1. **Check Fly.io Dashboard:**
   - Go to https://fly.io/apps/storybook-weaver
   - Click on "Logs from Previous Starts" tab
   - Look for error messages right before restarts

2. **Collect Diagnostic Info:**
   ```bash
   # Save logs
   flyctl logs --app storybook-weaver > logs.txt
   
   # Save status
   flyctl status --app storybook-weaver > status.txt
   ```

3. **Review Full Documentation:**
   - See `docs/FLY_IO_RESTART_DIAGNOSTICS.md` for detailed troubleshooting

## Prevention

To prevent future issues:

1. **Always use the deployment script:**
   ```bash
   ./deploy.sh deploy
   ```
   This validates and sets all required secrets automatically.

2. **Keep `.env.local` updated** with all required variables

3. **Test locally before deploying:**
   ```bash
   npm run build
   npm start
   ```
