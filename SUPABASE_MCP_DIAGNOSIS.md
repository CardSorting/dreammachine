# Supabase MCP Database Diagnosis

## Database Status

### Project Information
- **Project ID**: `szpzgfxjsytpdqxcoame`
- **Project Name**: `dreambeesart`
- **Status**: `ACTIVE_HEALTHY`
- **Database Version**: PostgreSQL 17.6.1

### Table Status
- **stories table**: RLS enabled ✅
- **Current rows**: 0 (no data being inserted)
- **Users**: 3 users with profiles, all have 0 stories

## Root Cause Analysis

### RLS Policy Configuration
The INSERT policy for the `stories` table is:
```sql
CREATE POLICY "Users can create own stories"
  ON public.stories FOR INSERT
  WITH CHECK ((SELECT auth.uid() AS uid) = user_id);
```

**The Problem**: This policy requires `auth.uid()` to return a valid user ID that matches the `user_id` being inserted. If `auth.uid()` returns `NULL` (no authenticated session), the insert is silently rejected.

### Why Inserts Fail

1. **Server Client Session Not Loaded**
   - When Server Actions execute, the Supabase client must have access to the session from cookies
   - If cookies aren't properly passed or the session isn't loaded, `auth.uid()` returns `NULL`
   - The RLS policy then rejects the insert with error code `42501` (permission denied)

2. **Session Expiration**
   - If the session has expired and isn't refreshed, `auth.uid()` returns `NULL`
   - The middleware should refresh sessions, but Server Actions might execute before refresh

3. **Cookie Handling Issues**
   - Server Actions need to read cookies from the request
   - If cookies aren't accessible or properly configured, the session won't be available

## Database Constraints Verified

All constraints are properly configured:
- ✅ Foreign key to `profiles(id)` exists
- ✅ Title validation (not empty, max 500 chars)
- ✅ Non-negative counts for views, likes, comments, bookmarks
- ✅ Primary key on `id`
- ✅ RLS enabled

## Solution Implemented

### 1. Session Verification (`lib/supabase/auth/utils/verifySession.ts`)
Created a utility that:
- Verifies a valid session exists before database operations
- Ensures `auth.uid()` will return a valid user ID
- Provides detailed error messages if session is missing
- Attempts to get session information for debugging

### 2. Enhanced Insert Operations
Updated `createStoryOperation` to:
- Call `verifySession()` before attempting inserts
- Verify user ID matches authenticated user
- Log detailed diagnostics when RLS violations occur
- Detect error code `42501` and provide helpful error messages

### 3. Error Detection
Added comprehensive logging to detect:
- Missing sessions
- User ID mismatches
- RLS policy violations
- Session expiration issues

## Testing the Fix

### Step 1: Verify Session is Available
When creating a story, check server logs for:
```
[createStoryOperation] Auth user verified: <user-id>
```

### Step 2: Verify Insert Succeeds
Look for:
```
[createStoryOperation] Successfully created story: { id: '...', title: '...' }
```

### Step 3: Check Database
After a successful insert, verify in Supabase:
```sql
SELECT id, user_id, title, created_at 
FROM public.stories 
ORDER BY created_at DESC 
LIMIT 5;
```

## If Issues Persist

### Check 1: Session Cookies
Verify cookies are being sent:
1. Open browser DevTools → Application → Cookies
2. Look for Supabase session cookies (usually `sb-<project-ref>-auth-token`)
3. Ensure cookies are being sent with requests (Network tab)

### Check 2: Middleware Configuration
Verify middleware is running:
1. Check `middleware.ts` is configured correctly
2. Ensure middleware matcher includes Server Action routes
3. Verify `updateSession` is being called

### Check 3: Server Client Configuration
Verify server client is using cookies:
1. Check `lib/supabase/server.ts` uses `createServerCookieHandler`
2. Ensure `cookies()` from `next/headers` is being used
3. Verify cookie store is accessible in Server Actions

### Check 4: RLS Policy
Verify the policy is correct:
```sql
SELECT 
  policyname,
  cmd,
  with_check
FROM pg_policies 
WHERE tablename = 'stories' AND cmd = 'INSERT';
```

Should return:
```
policyname: "Users can create own stories"
cmd: "INSERT"
with_check: "(( SELECT auth.uid() AS uid) = user_id)"
```

## Recommended Next Steps

1. **Test the Fix**: Attempt to create a draft/story and monitor server logs
2. **Verify in Database**: Check that records appear in the `stories` table
3. **Monitor Logs**: Watch for any authentication or RLS errors
4. **Check Session Refresh**: Ensure middleware is refreshing expired sessions

## Security Notes

The current RLS policy is correctly configured for security:
- ✅ Only authenticated users can insert
- ✅ Users can only insert with their own `user_id`
- ✅ Prevents unauthorized data insertion
- ✅ Works with Supabase's built-in authentication

The fix ensures the application code properly handles authentication before attempting inserts, maintaining security while enabling functionality.
