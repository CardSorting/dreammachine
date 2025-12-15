/**
 * Better Auth server instance for PostgreSQL
 * 
 * This creates the server-side auth instance that connects to PostgreSQL database
 * using Better Auth.
 */

import 'server-only';
import { betterAuth } from 'better-auth';
import { Pool } from 'pg';

// Create PostgreSQL connection pool
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes('sslmode=require') ? { rejectUnauthorized: false } : false,
});

// SQL adapter for Better Auth
const sqlAdapter = {
  query: async (query: string, params?: unknown[]) => {
    const result = await pool.query(query, params);
    return {
      rows: result.rows,
      rowCount: result.rowCount,
    };
  },
};

/**
 * Better Auth server instance
 * 
 * Configured to work with PostgreSQL database
 */
export const auth = betterAuth({
  database: sqlAdapter,
  baseURL: process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
  secret: process.env.BETTER_AUTH_SECRET || process.env.AUTH_SECRET || 'change-me-in-production',
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false, // Set to true in production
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
    console.error('[Auth] Error getting session:', error);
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

