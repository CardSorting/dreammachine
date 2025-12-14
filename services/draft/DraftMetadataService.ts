/**
 * Draft Metadata Service
 * 
 * Handles computation of draft metadata and status
 * Separated concerns for metadata logic
 * 
 * @module services/draft/DraftMetadataService
 */

import type { Story } from '@/types';
import type {
  IDraftMetadataService,
  DraftStatus,
  DraftMetadata,
  DraftWithMetadata,
} from './types';

/**
 * Service for computing draft metadata
 * Implements business logic for determining draft status and metadata
 */
export class DraftMetadataService implements IDraftMetadataService {
  /**
   * Compute draft status from story data
   * 
   * Status logic:
   * - published: Story is public
   * - ready: Has video and video URL (can be published)
   * - incomplete: Missing required data
   */
  computeStatus(story: Story): DraftStatus {
    // Published stories are always "published" status
    if (story.isPublic) {
      return 'published';
    }

    // Ready if has video with URL
    if (story.hasVideo && story.videoUrl) {
      return 'ready';
    }

    // Otherwise incomplete
    return 'incomplete';
  }

  /**
   * Compute full metadata from story data
   * 
   * Includes status, flags for content availability, and timestamps
   */
  computeMetadata(story: Story): DraftMetadata {
    return {
      status: this.computeStatus(story),
      hasVideo: Boolean(story.hasVideo && story.videoUrl),
      hasAudio: Boolean(story.audioId),
      hasThumbnail: Boolean(story.videoThumbnailUrl),
      lastModified: story.updatedAt || story.createdAt || new Date().toISOString(),
      createdAt: story.createdAt || new Date().toISOString(),
    };
  }

  /**
   * Convert story to draft with metadata
   * 
   * Transforms a Story object into a DraftWithMetadata object
   * with computed metadata attached
   */
  storyToDraft(story: Story): DraftWithMetadata {
    if (!story.id) {
      throw new Error('Story must have an id to be converted to draft');
    }

    return {
      id: story.id,
      title: story.title,
      styleId: story.styleId,
      audioId: story.audioId,
      videoUrl: story.videoUrl,
      videoThumbnailUrl: story.videoThumbnailUrl,
      metadata: this.computeMetadata(story),
    };
  }

  /**
   * Batch convert stories to drafts with metadata
   * 
   * Efficiently processes multiple stories
   */
  storiesToDrafts(stories: Story[]): DraftWithMetadata[] {
    return stories
      .filter(story => story.id !== undefined)
      .map(story => this.storyToDraft(story));
  }
}

/**
 * Singleton instance of DraftMetadataService
 * Reuse same instance across the application
 */
export const draftMetadataService = new DraftMetadataService();
