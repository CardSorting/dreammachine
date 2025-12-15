# Quick Start Guide

## 🚀 Getting Started

### 1. Set Up Environment Variables

Copy the template and fill in your values:

```bash
cp env.fly.template .env.local
```

### 2. Required Variables

Edit `.env.local` and add:

```bash
# PostgreSQL Database (REQUIRED)
DATABASE_URL=postgresql://user:password@host:port/database?sslmode=require

# Better Auth Secret (REQUIRED)
# Generate with: openssl rand -base64 32
BETTER_AUTH_SECRET=your_generated_secret_here

# Site URL (REQUIRED)
NEXT_PUBLIC_SITE_URL=http://localhost:3000

# API Keys (REQUIRED)
NEXT_PUBLIC_GEMINI_API_KEY=your_gemini_key
NEXT_PUBLIC_REPLICATE_API_TOKEN=your_replicate_token
```

### 3. Get Your Database Connection String

1. Set up a PostgreSQL database (you can use any PostgreSQL provider)
2. Get your connection string from your database provider
3. Copy the connection string
4. Paste it as `DATABASE_URL` in `.env.local`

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

The app should connect to your database automatically. Check the logs:

```bash
flyctl logs --app storybook-weaver
```

Look for successful database connections (no errors about missing DATABASE_URL).

### Test Authentication

1. Visit your deployed app
2. Try to sign up or sign in
3. Authentication should work via Better Auth

## 📚 Additional Resources

- **Documentation**: See the main [README.md](../README.md) for more details

## ⚠️ Troubleshooting

### Database Connection Errors

**Error**: `DATABASE_URL must be set`

**Solution**: Make sure `.env.local` has `DATABASE_URL` set with your PostgreSQL connection string.

### Authentication Errors

**Error**: `BETTER_AUTH_SECRET is required`

**Solution**: Generate a secret with `openssl rand -base64 32` and add it to `.env.local`.

### Build Errors

**Error**: Missing NEXT_PUBLIC_* variables

**Solution**: These are optional now. If your app needs them, add them to `.env.local`.

## 🎯 Technology Stack

- ✅ Database: PostgreSQL
- ✅ Auth: Better Auth
- ✅ Storage: Backblaze B2
- ✅ Queue System: BullMQ with Redis
