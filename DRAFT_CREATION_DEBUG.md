# Draft Creation Debugging Guide

## Issue
Drafts are being created but not stored in Supabase database. Tables exist but no data is being inserted.

## Enhanced Debugging Added

### 1. Comprehensive Logging in `createDraftAction`
**File:** `app/actions/drafts.ts`

- Logs start of draft creation
- Logs user ID obtained
- Logs validation results
- Logs story service call
- Logs success/failure with detailed error information

### 2. Enhanced Logging in `storyService.createStory`
**File:** `lib/supabase/server/services/storyService.ts`

- Logs story creation start
- Logs converted insert data
- Logs successful creation with story ID
- Logs detailed error information on failure

### 3. Pre-Insert Session Verification in `createStory` Query
**File:** `lib/supabase/server/queries/stories.ts`

- Verifies session exists before calling operation
- Verifies user ID matches expected ID
- Logs detailed session information
- Throws clear error if session is missing

### 4. Enhanced Pre-Insert Checks in `createStoryOperation`
**File:** `lib/supabase/shared/core/queryOperations.ts`

- Double-checks session before insert
- Verifies user ID matches
- Logs detailed session information
- Throws error if session is missing or mismatched
- Enhanced RLS error detection and logging

## Debugging Steps

### Step 1: Check Server Logs
When creating a draft, look for these log messages in order:

1. `[createDraftAction] Starting draft creation with data:`
2. `[createDraftAction] User ID obtained:`
3. `[createDraftAction] Validation passed, creating story...`
4. `[storyService.createStory] Starting story creation:`
5. `[createStory query] Starting story creation`
6. `[createStory query] Client created`
7. `[createStory query] User ID obtained:`
8. `[createStory query] Pre-operation session check:`
9. `[createStoryOperation] Attempting to create story:`
10. `[createStoryOperation] Auth user verified:`
11. `[createStoryOperation] Pre-insert session check:`
12. `[createStoryOperation] Successfully created story:`

### Step 2: Identify Where It Fails

**If it fails at step 2 (User ID obtained):**
- `requireServerUserId()` is failing
- Check if user is logged in
- Check if session cookies are being sent

**If it fails at step 8 (Pre-operation session check):**
- Server client doesn't have session
- Session cookies not being read correctly
- Session expired and not refreshed

**If it fails at step 10 (Auth user verified):**
- `verifySession()` is failing
- Session exists but user is null
- User ID mismatch

**If it fails at step 11 (Pre-insert session check):**
- Session lost between verification and insert
- This shouldn't happen but indicates a race condition

**If it fails at step 12 (Database insert):**
- RLS policy violation
- Check error code: `42501` = permission denied
- Check if `auth.uid()` matches `user_id`

### Step 3: Check Error Messages

Look for these specific error patterns:

1. **"Session verification failed: No active session found"**
   - Session is not loaded in server client
   - Check cookie handling in middleware

2. **"User ID mismatch"**
   - Session user doesn't match expected user
   - Possible session hijacking or cookie issue

3. **"RLS POLICY VIOLATION DETECTED"**
   - `auth.uid()` is null or doesn't match `user_id`
   - Session not properly authenticated

4. **"No data returned from insert"**
   - Insert succeeded but no data returned
   - Check if `.select()` is working

## Common Issues and Solutions

### Issue 1: Session Not Loaded in Server Client
**Symptoms:**
- Logs show `hasSession: false` in pre-operation check
- Error: "Session verification failed: No active session found"

**Solution:**
1. Check if middleware is running and refreshing sessions
2. Check if cookies are being sent with requests
3. Verify `createServerClient` is using cookie handler correctly
4. Check if session cookies are being set correctly

### Issue 2: RLS Policy Violation
**Symptoms:**
- Error code `42501` (permission denied)
- Logs show "RLS POLICY VIOLATION DETECTED"

**Solution:**
1. Verify `auth.uid()` is not null (session must be loaded)
2. Verify `auth.uid()` matches `user_id` in insert
3. Check RLS policy configuration in Supabase
4. Ensure session is verified before insert

### Issue 3: User ID Mismatch
**Symptoms:**
- Error: "User ID mismatch"
- Logs show different user IDs

**Solution:**
1. Check if multiple users are logged in
2. Check if session cookies are for wrong user
3. Verify `requireServerUserId()` returns correct user ID

## Testing

1. **Create a draft** and watch server logs
2. **Check each log step** to identify where it fails
3. **Look for error messages** and match to issues above
4. **Verify session** is loaded at each step
5. **Check database** to see if insert actually happened

## Next Steps

After identifying where the failure occurs:

1. If session is missing → Fix cookie/session handling
2. If RLS violation → Fix session verification
3. If user mismatch → Fix user ID handling
4. If insert fails → Check database constraints and RLS policies

## Expected Log Output (Success)

```
[createDraftAction] Starting draft creation with data: { title: '...', ... }
[createDraftAction] User ID obtained: <user-id>
[createDraftAction] Validation passed, creating story...
[storyService.createStory] Starting story creation: { ... }
[storyService.createStory] Converted to insert format: { ... }
[createStory query] Starting story creation
[createStory query] Client created
[createStory query] User ID obtained: <user-id>
[createStory query] Pre-operation session check: { hasSession: true, ... }
[createStoryOperation] Attempting to create story: { ... }
[createStoryOperation] Auth user verified: <user-id>
[createStoryOperation] Pre-insert session check: { hasSession: true, ... }
[createStoryOperation] Successfully created story: { id: '...', ... }
[storyService.createStory] ✅ Story created successfully: { id: '...', ... }
[createDraftAction] ✅ Draft created successfully with ID: <draft-id>
```
