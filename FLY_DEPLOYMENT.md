# Fly.io Deployment Guide

This guide covers deploying Storybook Weaver to [Fly.io](https://fly.io) - a platform that provides persistent, always-on machines with global edge deployment.

## Why Fly.io?

- **Persistent machines**: Unlike serverless platforms, Fly.io runs persistent VMs that stay warm
- **Always-on**: Machines can be configured to never scale to zero
- **Global edge network**: Deploy close to your users worldwide
- **Simple pricing**: Pay for what you use with predictable costs
- **Built-in features**: Volumes, secrets management, private networking

## Prerequisites

1. **Fly.io CLI**: Install flyctl
   ```bash
   # macOS
   brew install flyctl

   # Linux/WSL
   curl -L https://fly.io/install.sh | sh
   ```

2. **Fly.io Account**: Sign up and login
   ```bash
   flyctl auth signup
   # or
   flyctl auth login
   ```

3. **Docker** (optional): For local builds

## Quick Start

### 1. First Deployment

```bash
# Run the deployment script
./deploy.sh

# Or manually:
flyctl launch --no-deploy  # Creates the app
flyctl secrets set ...     # Set your secrets
flyctl deploy              # Deploy the app
```

### 2. Set Environment Variables

Create a `.env.local` file from the template:

```bash
cp env.fly.template .env.local
# Edit .env.local with your values
```

Required secrets:
- `NEXT_PUBLIC_SUPABASE_URL` - Your Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` - Supabase anon/public key
- `SUPABASE_SERVICE_ROLE_KEY` - Supabase service role key (secret)
- `NEXT_PUBLIC_GEMINI_API_KEY` - Google Gemini API key
- `NEXT_PUBLIC_REPLICATE_API_TOKEN` - Replicate API token
- `NEXT_PUBLIC_SITE_URL` - Your Fly.io app URL

Optional secrets:
- `DEEPGRAM_API_KEY` - For speech-to-text
- `REDIS_URL` or `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` - For Redis/queues

### 3. Deploy

```bash
./deploy.sh deploy
```

## Configuration

### fly.toml

The `fly.toml` file contains the Fly.io configuration:

```toml
app = 'storybook-weaver'
primary_region = 'sjc'

[env]
  PORT = '3000'
  NODE_ENV = 'production'

[http_service]
  internal_port = 3000
  force_https = true
  auto_stop_machines = 'suspend'  # Suspend instead of stop for faster wake
  auto_start_machines = true
  min_machines_running = 1        # Always keep 1 machine running

[[vm]]
  memory = '2gb'
  cpu_kind = 'shared'
  cpus = 2
```

### Scaling

```bash
# Scale to multiple machines
flyctl scale count 2

# Increase memory
flyctl scale memory 4096

# Or use the deploy script
./deploy.sh scale 2 4096
```

### Regions

Deploy to additional regions for lower latency:

```bash
# Add a region
flyctl regions add lhr  # London

# List available regions
flyctl platform regions
```

## Deployment Commands

### Using deploy.sh

```bash
./deploy.sh                    # Full deployment
./deploy.sh deploy local       # Build locally with Docker
./deploy.sh deploy-only        # Deploy without updating secrets
./deploy.sh secrets            # Set secrets from .env.local
./deploy.sh scale 2 4096       # Scale to 2 machines with 4GB RAM
./deploy.sh logs               # Stream logs
./deploy.sh status             # Show app status
./deploy.sh ssh                # SSH into a machine
./deploy.sh help               # Show all commands
```

### Direct flyctl Commands

```bash
# Deploy
flyctl deploy

# Check status
flyctl status

# View logs
flyctl logs

# SSH into machine
flyctl ssh console

# Open app in browser
flyctl open

# Check app info
flyctl info
```

## Secrets Management

### Set Secrets

```bash
# From .env.local
./scripts/setup-fly-secrets.sh set

# Or manually
flyctl secrets set KEY=value

# Multiple at once
flyctl secrets set KEY1=value1 KEY2=value2
```

### List Secrets

```bash
flyctl secrets list
```

### Remove Secrets

```bash
flyctl secrets unset KEY
```

## Redis Setup

### Option 1: Upstash Redis (Recommended)

1. Create a Redis database at [upstash.com](https://upstash.com)
2. Copy the REST URL and token
3. Set secrets:
   ```bash
   flyctl secrets set UPSTASH_REDIS_REST_URL=https://xxx.upstash.io
   flyctl secrets set UPSTASH_REDIS_REST_TOKEN=xxx
   ```

### Option 2: Fly.io Redis (Upstash)

```bash
flyctl redis create
```

### Option 3: Self-hosted Redis

Set `REDIS_URL` to your Redis connection string.

## Health Checks

The app exposes a health endpoint at `/api/health` that checks:
- API availability
- Redis connection
- Queue system status

Fly.io uses this for:
- Health monitoring
- Automatic restarts on failures
- Load balancing decisions

## Monitoring

### Logs

```bash
# Stream logs
flyctl logs

# Tail specific number of lines
flyctl logs -n 100
```

### Metrics

View metrics in the Fly.io dashboard or use:

```bash
flyctl dashboard
```

### Status

```bash
flyctl status
flyctl apps list
```

## Troubleshooting

### App won't start

```bash
# Check logs
flyctl logs

# Check machine status
flyctl machine list

# SSH into machine for debugging
flyctl ssh console
```

### Build failures

```bash
# Build locally to test
docker build -t test .

# Check build logs
flyctl deploy --verbose
```

### Memory issues

```bash
# Increase memory
flyctl scale memory 4096
```

### Slow cold starts

The `auto_stop_machines = 'suspend'` setting suspends machines instead of stopping them, enabling faster wake times. Combined with `min_machines_running = 1`, you should have minimal cold starts.

## Cost Optimization

1. **Use suspend mode**: `auto_stop_machines = 'suspend'` for faster restarts
2. **Set min_machines_running**: Keep 1 machine always on for instant responses
3. **Right-size machines**: Start with shared CPU and scale up if needed
4. **Use Upstash**: Serverless Redis that scales to zero

## Migration from Cloud Run

If migrating from Google Cloud Run:

1. Install flyctl and login
2. Copy your `.env.local` secrets
3. Run `./deploy.sh` for first deployment
4. Update your DNS/domain settings
5. Update Supabase redirect URLs to include `https://your-app.fly.dev/auth/callback`

## Useful Links

- [Fly.io Documentation](https://fly.io/docs/)
- [flyctl Reference](https://fly.io/docs/flyctl/)
- [Fly.io Dashboard](https://fly.io/dashboard)
- [Fly.io Pricing](https://fly.io/pricing)
- [Status Page](https://status.fly.io)

