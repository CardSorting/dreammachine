/**
 * Profile service for managing user profiles
 * 
 * This service provides operations for fetching and updating user profiles.
 * It works with both client and server contexts.
 */

import { createClient } from '../../server';
import { getBrowserClient } from '../client';
import { getServerUser } from '../server';
import { DatabaseError, NotFoundError, handleDatabaseError, isPostgrestError } from '../../errors';
import type { Database } from '../../types';
import type { Profile } from '../types';
import type { PostgrestError } from '@supabase/supabase-js';

type ProfileUpdate = Database['public']['Tables']['profiles']['Update'];

/**
 * Get the current user's profile (client-side)
 * 
 * @returns Profile or null if not found
 * @throws {DatabaseError} If query fails
 * 
 * @example
 * ```ts
 * const profile = await getCurrentProfile();
 * ```
 */
export async function getCurrentProfile(): Promise<Profile | null> {
  try {
    const supabase = getBrowserClient();
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) {
      return null;
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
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
 * Get the current user's profile (server-side)
 * 
 * @returns Profile or null if not found
 * @throws {DatabaseError} If query fails
 * 
 * @example
 * ```ts
 * const profile = await getCurrentProfileServer();
 * ```
 */
export async function getCurrentProfileServer(): Promise<Profile | null> {
  try {
    const supabase = await createClient();
    const { user } = await getServerUser();
    
    if (!user) {
      return null;
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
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
 * Get profile by user ID (client-side)
 * 
 * @param userId - User ID
 * @returns Profile or null if not found
 * @throws {DatabaseError} If query fails
 * 
 * @example
 * ```ts
 * const profile = await getProfileById(userId);
 * ```
 */
export async function getProfileById(userId: string): Promise<Profile | null> {
  try {
    const supabase = getBrowserClient();
    
    const { data, error } = await supabase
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
 * Get profile by user ID (server-side)
 * 
 * @param userId - User ID
 * @returns Profile or null if not found
 * @throws {DatabaseError} If query fails
 * @throws {PermissionError} If user doesn't have access
 * 
 * @example
 * ```ts
 * const profile = await getProfileByIdServer(userId);
 * ```
 */
export async function getProfileByIdServer(userId: string): Promise<Profile | null> {
  try {
    const supabase = await createClient();
    const { user } = await getServerUser();
    
    // Users can only view their own profile
    if (!user || user.id !== userId) {
      throw new DatabaseError('Access denied');
    }

    const { data, error } = await supabase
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
 * Update the current user's profile (client-side)
 * 
 * @param updates - Profile updates
 * @returns Updated profile
 * @throws {DatabaseError} If update fails
 * @throws {NotFoundError} If profile not found
 * 
 * @example
 * ```ts
 * const updated = await updateProfile({ full_name: 'John Doe' });
 * ```
 */
export async function updateProfile(
  updates: ProfileUpdate
): Promise<Profile> {
  try {
    const supabase = getBrowserClient();
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) {
      throw new DatabaseError('User not authenticated');
    }

    const { data, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', user.id)
      .select()
      .single();

    if (error) {
      throw handleDatabaseError(error);
    }

    if (!data) {
      throw new NotFoundError('Profile not found', 'profile', user.id);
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
 * Update the current user's profile (server-side)
 * 
 * @param updates - Profile updates
 * @returns Updated profile
 * @throws {DatabaseError} If update fails
 * @throws {NotFoundError} If profile not found
 * 
 * @example
 * ```ts
 * const updated = await updateProfileServer({ full_name: 'John Doe' });
 * ```
 */
export async function updateProfileServer(
  updates: ProfileUpdate
): Promise<Profile> {
  try {
    const supabase = await createClient();
    const { user } = await getServerUser();
    
    if (!user) {
      throw new DatabaseError('User not authenticated');
    }

    const { data, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', user.id)
      .select()
      .single();

    if (error) {
      throw handleDatabaseError(error);
    }

    if (!data) {
      throw new NotFoundError('Profile not found', 'profile', user.id);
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

