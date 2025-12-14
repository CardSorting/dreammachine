# Session Loading Investigation

## Issue
Drafts are not being stored in Supabase. Investigation focuses on two critical issues:

1. **Session not loaded in server client** - Server actions may not have access to session cookies
2. **RLS policy violation** - `auth.uid()` returns null or doesn't match `user_id`

## Root Cause Analysis

### Issue 1: Session Not Loaded in Server Client

#### How Server Actions Access Cookies

In Next.js, server actions use `cookies()` from `next/headers` to access cookies. The flow is:

1. **Client makes request** → Cookies sent in request headers
2. **Middleware runs** → Refreshes session and sets cookies in response
3. **Server action executes** → Uses `cookies()` to read cookies from request

#### Potential Problems

1. **Cookies not sent with server action request**
   - Server actions use POST requests
   - Cookies should be sent automatically, but may not be if:
     - SameSite policy blocks them
     - Domain mismatch
     - Secure flag mismatch (HTTP vs HTTPS)

2. **Cookies not available in server action context**
   - `cookies()` may return empty if:
     - Request didn't include cookies
     - Cookies were cleared
     - Server action called from different domain

3. **Session cookies not set by middleware**
   - Middleware may not be running
   - Middleware may not be setting cookies correctly
   - Cookie handler may not be working

#### Diagnostic Tools Added

1. **Cookie availability check** in `createClient()`
   - Logs warning if no session cookies found
   - Logs session cookie names if found

2. **Session diagnostics** in `lib/supabase/server/diagnostics.ts`
   - Comprehensive session checking
   - Cookie availability verification
   - Session loading verification
   - `auth.uid()` availability check

3. **Enhanced logging** in `createStory` query
   - Pre-operation session check
   - Cookie diagnosis on failure
   - Detailed error messages

### Issue 2: RLS Policy Violation

#### How RLS Works

The `stories` table has this RLS policy:
```sql
CREATE POLICY "Users can create own stories"
  ON public.stories FOR INSERT
  WITH CHECK (auth.uid() = user_id);
```

This means:
- `auth.uid()` must return a valid user ID
- `auth.uid()` must equal the `user_id` being inserted
- If `auth.uid()` returns NULL, the insert is rejected

#### Why RLS Violations Occur

1. **`auth.uid()` returns NULL**
   - No session loaded in Supabase client
   - Session expired and not refreshed
   - Cookies not available to client

2. **`auth.uid()` doesn't match `user_id`**
   - Session is for different user
   - User ID mismatch in code
   - Session hijacking (unlikely)

3. **Session exists but not authenticated**
   - Session object exists but invalid
   - Session expired
   - Token invalid

#### Verification Added

1. **Pre-insert session verification** in `createStoryOperation`
   - Double-checks session before insert
   - Verifies user ID matches
   - Logs detailed session info

2. **Session service verification** in `createStory` query
   - Verifies session is loaded
   - Verifies user is available
   - Verifies user ID matches
   - Verifies session is not expired

## Diagnostic Steps

### Step 1: Check Cookie Availability

When creating a draft, check server logs for:

```
[Supabase Server Client] Found session cookies: { count: X, names: [...] }
```

If you see:
```
[Supabase Server Client] ⚠️ No session cookies found in server action!
```

**Problem**: Cookies are not being sent to server action.

**Solutions**:
1. Check if middleware is running (should see middleware logs)
2. Check browser DevTools → Network → Request Headers → Cookie
3. Verify cookies are being set (check Response Headers → Set-Cookie)
4. Check SameSite/Secure cookie settings

### Step 2: Check Session Loading

Look for these logs in order:

```
[createStory query] Client created
[createStory query] User ID obtained: <user-id>
[createStory query] Pre-operation session check: { hasSession: true, ... }
```

If `hasSession: false`:

**Problem**: Session is not being loaded from cookies.

**Solutions**:
1. Verify cookies are available (Step 1)
2. Check if cookie handler is working
3. Verify `createServerClient` is using cookie handler
4. Check if session cookies have valid values

### Step 3: Check RLS Availability

Look for:

```
[createStory query] ✅ Session verified - auth.uid() should be available for RLS
```

If you see errors instead:

**Problem**: `auth.uid()` will return NULL, causing RLS violation.

**Solutions**:
1. Ensure session is loaded (Step 2)
2. Verify session is not expired
3. Check if `getUser()` returns valid user
4. Verify session cookies are valid

### Step 4: Run Full Diagnostics

Add this to your draft creation action temporarily:

```ts
import { diagnoseServerSession } from '@/lib/supabase/server/diagnostics';

// In createDraftAction, before creating story:
const diagnostics = await diagnoseServerSession();
console.log('[createDraftAction] Session diagnostics:', diagnostics);
```

This will show:
- Cookie availability
- Session cookie presence
- Session loading status
- User loading status
- `auth.uid()` availability
- All errors encountered

## Common Issues and Fixes

### Issue: "No session cookies found in server action"

**Cause**: Cookies not being sent with server action request.

**Fix**:
1. Check middleware is running and setting cookies
2. Verify cookies are in request headers
3. Check SameSite cookie policy (should be 'lax' or 'none')
4. Verify domain matches

### Issue: "Session exists but no user"

**Cause**: Session is invalid or expired.

**Fix**:
1. Check session expiration time
2. Verify session refresh is working
3. Check if session cookies are valid
4. Try logging out and back in

### Issue: "User ID mismatch"

**Cause**: Session is for different user than expected.

**Fix**:
1. Verify `requireServerUserId()` returns correct user
2. Check if multiple users are logged in
3. Clear cookies and re-login

### Issue: "RLS POLICY VIOLATION DETECTED"

**Cause**: `auth.uid()` is NULL or doesn't match `user_id`.

**Fix**:
1. Ensure session is loaded (all previous steps)
2. Verify session is not expired
3. Check if `getUser()` returns valid user
4. Verify user ID in insert matches session user ID

## Testing Checklist

- [ ] Middleware is running (check logs)
- [ ] Cookies are being set (check Response Headers)
- [ ] Cookies are being sent (check Request Headers)
- [ ] Server action can read cookies (check logs)
- [ ] Session is loaded in server client (check logs)
- [ ] User is loaded from session (check logs)
- [ ] User ID matches expected (check logs)
- [ ] Session is not expired (check logs)
- [ ] `auth.uid()` is available (no RLS errors)

## Next Steps

1. **Run diagnostics** when creating a draft
2. **Check server logs** for the diagnostic output
3. **Identify which step fails** (cookie availability, session loading, etc.)
4. **Apply appropriate fix** based on the failure point
5. **Verify fix** by creating another draft

## Files Modified

- `lib/supabase/server.ts` - Added cookie availability logging
- `lib/supabase/server/queries/stories.ts` - Enhanced session verification
- `lib/supabase/server/diagnostics.ts` - New diagnostic utilities
