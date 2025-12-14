/**
 * Feed Module Mappers
 *
 * Data transformation functions following the Mapper pattern.
 * Converts raw database responses to domain types.
 */

import type {
  CreatorInfo,
  FeedStory,
  FeedImagePost,
  RawStoryWithProfile,
  RawImageWithProfile,
  RpcImageResult,
  RpcMixedFeedItem,
} from '../types';

// =============================================================================
// Creator Mapping
// =============================================================================

/**
 * Extracts creator information from a profile object
 *
 * @param profile - Profile data from database
 * @param fallbackUserId - User ID to use if profile is missing
 * @returns Normalized creator information
 */
export function mapCreatorInfo(
  profile: {
    id?: string;
    full_name?: string | null;
    username?: string | null;
    avatar_url?: string | null;
  } | null | undefined,
  fallbackUserId: string
): CreatorInfo {
  return {
    creator_id: profile?.id ?? fallbackUserId,
    creator_name: profile?.full_name ?? null,
    creator_avatar: profile?.avatar_url ?? null,
    creator_username: profile?.username ?? null,
  };
}

// =============================================================================
// Story Mapping
// =============================================================================

/**
 * Maps a raw story with profile to a FeedStory
 *
 * @param story - Raw story data with joined profile
 * @returns FeedStory with creator information
 */
export function mapToFeedStory(story: RawStoryWithProfile): FeedStory {
  const { profiles, ...storyData } = story;
  const creatorInfo = mapCreatorInfo(profiles, story.user_id);

  return {
    ...storyData,
    ...creatorInfo,
  };
}

/**
 * Maps an array of raw stories to FeedStory array
 *
 * @param stories - Array of raw stories with profiles
 * @returns Array of FeedStory objects
 */
export function mapToFeedStories(stories: RawStoryWithProfile[]): FeedStory[] {
  return stories.map(mapToFeedStory);
}

/**
 * Maps a raw story with profile and adds trending score
 *
 * @param story - Raw story data with joined profile
 * @param trendingScore - Calculated trending score
 * @returns FeedStory with trending score
 */
export function mapToFeedStoryWithScore(
  story: RawStoryWithProfile,
  trendingScore: number
): FeedStory {
  return {
    ...mapToFeedStory(story),
    trending_score: trendingScore,
  };
}

// =============================================================================
// Image Mapping
// =============================================================================

/**
 * Maps raw image data to FeedImagePost
 *
 * @param image - Raw image data from database
 * @returns FeedImagePost with normalized fields
 */
export function mapToFeedImagePost(image: RawImageWithProfile): FeedImagePost | null {
  // Validate image URL before mapping
  if (!image.image_url || typeof image.image_url !== 'string' || image.image_url.trim() === '') {
    console.warn('Image has invalid URL, skipping:', {
      id: image.id,
      storyId: image.story_id,
      pageIndex: image.page_index,
    });
    return null;
  }
  
  // Basic URL validation - must start with http:// or https://
  if (!image.image_url.startsWith('http://') && !image.image_url.startsWith('https://')) {
    console.warn('Image has non-HTTP URL, skipping:', {
      id: image.id,
      storyId: image.story_id,
      pageIndex: image.page_index,
      imageUrl: image.image_url.substring(0, 50),
    });
    return null;
  }

  const creatorInfo = mapCreatorInfo(image.profiles, image.user_id);

  return {
    id: image.id,
    storyId: image.story_id,
    userId: image.user_id,
    pageIndex: image.page_index,
    imagePrompt: image.image_prompt,
    styleModifier: image.style_modifier,
    finalPrompt: '',
    imageUrl: image.image_url,
    format: image.format as 'square' | 'portrait',
    model: '',
    generationTimeMs: null,
    createdAt: image.created_at,
    storyTitle: image.stories?.title ?? undefined,
    ...creatorInfo,
  };
}

/**
 * Maps RPC image result to FeedImagePost
 *
 * @param image - Image data from RPC function
 * @returns FeedImagePost with normalized fields, or null if URL is invalid
 */
export function mapRpcToFeedImagePost(image: RpcImageResult): FeedImagePost | null {
  // Validate image URL before mapping
  if (!image.image_url || typeof image.image_url !== 'string' || image.image_url.trim() === '') {
    console.warn('RPC image has invalid URL, skipping:', {
      id: image.id,
      storyId: image.story_id,
      pageIndex: image.page_index,
    });
    return null;
  }
  
  // Basic URL validation - must start with http:// or https://
  if (!image.image_url.startsWith('http://') && !image.image_url.startsWith('https://')) {
    console.warn('RPC image has non-HTTP URL, skipping:', {
      id: image.id,
      storyId: image.story_id,
      pageIndex: image.page_index,
      imageUrl: image.image_url.substring(0, 50),
    });
    return null;
  }

  return {
    id: image.id,
    storyId: image.story_id,
    userId: image.user_id,
    pageIndex: image.page_index,
    imagePrompt: image.image_prompt,
    styleModifier: image.style_modifier,
    finalPrompt: '',
    imageUrl: image.image_url,
    format: image.format as 'square' | 'portrait',
    model: '',
    generationTimeMs: null,
    createdAt: image.created_at,
    storyTitle: image.story_title ?? undefined,
    creator_id: image.user_id,
    creator_name: image.creator_name ?? null,
    creator_avatar: image.creator_avatar ?? null,
    creator_username: image.creator_username ?? null,
    trending_score: image.trending_score,
  };
}

/**
 * Maps an array of raw images to FeedImagePost array
 *
 * @param images - Array of raw images with profiles
 * @returns Array of FeedImagePost objects (invalid images are filtered out)
 */
export function mapToFeedImagePosts(images: RawImageWithProfile[]): FeedImagePost[] {
  return images
    .map(mapToFeedImagePost)
    .filter((img): img is FeedImagePost => img !== null);
}

/**
 * Maps an array of RPC image results to FeedImagePost array
 *
 * @param images - Array of images from RPC function
 * @returns Array of FeedImagePost objects (invalid images are filtered out)
 */
export function mapRpcToFeedImagePosts(images: RpcImageResult[]): FeedImagePost[] {
  return images
    .map(mapRpcToFeedImagePost)
    .filter((img): img is FeedImagePost => img !== null);
}

// =============================================================================
// Mixed Feed Mapping
// =============================================================================

/**
 * Maps RPC mixed feed item to appropriate type
 *
 * @param item - Raw item from mixed feed RPC
 * @returns Either FeedStory or FeedImagePost with type discriminator
 */
export function mapMixedFeedItem(
  item: RpcMixedFeedItem
): FeedStory | (FeedImagePost & { type: 'image' }) {
  const creatorInfo: CreatorInfo = {
    creator_id: item.user_id,
    creator_name: item.creator_name,
    creator_avatar: item.creator_avatar,
    creator_username: item.creator_username,
  };

  if (item.item_type === 'image') {
    return {
      id: item.item_id,
      storyId: item.item_id,
      userId: item.user_id,
      pageIndex: 0,
      imagePrompt: item.title,
      styleModifier: null,
      finalPrompt: '',
      imageUrl: item.image_url ?? '',
      format: 'portrait' as const,
      model: '',
      generationTimeMs: null,
      createdAt: item.created_at,
      storyTitle: item.title,
      trending_score: item.trending_score,
      type: 'image' as const,
      ...creatorInfo,
    };
  }

  // Story type
  return {
    id: item.item_id,
    user_id: item.user_id,
    title: item.title,
    video_url: item.video_url,
    video_thumbnail_url: item.image_url,
    created_at: item.created_at,
    view_count: item.view_count,
    like_count: item.like_count,
    trending_score: item.trending_score,
    has_video: !!item.video_url,
    is_public: true,
    ...creatorInfo,
  } as FeedStory;
}

/**
 * Maps an array of RPC mixed feed items
 *
 * @param items - Array of items from mixed feed RPC
 * @returns Array of typed feed items
 */
export function mapMixedFeedItems(
  items: RpcMixedFeedItem[]
): Array<FeedStory | (FeedImagePost & { type: 'image' })> {
  return items.map(mapMixedFeedItem);
}
