/**
 * Profile Module
 *
 * Public API for profile operations.
 * Exports service functions that handle business logic, authorization, and observability.
 *
 * @example
 * ```ts
 * import { getCurrentProfile, updateProfile, isUsernameAvailable } from './profiles';
 *
 * const profile = await getCurrentProfile();
 * const updated = await updateProfile({ full_name: 'John Doe' });
 * const available = await isUsernameAvailable('johndoe');
 * ```
 */

// =============================================================================
// Public API - Service Layer
// =============================================================================

export {
  getCurrentProfile,
  getProfileById,
  getProfileByEmail,
  updateProfile,
  isUsernameAvailable,
} from './services';

// =============================================================================
// Type Exports
// =============================================================================

export type {
  ProfileRow,
  ProfileInsert,
  ProfileUpdate,
} from './types';

// =============================================================================
// Internal Exports (for advanced use cases)
// =============================================================================

// Repository functions (use with caution - bypasses service layer authorization)
export * from './repositories';

// Core utilities (for custom implementations)
export * from './core';

// Utilities (for custom authorization/validation)
export * from './utils';
