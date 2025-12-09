/**
 * Client-side Supabase utilities
 * 
 * All exports from this module are client-side only and must be used
 * in React components marked with 'use client'.
 * 
 * IMPORTANT: All mutation operations (create, update, delete) must use server actions
 * from @/app/actions instead of client services or queries for security.
 * 
 * @example
 * ```ts
 * 'use client';
 * import { createClient, getClientUser } from '@/lib/supabase/client';
 * import { saveStoryAction, deleteStoryAction } from '@/app/actions/stories';
 * ```
 */

// Client creation
export { createClient, resetClient } from '../client';

// Auth utilities
export {
  getClientUser,
  getClientSession,
  ensureAuthState,
} from '../auth/client';

// Services (read-only - higher level operations)
// Note: Mutation operations must use server actions from @/app/actions
export * from './services';

// Queries (read-only - lower level - use services when possible)
// Note: Some function names may conflict with services. Use explicit imports if needed.
// WARNING: Only read operations are exported. All mutations must use server actions.
export {
  getStories as getStoriesQuery,
  getStoryById as getStoryByIdQuery,
} from './queries/stories';

export {
  getCurrentProfile as getCurrentProfileQuery,
  getProfileById as getProfileByIdQuery,
  updateProfile as updateProfileQuery,
} from './queries/profiles';

