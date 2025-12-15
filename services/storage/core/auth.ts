/**
 * Storage Authentication Utilities
 * Authentication and authorization for storage operations
 * 
 * @module services/storage/core/auth
 */

import { requireUserId } from '@/lib/neon/auth/session';
import { StorageAuthError } from './errors';

// StorageClient type - no longer needed since we're not using Supabase Storage
// Storage operations use Backblaze B2 directly
type StorageClient = any; // Placeholder - not used with Backblaze

/**
 * Authentication result with user info
 */
export interface AuthResult {
  /** Authenticated user ID */
  readonly userId: string;
}

/**
 * Get authenticated user ID for storage operations
 * 
 * In worker/queue contexts where cookies aren't available, expectedUserId must be provided
 * (which comes from an authenticated job).
 * 
 * @param expectedUserId - User ID to verify against (required in worker contexts)
 * @returns Authenticated user ID
 * @throws {StorageAuthError} If authentication fails or user doesn't match
 */
export async function getAuthenticatedClient(
  expectedUserId?: string
): Promise<AuthResult> {
  let userId: string;
  
  try {
    // Try to get authenticated user ID
    userId = await requireUserId();
    
    if (expectedUserId && userId !== expectedUserId) {
      throw new StorageAuthError(
        'Unauthorized: Authenticated user does not match expected user'
      );
    }
  } catch (error) {
    // If we get an auth error, we might be in a worker context
    if (error instanceof Error && error.message.includes('Authentication required')) {
      // In worker contexts, expectedUserId is required
      if (!expectedUserId) {
        throw new StorageAuthError(
          'expectedUserId is required in worker contexts where cookies are not available'
        );
      }
      
      // Trust the userId since it comes from an authenticated job
      userId = expectedUserId;
    } else {
      // Re-throw other errors
      throw error;
    }
  }
  
  return {
    userId,
  };
}

/**
 * Get authenticated user ID (for cases where requireUserId is too strict)
 * 
 * In worker/queue contexts where cookies aren't available, this function trusts
 * the expectedUserId (which comes from an authenticated job).
 * 
 * @param expectedUserId - User ID to verify against
 * @returns Authenticated user ID
 * @throws {StorageAuthError} If authentication fails or user doesn't match
 */
export async function getAuthenticatedClientWithUser(
  expectedUserId: string
): Promise<AuthResult> {
  let userId: string;
  
  try {
    // Try to get authenticated user ID
    const currentUser = await requireUserId();
    
    if (currentUser !== expectedUserId) {
      throw new StorageAuthError(
        'Unauthorized: Authenticated user does not match expected user'
      );
    }
    
    userId = currentUser;
  } catch (error) {
    // If we get an auth error, we might be in a worker context
    // In worker contexts, we trust the userId from the job (which was authenticated when created)
    if (error instanceof Error && error.message.includes('Authentication required')) {
      userId = expectedUserId;
      // Trust the userId since it comes from an authenticated job
    } else {
      // Re-throw other errors
      throw error;
    }
  }
  
  return {
    userId,
  };
}

/**
 * Verify user has access to a story
 * Can be extended to check story ownership in database
 * 
 * @param userId - User ID to check
 * @param storyId - Story ID to check access for
 * @returns True if user has access
 */
export async function verifyStoryAccess(
  userId: string,
  storyId: string
): Promise<boolean> {
  // For now, we assume the storage path structure enforces ownership
  // userId/storyId/... ensures only the owner can access
  // This can be extended to check database for story ownership
  const { getStoryById } = await import('@/lib/neon/queries/stories');
  const story = await getStoryById(storyId);
  return story?.user_id === userId;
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
