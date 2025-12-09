# Supabase Setup Guide

This guide will help you set up Supabase for authentication and data persistence in MeowAcc.

## Current Project Configuration

**Project Name:** meowacc  
**Project ID:** szpzgfxjsytpdqxcoame  
**Project URL:** https://szpzgfxjsytpdqxcoame.supabase.co  
**Region:** us-west-2  
**Status:** ACTIVE_HEALTHY

## Architecture Overview

The Supabase integration has been refactored to follow industry best practices:

- ✅ **Environment Validation**: Zod-based validation with clear error messages
- ✅ **Singleton Clients**: Efficient client instance management
- ✅ **Type Safety**: Auto-generated TypeScript types from database schema
- ✅ **Error Handling**: Centralized error handling with custom error classes
- ✅ **Security**: Rate limiting, input validation, and sanitization utilities
- ✅ **Code Organization**: Separation of concerns with dedicated modules
- ✅ **Query Builders**: Reusable, type-safe query builders
- ✅ **Storage Service**: Server-side storage operations with proper validation

See [lib/supabase/README.md](lib/supabase/README.md) for detailed API documentation.

## Prerequisites

1. A Supabase account (sign up at [supabase.com](https://supabase.com))
2. The meowacc project is already created and configured
3. Node.js 18+ and npm installed

## Step 1: Environment Variables

Create a `.env.local` file in the root directory with the following variables:

```env
NEXT_PUBLIC_SUPABASE_URL=https://szpzgfxjsytpdqxcoame.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN6cHpnZnhqc3l0cGRxeGNvYW1lIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjUyNjkxMTcsImV4cCI6MjA4MDg0NTExN30.5V6wbL6wNMl6INf2IyTjzwaDd7tRzZ6BJbB7Cep3feQ
# Or use the modern publishable key (recommended for new applications):
# NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_u09zS_1uVUaH2_lfF6ycBw_E73F8hgk
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

**Important:** 
- All environment variables are validated at startup using Zod schemas
- Never commit the service role key to version control. It should only be used server-side.
- The code supports both legacy anon keys and modern publishable keys. Publishable keys are recommended for new applications due to better security and independent rotation.
- If validation fails, you'll see clear error messages indicating which variables are missing or invalid.

## Step 2: Database Migrations

✅ **Migrations have been applied via Supabase MCP**

The following migrations are available in `supabase/migrations/`:

- `001_initial_schema.sql` - Creates all tables, indexes, RLS policies, and triggers
- `002_fix_function_security.sql` - Fixes security issues with function search_path (if exists)
- `003_add_indexes.sql` - Additional composite indexes for optimized queries
- `004_add_functions.sql` - Database functions for complex operations
- `005_add_constraints.sql` - Data validation constraints and checks

### Apply Migrations

To apply the new migrations:

1. **Via Supabase Dashboard:**
   - Go to SQL Editor in your Supabase dashboard
   - Run each migration file in order

2. **Via Supabase CLI:**
   ```bash
   supabase db push
   ```

The database includes:
- `profiles` table (extends auth.users)
- `stories` table
- `story_pages` table
- Row Level Security (RLS) policies
- Triggers for automatic profile creation and timestamps
- Security-hardened functions with proper search_path settings
- Optimized indexes for common query patterns
- Database functions for complex operations
- Data validation constraints

## Step 3: Create Storage Buckets

1. Go to Storage in your Supabase dashboard
2. Create two buckets:

   **Bucket 1: `story-audio`**
   - Public: No (private)
   - File size limit: 50MB (or as needed)
   - Allowed MIME types: `audio/*`

   **Bucket 2: `story-images`**
   - Public: No (private)
   - File size limit: 10MB (or as needed)
   - Allowed MIME types: `image/*`

3. For each bucket, set up storage policies:
   - Users can upload files to their own folder: `${user_id}/${story_id}/`
   - Users can read files from their own folder
   - Users can delete files from their own folder

## Step 4: Configure OAuth Providers (Optional)

To enable Google and GitHub OAuth:

### Google OAuth
1. Go to Authentication > Providers in Supabase dashboard
2. Enable Google provider
3. Add your Google OAuth credentials:
   - Client ID
   - Client Secret
4. Add authorized redirect URL: `https://your-project-url.supabase.co/auth/v1/callback`

### GitHub OAuth
1. Go to Authentication > Providers in Supabase dashboard
2. Enable GitHub provider
3. Create a GitHub OAuth App:
   - Go to GitHub Settings > Developer settings > OAuth Apps
   - Create new OAuth App
   - Set Authorization callback URL: `https://your-project-url.supabase.co/auth/v1/callback`
4. Add Client ID and Client Secret to Supabase

## Step 5: Email Configuration

1. Go to Authentication > Settings in Supabase dashboard
2. Configure email templates (optional but recommended)
3. Set up SMTP settings if you want to use custom email provider
4. Configure site URL: `http://localhost:3000` (development) or your production URL

## Step 6: Generate TypeScript Types

Generate TypeScript types from your database schema:

```bash
npm run generate:types
```

This will update `lib/supabase/types.ts` with the latest schema.

**Note:** This requires the Supabase CLI. If you don't have it installed:
1. Install globally: `npm install -g supabase`
2. Link your project: `supabase link --project-ref szpzgfxjsytpdqxcoame`
3. Run the type generation script

Alternatively, you can manually copy types from the Supabase dashboard:
1. Go to Settings > API
2. Copy the TypeScript types
3. Paste into `lib/supabase/types.ts`

## Step 7: Test the Integration

1. Start your development server: `npm run dev`
2. Verify environment variables are loaded (check console for validation errors)
3. Try signing up with email/password
4. Try signing in with OAuth providers (if configured)
5. Create a story and verify it's saved to Supabase
6. Test storage operations (upload audio/images)

## Troubleshooting

### "Invalid Supabase environment variables"
- Check that all required environment variables are set in `.env.local`
- Ensure `NEXT_PUBLIC_SUPABASE_URL` is a valid URL
- Ensure at least one of `NEXT_PUBLIC_SUPABASE_ANON_KEY` or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` is set
- Check the console for specific validation errors

### "User not authenticated" errors
- Check that RLS policies are enabled
- Verify the user is signed in
- Check browser console for auth errors
- Ensure you're using the correct client (server vs browser)

### Storage upload failures
- Verify storage buckets are created (`story-audio` and `story-images`)
- Check bucket policies allow user access
- Verify file size limits (50MB for audio, 10MB for images)
- Ensure you're using server-side storage functions from `services/storage/storyStorage`
- Check that the user ID matches the authenticated user

### OAuth not working
- Check redirect URLs match exactly
- Verify OAuth credentials are correct
- Check browser console for errors
- Ensure `NEXT_PUBLIC_SITE_URL` is set correctly

### Type generation fails
- Ensure Supabase CLI is installed: `npm install -g supabase`
- Link your project: `supabase link --project-ref <your-project-ref>`
- Check that environment variables are set
- Try generating types manually from the Supabase dashboard

### Rate limit errors
- The in-memory rate limiter is used for development
- For production, consider using Redis or a dedicated rate limiting service
- Adjust rate limits in `lib/supabase/security.ts` if needed

## Security Notes

1. **Never expose the service role key** to the client
   - The admin client (`lib/supabase/admin.ts`) includes runtime checks to prevent client-side usage
   - Always use the server client for server-side operations

2. **RLS policies** are critical - they ensure users can only access their own data
   - All queries respect RLS policies automatically
   - Use query builders from `lib/supabase/server/queries/` for type-safe server-side operations
   - Use services from `lib/supabase/server/services/` for higher-level operations

3. **Storage policies** should be restrictive - users should only access their own files
   - Storage operations validate user ownership before allowing access
   - All storage operations are server-side only

4. **Environment variables** should never be committed to version control
   - Use `.env.local` for local development
   - Use your hosting platform's environment variable settings for production

5. **Input validation** is built-in
   - Use security utilities from `lib/supabase/security.ts` to validate all inputs
   - Rate limiting is available for protecting against abuse

6. **Error handling** should use centralized error classes
   - Never expose internal error details to clients
   - Use custom error classes from `lib/supabase/errors.ts`

## Code Organization

The Supabase integration is organized as follows:

- **Clients**: `lib/supabase/client.ts`, `server.ts`, `admin.ts` - Client instances
- **Configuration**: `lib/supabase/config.ts`, `env.ts` - Environment and config
- **Server Queries**: `lib/supabase/server/queries/` - Server-side query builders
- **Server Services**: `lib/supabase/server/services/` - Server-side business logic
- **Client Services**: `lib/supabase/client/services/` - Client-side read operations (read-only)
- **Storage**: `services/storage/storyStorage.ts` - Server-side storage operations
- **Security**: `lib/supabase/security.ts` - Validation and rate limiting
- **Errors**: `lib/supabase/errors.ts`, `result.ts` - Error handling

See [lib/supabase/README.md](lib/supabase/README.md) for detailed API documentation.

## Migration from Old Code

If you're migrating from the old Supabase setup:

1. **Storage operations**: Update imports from `@/lib/supabase/storage` to `@/services/storage/storyStorage`
2. **Client usage**: Clients now use singleton pattern - no changes needed to usage
3. **Error handling**: Use new error classes from `@/lib/supabase/errors`
4. **Queries**: Use query builders from `@/lib/supabase/server/queries` for server-side operations
5. **Services**: Use services from `@/lib/supabase/server/services` for business logic
6. **Mutations**: All mutations must use server actions from `@/app/actions` instead of client services

## Additional Resources

- [Supabase Documentation](https://supabase.com/docs)
- [Supabase Auth Guide](https://supabase.com/docs/guides/auth)
- [Supabase Storage Guide](https://supabase.com/docs/guides/storage)
- [Row Level Security](https://supabase.com/docs/guides/auth/row-level-security)
- [API Documentation](lib/supabase/README.md) - Detailed API reference for this integration

