/**
 * Better Auth client for browser
 * 
 * This creates the client-side auth instance for use in React components.
 */

'use client';

import { createAuthClient } from 'better-auth/client';

/**
 * Better Auth client instance
 * 
 * Configured to work with Neon Auth service or Better Auth server
 */
export const authClient = createAuthClient({
  baseURL: process.env.NEXT_PUBLIC_NEON_AUTH_URL || 
           process.env.NEON_AUTH_URL || 
           process.env.NEXT_PUBLIC_SITE_URL || 
           'http://localhost:3000',
});

/**
 * Auth client methods for convenience
 */
export const auth = {
  signUp: authClient.auth.signUp,
  signIn: authClient.auth.signIn,
  signOut: authClient.auth.signOut,
  getSession: authClient.auth.getSession,
  getUser: authClient.auth.getUser,
};
