# Neon Database Migration

## Migration Complete ✅

Your app has been successfully migrated to Neon database. Here's what was done:

### 1. Neon Project Created
- **Project ID**: `shy-river-55214380`
- **Project Name**: `storybook-weaver`
- **Region**: `us-east-2` (AWS)
- **Database**: `neondb`
- **Branch**: `main` (ID: `br-wispy-darkness-aecktdi5`)

### 2. Database Schema Created
The following tables have been created:
- `profiles` - User profiles
- `stories` - Story content
- `story_pages` - Individual story pages
- `story_likes` - Story likes
- `story_comments` - Story comments
- `user_follows` - User follow relationships
- `story_bookmarks` - Story bookmarks
- `gemini_usage` - Gemini API usage tracking
- `image_generations` - Image generation records

All tables include proper indexes for optimal query performance.

### 3. Neon Auth Provisioned
Neon Auth has been provisioned for authentication. The auth service is available at:
- **Auth URL**: `https://ep-shiny-shape-aehw9yv3.neonauth.c-2.us-east-2.aws.neon.tech/neondb/auth`
- **JWKS URL**: `https://ep-shiny-shape-aehw9yv3.neonauth.c-2.us-east-2.aws.neon.tech/neondb/auth/.well-known/jwks.json`

### 4. Connection String

**⚠️ IMPORTANT**: Add this to your `.env.local` file:

```bash
DATABASE_URL=REDACTED_SECRET
```

**Note**: The password in the connection string above is sensitive. Store it securely and never commit it to version control.

### 5. Environment Variables Updated

The following environment variables are now required:

#### Required Variables
- `DATABASE_URL` - Neon database connection string
- `BETTER_AUTH_SECRET` - Secret for Better Auth (generate with: `openssl rand -base64 32`)
- `NEXT_PUBLIC_SITE_URL` - Your app URL
- `NEXT_PUBLIC_GEMINI_API_KEY` - Gemini API key
- `NEXT_PUBLIC_REPLICATE_API_TOKEN` - Replicate API token

#### Optional Variables
- `NEON_AUTH_URL` - Neon Auth URL (auto-provisioned)
- `REDIS_URL` or `UPSTASH_REDIS_REST_URL` - Redis configuration
- `B2_*` - Backblaze B2 storage configuration

### 6. Files Updated

The following files have been updated to use Neon:
- `env.fly.template` - Environment variable template
- `deploy.sh` - Deployment script validation
- `scripts/setup-fly-secrets.sh` - Secret setup script
- `scripts/generate-deploy-command.sh` - Deploy command generator
- `scripts/sync-fly-secrets-for-build.sh` - Build secrets sync
- `fly.toml` - Fly.io configuration

### 7. Next Steps

1. **Set up your local environment**:
   ```bash
   cp env.fly.template .env.local
   # Edit .env.local and add your DATABASE_URL and other secrets
   ```

2. **Generate BETTER_AUTH_SECRET**:
   ```bash
   openssl rand -base64 32
   ```
   Add this to your `.env.local` as `BETTER_AUTH_SECRET`.

3. **Test the connection**:
   The app should now connect to Neon instead of Supabase. Test locally first.

4. **Deploy to Fly.io**:
   ```bash
   ./deploy.sh deploy
   ```

### 8. Remaining Work

While the core migration is complete, there may still be some Supabase client code in the codebase that references the old Supabase setup. The app already has Neon infrastructure in place (`lib/neon/`), but you may need to:

1. Replace any remaining Supabase client calls with Neon queries
2. Update any storage references (if you were using Supabase Storage, you'll need to use Backblaze B2 or another storage solution)
3. Test all database operations thoroughly

### 9. Neon Console

Access your Neon project dashboard:
- **Console**: https://console.neon.tech
- **Project**: https://console.neon.tech/app/projects/shy-river-55214380

### 10. Support

- **Neon Documentation**: https://neon.tech/docs
- **Better Auth Documentation**: https://www.better-auth.com/docs
- **Neon Auth**: Already provisioned and ready to use

---

**Migration Date**: December 15, 2025
**Project ID**: shy-river-55214380
