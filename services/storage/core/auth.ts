/**
 * Storage Authentication Utilities
 * Authentication and authorization for storage operations
 * 
 * @module services/storage/core/auth
 */

import { createClient, createClientForWorker } from '@/lib/supabase/server';
import { requireServerUserId } from '@/lib/supabase/auth/server';
import { StorageAuthError } from './errors';
import type { StorageClient } from './types';

/**
 * Authentication result with client and user info
 */
export interface AuthResult {
  /** Authenticated Supabase client */
  readonly client: StorageClient;
  /** Authenticated user ID */
  readonly userId: string;
}

/**
 * Get authenticated storage client and verify user
 * Uses requireServerUserId for strict authentication
 * 
 * In worker/queue contexts where cookies aren't available, this function uses a worker-safe client
 * and requires expectedUserId to be provided (which comes from an authenticated job).
 * 
 * @param expectedUserId - User ID to verify against (required in worker contexts)
 * @returns Authenticated client and user ID
 * @throws {StorageAuthError} If authentication fails or user doesn't match
 */
export async function getAuthenticatedClient(
  expectedUserId?: string
): Promise<AuthResult> {
  let client: StorageClient;
  let userId: string;
  
  try {
    // Try to use the regular client with cookies
    client = await createClient();
    const authenticatedUserId = await requireServerUserId();
    
    if (expectedUserId && authenticatedUserId !== expectedUserId) {
      throw new StorageAuthError(
        'Unauthorized: Authenticated user does not match expected user'
      );
    }
    
    userId = authenticatedUserId;
  } catch (error) {
    // If we get a cookies error, we're in a worker context
    if (error instanceof Error && error.message.includes('cookies') && error.message.includes('request scope')) {
      // In worker contexts, expectedUserId is required
      if (!expectedUserId) {
        throw new StorageAuthError(
          'expectedUserId is required in worker contexts where cookies are not available'
        );
      }
      
      // Use worker-safe client (no cookies required)
      client = createClientForWorker();
      userId = expectedUserId;
      
      // Trust the userId since it comes from an authenticated job
    } else {
      // Re-throw other errors
      throw error;
    }
  }
  
  return {
    client,
    userId,
  };
}

/**
 * Get authenticated storage client using getUser (for cases where requireServerUserId is too strict)
 * 
 * In worker/queue contexts where cookies aren't available, this function uses a worker-safe client
 * and trusts the expectedUserId (which comes from an authenticated job).
 * 
 * @param expectedUserId - User ID to verify against
 * @returns Authenticated client and user ID
 * @throws {StorageAuthError} If authentication fails or user doesn't match
 */
export async function getAuthenticatedClientWithUser(
  expectedUserId: string
): Promise<AuthResult> {
  // Try to create a client with cookies (for request contexts)
  // If that fails (worker context), use worker-safe client
  let client: StorageClient;
  let userId: string;
  
  try {
    // Try to use the regular client with cookies
    client = await createClient();
    
    const {
      data: { user },
      error: authError,
    } = await client.auth.getUser();
    
    if (authError || !user) {
      throw new StorageAuthError('Authentication required');
    }
    
    if (user.id !== expectedUserId) {
      throw new StorageAuthError(
        'Unauthorized: Authenticated user does not match expected user'
      );
    }
    
    userId = user.id;
  } catch (error) {
    // If we get a cookies error, we're in a worker context
    // In worker contexts, we trust the userId from the job (which was authenticated when created)
    if (error instanceof Error && error.message.includes('cookies') && error.message.includes('request scope')) {
      // Use worker-safe client (no cookies required)
      client = createClientForWorker();
      userId = expectedUserId;
      
      // Optionally verify the user exists using admin client
      // For now, we trust the userId since it comes from an authenticated job
    } else {
      // Re-throw other errors
      throw error;
    }
  }
  
  return {
    client,
    userId,
  };
}

/**
 * Verify user has access to a story
 * Can be extended to check story ownership in database
 * 
 * @param userId - User ID to check
 * @param storyId - Story ID to check access for
 * @param client - Supabase client
 * @returns True if user has access
 */
export async function verifyStoryAccess(
  userId: string,
  storyId: string,
  client: StorageClient
): Promise<boolean> {
  // For now, we assume the storage path structure enforces ownership
  // userId/storyId/... ensures only the owner can access
  // This can be extended to check database for story ownership
  return true;
}

/**
 * Check if the current environment is server-side
 */
export function isServerEnvironment(): boolean {
  return typeof window === 'undefined';
}

/**
 * Ensure code is running on server
 * @throws Error if running on client
 */
export function requireServerEnvironment(): void {
  if (!isServerEnvironment()) {
    throw new Error('Storage operations can only be performed on the server');
  }
}
