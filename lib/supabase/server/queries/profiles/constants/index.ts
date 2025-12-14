/**
 * Profile Module Constants
 *
 * Centralized constants for profile operations.
 */

// =============================================================================
// Error Codes
// =============================================================================

/**
 * Supabase error code for "not found" responses
 */
export const NOT_FOUND_ERROR_CODE = 'PGRST116' as const;

// =============================================================================
// Query Defaults
// =============================================================================

/**
 * Default query limits and pagination
 */
export const PROFILE_DEFAULTS = {
  USERNAME_CHECK_LIMIT: 1,
} as const;

// =============================================================================
// Operation Names (for observability)
// =============================================================================

/**
 * Operation names for metrics tracking
 */
export const PROFILE_OPERATIONS = {
  GET_CURRENT_PROFILE: 'profile.getCurrentProfile',
  GET_PROFILE_BY_ID: 'profile.getProfileById',
  GET_PROFILE_BY_EMAIL: 'profile.getProfileByEmail',
  UPDATE_PROFILE: 'profile.updateProfile',
  CHECK_USERNAME_AVAILABILITY: 'profile.checkUsernameAvailability',
} as const;
