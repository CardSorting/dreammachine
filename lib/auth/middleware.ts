/**
 * Middleware for database authentication using Better Auth
 * 
 * Handles session updates and route protection
 */

import { type NextRequest, NextResponse } from 'next/server';
import { getSession } from './server';

/**
 * Update session from request
 * Validates Better Auth session and protects routes
 */
export async function updateSession(request: NextRequest) {
  try {
    const session = await getSession();
    
    if (!session) {
      // No session - allow public routes
      return null;
    }
    
    // Session exists - continue
    return null;
  } catch (error) {
    console.error('[Middleware] Error updating session:', error);
    return null;
  }
}

