/**
 * Server-side Supabase utilities
 * 
 * All exports from this module are server-side only and must be used
 * in Server Components, Server Actions, and Route Handlers.
 * 
 * @example
 * ```ts
 * import { createClient, getServerUser } from '@/lib/supabase/server';
 * ```
 */

// Server-only module - build-time enforcement
import 'server-only';

// Server client creation
export { createClient } from '../server';

// Auth utilities
export {
  getServerUser,
  requireServerUser,
  getServerSession,
  requireServerSession,
  getServerUserId,
  requireServerUserId,
} from '../auth/server';

// Services (preferred - higher level operations)
// These provide business logic and type conversion
export * from './services';

// Queries (lower level - use services when possible)
// Note: Some function names may conflict with services. Use explicit imports if needed.
// These return raw database rows - use services for application types.
export {
  getStories as getStoriesQuery,
  getStoryById as getStoryByIdQuery,
  createStory as createStoryQuery,
  updateStory as updateStoryQuery,
  deleteStory as deleteStoryQuery,
} from './queries/stories';

export {
  getCurrentProfile as getCurrentProfileQuery,
  getProfileById as getProfileByIdQuery,
  updateProfile as updateProfileQuery,
  getProfileByEmail,
} from './queries/profiles';

