/**
 * Story Image Service
 * Handles image upload and processing for story pages
 */

import { uploadImage, uploadImageFromUrl } from '@/services/storage/storyStorage';
import { needsImageUpload, isReplicateUrl } from '@/utils/imageUtils';
import type { Story, StoryPage } from '@/types';

/**
 * Result of image upload operation
 */
export interface ImageUploadResult {
  readonly success: boolean;
  readonly imageUrl?: string;
  readonly error?: string;
}

/**
 * Story Image Service
 * Manages image uploads for story pages
 */
export class StoryImageService {
  /**
   * Upload images for story pages that need upload
   * Updates both the database and the story object
   */
  async uploadStoryImages(
    story: Story,
    storyId: string,
    userId: string,
    repository: {
      updatePageImage: (storyId: string, pageNumber: number, imageUrl: string) => Promise<void>;
    }
  ): Promise<void> {
    const uploadPromises: Promise<void>[] = [];

    for (const page of story.pages) {
      if (needsImageUpload(page.imageData)) {
        uploadPromises.push(
          this.uploadPageImage(page, storyId, userId, repository).catch((error) => {
            // Log but don't fail - image upload is non-critical
            console.error(`Error uploading image for page ${page.pageNumber}:`, error);
          })
        );
      }
    }

    // Execute uploads in parallel but don't fail if individual uploads fail
    await Promise.allSettled(uploadPromises);
  }

  /**
   * Upload a single page image
   * Handles both base64 data and Replicate URLs
   */
  private async uploadPageImage(
    page: StoryPage,
    storyId: string,
    userId: string,
    repository: {
      updatePageImage: (storyId: string, pageNumber: number, imageUrl: string) => Promise<void>;
    }
  ): Promise<void> {
    const imageData = page.imageData;
    if (!imageData) {
      return;
    }

    const pageId = `page-${page.pageNumber}`;
    let imageUrl: string;

    // Check if it's a Replicate URL (needs download and upload)
    if (isReplicateUrl(imageData)) {
      console.log(`[StoryImageService] Uploading Replicate URL to Supabase for page ${page.pageNumber}`);
      imageUrl = await uploadImageFromUrl(imageData, storyId, pageId, userId);
    } else {
      // Base64 data - upload directly
      imageUrl = await uploadImage(imageData, storyId, pageId, userId);
    }

    // Update database
    await repository.updatePageImage(storyId, page.pageNumber, imageUrl);

    // Update story object so it's returned to the client
    // This prevents images from being regenerated on subsequent visits
    page.imageData = imageUrl;
  }
}

