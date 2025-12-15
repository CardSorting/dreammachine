/**
 * Better Auth server instance for Neon
 * 
 * This creates the server-side auth instance that connects to Neon Auth
 * or uses Better Auth directly with Neon database.
 * 
 * Note: Neon Auth provisioning may be required first via MCP tool.
 */

import 'server-only';
import { betterAuth } from 'better-auth';
import { neon } from '@neondatabase/serverless';
import { getDatabaseUrl } from '../env';

const sql = neon(getDatabaseUrl());

/**
 * Better Auth server instance
 * 
 * Configured to work with Neon database and Neon Auth service (if provisioned)
 */
export const auth = betterAuth({
  database: sql,
  baseURL: process.env.NEON_AUTH_URL || process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
  secret: process.env.BETTER_AUTH_SECRET || process.env.AUTH_SECRET || 'change-me-in-production',
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false, // Set to true in production
  },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    },
    github: {
      clientId: process.env.GITHUB_CLIENT_ID,
      clientSecret: process.env.GITHUB_CLIENT_SECRET,
    },
  },
});

/**
 * Get current session from request
 */
export async function getSession() {
  try {
    const { cookies } = await import('next/headers');
    const cookieStore = await cookies();
    const cookieHeader = cookieStore.toString();
    
    const session = await auth.api.getSession({
      headers: {
        cookie: cookieHeader,
      },
    });
    
    return session;
  } catch (error) {
    console.error('[Neon Auth] Error getting session:', error);
    return null;
  }
}

/**
 * Get current user from session
 */
export async function getCurrentUser() {
  const session = await getSession();
  return session?.user || null;
}

/**
 * Require authenticated user (throws if not authenticated)
 */
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error('Authentication required');
  }
  return user;
}

/**
 * Get user ID from session
 */
export async function getUserId(): Promise<string | null> {
  const user = await getCurrentUser();
  return user?.id || null;
}

/**
 * Require user ID (throws if not authenticated)
 */
export async function requireUserId(): Promise<string> {
  const userId = await getUserId();
  if (!userId) {
    throw new Error('Authentication required');
  }
  return userId;
}
