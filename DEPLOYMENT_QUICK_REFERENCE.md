# Fly.io Deployment Quick Reference

## Quick Start

### First-Time Setup

```bash
# 1. Install Fly.io CLI (if not installed)
brew install flyctl  # macOS
# or
curl -L https://fly.io/install.sh | sh  # Linux/WSL

# 2. Login to Fly.io
flyctl auth login

# 3. Copy environment template
cp env.fly.template .env.local

# 4. Edit .env.local with your values
# (See env.fly.template for required variables)

# 5. Deploy
./deploy.sh deploy
```

## Common Commands

### Deployment

```bash
# Full deployment (validates, sets secrets, deploys, verifies)
./deploy.sh deploy

# Deploy without updating secrets (faster)
./deploy.sh deploy-only

# Local Docker build (faster if you have Docker)
./deploy.sh deploy local

# Remote build (default, uses Fly.io builders)
./deploy.sh deploy remote
```

### Secrets Management

```bash
# Set secrets from .env.local
./deploy.sh secrets

# List secrets
flyctl secrets list --app storybook-weaver

# Set a single secret manually
flyctl secrets set KEY=value --app storybook-weaver

# Unset a secret
flyctl secrets unset KEY --app storybook-weaver
```

### Monitoring

```bash
# View logs
./deploy.sh logs
# or
flyctl logs --app storybook-weaver

# Check status
./deploy.sh status
# or
flyctl status --app storybook-weaver

# SSH into machine
./deploy.sh ssh
# or
flyctl ssh console --app storybook-weaver
```

### Scaling

```bash
# Scale to 2 machines with 4GB RAM each
./deploy.sh scale 2 4096

# Or manually
flyctl scale count 2 --app storybook-weaver
flyctl scale memory 4096 --app storybook-weaver
```

## Environment Variables

### Required (Build-Time)

Must be in `.env.local` and passed as build args:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_SITE_URL`
- `NEXT_PUBLIC_GEMINI_API_KEY`
- `NEXT_PUBLIC_REPLICATE_API_TOKEN`

### Required (Runtime Secrets)

Must be in `.env.local` and set in Fly.io secrets:

- `SUPABASE_SERVICE_ROLE_KEY`

### Optional (Runtime Secrets)

- `DEEPGRAM_API_KEY`
- `REDIS_URL`
- `UPSTASH_REDIS_REST_URL`
- `UPSTASH_REDIS_REST_TOKEN`

## Multi-Environment

### Staging

```bash
# Deploy to staging
FLY_APP_NAME=storybook-weaver-staging ./deploy.sh deploy

# Or use GitHub Actions (pushes to develop/staging branch)
```

### Production

```bash
# Deploy to production
./deploy.sh deploy

# Or use GitHub Actions (pushes to main branch)
```

## GitHub Actions

### Setup

1. Generate Fly.io API token:
   ```bash
   flyctl auth token
   ```

2. Add to GitHub Secrets:
   - Go to: Settings → Secrets and variables → Actions
   - Add `FLY_API_TOKEN` with your token
   - Add all required environment variables as secrets

3. Push to trigger deployment:
   - `main` branch → Production
   - `develop`/`staging` branch → Staging

### Manual Trigger

1. Go to Actions tab
2. Select workflow
3. Click "Run workflow"
4. Select branch and run

## Troubleshooting

### Build Fails

```bash
# Check build logs
flyctl logs --app storybook-weaver

# Verify build args
flyctl deploy --verbose --remote-only
```

### App Not Starting

```bash
# Check logs
flyctl logs --app storybook-weaver

# Check machine status
flyctl status --app storybook-weaver

# SSH and check environment
flyctl ssh console --app storybook-weaver
printenv | grep -E "(NEXT_PUBLIC|SUPABASE|GEMINI|REPLICATE)"
```

### Missing Secrets

```bash
# List all secrets
flyctl secrets list --app storybook-weaver

# Set missing secret
flyctl secrets set KEY=value --app storybook-weaver

# Verify secret is set
flyctl ssh console --app storybook-weaver -C "printenv KEY"
```

### Health Check Fails

```bash
# Check health endpoint manually
curl https://storybook-weaver.fly.dev/api/health

# Check app logs for errors
flyctl logs --app storybook-weaver

# Verify app is running
flyctl status --app storybook-weaver
```

## Useful Links

- App Dashboard: https://fly.io/apps/storybook-weaver
- Fly.io Docs: https://fly.io/docs/
- App URL: https://storybook-weaver.fly.dev

## Environment Variable Cheat Sheet

| Variable | Type | Where Set | Example |
|----------|------|-----------|---------|
| `NEXT_PUBLIC_SUPABASE_URL` | Build-time | `.env.local` / GitHub Secrets | `https://xxx.supabase.co` |
| `NEXT_PUBLIC_SITE_URL` | Build-time | `.env.local` / GitHub Secrets | `https://storybook-weaver.fly.dev` |
| `SUPABASE_SERVICE_ROLE_KEY` | Runtime Secret | Fly.io Secrets | `eyJ...` |
| `NEXT_PUBLIC_GEMINI_API_KEY` | Build-time | `.env.local` / GitHub Secrets | `AIza...` |
| `DEEPGRAM_API_KEY` | Runtime Secret | Fly.io Secrets | `xxx...` |
| `PORT` | Config | `fly.toml` | `3000` |
| `NODE_ENV` | Config | `fly.toml` | `production` |

## Common Workflows

### Deploy New Version

```bash
# 1. Update code
git pull origin main

# 2. Update .env.local if needed
# (edit .env.local)

# 3. Deploy
./deploy.sh deploy

# 4. Verify
curl https://storybook-weaver.fly.dev/api/health
```

### Update Secrets

```bash
# 1. Update .env.local
# (edit .env.local)

# 2. Set secrets
./deploy.sh secrets

# 3. Restart app (secrets require restart)
flyctl apps restart storybook-weaver
```

### Rollback Deployment

```bash
# List releases
flyctl releases list --app storybook-weaver

# Rollback to specific release
flyctl releases rollback <RELEASE_ID> --app storybook-weaver
```

