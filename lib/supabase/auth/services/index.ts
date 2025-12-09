/**
 * Authentication services
 * 
 * @deprecated This file is deprecated. Use the following imports instead:
 * - Client-side: import from '@/lib/supabase/client/services' or '@/lib/supabase/auth/services/authService'
 * - Server-side: import from '@/lib/supabase/server/services/authService'
 * 
 * This file is kept for backward compatibility and will be removed in a future version.
 */

// Client-side auth services
export {
  signUp,
  signIn,
  signOut,
  signInWithOAuth,
  resetPassword,
  getCurrentUser,
  getCurrentSession,
  updatePassword,
  getAuthErrorMessage as getAuthErrorMessageClient,
} from './authService';

// Server-side auth services (re-exported from server services)
export {
  signUp as signUpServer,
  signIn as signInServer,
  signOut as signOutServer,
  signInWithOAuth as signInWithOAuthServer,
  resetPassword as resetPasswordServer,
  exchangeCodeForSession,
  getAuthErrorMessage as getAuthErrorMessageServer,
} from '../../server/services/authService';

// Profile services (client-side) - re-exported from client services
export * from '../../client/services/profileService';

// Profile services (server-side) - re-exported from server services
export * from '../../server/services/profileService';

