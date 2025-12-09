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
├── storage.ts         # Storage operations (deprecated, use services/storage/)
└── queries/           # Reusable query builders
    ├── stories.ts
    └── profiles.ts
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

**Client-side:**
```ts
'use client';

import { getUserStories, getStoryById } from '@/lib/supabase/client/services/storyService';
```

**Server-side:**
```ts
import { getUserStories, getStoryById } from '@/lib/supabase/server/services/storyService';
```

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
import { uploadAudio } from '@/lib/supabase/storage';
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
import { getUserStories } from '@/services/storyService';
import { getCurrentProfile } from '@/lib/supabase/auth/services/profileService';
```

**After:**
```ts
// Client-side
'use client';
import { getUserStories } from '@/lib/supabase/client/services/storyService';
import { getCurrentProfile } from '@/lib/supabase/client/services/profileService';

// Server-side
import { getUserStories } from '@/lib/supabase/server/services/storyService';
import { getCurrentProfileServer } from '@/lib/supabase/server/services/profileService';
```

## Best Practices

1. **Always use query builders or services** when possible for type safety and consistency
2. **Use client utilities** (`@/lib/supabase/client`) in client components
3. **Use server utilities** (`@/lib/supabase/server`) in Server Components, Server Actions, and Route Handlers
4. **Never mix client and server code** - use the appropriate utilities for each context
5. **Never expose admin client** to client-side code
6. **Validate all inputs** using security utilities
7. **Handle errors** using the centralized error classes
8. **Use Result type** for operations that may fail
9. **Respect rate limits** using the rate limiting utilities
10. **Keep storage operations server-side** for security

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

## Additional Resources

- [Supabase Documentation](https://supabase.com/docs)
- [Supabase Auth Guide](https://supabase.com/docs/guides/auth)
- [Row Level Security](https://supabase.com/docs/guides/auth/row-level-security)
- [Supabase Storage](https://supabase.com/docs/guides/storage)

