/**
 * Core profile operations
 * 
 * This module provides shared profile operation logic that can be used
 * by both client and server implementations, following DRY principles.
 * 
 * These are pure functions that work with any Supabase client instance,
 * eliminating code duplication between client and server services.
 * 
 * ⚠️ IMPORTANT: This module must NOT import any client or server-specific code.
 * It only uses shared types and utilities to maintain proper decoupling.
 */

import type { TypedSupabaseClient } from '../types';
import type { Database } from '../../types';
import type { Profile } from '../../auth/types';
import { handleDatabaseError, DatabaseError, NotFoundError, isPostgrestError } from '../../errors';
import { preventClientServerMixing } from '../guards';

// Ensure this shared module doesn't accidentally import client/server code
preventClientServerMixing('shared/core/profileOperations');
type ProfileUpdate = Database['public']['Tables']['profiles']['Update'];

/**
 * Get profile by user ID (shared implementation)
 * 
 * @param client - Supabase client instance
 * @param userId - User ID
 * @returns Profile or null if not found
 */
export async function getProfileByIdOperation(
  client: TypedSupabaseClient,
  userId: string
): Promise<Profile | null> {
  try {
    const { data, error } = await client
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null; // Profile not found
      }
      throw handleDatabaseError(error);
    }

    return data;
  } catch (error) {
    if (error instanceof DatabaseError) {
      throw error;
    }
    const postgrestError = isPostgrestError(error) ? error : undefined;
    throw new DatabaseError(
      'Failed to fetch profile',
      undefined,
      undefined,
      undefined,
      postgrestError
    );
  }
}

/**
 * Update profile (shared implementation)
 * 
 * @param client - Supabase client instance
 * @param userId - User ID
 * @param updates - Profile updates
 * @returns Updated profile
 */
export async function updateProfileOperation(
  client: TypedSupabaseClient,
  userId: string,
  updates: ProfileUpdate
): Promise<Profile> {
  try {
    const { data, error } = await client
      .from('profiles')
      .update(updates)
      .eq('id', userId)
      .select()
      .single();

    if (error) {
      throw handleDatabaseError(error);
    }

    if (!data) {
      throw new NotFoundError('Profile not found', 'profile', userId);
    }

    return data;
  } catch (error) {
    if (error instanceof DatabaseError || error instanceof NotFoundError) {
      throw error;
    }
    const postgrestError = isPostgrestError(error) ? error : undefined;
    throw new DatabaseError(
      'Failed to update profile',
      undefined,
      undefined,
      undefined,
      postgrestError
    );
  }
}

/**
 * Check if username is available (shared implementation)
 * 
 * @param client - Supabase client instance
 * @param username - Username to check
 * @param currentUserId - Current user ID (to exclude from check)
 * @returns True if username is available
 */
export async function isUsernameAvailableOperation(
  client: TypedSupabaseClient,
  username: string,
  currentUserId?: string
): Promise<boolean> {
  try {
    let query = client
      .from('profiles')
      .select('id')
      .eq('username', username);

    if (currentUserId) {
      query = query.neq('id', currentUserId);
    }

    const { data, error } = await query;

    if (error) {
      throw handleDatabaseError(error);
    }

    return !data || data.length === 0;
  } catch (error) {
    if (error instanceof DatabaseError) {
      throw error;
    }
    throw new DatabaseError('Failed to check username availability');
  }
}

/**
 * Get profile by email (shared implementation)
 * 
 * @param client - Supabase client instance
 * @param email - Email address
 * @returns Profile or null if not found
 */
export async function getProfileByEmailOperation(
  client: TypedSupabaseClient,
  email: string
): Promise<Profile | null> {
  try {
    const { data, error } = await client
      .from('profiles')
      .select('*')
      .eq('email', email)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null; // Profile not found
      }
      throw handleDatabaseError(error);
    }

    return data;
  } catch (error) {
    if (error instanceof DatabaseError) {
      throw error;
    }
    const postgrestError = isPostgrestError(error) ? error : undefined;
    throw new DatabaseError(
      'Failed to fetch profile by email',
      undefined,
      undefined,
      undefined,
      postgrestError
    );
  }
}

