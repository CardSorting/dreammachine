# Supabase Auth Redirect URLs

This document lists all redirect URLs required for Supabase authentication configuration.

## Supabase Project Information

- **Project ID**: `szpzgfxjsytpdqxcoame`
- **Project URL**: `https://szpzgfxjsytpdqxcoame.supabase.co`

## Required Redirect URLs

### 1. Supabase Auth Callback URL (Primary)

This is the **most important** redirect URL. It's where OAuth providers (Google, GitHub, etc.) redirect after authentication.

```
https://szpzgfxjsytpdqxcoame.supabase.co/auth/v1/callback
```

**Where to configure:**
- **Google Cloud Console**: Add this as an "Authorized redirect URI" in your OAuth 2.0 Client ID settings
- **GitHub OAuth App**: Add this as a "Callback URL" in your GitHub OAuth App settings
- **Other OAuth providers**: Add this URL in their respective redirect URI settings

**Note**: This URL is automatically configured in Supabase Dashboard. You don't need to set it manually in Supabase, but you **must** add it to your OAuth provider's settings.

---

### 2. Application Callback Route

This is where Supabase redirects users after successful authentication. The application handles the session exchange here.

#### Development
```
http://localhost:3000/auth/callback
```

#### Production
```
https://your-production-domain.com/auth/callback
```

**Where it's used:**
- This URL is automatically set in the OAuth flow via `NEXT_PUBLIC_SITE_URL` environment variable
- The callback handler is located at: `app/auth/callback/route.ts`
- Supabase redirects here after processing the OAuth callback

**Environment Variable:**
```env
NEXT_PUBLIC_SITE_URL=http://localhost:3000  # Development
NEXT_PUBLIC_SITE_URL=https://your-domain.com  # Production
```

---

### 3. Additional Application Routes

These are internal redirects used by the application after authentication:

#### Default Authenticated Route
```
http://localhost:3000/feed  # Development
https://your-domain.com/feed  # Production
```

#### Auth Page (for login/signup)
```
http://localhost:3000/auth  # Development
https://your-domain.com/auth  # Production
```

#### Password Reset Callback
```
http://localhost:3000/auth/reset-password  # Development
https://your-domain.com/auth/reset-password  # Production
```

---

## OAuth Provider Configuration

### Google OAuth

**Authorized JavaScript Origins:**
```
https://szpzgfxjsytpdqxcoame.supabase.co
```

**Authorized Redirect URIs:**
```
https://szpzgfxjsytpdqxcoame.supabase.co/auth/v1/callback
```

**Optional (for local testing):**
```
http://localhost:3000/auth/callback
```

### GitHub OAuth

**Authorization callback URL:**
```
https://szpzgfxjsytpdqxcoame.supabase.co/auth/v1/callback
```

### Other OAuth Providers

For any other OAuth provider (Facebook, Twitter, etc.), use:
```
https://szpzgfxjsytpdqxcoame.supabase.co/auth/v1/callback
```

---

## Supabase Dashboard Configuration

In your Supabase Dashboard, navigate to:
- **Authentication** > **URL Configuration**

The following URLs should be configured:

### Site URL
```
http://localhost:3000  # Development
https://your-production-domain.com  # Production
```

This should match your `NEXT_PUBLIC_SITE_URL` environment variable.

### Redirect URLs (Additional allowed redirect URLs)

Add any additional redirect URLs that your application might use:

```
http://localhost:3000/auth/callback
http://localhost:3000/feed
http://localhost:3000/*
```

For production:
```
https://your-production-domain.com/auth/callback
https://your-production-domain.com/feed
https://your-production-domain.com/*
```

**Note**: The wildcard `/*` allows all paths on your domain. For better security, list specific paths instead.

---

## Complete OAuth Flow

1. **User initiates OAuth**: Clicks "Sign in with Google" → Redirected to Google
2. **Google redirects to Supabase**: `https://szpzgfxjsytpdqxcoame.supabase.co/auth/v1/callback?code=...`
3. **Supabase processes callback**: Exchanges code for session
4. **Supabase redirects to app**: `https://your-domain.com/auth/callback?code=...`
5. **App processes callback**: `app/auth/callback/route.ts` exchanges code for session
6. **User redirected to destination**: Defaults to `/feed` or custom `returnTo` parameter

---

## Environment Variables Summary

```env
# Required
NEXT_PUBLIC_SUPABASE_URL=https://szpzgfxjsytpdqxcoame.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
# OR
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key

# Required for OAuth redirects
NEXT_PUBLIC_SITE_URL=http://localhost:3000  # Development
NEXT_PUBLIC_SITE_URL=https://your-domain.com  # Production

# Optional (server-side only)
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

---

## Quick Reference Checklist

- [ ] **Supabase Auth Callback URL** added to OAuth provider (Google, GitHub, etc.)
  - URL: `https://szpzgfxjsytpdqxcoame.supabase.co/auth/v1/callback`
- [ ] **Site URL** configured in Supabase Dashboard
  - Should match `NEXT_PUBLIC_SITE_URL` environment variable
- [ ] **Redirect URLs** added in Supabase Dashboard (if needed)
  - Add your application's callback and post-auth redirect URLs
- [ ] **Environment variables** set correctly
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SITE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY` or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

---

## Troubleshooting

### "redirect_uri_mismatch" Error

**Cause**: The redirect URI in your OAuth provider doesn't match Supabase's callback URL.

**Solution**: Ensure the redirect URI in your OAuth provider (Google Cloud Console, GitHub, etc.) is exactly:
```
https://szpzgfxjsytpdqxcoame.supabase.co/auth/v1/callback
```

### User Redirected But Not Authenticated

**Cause**: The application callback route might not be processing the session correctly.

**Solution**: 
- Verify `NEXT_PUBLIC_SITE_URL` is set correctly
- Check that `app/auth/callback/route.ts` exists and is working
- Ensure Supabase redirect URLs include your application's callback URL

### OAuth Flow Works But User Stuck on Callback Page

**Cause**: The redirect after authentication might be failing.

**Solution**:
- Check that the default redirect path (`/feed`) exists
- Verify `returnTo` parameter handling in `getAuthenticatedRedirect()`
- Check browser console for JavaScript errors

---

## Related Files

- **OAuth Callback Handler**: `app/auth/callback/route.ts`
- **Auth Service**: `lib/supabase/server/services/authService.ts`
- **OAuth Operations**: `lib/supabase/auth/core/authOperations.ts`
- **Environment Config**: `lib/supabase/env.ts`
- **Route Protection Utils**: `lib/supabase/auth/utils/routeProtection.ts`

---

## Additional Resources

- [Supabase Auth Documentation](https://supabase.com/docs/guides/auth)
- [Supabase OAuth Providers](https://supabase.com/docs/guides/auth/social-login)
- [Google OAuth Setup Guide](./GOOGLE_OAUTH_SETUP.md)

