# Client/Server Decoupling for Auth Components

This document describes the comprehensive decoupling improvements made to separate client and server authentication code.

## Overview

The authentication system has been further decoupled to ensure clear boundaries between client and server code. This prevents build errors, improves maintainability, and follows Next.js best practices.

## Architecture Principles

### 1. Clear Boundaries

- **Client Code** (`lib/supabase/auth/`) - Only for client components
  - Client services (`services/authService.ts`)
  - React hooks (`hooks/useAuthState.ts`, `hooks/useAuthActions.ts`)
  - Client components (`components/auth/*`)
  - Marked with `'use client'` directive
  - Runtime guards prevent server-side usage

- **Server Code** (`lib/supabase/server/services/authService.ts`) - Only for server
  - Server services
  - Route handlers (`app/auth/callback/route.ts`)
  - Server actions (`app/actions/auth.ts`)
  - Marked with `'server-only'` import
  - Runtime guards prevent client-side usage

- **Shared Code** (`lib/supabase/auth/core/`, `lib/supabase/auth/utils/`) - Environment-agnostic
  - Core operations (`core/authOperations.ts`)
  - Utilities (`utils/validation.ts`, `utils/sessionUtils.ts`, `utils/routeProtection.ts`)
  - Types (`types.ts`)
  - No client/server-specific imports
  - Can be used in both environments

## Runtime Guards

### Client-Side Guards

All client-side auth code includes runtime guards to prevent accidental server-side usage:

```typescript
// lib/supabase/auth/services/authService.ts
// Guards are inside functions, not at module level, to avoid throwing during SSR module evaluation
function assertClientSide(functionName: string): void {
  if (typeof window === 'undefined' && process.env.NODE_ENV !== 'test') {
    throw new Error(
      `Client auth service function ${functionName} cannot be used on the server. Use @/lib/supabase/server/services/authService instead.`
    );
  }
}

export async function signIn(email: string, password: string) {
  assertClientSide('signIn'); // Guard inside function, not at module level
  // ... rest of function
}
```

**Important**: Guards are placed inside functions, not at module level, because:
- Next.js evaluates 'use client' modules during SSR for static generation
- Module-level guards would throw during this evaluation phase
- Function-level guards only execute when functions are actually called

```typescript
// lib/supabase/auth/hooks/useAuthState.ts
if (typeof window === 'undefined') {
  throw new Error(
    'useAuthState hook cannot be used on the server. This hook is client-only.'
  );
}
```

### Server-Side Guards

All server-side auth code includes runtime guards to prevent accidental client-side usage:

```typescript
// lib/supabase/server/services/authService.ts
import 'server-only';

if (typeof window !== 'undefined') {
  throw new Error(
    'Server auth service cannot be used on the client. Use @/lib/supabase/auth/services/authService instead.'
  );
}
```

## Export Boundaries

### Client-Safe Exports

The main auth module (`lib/supabase/auth/index.ts`) only exports client-safe code:

- Types (shared)
- Client services
- Client hooks
- Utilities (environment-agnostic)
- Core operations (shared)

**NOT exported:**
- Server services
- Server-only utilities
- Next.js server-only APIs

### Server Exports

Server auth code is exported separately:

- `@/lib/supabase/server/services/authService` - Server auth service
- `@/lib/supabase/auth/server` - Server auth utilities (if any)

## Usage Guidelines

### Client Components

```typescript
'use client';

import { useAuth } from '@/hooks/useAuth';
// or
import { useAuthState, useAuthActions } from '@/lib/supabase/auth/hooks';
import * as authService from '@/lib/supabase/auth/services/authService';
```

### Server Components

```typescript
import * as authServerService from '@/lib/supabase/server/services/authService';
```

### Route Handlers

```typescript
import { exchangeCodeForSession } from '@/lib/supabase/server/services/authService';
```

### Server Actions

```typescript
'use server';

import * as authServerService from '@/lib/supabase/server/services/authService';
```

### Shared Utilities

```typescript
// Can be used in both client and server
import { validateSignInForm } from '@/lib/supabase/auth/utils/validation';
import { isPublicRoute } from '@/lib/supabase/auth/utils/routeProtection';
import { signUpOperation } from '@/lib/supabase/auth/core/authOperations';
```

## Environment-Agnostic Utilities

The following utilities are designed to work in both client and server environments:

- `utils/validation.ts` - Form validation (no environment dependencies)
- `utils/sessionUtils.ts` - Session utilities (pure functions)
- `utils/routeProtection.ts` - Route protection logic (no environment dependencies)
- `core/authOperations.ts` - Core auth operations (pure functions with Supabase client)

## Improvements Made

### 1. Runtime Guards Added

- ✅ Client services now throw errors if used on server
- ✅ Server services now throw errors if used on client
- ✅ Client hooks now throw errors if used on server
- ✅ Guards use clear error messages pointing to correct alternatives

### 2. Explicit Directives

- ✅ All client components have `'use client'` directive
- ✅ Server services import `'server-only'` package
- ✅ Clear documentation of client vs server code

### 3. Export Boundaries

- ✅ Main auth module only exports client-safe code
- ✅ Server code exported separately
- ✅ Clear documentation of what's exported where

### 4. Type Safety

- ✅ Shared types in `types.ts`
- ✅ No client/server-specific types mixed
- ✅ TypeScript enforces boundaries through imports

### 5. Documentation

- ✅ Clear comments in code explaining boundaries
- ✅ This documentation file
- ✅ README files updated with usage guidelines

## Testing the Decoupling

To verify the decoupling works correctly:

1. **Build Test**: Run `npm run build` - should not bundle server code in client
2. **Runtime Test**: Try importing client service in server component - should throw error
3. **Type Test**: TypeScript should catch incorrect imports at compile time

## Common Patterns

### Pattern 1: Client Component with Auth

```typescript
'use client';

import { useAuth } from '@/hooks/useAuth';

export function MyComponent() {
  const { user, signIn } = useAuth();
  // ...
}
```

### Pattern 2: Server Component with Auth Check

```typescript
import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';

export async function MyServerComponent() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    redirect('/auth');
  }
  
  return <div>Protected content</div>;
}
```

### Pattern 3: Route Handler with Auth

```typescript
import { exchangeCodeForSession } from '@/lib/supabase/server/services/authService';

export async function GET(request: Request) {
  const { error } = await exchangeCodeForSession(code);
  // ...
}
```

### Pattern 4: Server Action with Auth

```typescript
'use server';

import * as authServerService from '@/lib/supabase/server/services/authService';

export async function signInAction(email: string, password: string) {
  return authServerService.signIn(email, password);
}
```

## Migration Guide

If you have existing code that needs to be updated:

1. **Client Components**: Ensure they use client services and hooks
2. **Server Components**: Use server services or direct Supabase client
3. **Route Handlers**: Use server services
4. **Server Actions**: Use server services
5. **Shared Utilities**: Can continue using as-is (environment-agnostic)

## Benefits

1. **Build Safety**: Prevents server code from being bundled in client
2. **Runtime Safety**: Guards catch incorrect usage at runtime
3. **Type Safety**: TypeScript helps catch issues at compile time
4. **Maintainability**: Clear boundaries make code easier to understand
5. **Performance**: Smaller client bundles (no server code)
6. **Developer Experience**: Clear error messages guide correct usage

## Future Improvements

Potential future enhancements:

1. Add ESLint rules to enforce boundaries
2. Add build-time checks for import violations
3. Create helper functions for common patterns
4. Add more comprehensive documentation examples

