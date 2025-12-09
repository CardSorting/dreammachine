import type { User, Session, AuthError } from '@supabase/supabase-js';
import type { Database } from '../types';

/**
 * Type-safe auth result types for consistent error handling
 */

export type Profile = Database['public']['Tables']['profiles']['Row'];

/**
 * OAuth provider types supported by the application
 */
export type OAuthProvider = 'google' | 'github';

/**
 * Result type for operations that return a user or error
 */
export interface UserResult {
  user: User | null;
  error: AuthError | null;
}

/**
 * Result type for operations that return a session or error
 */
export interface SessionResult {
  session: Session | null;
  error: AuthError | null;
}

/**
 * Result type for operations that require a user (non-null)
 */
export interface RequiredUserResult {
  user: User;
  error: null;
}

/**
 * Result type for operations that require a session (non-null)
 */
export interface RequiredSessionResult {
  session: Session;
  error: null;
}

/**
 * User with profile information
 */
export interface UserWithProfile {
  user: User;
  profile: Profile | null;
}

/**
 * Session with user and profile information
 */
export interface SessionWithProfile extends SessionResult {
  profile: Profile | null;
}

/**
 * Auth operation result with optional data
 */
export interface AuthResult<T = unknown> {
  data: T | null;
  error: string | AuthError | null;
}

/**
 * Check if a UserResult contains a valid user
 */
export function hasUser(result: UserResult): result is RequiredUserResult {
  return result.user !== null && result.error === null;
}

/**
 * Check if a SessionResult contains a valid session
 */
export function hasSession(result: SessionResult): result is RequiredSessionResult {
  return result.session !== null && result.error === null;
}

