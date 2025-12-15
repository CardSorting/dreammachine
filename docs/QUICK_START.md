# Quick Start Guide - Neon Migration

## 🚀 Getting Started

### 1. Set Up Environment Variables

Copy the template and fill in your values:

```bash
cp env.fly.template .env.local
```

### 2. Required Variables

Edit `.env.local` and add:

```bash
# Neon Database (REQUIRED)
DATABASE_URL=REDACTED_SECRET

# Better Auth Secret (REQUIRED)
# Generate with: openssl rand -base64 32
BETTER_AUTH_SECRET=your_generated_secret_here

# Site URL (REQUIRED)
NEXT_PUBLIC_SITE_URL=http://localhost:3000

# API Keys (REQUIRED)
NEXT_PUBLIC_GEMINI_API_KEY=your_gemini_key
NEXT_PUBLIC_REPLICATE_API_TOKEN=your_replicate_token
```

### 3. Get Your Neon Connection String

1. Go to [Neon Console](https://console.neon.tech)
2. Select your project: **storybook-weaver** (ID: `shy-river-55214380`)
3. Go to **Connection Details**
4. Copy the connection string
5. Paste it as `DATABASE_URL` in `.env.local`

### 4. Generate Auth Secret

```bash
openssl rand -base64 32
```

Copy the output and add it as `BETTER_AUTH_SECRET` in `.env.local`.

### 5. Run Locally

```bash
npm install
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000)

## 📦 Deploy to Fly.io

### First Time Setup

```bash
# Install flyctl
brew install flyctl  # macOS
# or: curl -L https://fly.io/install.sh | sh

# Login
flyctl auth login

# Deploy
./deploy.sh deploy
```

The deploy script will:
- Validate your `.env.local` file
- Set secrets on Fly.io
- Build and deploy your app

## 🔍 Verify Migration

### Check Database Connection

The app should connect to Neon automatically. Check the logs:

```bash
flyctl logs --app storybook-weaver
```

Look for successful database connections (no errors about missing DATABASE_URL).

### Test Authentication

1. Visit your deployed app
2. Try to sign up or sign in
3. Authentication should work via Neon Auth

## 📚 Additional Resources

- **Migration Guide**: [docs/NEON_MIGRATION.md](./NEON_MIGRATION.md)
- **Migration Summary**: [docs/MIGRATION_SUMMARY.md](./MIGRATION_SUMMARY.md)
- **Neon Console**: https://console.neon.tech/app/projects/shy-river-55214380
- **Neon Docs**: https://neon.tech/docs

## ⚠️ Troubleshooting

### Database Connection Errors

**Error**: `DATABASE_URL must be set`

**Solution**: Make sure `.env.local` has `DATABASE_URL` set with your Neon connection string.

### Authentication Errors

**Error**: `BETTER_AUTH_SECRET is required`

**Solution**: Generate a secret with `openssl rand -base64 32` and add it to `.env.local`.

### Build Errors

**Error**: Missing NEXT_PUBLIC_* variables

**Solution**: These are optional now. If your app needs them, add them to `.env.local`.

## 🎯 What Changed?

- ✅ Database: Supabase → Neon PostgreSQL
- ✅ Auth: Supabase Auth → Better Auth (via Neon Auth)
- ✅ Storage: Supabase Storage → Backblaze B2 (unchanged)
- ✅ All app code uses Neon services (`@/lib/neon/`)

---

**Need Help?** Check the full migration guide: [docs/NEON_MIGRATION.md](./NEON_MIGRATION.md)
