/**
 * Story Image Service
 * Handles image upload and processing for story pages
 */

import { uploadImage } from '@/services/storage/storyStorage';
import { needsImageUpload } from '@/utils/imageUtils';
import type { Story, StoryPage } from '@/types';

/**
 * Result of image upload operation
 */
export interface ImageUploadResult {
  success: boolean;
  imageUrl?: string;
  error?: string;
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
   */
  private async uploadPageImage(
    page: StoryPage,
    storyId: string,
    userId: string,
    repository: {
      updatePageImage: (storyId: string, pageNumber: number, imageUrl: string) => Promise<void>;
    }
  ): Promise<void> {
    if (!page.imageData) {
      return;
    }

    const pageId = `page-${page.pageNumber}`;
    const imageUrl = await uploadImage(page.imageData, storyId, pageId, userId);

    // Update database
    await repository.updatePageImage(storyId, page.pageNumber, imageUrl);

    // Update story object so it's returned to the client
    // This prevents images from being regenerated on subsequent visits
    page.imageData = imageUrl;
  }
}

/**
 * Factory function to create a StoryImageService instance
 */
export function createStoryImageService(): StoryImageService {
  return new StoryImageService();
}
