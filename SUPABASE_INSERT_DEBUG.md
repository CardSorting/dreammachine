# Supabase Insert Debugging Guide

## Problem
Nothing is being stored in Supabase - tables exist but no data is inserted.

## Root Cause Investigation

**FIXES APPLIED:**
1. ✅ Added comprehensive session verification before all inserts
2. ✅ Enhanced error logging to catch RLS policy violations
3. ✅ Created `verifySession` utility to ensure auth.uid() is available
4. ✅ Updated `createStoryOperation` and `uploadVideoAction` with proper session checks
5. ✅ Added detailed error messages for debugging authentication issues

### RLS Policy Requirement
The `stories` table has an RLS policy:
```sql
CREATE POLICY "Users can create own stories"
  ON public.stories FOR INSERT
  WITH CHECK (auth.uid() = user_id);
```

This means:
- `auth.uid()` must equal `user_id` for the insert to succeed
- The Supabase client must have an authenticated session
- The session's user ID must match the `user_id` being inserted

### Potential Issues

1. **Server Client Not Authenticated**
   - Server client might not have session from cookies
   - `auth.uid()` returns null if not authenticated
   - Insert fails silently or returns RLS error

2. **User ID Mismatch**
   - `userId` from `requireServerUserId()` might not match `auth.uid()`
   - Could happen if session is for different user

3. **Errors Being Swallowed**
   - Errors might be caught but not logged
   - Need to check server logs, not just browser console

## Logging Added

### 1. `createStoryOperation` (lib/supabase/shared/core/queryOperations.ts)
- Logs auth user ID
- Logs userId being inserted
- Verifies they match
- Logs full error details if insert fails
- Logs successful insert with story ID

### 2. `saveStoryAction` (app/actions/stories.ts)
- Logs user ID and story data before creation
- Logs success/failure
- Catches and logs errors

### 3. `createDraftAction` (app/actions/drafts.ts)
- Logs user ID and draft data
- Logs validation results
- Logs creation success/failure

### 4. `uploadVideoAction` (app/actions/videos.ts)
- Verifies auth user matches userId
- Logs insert data
- Logs detailed error if insert fails

## Debugging Steps

### 1. Check Server Logs
Look for logs starting with:
- `[createStoryOperation]` - Database insert operation
- `[saveStoryAction]` - Story save action
- `[createDraftAction]` - Draft creation
- `[uploadVideoAction]` - Video upload

### 2. Verify Authentication
Check if auth user exists:
```
[createStoryOperation] Auth user: <user-id> or null
[createStoryOperation] User ID match: true/false
```

### 3. Check RLS Error
If you see error code `42501` or message about RLS, it means:
- Auth user doesn't match userId
- Or auth user is null (not authenticated)

### 4. Common Error Codes
- `42501` - Insufficient privilege (RLS policy violation)
- `23505` - Unique violation (ID already exists)
- `23503` - Foreign key violation (invalid user_id reference)

## Expected Behavior

When working correctly:
1. Auth user retrieved: `authUser.id` exists
2. User ID match: `authUser.id === userId` is `true`
3. Insert succeeds: Returns story data with ID
4. Success logged: Story created successfully

## Fixes to Try

### If auth.uid() is null:
- Check if user is logged in
- Verify session cookies are being sent
- Check Supabase client configuration

### If user IDs don't match:
- Verify `requireServerUserId()` returns correct ID
- Check if session is for different user
- Ensure no user switching during request

### If RLS error persists:
- Verify RLS policies are correct
- Check if policies were applied (run migrations)
- Verify user has INSERT permission

## Fixes Applied

### 1. Session Verification (`lib/supabase/auth/utils/verifySession.ts`)
- New utility function that ensures a valid session exists before database operations
- Verifies `auth.uid()` will be available for RLS policies
- Provides detailed error messages if session is missing

### 2. Enhanced `createStoryOperation` (`lib/supabase/shared/core/queryOperations.ts`)
- Now uses `verifySession` to ensure authentication before inserts
- Added comprehensive error logging for RLS policy violations
- Checks for error code `42501` (permission denied) and logs detailed diagnostics
- Verifies user ID matches before attempting insert

### 3. Enhanced `uploadVideoAction` (`app/actions/videos.ts`)
- Added session verification before video record creation
- Enhanced error logging for RLS failures
- Verifies authentication matches provided user ID

## How to Debug

### Step 1: Check Server Logs
When you attempt to create a draft/story/video, look for these log messages:

**Success case:**
```
[createStoryOperation] Attempting to create story: {...}
[createStoryOperation] Auth user verified: <user-id>
[createStoryOperation] User ID match: true
[createStoryOperation] Successfully created story: {...}
```

**Failure case - No session:**
```
[verifySession] No session found. Possible causes:
[verifySession] 1. User is not logged in
[verifySession] 2. Session cookies are missing or invalid
[verifySession] 3. Session has expired and refresh failed
[verifySession] 4. Server client is not properly configured with cookies
```

**Failure case - RLS violation:**
```
[createStoryOperation] RLS POLICY VIOLATION DETECTED
[createStoryOperation] This means auth.uid() does not match user_id in the insert
[createStoryOperation] Current session: {...}
```

### Step 2: Verify Authentication
Check if the user is properly authenticated:
1. Ensure user is logged in
2. Check browser DevTools → Application → Cookies for Supabase session cookies
3. Verify cookies are being sent with requests (Network tab)

### Step 3: Check RLS Policies
If you see RLS violations, verify:
1. RLS is enabled on the `stories` table
2. The INSERT policy requires `auth.uid() = user_id`
3. The session's user ID matches the `user_id` being inserted

### Step 4: Common Issues and Solutions

**Issue: "No authenticated user found"**
- **Cause:** Session cookies are missing or invalid
- **Solution:** 
  - Ensure user is logged in
  - Check that middleware is running and refreshing sessions
  - Verify cookies are being set correctly

**Issue: "RLS POLICY VIOLATION" (error code 42501)**
- **Cause:** `auth.uid()` returns null or doesn't match `user_id`
- **Solution:**
  - Ensure `verifySession` is called before inserts (now automatic)
  - Check that session is properly loaded from cookies
  - Verify the user ID being inserted matches the authenticated user

**Issue: "User ID mismatch"**
- **Cause:** The `userId` parameter doesn't match the authenticated user
- **Solution:**
  - Ensure `requireServerUserId()` is used to get the user ID
  - Don't pass user IDs from client-side (always get from server)

## Next Steps

1. **Run the application and attempt to create a draft/story/video**
2. **Check server console/logs** for the debug messages above
3. **Look for specific error messages** indicating what's failing
4. **If issues persist**, check:
   - Server logs for detailed error information
   - Browser console for client-side errors
   - Network tab to verify cookies are being sent
   - Supabase dashboard to verify RLS policies are active
