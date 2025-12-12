/**
 * Server-side storage operations for stories
 * 
 * This module handles all Supabase Storage operations for story-related files.
 * All operations are server-side only and use the server client with proper authentication.
 */

import { createClient } from '@/lib/supabase/server';
import { requireServerUserId } from '@/lib/supabase/auth/server';
import { supabaseConfig } from '@/lib/supabase/config';
import { StorageError, ValidationError } from '@/lib/supabase/errors';

/**
 * Maximum file sizes (in bytes)
 */
const MAX_AUDIO_SIZE = 50 * 1024 * 1024; // 50MB
const MAX_IMAGE_SIZE = 10 * 1024 * 1024; // 10MB

/**
 * Allowed MIME types
 */
const ALLOWED_AUDIO_TYPES = ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/ogg', 'audio/webm'];
const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];

/**
 * Upload audio file to Supabase Storage
 * 
 * @param file - Audio file to upload
 * @param storyId - Story ID
 * @param userId - User ID (must match authenticated user)
 * @returns Public URL of the uploaded audio file
 * @throws {StorageError} If upload fails
 * @throws {ValidationError} If file validation fails
 * 
 * @example
 * ```ts
 * const audioUrl = await uploadAudio(file, storyId, userId);
 * ```
 */
export async function uploadAudio(
  file: File,
  storyId: string,
  userId: string
): Promise<string> {
  // Validate file
  if (file.size > MAX_AUDIO_SIZE) {
    throw new ValidationError(
      `Audio file exceeds maximum size of ${MAX_AUDIO_SIZE / 1024 / 1024}MB`,
      'file.size',
      file.size
    );
  }

  if (!ALLOWED_AUDIO_TYPES.includes(file.type)) {
    throw new ValidationError(
      `Invalid audio type. Allowed types: ${ALLOWED_AUDIO_TYPES.join(', ')}`,
      'file.type',
      file.type
    );
  }

  // Validate inputs
  if (!storyId || !userId) {
    throw new ValidationError('Story ID and User ID are required');
  }

  const supabase = await createClient();

  // Verify user is authenticated and matches userId
  const authenticatedUserId = await requireServerUserId();
  if (authenticatedUserId !== userId) {
    throw new StorageError('Unauthorized: User does not match', 401);
  }

  const fileExt = file.name.split('.').pop() || 'mp3';
  const fileName = `${userId}/${storyId}/audio.${fileExt}`;
  const filePath = `${supabaseConfig.storage.audio}/${fileName}`;

  const { error: uploadError } = await supabase.storage
    .from(supabaseConfig.storage.audio)
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type,
    });

  if (uploadError) {
    throw new StorageError(
      `Failed to upload audio: ${uploadError.message}`,
      (uploadError as any).statusCode,
      uploadError
    );
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from(supabaseConfig.storage.audio).getPublicUrl(filePath);

  return publicUrl;
}

/**
 * Upload image URL to Supabase Storage
 * Downloads the image from the URL and uploads it to Supabase
 * 
 * @param imageUrl - URL of the image to download and upload
 * @param storyId - Story ID
 * @param pageId - Page ID
 * @param userId - User ID (must match authenticated user)
 * @returns Public URL of the uploaded image
 * @throws {StorageError} If upload fails
 * @throws {ValidationError} If validation fails
 * 
 * @example
 * ```ts
 * const supabaseUrl = await uploadImageFromUrl('https://replicate.delivery/...', storyId, pageId, userId);
 * ```
 */
export async function uploadImageFromUrl(
  imageUrl: string,
  storyId: string,
  pageId: string,
  userId: string
): Promise<string> {
  // Validate inputs
  if (!imageUrl || !storyId || !pageId || !userId) {
    throw new ValidationError('All parameters are required');
  }

  // Validate URL format
  if (!imageUrl.startsWith('http://') && !imageUrl.startsWith('https://')) {
    throw new ValidationError('Invalid image URL format');
  }

  // Download image from URL
  console.log(`[Storage] Downloading image from URL: ${imageUrl.substring(0, 50)}...`);
  const response = await fetch(imageUrl);
  if (!response.ok) {
    throw new StorageError(
      `Failed to download image: ${response.statusText}`,
      response.status
    );
  }

  const arrayBuffer = await response.arrayBuffer();
  const blob = new Blob([arrayBuffer], { 
    type: response.headers.get('content-type') || 'image/jpeg' 
  });

  // Validate file size
  if (blob.size > MAX_IMAGE_SIZE) {
    throw new ValidationError(
      `Image exceeds maximum size of ${MAX_IMAGE_SIZE / 1024 / 1024}MB`,
      'image.size',
      blob.size
    );
  }

  const supabase = await createClient();

  // Verify user is authenticated and matches userId
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user || user.id !== userId) {
    throw new StorageError('Unauthorized: User does not match', 401);
  }

  // Determine file extension from content type
  const contentType = blob.type || 'image/jpeg';
  const ext = contentType.includes('png') ? 'png' : 
              contentType.includes('webp') ? 'webp' : 'jpg';

  const fileName = `${userId}/${storyId}/${pageId}.${ext}`;
  const filePath = `${supabaseConfig.storage.images}/${fileName}`;

  console.log(`[Storage] Uploading image to Supabase: ${filePath}`);
  const { error: uploadError } = await supabase.storage
    .from(supabaseConfig.storage.images)
    .upload(filePath, blob, {
      cacheControl: '3600',
      upsert: true,
      contentType: blob.type,
    });

  if (uploadError) {
    throw new StorageError(
      `Failed to upload image: ${uploadError.message}`,
      (uploadError as any).statusCode,
      uploadError
    );
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from(supabaseConfig.storage.images).getPublicUrl(filePath);

  console.log(`[Storage] Image uploaded successfully: ${publicUrl}`);
  return publicUrl;
}

/**
 * Upload image to Supabase Storage
 * 
 * @param base64Data - Base64 encoded image data
 * @param storyId - Story ID
 * @param pageId - Page ID
 * @param userId - User ID (must match authenticated user)
 * @returns Public URL of the uploaded image
 * @throws {StorageError} If upload fails
 * @throws {ValidationError} If validation fails
 * 
 * @example
 * ```ts
 * const imageUrl = await uploadImage(base64Data, storyId, pageId, userId);
 * ```
 */
export async function uploadImage(
  base64Data: string,
  storyId: string,
  pageId: string,
  userId: string
): Promise<string> {
  // Validate inputs
  if (!base64Data || !storyId || !pageId || !userId) {
    throw new ValidationError('All parameters are required');
  }

  // Remove data URL prefix if present
  const base64 = base64Data.replace(/^data:image\/\w+;base64,/, '');

  // Convert base64 to blob
  // Use Buffer in Node.js environment, atob in browser-like environments
  let byteArray: Uint8Array;
  if (typeof Buffer !== 'undefined') {
    // Node.js environment
    byteArray = new Uint8Array(Buffer.from(base64, 'base64'));
  } else {
    // Browser-like environment
    const byteCharacters = atob(base64);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    byteArray = new Uint8Array(byteNumbers);
  }
  const blob = new Blob([byteArray], { type: 'image/png' });

  // Validate file size
  if (blob.size > MAX_IMAGE_SIZE) {
    throw new ValidationError(
      `Image exceeds maximum size of ${MAX_IMAGE_SIZE / 1024 / 1024}MB`,
      'image.size',
      blob.size
    );
  }

  const supabase = await createClient();

  // Verify user is authenticated and matches userId
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user || user.id !== userId) {
    throw new StorageError('Unauthorized: User does not match', 401);
  }

  const fileName = `${userId}/${storyId}/${pageId}.png`;
  const filePath = `${supabaseConfig.storage.images}/${fileName}`;

  const { error: uploadError } = await supabase.storage
    .from(supabaseConfig.storage.images)
    .upload(filePath, blob, {
      cacheControl: '3600',
      upsert: true,
      contentType: 'image/png',
    });

  if (uploadError) {
    throw new StorageError(
      `Failed to upload image: ${uploadError.message}`,
      (uploadError as any).statusCode,
      uploadError
    );
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from(supabaseConfig.storage.images).getPublicUrl(filePath);

  return publicUrl;
}

/**
 * Get audio URL from storage
 * 
 * @param userId - User ID
 * @param storyId - Story ID
 * @returns Public URL of the audio file, or null if not found
 * @throws {StorageError} If operation fails
 * 
 * @example
 * ```ts
 * const audioUrl = await getAudioUrl(userId, storyId);
 * ```
 */
export async function getAudioUrl(
  userId: string,
  storyId: string
): Promise<string | null> {
  if (!userId || !storyId) {
    throw new ValidationError('User ID and Story ID are required');
  }

  const supabase = await createClient();

  // Verify user is authenticated and matches userId
  const authenticatedUserId = await requireServerUserId();
  if (authenticatedUserId !== userId) {
    throw new StorageError('Unauthorized: User does not match', 401);
  }

  const { data, error } = await supabase.storage
    .from(supabaseConfig.storage.audio)
    .list(`${userId}/${storyId}`, {
      limit: 1,
      search: 'audio',
    });

  if (error) {
    throw new StorageError(
      `Failed to list audio files: ${error.message}`,
      (error as any).statusCode,
      error
    );
  }

  if (!data || data.length === 0) {
    return null;
  }

  const {
    data: { publicUrl },
  } = supabase.storage
    .from(supabaseConfig.storage.audio)
    .getPublicUrl(`${userId}/${storyId}/${data[0].name}`);

  return publicUrl;
}

/**
 * Get image URL from storage
 * 
 * @param userId - User ID
 * @param storyId - Story ID
 * @param pageId - Page ID
 * @returns Public URL of the image file, or null if not found
 * @throws {StorageError} If operation fails
 * 
 * @example
 * ```ts
 * const imageUrl = await getImageUrl(userId, storyId, pageId);
 * ```
 */
export async function getImageUrl(
  userId: string,
  storyId: string,
  pageId: string
): Promise<string | null> {
  if (!userId || !storyId || !pageId) {
    throw new ValidationError('User ID, Story ID, and Page ID are required');
  }

  const supabase = await createClient();

  // Verify user is authenticated and matches userId
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user || user.id !== userId) {
    throw new StorageError('Unauthorized: User does not match', 401);
  }

  const fileName = `${userId}/${storyId}/${pageId}.png`;
  const filePath = `${supabaseConfig.storage.images}/${fileName}`;

  const {
    data: { publicUrl },
  } = supabase.storage.from(supabaseConfig.storage.images).getPublicUrl(filePath);

  // Check if file exists
  const { error } = await supabase.storage
    .from(supabaseConfig.storage.images)
    .list(`${userId}/${storyId}`, {
      limit: 100,
    });

  if (error) {
    throw new StorageError(
      `Failed to check image: ${error.message}`,
      (error as any).statusCode,
      error
    );
  }

  return publicUrl;
}

/**
 * Delete audio from storage
 * 
 * @param storyId - Story ID
 * @param userId - User ID (must match authenticated user)
 * @throws {StorageError} If deletion fails
 * 
 * @example
 * ```ts
 * await deleteAudio(storyId, userId);
 * ```
 */
export async function deleteAudio(storyId: string, userId: string): Promise<void> {
  if (!storyId || !userId) {
    throw new ValidationError('Story ID and User ID are required');
  }

  const supabase = await createClient();

  // Verify user is authenticated and matches userId
  const authenticatedUserId = await requireServerUserId();
  if (authenticatedUserId !== userId) {
    throw new StorageError('Unauthorized: User does not match', 401);
  }

  const { data: files, error: listError } = await supabase.storage
    .from(supabaseConfig.storage.audio)
    .list(`${userId}/${storyId}`);

  if (listError) {
    throw new StorageError(
      `Failed to list audio files: ${listError.message}`,
      (listError as any).statusCode,
      listError
    );
  }

  if (!files || files.length === 0) {
    return; // Nothing to delete
  }

  const filePaths = files.map((file) => `${userId}/${storyId}/${file.name}`);

  const { error: deleteError } = await supabase.storage
    .from(supabaseConfig.storage.audio)
    .remove(filePaths);

  if (deleteError) {
    throw new StorageError(
      `Failed to delete audio: ${deleteError.message}`,
      (deleteError as any).statusCode,
      deleteError
    );
  }
}

/**
 * Delete image from storage
 * 
 * @param storyId - Story ID
 * @param pageId - Page ID
 * @param userId - User ID (must match authenticated user)
 * @throws {StorageError} If deletion fails
 * 
 * @example
 * ```ts
 * await deleteImage(storyId, pageId, userId);
 * ```
 */
export async function deleteImage(
  storyId: string,
  pageId: string,
  userId: string
): Promise<void> {
  if (!storyId || !pageId || !userId) {
    throw new ValidationError('Story ID, Page ID, and User ID are required');
  }

  const supabase = await createClient();

  // Verify user is authenticated and matches userId
  const authenticatedUserId = await requireServerUserId();
  if (authenticatedUserId !== userId) {
    throw new StorageError('Unauthorized: User does not match', 401);
  }

  const fileName = `${userId}/${storyId}/${pageId}.png`;
  const filePath = `${supabaseConfig.storage.images}/${fileName}`;

  const { error: deleteError } = await supabase.storage
    .from(supabaseConfig.storage.images)
    .remove([filePath]);

  if (deleteError) {
    throw new StorageError(
      `Failed to delete image: ${deleteError.message}`,
      (deleteError as any).statusCode,
      deleteError
    );
  }
}

/**
 * Delete all files for a story (audio and images)
 * 
 * @param storyId - Story ID
 * @param userId - User ID (must match authenticated user)
 * @throws {StorageError} If deletion fails
 * 
 * @example
 * ```ts
 * await deleteStoryFiles(storyId, userId);
 * ```
 */
export async function deleteStoryFiles(
  storyId: string,
  userId: string
): Promise<void> {
  // Delete audio
  try {
    await deleteAudio(storyId, userId);
  } catch (error) {
    // Log but don't fail if audio doesn't exist
    if (error instanceof StorageError && error.statusCode !== 404) {
      throw error;
    }
  }

  // Delete all images for the story
  const supabase = await createClient();

  const { data: files, error: listError } = await supabase.storage
    .from(supabaseConfig.storage.images)
    .list(`${userId}/${storyId}`);

  if (listError) {
    // Log but don't fail if listing fails
    console.error('Error listing images:', listError);
    return;
  }

  if (files && files.length > 0) {
    const filePaths = files.map((file) => `${userId}/${storyId}/${file.name}`);
    const { error: deleteError } = await supabase.storage
      .from(supabaseConfig.storage.images)
      .remove(filePaths);

    if (deleteError) {
      throw new StorageError(
        `Failed to delete story images: ${deleteError.message}`,
        (deleteError as any).statusCode,
        deleteError
      );
    }
  }
}

