# NeonDB Migration Guide

This document outlines the migration from Supabase to NeonDB. The Supabase directory has been removed for a clean break.

## Completed

✅ NeonDB client infrastructure created (`lib/neon/`)
✅ Database types migrated (`lib/neon/types.ts`)
✅ Query builder utilities (`lib/neon/query-builder.ts`)
✅ Basic auth system (`lib/neon/auth/session.ts`)
✅ Middleware updated to use NeonDB
✅ Profile and Story services created
✅ Package.json updated (Supabase dependencies removed)
✅ Critical action files updated:
  - `app/actions/profile.ts`
  - `app/actions/stories.ts`

## Remaining Work

### 1. Auth System
The auth system needs to be fully implemented. Currently, there's a basic session management system, but you'll need to:
- Implement user registration/login
- Implement password hashing (use `bcrypt` or similar)
- Implement JWT token generation/validation
- Update auth actions (`app/actions/auth.ts`)
- Update auth components (`components/auth/*`)
- Update auth hooks (`hooks/useAuthState.ts`, `hooks/useAuthActions.ts`, etc.)

### 2. Database Queries
Replace remaining Supabase queries with Neon SQL:
- Social features (likes, comments, bookmarks, follows)
- Feed queries
- Hashtag queries
- Image generation queries
- Video queries
- Discover queries

### 3. Import Replacements
All files importing from `@/lib/supabase` need to be updated:
- Replace `@/lib/supabase/*` imports with `@/lib/neon/*`
- Replace `requireServerUserId()` with `requireUserId()` from `@/lib/neon/auth/session`
- Replace `getServerUser()` with `getCurrentUser()` from `@/lib/neon/auth/session`
- Replace Supabase error handling with Neon error handling

### 4. Storage
Supabase Storage was used for file uploads. You'll need to:
- Replace Supabase Storage with your storage solution (S3, Backblaze, etc.)
- Update storage services in `services/storage/*`

### 5. Environment Variables
Update `.env` files:
- Remove `NEXT_PUBLIC_SUPABASE_URL`
- Remove `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- Remove `SUPABASE_SERVICE_ROLE_KEY`
- Add `DATABASE_URL` (Neon connection string)

## Key Differences

### Database Client
**Before (Supabase):**
```ts
import { createClient } from '@/lib/supabase/server';
const supabase = await createClient();
const { data } = await supabase.from('stories').select();
```

**After (Neon):**
```ts
import { query } from '@/lib/neon';
const stories = await query('SELECT * FROM stories');
```

### Auth
**Before (Supabase):**
```ts
import { requireServerUserId } from '@/lib/supabase/auth/server';
const userId = await requireServerUserId();
```

**After (Neon):**
```ts
import { requireUserId } from '@/lib/neon/auth/session';
const userId = await requireUserId();
```

### Error Handling
**Before:**
```ts
import { getErrorMessage } from '@/lib/supabase/errors';
```

**After:**
```ts
import { getErrorMessage } from '@/lib/neon/utils/errors';
```

## Next Steps

1. Implement full auth system (registration, login, JWT)
2. Replace remaining database queries
3. Update all imports
4. Replace storage solution
5. Test thoroughly
6. Update deployment configuration
