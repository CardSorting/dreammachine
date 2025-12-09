/**
 * Authentication services
 * 
 * Centralized exports for all authentication services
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

// Server-side auth services
export {
  signUp as signUpServer,
  signIn as signInServer,
  signOut as signOutServer,
  signInWithOAuth as signInWithOAuthServer,
  resetPassword as resetPasswordServer,
  exchangeCodeForSession,
  getAuthErrorMessage as getAuthErrorMessageServer,
} from './authServerService';

// Profile services
export * from './profileService';

