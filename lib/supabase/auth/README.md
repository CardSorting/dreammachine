# Supabase Authentication Module

This module provides a comprehensive, well-structured authentication system for the application using Supabase. It follows industry best practices with clear separation of concerns, DRY principles, and world-class architecture.

## Architecture

The authentication module is organized into several layers:

### 📁 Structure

```
lib/supabase/auth/
├── services/          # Business logic layer
│   ├── authService.ts           # Client-side auth operations
│   ├── authServerService.ts     # Server-side auth operations
│   └── profileService.ts        # Profile management
├── hooks/             # React hooks for auth state and actions
│   ├── useAuthState.ts          # Auth state management hook
│   └── useAuthActions.ts        # Auth actions hook
├── utils/              # Utility functions
│   ├── routeProtection.ts       # Route protection utilities
│   ├── validation.ts            # Input validation
│   └── sessionUtils.ts          # Session management utilities
├── client.ts          # Browser client utilities
├── server.ts          # Server client utilities
├── cookies.ts         # Cookie handling
├── types.ts           # Type definitions
└── index.ts           # Centralized exports
```

## Services Layer

### Client-Side Service (`authService.ts`)

Provides all client-side authentication operations:

```typescript
import { signIn, signUp, signOut, signInWithOAuth, resetPassword } from '@/lib/supabase/auth/services/authService';

// Sign in
const { data, error } = await signIn('user@example.com', 'password123');

// Sign up
const { data, error } = await signUp('user@example.com', 'password123', 'John Doe');

// Sign out
const { error } = await signOut();

// OAuth
const { data, error } = await signInWithOAuth('google');
if (data?.url) {
  window.location.href = data.url;
}

// Reset password
const { error } = await resetPassword('user@example.com');
```

### Server-Side Service (`authServerService.ts`)

Provides server-side authentication operations for Server Actions and Route Handlers:

```typescript
import * as authServerService from '@/lib/supabase/auth/services/authServerService';

// In Server Action
export async function myServerAction() {
  const { data, error } = await authServerService.signIn(email, password);
  // ...
}
```

### Profile Service (`profileService.ts`)

Manages user profiles for both client and server contexts:

```typescript
import { getCurrentProfile, updateProfile } from '@/lib/supabase/auth/services/profileService';

// Client-side
const profile = await getCurrentProfile();

// Server-side
import { getCurrentProfileServer, updateProfileServer } from '@/lib/supabase/auth/services/profileService';
const profile = await getCurrentProfileServer();
```

## Hooks Layer

### `useAuthState`

Manages authentication state (user, profile, session, loading, error):

```typescript
import { useAuthState, useUser, useProfile, useSession, useIsAuthenticated } from '@/lib/supabase/auth/hooks';

function MyComponent() {
  const { user, profile, session, loading, error } = useAuthState();
  
  // Or use specific hooks
  const user = useUser();
  const profile = useProfile();
  const session = useSession();
  const isAuthenticated = useIsAuthenticated();
}
```

### `useAuthActions`

Provides authentication actions with loading state:

```typescript
import { useAuthActions } from '@/lib/supabase/auth/hooks';

function LoginForm() {
  const { signIn, signUp, signOut, isLoading } = useAuthActions({
    onSignInSuccess: () => router.push('/dashboard'),
    onError: (error) => toast.error(error.message),
  });
  
  const handleSubmit = async (e) => {
    await signIn(email, password);
  };
}
```

## Utilities Layer

### Route Protection

```typescript
import { isPublicRoute, requiresAuth, getAuthenticatedRedirect } from '@/lib/supabase/auth/utils';

if (isPublicRoute(pathname)) {
  // Allow access
}

if (requiresAuth(pathname)) {
  // Require authentication
}

const redirectUrl = getAuthenticatedRedirect('/dashboard', returnTo);
```

### Validation

```typescript
import { validateSignUpForm, validateSignInForm, isValidEmail, validatePassword } from '@/lib/supabase/auth/utils';

const { isValid, errors } = validateSignUpForm(email, password, fullName);
if (!isValid) {
  console.error(errors);
}
```

### Session Management

```typescript
import { isSessionValid, shouldRefreshSession, getSessionMetadata } from '@/lib/supabase/auth/utils';

if (isSessionValid(session)) {
  // Session is valid
}

if (shouldRefreshSession(session)) {
  // Refresh session proactively
}

const metadata = getSessionMetadata(session);
```

## Context Provider

The `AuthContext` combines state and actions for a complete auth experience:

```typescript
import { AuthProvider, useAuth } from '@/contexts/AuthContext';

// In your app
<AuthProvider>
  <App />
</AuthProvider>

// In components
function MyComponent() {
  const { user, profile, signIn, signOut, loading } = useAuth();
  
  if (loading) return <Loading />;
  if (!user) return <LoginPrompt />;
  
  return <div>Welcome, {profile?.full_name || user.email}</div>;
}
```

## Server Actions

Server Actions use the server-side service:

```typescript
// app/actions/auth.ts
import * as authServerService from '@/lib/supabase/auth/services/authServerService';

export async function signIn(email: string, password: string) {
  return authServerService.signIn(email, password);
}
```

## Best Practices

1. **Use Services for Business Logic**: Always use services instead of directly calling Supabase client methods
2. **Use Hooks for State**: Use `useAuthState` and `useAuthActions` hooks in React components
3. **Validate Input**: Use validation utilities before submitting forms
4. **Handle Errors**: Always check for errors in service responses
5. **Type Safety**: Use TypeScript types exported from the module
6. **Server vs Client**: Use server services in Server Actions/Route Handlers, client services in components

## Error Handling

All services return consistent error structures:

```typescript
{
  data: T | null,
  error: AuthError | null
}
```

Always check for errors:

```typescript
const { data, error } = await signIn(email, password);
if (error) {
  // Handle error
  console.error(error.message);
  return;
}
// Use data
```

## Migration Guide

If you're migrating from the old structure:

1. **Replace direct Supabase calls** with service functions
2. **Use hooks** instead of manual state management
3. **Use utilities** for route protection and validation
4. **Update imports** to use the new centralized exports

## Type Definitions

All types are exported from `types.ts`:

```typescript
import type { 
  UserResult, 
  SessionResult, 
  AuthResult, 
  OAuthProvider,
  Profile 
} from '@/lib/supabase/auth/types';
```

