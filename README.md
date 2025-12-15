<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/drive/1fUVhE0sYVgJFHY94qlRHu06OHSsJxBsN

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Create a `.env.local` file. Copy the template:
   ```bash
   cp env.vercel.template .env.local
   # Or for Fly.io: cp env.fly.template .env.local
   # Or for Railway: cp env.railway.template .env.local
   ```
   
   Then set your required environment variables:
   ```
   # Database (Neon)
   DATABASE_URL=postgresql://user:password@host/database?sslmode=require
   BETTER_AUTH_SECRET=<generate with: openssl rand -base64 32>
   
   # API Keys
   NEXT_PUBLIC_GEMINI_API_KEY=your_api_key_here
   NEXT_PUBLIC_REPLICATE_API_TOKEN=your_replicate_token_here
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   ```
   
   **Required Configuration:**
   - **DATABASE_URL**: Neon PostgreSQL connection string. Get from [Neon Console](https://console.neon.tech)
   - **BETTER_AUTH_SECRET**: Secret for authentication (generate with `openssl rand -base64 32`)
   - **NEXT_PUBLIC_GEMINI_API_KEY**: Required for story structure generation. Get from [Google AI Studio](https://aistudio.google.com/)
   - **NEXT_PUBLIC_REPLICATE_API_TOKEN**: Required for image generation. Get from [Replicate](https://replicate.com) (used with `prunaai/z-image-turbo` model)
   - **NEXT_PUBLIC_SITE_URL**: Your app URL (use `http://localhost:3000` for local development)
3. Run the development server:
   `npm run dev`
4. Open [http://localhost:3000](http://localhost:3000) in your browser

## Build for Production

1. Build the application:
   `npm run build`
2. Start the production server:
   `npm start`

## Deploy to Vercel

For deployment to Vercel (recommended for Next.js):

### Quick Deploy

1. **Via Vercel Dashboard** (Recommended):
   - Go to [vercel.com/new](https://vercel.com/new)
   - Import your Git repository
   - Set environment variables in Project Settings > Environment Variables
   - Deploy!

2. **Via CLI**:
   ```bash
   # Install Vercel CLI
   npm i -g vercel
   
   # Login
   vercel login
   
   # Deploy
   ./scripts/deploy-vercel.sh deploy-prod
   ```

### Environment Variables

Set these in Vercel Dashboard (Project Settings > Environment Variables):
- `DATABASE_URL` - Neon PostgreSQL connection string
- `BETTER_AUTH_SECRET` - Authentication secret
- `NEXT_PUBLIC_SITE_URL` - Your Vercel app URL
- `NEXT_PUBLIC_GEMINI_API_KEY` - Google Gemini API key
- `NEXT_PUBLIC_REPLICATE_API_TOKEN` - Replicate API token

**Important**: `NEXT_PUBLIC_*` variables must be set for all environments (Production, Preview, Development).

See [docs/VERCEL_DEPLOYMENT.md](./docs/VERCEL_DEPLOYMENT.md) for detailed deployment instructions.

## Deploy to Fly.io

For deployment to Fly.io (persistent, always-on machines - useful for workers):

```bash
# Install flyctl
brew install flyctl  # macOS
# or: curl -L https://fly.io/install.sh | sh

# Login to Fly.io
flyctl auth login

# Deploy (first time setup + deploy)
./deploy.sh deploy
```

**⚠️ Important**: The `deploy.sh` script automatically handles build arguments for `NEXT_PUBLIC_*` variables. If you deploy directly with `flyctl deploy`, you must pass these as `--build-arg`.

**Note**: Workers (background job processing) should continue running on Fly.io or another service that supports long-running processes, as Vercel is serverless and doesn't support persistent workers.

## Deploy to Railway

For deployment to Railway (containerized deployments with Docker):

### Quick Deploy

1. **Via Railway Dashboard** (Recommended):
   - Go to [railway.app](https://railway.app)
   - Click "New Project" > "Deploy from GitHub repo"
   - Select your repository
   - Railway will auto-detect the Dockerfile
   - Set environment variables in Service > Settings > Variables
   - **Important**: Mark `NEXT_PUBLIC_*` variables as "Build-time" variables
   - Deploy!

2. **Via CLI**:
   ```bash
   # Install Railway CLI
   npm i -g @railway/cli
   
   # Login
   railway login
   
   # Initialize project
   railway init
   
   # Set environment variables
   railway variables set DATABASE_URL="your-database-url"
   railway variables set BETTER_AUTH_SECRET="your-secret"
   railway variables set NEXT_PUBLIC_SITE_URL="https://your-app.up.railway.app" --build
   railway variables set NEXT_PUBLIC_GEMINI_API_KEY="your-key" --build
   railway variables set NEXT_PUBLIC_REPLICATE_API_TOKEN="your-token" --build
   
   # Deploy
   railway up
   ```

### Environment Variables

Set these in Railway Dashboard (Service > Settings > Variables):
- `DATABASE_URL` - Neon PostgreSQL connection string
- `BETTER_AUTH_SECRET` - Authentication secret
- `NEXT_PUBLIC_SITE_URL` - Your Railway app URL (mark as "Build-time")
- `NEXT_PUBLIC_GEMINI_API_KEY` - Google Gemini API key (mark as "Build-time")
- `NEXT_PUBLIC_REPLICATE_API_TOKEN` - Replicate API token (mark as "Build-time")
- Redis, Backblaze B2, and other variables from `env.railway.template`

**Important**: `NEXT_PUBLIC_*` variables must be marked as "Build-time" variables in Railway, as they're inlined into the client JavaScript bundle during Docker build.

See [docs/RAILWAY_DEPLOYMENT.md](./docs/RAILWAY_DEPLOYMENT.md) for detailed deployment instructions.

## Database

This app uses **Neon** (serverless PostgreSQL) for the database. The database schema includes tables for:
- User profiles
- Stories and story pages
- Social features (likes, comments, follows, bookmarks)
- Usage tracking

See [docs/NEON_MIGRATION.md](./docs/NEON_MIGRATION.md) for complete migration details and setup instructions.

## Technology Stack

- **Next.js 16** - React framework with App Router
- **React 19** - UI library
- **TypeScript** - Type safety
- **Tailwind CSS** - Styling
- **Neon** - Serverless PostgreSQL database
- **Better Auth** - Authentication (via Neon Auth)
- **WebCodecs API** - Client-side video encoding
- **Google Gemini API** - AI story generation
- **Replicate API** - Image generation using `prunaai/z-image-turbo` model
- **Backblaze B2** - Object storage for media files
