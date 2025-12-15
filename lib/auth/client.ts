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
 * Configured to work with Better Auth server
 */
export const authClient = createAuthClient({
  baseURL: process.env.NEXT_PUBLIC_SITE_URL || 
           'http://localhost:3000',
});

/**
 * Auth client methods for convenience
 */
export const auth = {
  signUp: authClient.signUp,
  signIn: authClient.signIn,
  signOut: authClient.signOut,
};

