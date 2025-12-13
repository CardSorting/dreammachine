# Supabase Client/Server Decoupling Improvements

This document describes the improvements made to further decouple client and server-side Supabase functions in the application.

## Overview

The Supabase integration has been refactored to improve separation between client and server code, making the codebase more maintainable, testable, and less prone to accidental coupling.

## Key Improvements

### 1. Client Interface Abstraction

**Created**: `lib/supabase/shared/types/client.ts`

- Introduced `TypedSupabaseClient` type that abstracts the Supabase client interface
- Created `SupabaseClientFactory` interface for dependency injection
- Added `ClientContext` type for operation contexts

**Benefits**:
- Shared operations work with any client type (browser, server, admin)
- Better type safety and consistency
- Easier to mock for testing

### 2. Dependency Injection in Queries

**Modified**: All query functions in `lib/supabase/client/queries/` and `lib/supabase/server/queries/`

- All query functions now accept an optional `client` parameter
- Functions create their own client if none is provided (backward compatible)
- Enables better testing and dependency injection

**Example**:
```typescript
// Before
export async function getStories(options: StoryQueryOptions = {}): Promise<StoryRow[]> {
  const supabase = await createClient();
  // ...
}

// After
export async function getStories(
  options: StoryQueryOptions = {},
  client?: TypedSupabaseClient
): Promise<StoryRow[]> {
  const supabase = client ?? await createClient();
  // ...
}
```

**Benefits**:
- Easier unit testing with mock clients
- Better control over client instances
- Maintains backward compatibility

### 3. Shared Operations Refactoring

**Modified**: `lib/supabase/shared/core/queryOperations.ts` and `profileOperations.ts`

- Updated to use `TypedSupabaseClient` from shared types instead of direct `SupabaseClient<Database>`
- Added runtime guards to prevent accidental client/server code mixing
- Improved documentation about decoupling requirements

**Benefits**:
- Clearer separation of concerns
- Shared code doesn't depend on client/server implementations
- Better maintainability

### 4. Runtime Guards

**Created**: `lib/supabase/shared/guards.ts`

- Added utility functions to check and assert client/server context
- Added `preventClientServerMixing()` function for shared modules
- Provides runtime safety checks (in addition to build-time checks)

**Benefits**:
- Additional safety layer beyond TypeScript and Next.js build-time checks
- Clearer error messages if mixing occurs
- Better developer experience

### 5. Import Path Corrections

**Fixed**: `lib/supabase/server/queries/profiles.ts`

- Changed absolute import `@/lib/supabase/server` to relative import `../../server`
- Ensures proper module resolution and avoids potential circular dependencies

**Benefits**:
- Better module resolution
- Avoids potential circular dependency issues
- More consistent import patterns

## Architecture Principles

### 1. Clear Boundaries

- **Client code** (`lib/supabase/client/`) - Only imports from:
  - `lib/supabase/client.ts` (browser client)
  - `lib/supabase/auth/client.ts` (client auth)
  - `lib/supabase/shared/` (shared utilities)
  - `lib/supabase/errors.ts`, `lib/supabase/types.ts` (common types)

- **Server code** (`lib/supabase/server/`) - Only imports from:
  - `lib/supabase/server.ts` (server client)
  - `lib/supabase/auth/server.ts` (server auth)
  - `lib/supabase/shared/` (shared utilities)
  - `lib/supabase/errors.ts`, `lib/supabase/types.ts` (common types)

- **Shared code** (`lib/supabase/shared/`) - Only imports from:
  - `lib/supabase/types.ts` (database types)
  - `lib/supabase/errors.ts` (error handling)
  - No client or server-specific imports

### 2. Dependency Injection Pattern

All query and service functions accept optional client parameters:

```typescript
// Client query
export async function getStories(
  options: StoryQueryOptions = {},
  client?: TypedSupabaseClient
): Promise<StoryRow[]>

// Server query
export async function getStories(
  options: StoryQueryOptions = {},
  client?: TypedSupabaseClient
): Promise<StoryRow[]>
```

This pattern:
- Maintains backward compatibility (client parameter is optional)
- Enables dependency injection for testing
- Allows reuse of client instances across multiple operations

### 3. Shared Operations Pattern

Shared operations are pure functions that accept a client instance:

```typescript
export async function getStoriesOperation(
  client: TypedSupabaseClient,
  userId: string,
  options: StoryQueryOptions = {}
): Promise<StoryRow[]>
```

This pattern:
- Eliminates code duplication between client and server
- Works with any client type (browser, server, admin)
- Maintains proper separation of concerns

## Migration Guide

### For Existing Code

No changes required! All improvements are backward compatible:

- Existing function calls work without modification
- Client creation is automatic if no client is provided
- All existing imports continue to work

### For New Code

1. **Use dependency injection when testing**:
   ```typescript
   const mockClient = createMockSupabaseClient();
   const stories = await getStories({}, mockClient);
   ```

2. **Reuse client instances when possible**:
   ```typescript
   const client = await createClient();
   const stories = await getStories({}, client);
   const story = await getStoryById(id, client);
   ```

3. **Use shared operations for new query logic**:
   ```typescript
   import { getStoriesOperation } from '@/lib/supabase/shared/core/queryOperations';
   const stories = await getStoriesOperation(client, userId, options);
   ```

## Testing Benefits

The decoupling improvements make testing easier:

1. **Mock clients**: Can inject mock Supabase clients for unit tests
2. **Isolated tests**: Client and server code can be tested independently
3. **Shared operation tests**: Can test shared logic with any client type

Example test:
```typescript
import { getStoriesOperation } from '@/lib/supabase/shared/core/queryOperations';

it('should get stories for user', async () => {
  const mockClient = createMockClient();
  const stories = await getStoriesOperation(mockClient, 'user-id', {});
  expect(stories).toHaveLength(5);
});
```

## Verification

To verify the decoupling:

1. **Check imports**: No client code should import from `lib/supabase/server/` and vice versa
2. **Shared code**: Should not import from `lib/supabase/client/` or `lib/supabase/server/`
3. **Type safety**: TypeScript should catch any cross-imports at compile time
4. **Build checks**: Next.js `'use client'` and `'server-only'` directives provide build-time enforcement

## Future Improvements

Potential further improvements:

1. **Client factory pattern**: Implement factory interfaces for more advanced dependency injection
2. **Operation context**: Use `ClientContext` type more extensively for operation parameters
3. **Query builders**: Create query builder classes that accept client instances
4. **Service layer abstraction**: Abstract service layer to work with any client type

## Summary

These improvements enhance the separation between client and server Supabase code while maintaining backward compatibility. The changes make the codebase:

- **More maintainable**: Clear boundaries between client and server code
- **More testable**: Dependency injection enables better unit testing
- **More flexible**: Shared operations work with any client type
- **More robust**: Runtime guards prevent accidental coupling

All changes are backward compatible, so existing code continues to work without modification.

