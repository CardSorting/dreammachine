# Google OAuth Setup Guide for Supabase

This guide walks you through setting up Google OAuth authentication with Supabase for your application.

## Overview

Google OAuth allows users to sign in to your application using their Google account. The authentication flow works as follows:

1. User clicks "Continue with Google" button
2. User is redirected to Google's OAuth consent screen
3. User grants permission to your application
4. Google redirects back to Supabase with an authorization code
5. Supabase exchanges the code for a session
6. User is redirected back to your application, authenticated

## Prerequisites

- A Google Cloud Platform (GCP) account
- A Supabase project (already set up: `szpzgfxjsytpdqxcoame`)
- Access to your Supabase dashboard

## Step 1: Create OAuth Credentials in Google Cloud Console

### 1.1 Create a New Project (or Select Existing)

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Click on the project dropdown at the top
3. Either select an existing project or click "New Project"
4. If creating new, give it a name (e.g., "Storybook Weaver") and click "Create"

### 1.2 Enable Google+ API

1. In the Google Cloud Console, go to **APIs & Services** > **Library**
2. Search for "Google+ API" or "Google Identity"
3. Click on it and click **Enable** (if not already enabled)

### 1.3 Configure OAuth Consent Screen

1. Go to **APIs & Services** > **OAuth consent screen**
2. Choose **External** (unless you have a Google Workspace account)
3. Click **Create**
4. Fill in the required information:
   - **App name**: Your application name (e.g., "Storybook Weaver")
   - **User support email**: Your email address
   - **Developer contact information**: Your email address
5. Click **Save and Continue**
6. On the **Scopes** page, click **Add or Remove Scopes**
   - Add: `email`, `profile`, `openid`
   - Click **Update**, then **Save and Continue**
7. On the **Test users** page (if in testing), add test users if needed
8. Click **Save and Continue** through the remaining steps

### 1.4 Create OAuth 2.0 Client ID

1. Go to **APIs & Services** > **Credentials**
2. Click **+ Create Credentials** > **OAuth client ID**
3. Select **Web application** as the application type
4. Give it a name (e.g., "Web client 1")
5. **Authorized JavaScript origins**:
   - Add: `https://szpzgfxjsytpdqxcoame.supabase.co`
   - This is your Supabase project URL (without `/auth/v1/callback`)
6. **Authorized redirect URIs**:
   - Add: `https://szpzgfxjsytpdqxcoame.supabase.co/auth/v1/callback`
   - This is the exact callback URL that Supabase will use
7. Click **Create**
8. **Important**: Copy the **Client ID** and **Client Secret** immediately
   - You'll need these in the next step
   - The Client Secret will only be shown once

### 1.5 Additional Redirect URIs (Optional)

If you're running a local development environment, you may also want to add:
- `http://localhost:3000/auth/callback` (for local testing)

However, note that Supabase handles the OAuth callback, so the primary redirect URI should always be the Supabase one.

## Step 2: Configure Google OAuth in Supabase

### 2.1 Enable Google Provider

1. Go to your [Supabase Dashboard](https://app.supabase.com/)
2. Select your project: `szpzgfxjsytpdqxcoame`
3. Navigate to **Authentication** > **Providers**
4. Find **Google** in the list of providers
5. Toggle the **Enable Google provider** switch to ON

### 2.2 Add OAuth Credentials

1. In the Google provider settings, you'll see two fields:
   - **Client ID (for OAuth)**: Paste your Google OAuth Client ID
   - **Client Secret (for OAuth)**: Paste your Google OAuth Client Secret
2. Click **Save**

### 2.3 Verify Configuration

- The redirect URL should automatically be set to: `https://szpzgfxjsytpdqxcoame.supabase.co/auth/v1/callback`
- This matches what you configured in Google Cloud Console

## Step 3: Verify Application Configuration

### 3.1 Environment Variables

Ensure your `.env.local` file has the correct Supabase configuration:

```env
NEXT_PUBLIC_SUPABASE_URL=https://szpzgfxjsytpdqxcoame.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
# Or use publishable key (recommended):
# NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
NEXT_PUBLIC_SITE_URL=http://localhost:3000  # or your production URL
```

### 3.2 OAuth Callback Route

Your application already has the OAuth callback handler configured at:
- **Route**: `/app/auth/callback/route.ts`
- **URL**: `https://your-domain.com/auth/callback`

This route:
- Handles the OAuth callback from Supabase
- Exchanges the authorization code for a session
- Redirects users to their intended destination (or `/feed` by default)
- Handles errors gracefully

### 3.3 OAuth Button Component

The OAuth button is implemented in:
- **Component**: `/components/auth/OAuthButtons.tsx`
- **Usage**: Used in `/app/auth/page.tsx`

The button:
- Initiates the OAuth flow when clicked
- Preserves the `returnTo` parameter for redirects
- Shows loading states during authentication
- Displays error messages if authentication fails

## Step 4: How It Works in Your Codebase

### 4.1 OAuth Flow

1. **User clicks "Continue with Google"**:
   ```typescript
   // In OAuthButtons.tsx
   await signInWithOAuth('google', callbackUrl)
   ```

2. **OAuth request is initiated**:
   ```typescript
   // In lib/supabase/auth/core/authOperations.ts
   supabase.auth.signInWithOAuth({
     provider: 'google',
     options: {
       redirectTo: callbackUrl,
       queryParams: {
         access_type: 'offline',
         prompt: 'consent',
       },
     },
   })
   ```

3. **User is redirected to Google**:
   - Google shows the consent screen
   - User grants permission

4. **Google redirects to Supabase**:
   - URL: `https://szpzgfxjsytpdqxcoame.supabase.co/auth/v1/callback?code=...`
   - Supabase exchanges the code for a session

5. **Supabase redirects to your app**:
   - URL: `https://your-domain.com/auth/callback?code=...`
   - Your callback route exchanges the code for a session

6. **User is authenticated**:
   - Session is stored in cookies (via `@supabase/ssr`)
   - User is redirected to `/feed` or their intended destination

### 4.2 Key Files

- **OAuth Button**: `components/auth/OAuthButtons.tsx`
- **OAuth Operations**: `lib/supabase/auth/core/authOperations.ts`
- **Callback Handler**: `app/auth/callback/route.ts`
- **Auth Service**: `lib/supabase/server/services/authService.ts`
- **Auth Hooks**: `lib/supabase/auth/hooks/useAuthActions.ts`

## Step 5: Testing

### 5.1 Test the OAuth Flow

1. Start your development server:
   ```bash
   npm run dev
   ```

2. Navigate to your auth page:
   ```
   http://localhost:3000/auth
   ```

3. Click "Continue with Google"

4. You should be redirected to Google's consent screen

5. After granting permission, you should be redirected back and authenticated

### 5.2 Common Issues

**Issue: "redirect_uri_mismatch" error**
- **Cause**: The redirect URI in Google Cloud Console doesn't match Supabase's callback URL
- **Solution**: Ensure the redirect URI in Google Cloud Console is exactly: `https://szpzgfxjsytpdqxcoame.supabase.co/auth/v1/callback`

**Issue: "invalid_client" error**
- **Cause**: Incorrect Client ID or Client Secret in Supabase
- **Solution**: Double-check the credentials in Supabase match those from Google Cloud Console

**Issue: OAuth consent screen shows "This app isn't verified"**
- **Cause**: Your app is in testing mode and hasn't been verified by Google
- **Solution**: This is normal for development. You can:
  - Add test users in Google Cloud Console (OAuth consent screen > Test users)
  - Or proceed with "Advanced" > "Go to [Your App] (unsafe)" to continue

**Issue: User is redirected but not authenticated**
- **Cause**: Session exchange failed
- **Solution**: 
  - Check browser console for errors
  - Verify `NEXT_PUBLIC_SITE_URL` is set correctly
  - Check that the callback route is working: `app/auth/callback/route.ts`

**Issue: Settings take time to propagate**
- **Cause**: Google OAuth settings can take 5 minutes to a few hours to take effect
- **Solution**: Wait a few minutes and try again

## Step 6: Production Considerations

### 6.1 Update OAuth Consent Screen

Before going to production:
1. Complete the OAuth consent screen verification process
2. Add your production domain to authorized domains
3. Submit your app for verification (if requesting sensitive scopes)

### 6.2 Update Redirect URIs

For production, ensure:
- Production redirect URI is added in Google Cloud Console
- `NEXT_PUBLIC_SITE_URL` environment variable is set to your production URL

### 6.3 Security Best Practices

1. **Never commit credentials**: Keep Client ID and Client Secret secure
2. **Use environment variables**: Store credentials in environment variables, not in code
3. **Rotate secrets**: Periodically rotate your OAuth Client Secret
4. **Monitor usage**: Check Google Cloud Console for unusual activity
5. **Use HTTPS**: Always use HTTPS in production (Supabase enforces this)

## Step 7: Additional Configuration

### 7.1 Custom Scopes

If you need additional Google scopes, you can modify the OAuth request in:
```typescript
// lib/supabase/auth/core/authOperations.ts
supabase.auth.signInWithOAuth({
  provider: 'google',
  options: {
    redirectTo,
    scopes: 'email profile openid', // Add additional scopes here
    queryParams: {
      access_type: 'offline',
      prompt: 'consent',
    },
  },
})
```

### 7.2 PKCE Flow

Your application already uses PKCE (Proof Key for Code Exchange) automatically via `@supabase/ssr`. This is a security best practice that:
- Prevents authorization code interception attacks
- Works automatically with Supabase's OAuth implementation
- No additional configuration needed

## Troubleshooting Checklist

- [ ] Google OAuth Client ID and Secret are correctly set in Supabase
- [ ] Redirect URI in Google Cloud Console matches: `https://szpzgfxjsytpdqxcoame.supabase.co/auth/v1/callback`
- [ ] OAuth consent screen is configured
- [ ] Google+ API is enabled in Google Cloud Console
- [ ] `NEXT_PUBLIC_SITE_URL` environment variable is set correctly
- [ ] Callback route exists at `app/auth/callback/route.ts`
- [ ] Browser console shows no errors
- [ ] Network tab shows successful redirects

## Additional Resources

- [Supabase Auth Documentation](https://supabase.com/docs/guides/auth)
- [Google OAuth 2.0 Documentation](https://developers.google.com/identity/protocols/oauth2)
- [Google Cloud Console](https://console.cloud.google.com/)
- [Supabase Dashboard](https://app.supabase.com/)

## Summary

Your Google OAuth setup requires:
1. ✅ Creating OAuth credentials in Google Cloud Console
2. ✅ Configuring the redirect URI: `https://szpzgfxjsytpdqxcoame.supabase.co/auth/v1/callback`
3. ✅ Adding Client ID and Secret to Supabase dashboard
4. ✅ Testing the authentication flow

The codebase is already configured to handle OAuth authentication. Once you complete the Google Cloud Console and Supabase configuration steps, Google OAuth should work seamlessly with your application.

