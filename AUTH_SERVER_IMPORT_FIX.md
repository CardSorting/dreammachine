# Fix: React UI Components Importing Server-Side Implementation

## Issue

During the build process, Next.js was throwing an error:
```
Error: Client auth service cannot be used on the server. Use @/lib/supabase/server/services/authService instead.
    at module evaluation (.next/server/chunks/ssr/contexts_AuthContext_tsx_600797e9._.js:1:170)
```

## Root Cause

The runtime guard in `lib/supabase/auth/services/authService.ts` was placed at the **module level**, which caused it to execute during SSR module evaluation. Even though the module is marked with `'use client'`, Next.js still evaluates it on the server during the build process for static generation.

## Solution

Moved the runtime guards **inside each function** instead of at module level. This ensures:

1. Guards only execute when functions are actually called
2. Guards don't throw during SSR module evaluation (which is expected for 'use client' modules)
3. Guards still prevent incorrect server-side usage at runtime

## Changes Made

### Before (Module-Level Guard)
```typescript
// This throws during SSR module evaluation
if (typeof window === 'undefined' && process.env.NODE_ENV !== 'test') {
  throw new Error('Client auth service cannot be used on the server...');
}

export async function signIn(email: string, password: string) {
  // ...
}
```

### After (Function-Level Guard)
```typescript
function assertClientSide(functionName: string): void {
  if (typeof window === 'undefined' && process.env.NODE_ENV !== 'test') {
    throw new Error(
      `Client auth service function ${functionName} cannot be used on the server...`
    );
  }
}

export async function signIn(email: string, password: string) {
  assertClientSide('signIn'); // Guard inside function
  // ...
}
```

## Functions Updated

All exported functions in `lib/supabase/auth/services/authService.ts` now have function-level guards:

- ✅ `signUp`
- ✅ `signIn`
- ✅ `signOut`
- ✅ `signInWithOAuth`
- ✅ `resetPassword`
- ✅ `getCurrentUser`
- ✅ `getCurrentSession`
- ✅ `updatePassword`

## Verification

Build now succeeds:
```bash
✓ Compiled successfully
✓ Generating static pages
✓ Build completed successfully
```

## Key Takeaway

When adding runtime guards to client-only code in Next.js:

1. **Don't** place guards at module level for `'use client'` modules
2. **Do** place guards inside functions that are actually called
3. This prevents guards from executing during SSR module evaluation
4. Guards still provide runtime protection when functions are called

## Related Files

- `lib/supabase/auth/services/authService.ts` - Fixed with function-level guards
- `lib/supabase/auth/DECOUPLING_CLIENT_SERVER.md` - Updated documentation
- `AUTH_DECOUPLING_SUMMARY.md` - Updated summary

