<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Storybook Weaver

Transform your audio into stunning videos using AI-powered generation. Storybook Weaver uses Google Gemini 3 Pro to analyze audio, generate story structures, create beautiful images, and render professional videos—all in under 5 minutes.

## 🎯 Overview

Storybook Weaver is a Next.js application that converts audio files into professional music videos through AI-powered story generation and video rendering. The platform analyzes audio content, generates narrative structures, creates synchronized visual content, and exports high-quality videos ready for social media, YouTube, or professional use.

## ✨ Features

- **🚀 Fast Generation**: Create professional videos in under 5 minutes
- **🎵 Perfect Audio Sync**: AI analyzes beats, melodies, and transitions for perfect synchronization
- **🎨 Multiple Visual Styles**: Choose from various styles to match your music genre
- **📹 Professional Export**: Download videos in HD or 4K quality
- **☁️ Cloud Storage**: Secure cloud storage for all your creations
- **👥 Social Features**: Like, comment, follow, and bookmark stories
- **🔍 Discovery**: Browse and discover videos from other creators
- **📊 Analytics**: Track views and engagement on your videos

## 🛠️ Technology Stack

- **Framework**: Next.js 16 (App Router)
- **UI Library**: React 19
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **Database**: PostgreSQL
- **Authentication**: Better Auth
- **Video Encoding**: WebCodecs API (client-side)
- **AI Services**:
  - Google Gemini API (story generation)
  - Replicate API (image generation with `prunaai/z-image-turbo`)
- **Storage**: Backblaze B2 (object storage for media files)
- **Queue System**: BullMQ with Redis
- **State Management**: React Query (TanStack Query)

## 📋 Prerequisites

- **Node.js** (v18 or higher recommended)
- **npm** or **yarn**
- **PostgreSQL Database** (any PostgreSQL-compatible database)
- **Google Gemini API Key** ([Get from AI Studio](https://aistudio.google.com/))
- **Replicate API Token** ([Get from Replicate](https://replicate.com))
- **Backblaze B2 Account** (for media storage)
- **Redis** (for queue processing - optional for local development)

## 🚀 Getting Started

### 1. Clone the Repository

```bash
git clone <repository-url>
cd storybook-weaver
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Set Up Environment Variables

Create a `.env.local` file in the root directory. You can copy from one of the templates:

```bash
# For Vercel deployment
cp env.vercel.template .env.local

# For Fly.io deployment
cp env.fly.template .env.local

# For Railway deployment
cp env.railway.template .env.local
```

### 4. Configure Environment Variables

Edit `.env.local` and add the following required variables:

```bash
# Database (REQUIRED)
DATABASE_URL=postgresql://user:password@host/database?sslmode=require

# Authentication (REQUIRED)
# Generate with: openssl rand -base64 32
BETTER_AUTH_SECRET=your_generated_secret_here

# API Keys (REQUIRED)
NEXT_PUBLIC_GEMINI_API_KEY=your_gemini_api_key
NEXT_PUBLIC_REPLICATE_API_TOKEN=your_replicate_token

# Site URL (REQUIRED)
NEXT_PUBLIC_SITE_URL=http://localhost:3000

# Storage (Optional - for production)
BACKBLAZE_B2_KEY_ID=your_b2_key_id
BACKBLAZE_B2_APPLICATION_KEY=your_b2_application_key
BACKBLAZE_B2_BUCKET_NAME=your_bucket_name

# Redis (Optional - for queue processing)
REDIS_URL=redis://localhost:6379
```

#### Required Configuration Details

- **DATABASE_URL**: PostgreSQL connection string (format: `postgresql://user:password@host/database?sslmode=require`)
- **BETTER_AUTH_SECRET**: Secret for authentication. Generate with `openssl rand -base64 32`
- **NEXT_PUBLIC_GEMINI_API_KEY**: Required for story structure generation. Get from [Google AI Studio](https://aistudio.google.com/)
- **NEXT_PUBLIC_REPLICATE_API_TOKEN**: Required for image generation. Get from [Replicate](https://replicate.com) (used with `prunaai/z-image-turbo` model)
- **NEXT_PUBLIC_SITE_URL**: Your app URL (use `http://localhost:3000` for local development)

### 5. Set Up Database

1. Set up a PostgreSQL database (you can use any PostgreSQL provider)
2. Copy your connection string to `DATABASE_URL`
3. The database schema will be automatically created on first run

### 6. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## 🏗️ Build for Production

### Build the Application

```bash
npm run build
```

### Start Production Server

```bash
npm start
```

## 🚢 Deployment

### Deploy to Vercel (Recommended)

Vercel is the recommended platform for Next.js applications.

#### Quick Deploy via Dashboard

1. Go to [vercel.com/new](https://vercel.com/new)
2. Import your Git repository
3. Set environment variables in **Project Settings > Environment Variables**
4. Deploy!

#### Deploy via CLI

```bash
# Install Vercel CLI
npm i -g vercel

# Login
vercel login

# Deploy
vercel
```

#### Required Environment Variables

Set these in Vercel Dashboard (Project Settings > Environment Variables):
- `DATABASE_URL` - PostgreSQL connection string
- `BETTER_AUTH_SECRET` - Authentication secret
- `NEXT_PUBLIC_SITE_URL` - Your Vercel app URL
- `NEXT_PUBLIC_GEMINI_API_KEY` - Google Gemini API key
- `NEXT_PUBLIC_REPLICATE_API_TOKEN` - Replicate API token

**Important**: `NEXT_PUBLIC_*` variables must be set for all environments (Production, Preview, Development).

### Deploy to Fly.io

Fly.io is useful for persistent, always-on machines (e.g., background workers).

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

### Deploy to Railway

Railway provides containerized deployments with Docker support.

#### Quick Deploy via Dashboard

1. Go to [railway.app](https://railway.app)
2. Click "New Project" > "Deploy from GitHub repo"
3. Select your repository
4. Railway will auto-detect the Dockerfile
5. Set environment variables in **Service > Settings > Variables**
6. **Important**: Mark `NEXT_PUBLIC_*` variables as "Build-time" variables
7. Deploy!

#### Deploy via CLI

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

#### Required Environment Variables

Set these in Railway Dashboard (Service > Settings > Variables):
- `DATABASE_URL` - PostgreSQL connection string
- `BETTER_AUTH_SECRET` - Authentication secret
- `NEXT_PUBLIC_SITE_URL` - Your Railway app URL (mark as "Build-time")
- `NEXT_PUBLIC_GEMINI_API_KEY` - Google Gemini API key (mark as "Build-time")
- `NEXT_PUBLIC_REPLICATE_API_TOKEN` - Replicate API token (mark as "Build-time")
- Redis, Backblaze B2, and other variables from `env.railway.template`

**Important**: `NEXT_PUBLIC_*` variables must be marked as "Build-time" variables in Railway, as they're inlined into the client JavaScript bundle during Docker build.

## 📊 Database

This app uses **PostgreSQL** for the database. The database schema includes tables for:

- **User profiles**: User authentication and profile information
- **Stories and story pages**: Generated story content and pages
- **Social features**: Likes, comments, follows, bookmarks
- **Usage tracking**: Analytics and usage metrics
- **Videos**: Video metadata and storage references

### Database Setup

1. Set up a PostgreSQL database (you can use any PostgreSQL provider)
2. Copy the connection string to your `DATABASE_URL` environment variable
3. The schema will be automatically created on first run

## 🏛️ Architecture

### High-Level Flow

The application follows a layered architecture with clear separation of concerns:

```
User Interface (React Components)
    ↓
React Hooks Layer (State Management)
    ↓
Service Layer (Business Logic)
    ↓
Server Actions / API Routes
    ↓
Database / External APIs
```

### Video Generation Flow

1. **Audio Upload**: User uploads audio file via the `/create` page
2. **Audio Analysis** (0-10%): Gemini transcribes audio and generates story structure
3. **Image Generation** (10-50%): Replicate generates images for each story page
4. **Video Rendering** (50-100%): WebCodecs renders video frames client-side
5. **Export**: Video ready for download or upload to feed

For detailed architecture documentation, see:
- [Create Page Architecture](./app/create/ARCHITECTURE.md)
- [Create to Video Flow](./docs/CREATE_TO_VIDEO_FLOW.md)

### Key Components

- **`/app/create`**: Main video creation page with state machine architecture
- **`/services/video-generation`**: Video generation orchestration
- **`/services/video-export`**: Client-side video rendering
- **`/lib/queues`**: Background job processing with BullMQ
- **`/lib`**: Database operations and queries
- **`/components`**: Reusable UI components

## 🧪 Development Scripts

```bash
# Development
npm run dev              # Start development server

# Production
npm run build            # Build for production
npm start                # Start production server

# Testing
npm run test:replicate:script    # Test Replicate API
npm run test:replicate:storage   # Test Replicate storage flow
npm run test:queue:upload        # Test queue image upload flow

# Workers
npm run worker           # Run worker locally
npm run worker:prod      # Run worker in production mode

# Utilities
npm run generate:types   # Generate TypeScript types from database
npm run lint             # Run ESLint
```

## 📁 Project Structure

```
storybook-weaver/
├── app/                    # Next.js App Router pages
│   ├── create/            # Video creation page
│   ├── auth/              # Authentication pages
│   ├── profile/           # User profile pages
│   ├── videos/            # Video viewing pages
│   └── api/               # API routes
├── components/            # React components
│   ├── dashboard/         # Dashboard components
│   ├── discover/          # Discovery components
│   ├── landing/           # Landing page components
│   └── ui/                # UI primitives
├── services/              # Business logic services
│   ├── gemini/           # Gemini AI integration
│   ├── video-generation/  # Video generation orchestration
│   ├── video-export/      # Video rendering
│   └── storage/          # Storage services
├── lib/                   # Shared libraries
│   ├── queues/          # Queue processors
│   ├── queues/           # Queue processors
│   └── workers/          # Background workers
├── hooks/                 # React hooks
├── contexts/              # React contexts
├── utils/                 # Utility functions
└── docs/                  # Documentation
```

## 🔧 Configuration

### Environment Variables

See the environment template files for complete configuration:
- `env.vercel.template` - Vercel deployment
- `env.fly.template` - Fly.io deployment
- `env.railway.template` - Railway deployment

### Key Configuration Files

- `next.config.ts` - Next.js configuration
- `tailwind.config.ts` - Tailwind CSS configuration
- `tsconfig.json` - TypeScript configuration
- `fly.toml` - Fly.io deployment configuration
- `railway.json` - Railway deployment configuration

## 📚 Documentation

Comprehensive documentation is available in the `/docs` directory:

- [Quick Start Guide](./docs/QUICK_START.md)
- [Create to Video Flow](./docs/CREATE_TO_VIDEO_FLOW.md)
- [Create Page Architecture](./app/create/ARCHITECTURE.md)
- [Image Generation Architecture](./docs/IMAGE_GENERATION_ARCHITECTURE.md)
- [Audio Flow Simplified](./docs/AUDIO_FLOW_SIMPLIFIED.md)
- [Memory Management Architecture](./docs/MEMORY_MANAGEMENT_ARCHITECTURE.md)
- [Backblaze B2 Setup](./docs/BACKBLAZE_SETUP.md)

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 📝 License

This project is private and proprietary.

## 🆘 Support

For issues, questions, or support:
- Check the [documentation](./docs/)
- Review the [architecture documentation](./app/create/ARCHITECTURE.md)
- Open an issue in the repository

## 🙏 Acknowledgments

- **Google Gemini** for AI-powered story generation
- **Replicate** for image generation capabilities
- **PostgreSQL** for database storage
- **Better Auth** for authentication
- **Next.js** team for the amazing framework

---

**Built with ❤️ using Next.js, React, and AI**
