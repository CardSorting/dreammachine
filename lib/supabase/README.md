# Supabase Integration

This directory contains the Supabase client setup, utilities, and query builders for the MeowAcc application.

## Architecture Overview

The Supabase integration follows industry best practices with:

- **Environment Validation**: Zod-based validation of all environment variables
- **Singleton Clients**: Efficient client instance management
- **Type Safety**: Auto-generated TypeScript types from database schema
- **Error Handling**: Centralized error handling with custom error classes
- **Security**: Rate limiting, input validation, and sanitization utilities
- **Code Organization**: Separation of concerns with dedicated modules
- **Shared Utilities**: Common type conversion and utilities shared between client and server
- **Runtime Guards**: Automatic detection and prevention of client/server code mixing
- **Strict Separation**: Clear boundaries between client and server code
- **Dependency Injection**: Optional client parameters for better testability and flexibility

> 📖 **See [DECOUPLING_IMPROVEMENTS.md](./DECOUPLING_IMPROVEMENTS.md) for details on recent decoupling improvements.**

## File Structure

```
lib/supabase/
├── config.ts          # Centralized configuration
├── env.ts             # Environment variable validation
├── client.ts          # Browser client (singleton)
├── server.ts          # Server client (singleton)
├── admin.ts           # Admin client (service role)
├── middleware.ts      # Middleware session handling
├── errors.ts          # Error handling utilities
├── result.ts          # Result type pattern
├── security.ts        # Security utilities
├── types.ts           # Auto-generated types
├── shared/            # Shared utilities (client & server)
│   ├── index.ts       # Shared exports
│   ├── converters.ts  # Type conversion utilities
│   └── types.ts       # Shared type definitions
├── client/            # Client-side utilities
│   ├── index.ts       # Client exports
│   ├── queries/       # Client query builders (read-only)
│   └── services/      # Client services (read-only)
└── server/            # Server-side utilities
    ├── index.ts       # Server exports
    ├── queries/       # Server query builders
    └── services/      # Server services
```

## Client Usage

### Browser Client

Use the browser client in client-side React components:

```ts
'use client';

import { createClient } from '@/lib/supabase/client';

export function MyComponent() {
  const supabase = createClient();
  
  // Use supabase client
  const { data } = await supabase.from('stories').select();
}
```

### Server Client

Use the server client in Server Actions and Server Components:

```ts
import { createClient } from '@/lib/supabase/server';

export async function MyServerAction() {
  const supabase = await createClient();
  
  // Use supabase client
  const { data: { user } } = await supabase.auth.getUser();
}
```

### Admin Client

Use the admin client for server-side operations that bypass RLS:

```ts
import { createAdminClient } from '@/lib/supabase/admin';

export async function AdminOperation() {
  const admin = createAdminClient();
  
  // Admin operations bypass RLS
  const { data } = await admin.from('stories').select('*');
}
```

⚠️ **Warning**: Never use the admin client in client-side code. It uses the service role key and bypasses all security policies.

## Query Builders

Use the query builders for type-safe database operations. Choose client or server based on where your code runs:

### Client-Side Queries

Use in React components marked with `'use client'`:

```ts
'use client';

import { getStories, getStoryById } from '@/lib/supabase/client/queries/stories';

// Get all stories
const stories = await getStories({ limit: 10 });

// Get a single story
const story = await getStoryById(storyId);
```

### Server-Side Queries

Use in Server Components, Server Actions, and Route Handlers:

```ts
import { getStories, getStoryById, createStory } from '@/lib/supabase/server/queries/stories';

// Get all stories
const stories = await getStories({ limit: 10 });

// Get a single story
const story = await getStoryById(storyId);

// Create a story
const newStory = await createStory({
  title: 'My Story',
  style_id: 'anime',
});
```

### Services

For higher-level operations, use services instead of queries:

**Client-side (Read-only):**
```ts
'use client';

// Client services are read-only - use for fetching data
import { getUserStories, getStoryById } from '@/lib/supabase/client/services/storyService';

// All mutations must use server actions
import { saveStoryAction, deleteStoryAction } from '@/app/actions/stories';
```

**Server-side:**
```ts
import { getUserStories, getStoryById, createStory, updateStory, deleteStory } from '@/lib/supabase/server/services/storyService';
```

**Important**: All mutation operations (create, update, delete) must use server actions from `@/app/actions` instead of client services. This ensures proper security, validation, and server-side processing. Client services are read-only and should only be used for fetching data.

## Shared Utilities

The `shared/` directory contains utilities that can be used by both client and server code. This eliminates code duplication and ensures consistency.

### Type Converters

Shared converters transform database row types to application types:

```ts
import { convertStoryRowToStory, convertStoryPageToInsert } from '@/lib/supabase/shared/converters';

// Convert database row to application type
const story = convertStoryRowToStory(storyRow, pages);

// Convert application type to database insert format
const pageInsert = convertStoryPageToInsert(page, pageNumber);
```

### Shared Types

Shared type definitions ensure consistency across client and server:

```ts
import type { StoryRow, StoryQueryOptions, StoryWithPagesResult } from '@/lib/supabase/shared/types';
```

## Runtime Guards

Server-side functions include runtime guards that prevent accidental usage in client-side code. If you try to use a server function in client code, you'll get a clear error:

```ts
// ❌ This will throw an error in client components
'use client';
import { createClient } from '@/lib/supabase/server';
// Error: Server Supabase client cannot be used in client-side code.
```

All server functions (`createClient`, `getServerUser`, `requireServerUser`, etc.) automatically check if they're being called from client-side code and throw descriptive errors.

## Error Handling

All operations use centralized error handling:

```ts
import { 
  DatabaseError, 
  AuthenticationError, 
  StorageError,
  handleDatabaseError 
} from '@/lib/supabase/errors';

try {
  const { data, error } = await supabase.from('stories').select();
  if (error) {
    throw handleDatabaseError(error);
  }
} catch (error) {
  if (error instanceof DatabaseError) {
    console.error('Database error:', error.message);
  }
}
```

## Storage Operations

Storage operations are now in `services/storage/storyStorage.ts`:

```ts
import { 
  uploadAudio, 
  uploadImage, 
  deleteAudio 
} from '@/services/storage/storyStorage';

// Upload audio
const audioUrl = await uploadAudio(file, storyId, userId);

// Upload image
const imageUrl = await uploadImage(base64Data, storyId, pageId, userId);

// Delete audio
await deleteAudio(storyId, userId);
```

## Security Utilities

Use security utilities for validation and rate limiting:

```ts
import { 
  validateUUID, 
  validateEmail, 
  validateText,
  checkRateLimit,
  rateLimits 
} from '@/lib/supabase/security';

// Validate input
const storyId = validateUUID(params.id, 'storyId');
const email = validateEmail(formData.email);

// Rate limiting
const allowed = checkRateLimit(userId, rateLimits.storyWrite);
if (!allowed) {
  throw new Error('Rate limit exceeded');
}
```

## Result Type Pattern

Use the Result type for better error handling:

```ts
import { ok, err, Result, fromPromise } from '@/lib/supabase/result';

async function getStory(id: string): Promise<Result<Story, Error>> {
  try {
    const story = await fetchStory(id);
    return ok(story);
  } catch (error) {
    return err(error as Error);
  }
}

// Usage
const result = await getStory(storyId);
if (result.success) {
  console.log(result.value);
} else {
  console.error(result.error);
}
```

## Environment Variables

Required environment variables (validated at startup):

- `NEXT_PUBLIC_SUPABASE_URL` - Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` - Public API key
- `SUPABASE_SERVICE_ROLE_KEY` - Service role key (server-side only)
- `NEXT_PUBLIC_SITE_URL` - Site URL for OAuth redirects (optional)

See `.env.example` for a template.

## Type Generation

Generate TypeScript types from your database schema:

```bash
npm run generate:types
```

This requires the Supabase CLI to be installed and your project to be linked.

## Migration Guide

### From Old Storage API

**Before:**
```ts
import { uploadAudio } from '@/lib/supabase/storage'; // Deprecated
```

**After:**
```ts
import { uploadAudio } from '@/services/storage/storyStorage';
```

### From Direct Client Usage

**Before:**
```ts
const supabase = createClient();
const { data } = await supabase.from('stories').select();
```

**After (using query builders):**
```ts
// Client-side
'use client';
import { getStories } from '@/lib/supabase/client/queries/stories';
const stories = await getStories();

// Server-side
import { getStories } from '@/lib/supabase/server/queries/stories';
const stories = await getStories();
```

### From Old Service Imports

**Before:**
```ts
import { getUserStories, saveStory, deleteStory } from '@/services/storyService';
import { getCurrentProfile } from '@/lib/supabase/auth/services/profileService';
```

**After:**
```ts
// Client-side (reads only)
'use client';
import { getUserStories } from '@/lib/supabase/client/services/storyService';
import { getCurrentProfile } from '@/lib/supabase/client/services/profileService';

// Mutations must use server actions
import { saveStoryAction, deleteStoryAction } from '@/app/actions/stories';

// Server-side
import { getUserStories } from '@/lib/supabase/server/services/storyService';
import { getCurrentProfileServer } from '@/lib/supabase/server/services/profileService';
```

### Migrating from Client Mutations to Server Actions

**Before (Client Service Mutation):**
```ts
'use client';
import { saveStory, deleteStory } from '@/lib/supabase/client/services/storyService';

// ❌ Don't do this anymore
await saveStory(story, userId);
await deleteStory(storyId);
```

**After (Server Actions):**
```ts
'use client';
import { saveStoryAction, deleteStoryAction } from '@/app/actions/stories';

// ✅ Use server actions for mutations
const { id, error } = await saveStoryAction(story);
if (error) {
  // Handle error
}

const { error } = await deleteStoryAction(storyId);
if (error) {
  // Handle error
}
```

## Server Actions for Mutations

**All mutation operations must use server actions** instead of client services or direct Supabase calls. This ensures:

- **Security**: Server-side validation and authentication
- **Consistency**: Centralized business logic
- **Error Handling**: Proper error propagation
- **Performance**: Server-side optimizations

### Using Server Actions

```ts
'use client';

import { saveStoryAction, deleteStoryAction, getUserStoriesAction } from '@/app/actions/stories';

// Save a story
const { id, error } = await saveStoryAction(story);
if (error) {
  console.error('Failed to save:', error);
}

// Delete a story
const { error } = await deleteStoryAction(storyId);
if (error) {
  console.error('Failed to delete:', error);
}

// Get stories (can also use client service for reads)
const { stories, error } = await getUserStoriesAction();
```

### Server Actions Architecture

Server actions use the service layer internally:

```
Client Component
  ↓
Server Action (@/app/actions)
  ↓
Server Service (@/lib/supabase/server/services)
  ↓
Server Query (@/lib/supabase/server/queries)
  ↓
Supabase Client
```

This layered approach ensures:
- Client components remain simple
- Business logic is centralized in services
- Queries handle database operations
- Proper error handling at each layer

## Best Practices

1. **Always use server actions for mutations** - Never use client services for create/update/delete operations
2. **Use client services for reads only** - Client services are read-only and can be used for fetching data
3. **Always use query builders or services** when possible for type safety and consistency
4. **Use client utilities** (`@/lib/supabase/client`) in client components for reads
5. **Use server utilities** (`@/lib/supabase/server`) in Server Components, Server Actions, and Route Handlers
6. **Never mix client and server code** - use the appropriate utilities for each context (runtime guards will catch this)
7. **Use shared utilities** (`@/lib/supabase/shared`) for common operations like type conversion
8. **Never expose admin client** to client-side code
9. **Validate all inputs** using security utilities
10. **Handle errors** using the centralized error classes
11. **Use Result type** for operations that may fail
12. **Respect rate limits** using the rate limiting utilities
13. **Keep storage operations server-side** for security
14. **Trust runtime guards** - they will prevent accidental client/server mixing at runtime

## Troubleshooting

### "Invalid Supabase environment variables"

Ensure all required environment variables are set in `.env.local`. Run the app to see specific validation errors.

### "User not authenticated"

Check that:
- User is signed in
- RLS policies are enabled
- User ID matches the authenticated user

### "Rate limit exceeded"

The rate limiter is in-memory. For production, consider using Redis or a dedicated service.

### Type generation fails

Ensure:
- Supabase CLI is installed
- Project is linked: `supabase link --project-ref <ref>`
- Environment variables are set

## Architecture Improvements

### Decoupled Client and Server Functions

The codebase has been refactored to eliminate duplication and enforce strict separation:

1. **Shared Utilities**: Common type conversion and utilities are now in `shared/` to avoid duplication
2. **Runtime Guards**: Server functions automatically detect and prevent client-side usage
3. **Removed Client Mutations**: Client queries no longer export mutation functions (use server actions instead)
4. **Consistent Patterns**: Both client and server use the same shared converters for type safety
5. **Clear Boundaries**: Runtime errors make it impossible to accidentally mix client and server code

### Benefits

- **Reduced Duplication**: ~200+ lines of duplicate code eliminated
- **Easier Maintenance**: Changes to type conversion only need to be made once
- **Better Type Safety**: Shared types ensure consistency across client and server
- **Clearer Errors**: Runtime guards provide descriptive errors when boundaries are violated
- **Improved Developer Experience**: Clear patterns and better documentation

## Additional Resources

- [Supabase Documentation](https://supabase.com/docs)
- [Supabase Auth Guide](https://supabase.com/docs/guides/auth)
- [Row Level Security](https://supabase.com/docs/guides/auth/row-level-security)
- [Supabase Storage](https://supabase.com/docs/guides/storage)

