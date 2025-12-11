'use server';

import { getErrorMessage } from '@/lib/supabase/errors';
import { updateProfileServer, getCurrentProfileServer } from '@/lib/supabase/server/services/profileService';
import { isUsernameAvailable } from '@/lib/supabase/server/queries/profiles';
import { convertProfileRowToUserProfile } from '@/lib/supabase/shared/converters';
import { validateProfileForm } from '@/lib/validation/profile';
import { sanitizeProfileForm } from '@/lib/sanitization/form';
import { revalidatePath } from 'next/cache';
import type { UserProfile } from '@/types';
import type { ProfileFormData } from '@/lib/validation/profile';

/**
 * Update the current user's profile
 * 
 * Server-side validation ensures data integrity and security.
 * 
 * @param updates - Profile updates (camelCase format)
 * @returns Updated profile or error
 */
export async function updateProfileAction(
  updates: ProfileFormData
): Promise<{ profile: UserProfile | null; error: string | null }> {
  try {
    // Step 1: Sanitize all inputs to prevent XSS and ensure data integrity
    const sanitized = sanitizeProfileForm(updates);

    // Step 2: Validate sanitized data
    const validation = validateProfileForm(sanitized);
    if (!validation.isValid) {
      // Return first error for user feedback
      const firstError = Object.values(validation.errors)[0];
      return { profile: null, error: firstError || 'Validation failed' };
    }

    // Step 3: Check username availability if username is being updated
    if (sanitized.username !== undefined && sanitized.username.trim()) {
      const currentProfile = await getCurrentProfileServer();
      const excludeUserId = currentProfile?.id;
      
      const available = await isUsernameAvailable(
        sanitized.username.trim(),
        excludeUserId
      );

      if (!available) {
        return {
          profile: null,
          error: 'This username is already taken. Please choose another one.',
        };
      }
    }

    // Convert camelCase to snake_case for database (using sanitized data)
    const dbUpdates: {
      full_name?: string | null;
      username?: string | null;
      bio?: string | null;
      avatar_url?: string | null;
    } = {};

    if (sanitized.fullName !== undefined) {
      dbUpdates.full_name = sanitized.fullName || null;
    }
    if (sanitized.username !== undefined) {
      // Store username in lowercase for case-insensitive uniqueness
      dbUpdates.username = sanitized.username.trim().toLowerCase() || null;
    }
    if (sanitized.bio !== undefined) {
      dbUpdates.bio = sanitized.bio || null;
    }
    if (sanitized.avatarUrl !== undefined) {
      dbUpdates.avatar_url = sanitized.avatarUrl || null;
    }

    const profileRow = await updateProfileServer(dbUpdates);
    const profile = convertProfileRowToUserProfile(profileRow);

    // Revalidate relevant paths
    revalidatePath('/dashboard');
    revalidatePath(`/profile/${profileRow.id}`);
    revalidatePath('/profile/settings');

    return { profile, error: null };
  } catch (error: unknown) {
    return { profile: null, error: getErrorMessage(error) };
  }
}
