/**
 * Client-side Supabase utilities
 * 
 * All exports from this module are client-side only and must be used
 * in React components marked with 'use client'.
 * 
 * @example
 * ```ts
 * 'use client';
 * import { createClient, getClientUser } from '@/lib/supabase/client';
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

// Services (preferred - higher level operations)
export * from './services';

// Queries (lower level - use services when possible)
// Note: Some function names may conflict with services. Use explicit imports if needed.
export {
  getStories as getStoriesQuery,
  getStoryById as getStoryByIdQuery,
  createStory as createStoryQuery,
  updateStory as updateStoryQuery,
  deleteStory as deleteStoryQuery,
  createStoryPages,
  updateStoryPages,
} from './queries/stories';

export {
  getCurrentProfile as getCurrentProfileQuery,
  getProfileById as getProfileByIdQuery,
  updateProfile as updateProfileQuery,
} from './queries/profiles';

