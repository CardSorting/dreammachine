# Fly.io Client-Side Error Investigation and Fix

## Problem

The application was experiencing a client-side error on Fly.io deployment:

```
Uncaught Error at f4bd878ba9080bba.js:1:575
Application error: a client-side exception has occurred while loading dreambeesart.com
```

The error was occurring during React hydration/initialization, causing the entire application to crash.

## Root Cause

The issue was caused by **invalid Supabase configuration** being used in the client bundle:

1. **Environment Variables Not Set During Build**: `NEXT_PUBLIC_*` variables are inlined into the client JavaScript bundle at build time. If these variables aren't properly set as build arguments during the Docker build, the client bundle will contain placeholder values.

2. **Placeholder Values in Production**: The `lib/supabase/env.ts` file uses placeholder values as fallbacks during build time. When these placeholders are used in production, the Supabase client fails to initialize properly, causing the application to crash.

3. **No Error Boundary**: The root layout didn't have an error boundary to catch and handle client-side errors gracefully.

4. **No Validation**: The Supabase client creation didn't validate configuration values before attempting to create the client.

## Solution

### 1. Enhanced Supabase Client Validation

**File**: `lib/supabase/client.ts`

- Added `isPlaceholderConfig()` function to detect placeholder values
- Added validation before creating the Supabase client
- Added better error messages that explain the configuration issue
- In production, throws an error if placeholder values are detected (prevents silent failures)

### 2. Global Error Boundary

**File**: `app/layout.tsx`

- Wrapped the entire application in an `ErrorBoundary` component
- Provides a user-friendly error message instead of a blank screen
- Includes a "Refresh Page" button for recovery

**File**: `components/ErrorBoundary.tsx`

- Enhanced error boundary with better error logging
- Shows error details in development mode
- Stores error information for debugging

### 3. Graceful Error Handling in Auth Hook

**File**: `lib/supabase/auth/hooks/useAuthState.ts`

- Wrapped `createClient()` call in try-catch
- Handles client creation failures gracefully
- Sets appropriate error state instead of crashing

## Prevention

To prevent this issue in the future:

### 1. Ensure Build Arguments Are Set

When deploying to Fly.io, make sure to pass `NEXT_PUBLIC_*` variables as build arguments:

```bash
flyctl deploy \
  --build-arg NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co \
  --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key \
  --build-arg NEXT_PUBLIC_SITE_URL=https://your-app.fly.dev
```

Or use the deployment script:

```bash
./deploy.sh deploy
```

The script automatically reads `NEXT_PUBLIC_*` variables from `.env.local` and passes them as build arguments.

### 2. Verify Environment Variables

After deployment, verify that environment variables are set correctly:

```bash
flyctl secrets list --app storybook-weaver
```

### 3. Check Build Logs

Review the build logs to ensure environment variables are being passed:

```bash
flyctl logs --app storybook-weaver
```

Look for any warnings about placeholder values or missing configuration.

## Testing

To test the fix locally:

1. **Test with missing env vars**: Remove `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` from `.env.local` and build. The error boundary should catch the error.

2. **Test with placeholder values**: Manually set placeholder values and verify the client throws a clear error message.

3. **Test error boundary**: Intentionally throw an error in a component to verify the error boundary displays correctly.

## Related Files

- `lib/supabase/client.ts` - Supabase client creation with validation
- `lib/supabase/env.ts` - Environment variable handling
- `lib/supabase/config.ts` - Configuration getters
- `app/layout.tsx` - Root layout with error boundary
- `components/ErrorBoundary.tsx` - Error boundary component
- `lib/supabase/auth/hooks/useAuthState.ts` - Auth state hook with error handling
- `Dockerfile` - Build configuration
- `fly.toml` - Fly.io configuration
- `deploy.sh` - Deployment script

## Additional Notes

- The error boundary will catch most client-side errors, but some errors (like module loading failures) may still cause issues
- Consider adding error tracking (e.g., Sentry) in production to monitor client-side errors
- The placeholder detection is based on known placeholder values - if these change, update `isPlaceholderConfig()` accordingly

## Latest Updates (2024)

### Improved Error Handling

The client creation has been made more resilient:

1. **Graceful Degradation**: Instead of throwing errors that crash the app, the client now:
   - Logs detailed error messages
   - Attempts to use runtime environment variables as fallback
   - Creates a client instance even with placeholder values (operations will fail, but app won't crash on load)

2. **Better Error Messages**: Error messages now clearly indicate:
   - That `NEXT_PUBLIC_*` variables must be passed as build arguments
   - How to fix the deployment configuration
   - What the root cause is (missing build args vs missing secrets)

3. **Runtime Fallback**: The client now checks for runtime environment variables injected via `window.__NEXT_PUBLIC_SUPABASE_URL__` and `window.__NEXT_PUBLIC_SUPABASE_ANON_KEY__` as a fallback mechanism.

### Deployment Checklist

When deploying to Fly.io, ensure:

1. ✅ **Build Arguments Are Set**: `NEXT_PUBLIC_*` variables MUST be passed as `--build-arg` during `flyctl deploy`
   ```bash
   flyctl deploy --build-arg NEXT_PUBLIC_SUPABASE_URL=... --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY=...
   ```

2. ✅ **Secrets Are Set**: Non-public secrets should be set via `flyctl secrets set`
   ```bash
   flyctl secrets set SUPABASE_SERVICE_ROLE_KEY=...
   ```

3. ✅ **Use Deployment Script**: The `deploy.sh` script automatically handles both:
   ```bash
   ./deploy.sh deploy
   ```

### Troubleshooting

If the auth client still crashes:

1. **Check Build Logs**: Verify that build args were passed:
   ```bash
   flyctl logs --app storybook-weaver | grep -i "NEXT_PUBLIC"
   ```

2. **Verify Secrets**: Check that secrets are set:
   ```bash
   flyctl secrets list --app storybook-weaver
   ```

3. **Check Client Bundle**: The client bundle should contain actual values, not placeholders. If you see placeholder values in the browser console, the build args weren't passed correctly.

4. **Rebuild**: If build args weren't passed, you must rebuild:
   ```bash
   ./deploy.sh deploy
   ```

