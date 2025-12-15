# Vercel Migration Steps

Follow these steps to migrate from Fly.io to Vercel and set up your environment variables.

## Step 1: Login to Vercel

```bash
vercel login
```

This will open your browser to authenticate with Vercel.

## Step 2: Run the Migration Script

Once logged in, run:

```bash
./scripts/migrate-to-vercel.sh all
```

This will:
- Link your project to Vercel
- Set all environment variables from `.env.local`
- Verify required variables are set
- Update `NEXT_PUBLIC_SITE_URL` if needed

## Step 3: Verify Environment Variables

Check that all variables are set:

```bash
vercel env ls
```

Or verify via the migration script:

```bash
./scripts/migrate-to-vercel.sh verify
```

## Step 4: Deploy

Deploy to Vercel:

```bash
./scripts/deploy-vercel.sh deploy-prod
```

Or deploy via Vercel Dashboard:
1. Go to [vercel.com](https://vercel.com)
2. Import your Git repository
3. Vercel will auto-detect Next.js
4. Click "Deploy"

## Alternative: Manual Setup

If you prefer to set up manually:

### 1. Link Project
```bash
vercel link
```

### 2. Set Environment Variables

**Option A: Via CLI (one at a time)**
```bash
# For NEXT_PUBLIC_* variables (set for all environments)
echo "your-value" | vercel env add NEXT_PUBLIC_SITE_URL production preview development

# For private variables (set once for all environments)
echo "your-value" | vercel env add DATABASE_URL production preview development
```

**Option B: Via Dashboard (Recommended)**
1. Go to your project in Vercel Dashboard
2. Navigate to: **Settings** > **Environment Variables**
3. Add each variable:
   - **Name**: Variable name (e.g., `DATABASE_URL`)
   - **Value**: Variable value
   - **Environments**: 
     - For `NEXT_PUBLIC_*`: Select all (Production, Preview, Development)
     - For private vars: Select all (Production, Preview, Development)

### Required Variables

Make sure these are set:

- `DATABASE_URL` - Neon PostgreSQL connection string
- `BETTER_AUTH_SECRET` - Authentication secret
- `NEXT_PUBLIC_SITE_URL` - Your Vercel app URL (update after first deployment)
- `NEXT_PUBLIC_GEMINI_API_KEY` - Google Gemini API key
- `NEXT_PUBLIC_REPLICATE_API_TOKEN` - Replicate API token

Optional:
- `REDIS_URL` or `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`
- `B2_ENDPOINT`, `B2_REGION`, `B2_BUCKET`, `B2_KEY_ID`, `B2_APP_KEY`
- `QUEUE_WORKER_CONCURRENCY`

## Troubleshooting

### "Not logged in to Vercel"
```bash
vercel login
```

### "Project not linked"
```bash
vercel link
```

### "Environment variable already exists"
Variables that already exist won't be overwritten. To update:
```bash
vercel env rm VARIABLE_NAME production preview development
vercel env add VARIABLE_NAME production preview development
```

### Check Current Variables
```bash
vercel env ls
```

## Next Steps After Migration

1. **Update NEXT_PUBLIC_SITE_URL**: After first deployment, update to your Vercel URL
2. **Test Deployment**: Deploy to preview first, then production
3. **Keep Workers on Fly.io**: Workers continue running on Fly.io (Vercel doesn't support long-running processes)

