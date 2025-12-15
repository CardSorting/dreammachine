'use server';

import { getErrorMessage } from '@/lib/neon/utils/errors';
import { uploadAvatar, deleteAvatar } from '@/services/storage/avatarStorage';
import { requireUserId } from '@/lib/neon/auth/session';

/**
 * Upload avatar image
 * 
 * @param formData - FormData containing the image file
 * @returns Avatar URL or error
 */
export async function uploadAvatarAction(
  formData: FormData
): Promise<{ avatarUrl: string | null; error: string | null }> {
  try {
    const userId = await requireUserId();
    const file = formData.get('avatar') as File;

    if (!file) {
      return { avatarUrl: null, error: 'No file provided' };
    }

    const avatarUrl = await uploadAvatar(file, userId);
    return { avatarUrl, error: null };
  } catch (error: unknown) {
    return { avatarUrl: null, error: getErrorMessage(error) };
  }
}

/**
 * Delete avatar image
 * 
 * @returns Success or error
 */
export async function deleteAvatarAction(): Promise<{ error: string | null }> {
  try {
    const userId = await requireUserId();
    await deleteAvatar(userId);
    return { error: null };
  } catch (error: unknown) {
    return { error: getErrorMessage(error) };
  }
}
