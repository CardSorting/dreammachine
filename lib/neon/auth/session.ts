/**
 * Session management for NeonDB
 * Uses JWT tokens stored in cookies
 */

import { cookies } from 'next/headers';
import { queryOne } from '../client';
import type { Profile } from '../types';

export interface Session {
  userId: string;
  email: string;
  expiresAt: number;
}

const SESSION_COOKIE_NAME = 'neon_session';
const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

/**
 * Get current session from cookies
 */
export async function getSession(): Promise<Session | null> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME);
  
  if (!sessionCookie?.value) {
    return null;
  }

  try {
    const session = JSON.parse(sessionCookie.value) as Session;
    
    // Check if session is expired
    if (session.expiresAt < Date.now()) {
      return null;
    }
    
    return session;
  } catch {
    return null;
  }
}

/**
 * Get current authenticated user
 */
export async function getCurrentUser(): Promise<Profile | null> {
  const session = await getSession();
  if (!session) {
    return null;
  }

  const user = await queryOne<Profile>(
    'SELECT * FROM profiles WHERE id = $1',
    [session.userId]
  );

  return user;
}

/**
 * Require authenticated user (throws if not authenticated)
 */
export async function requireUser(): Promise<Profile> {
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
  const session = await getSession();
  return session?.userId || null;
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

/**
 * Set session cookie
 */
export async function setSession(session: Session): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, JSON.stringify(session), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: SESSION_MAX_AGE,
    path: '/',
  });
}

/**
 * Clear session cookie
 */
export async function clearSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}
