'use client';

/**
 * Profile Hook
 * 
 * Manages profile data loading including stories and drafts.
 * Uses centralized draft management for consistency.
 * 
 * @module hooks/useProfile
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import { getPublicProfileAction, getUserPublicStoriesAction, isFollowingAction, getUserImagePostsAction } from '@/app/actions/social';
import { getDraftsAction } from '@/app/actions/drafts';
import { useAuth } from '@/hooks/useAuth';
import type { UserProfile, Story } from '@/types';
import type { ImagePost } from '@/components/profile/ImagePostCard';

// ============================================================================
// Types
// ============================================================================

interface UseProfileReturn {
  profile: UserProfile | null;
  stories: Story[];
  drafts: Story[];
  images: ImagePost[];
  isLoading: boolean;
  error: string | null;
  isFollowing: boolean;
  isOwnProfile: boolean;
  refetch: () => Promise<void>;
  refetchDrafts: () => Promise<void>;
  refetchImages: () => Promise<void>;
  handleFollowChange: (newIsFollowing: boolean) => void;
}

// ============================================================================
// Hook Implementation
// ============================================================================

export function useProfile(userId: string): UseProfileReturn {
  const { user } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [stories, setStories] = useState<Story[]>([]);
  const [drafts, setDrafts] = useState<Story[]>([]);
  const [images, setImages] = useState<ImagePost[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFollowing, setIsFollowing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Computed: is viewing own profile
  const isOwnProfile = useMemo(() => user?.id === userId, [user?.id, userId]);

  /**
   * Load profile and public stories
   */
  const loadProfile = useCallback(async () => {
    if (!userId) return;

    setIsLoading(true);
    setError(null);

    try {
      const [profileResult, storiesResult] = await Promise.all([
        getPublicProfileAction(userId),
        getUserPublicStoriesAction(userId, 50, 0),
      ]);

      if (profileResult.error) {
        setError(profileResult.error);
      } else {
        setProfile(profileResult.profile as UserProfile | null);
      }

      if (storiesResult.error) {
        console.error('Failed to load stories:', storiesResult.error);
      } else {
        setStories(storiesResult.stories || []);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load profile');
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  /**
   * Load drafts (only for own profile)
   */
  const loadDrafts = useCallback(async () => {
    if (!isOwnProfile) {
      console.log('[useProfile] Skipping draft load - not own profile');
      return;
    }

    try {
      console.log('[useProfile] Loading drafts for user:', userId);
      const draftsResult = await getDraftsAction();
      
      if (!draftsResult.success || draftsResult.error) {
        console.error('[useProfile] Failed to load drafts:', draftsResult.error);
        setDrafts([]);
      } else {
        // Convert DraftWithMetadata to Story format for compatibility
        const stories = (draftsResult.data || []).map(draft => ({
          id: draft.id,
          title: draft.title,
          styleId: draft.styleId,
          audioId: draft.audioId,
          videoUrl: draft.videoUrl,
          videoThumbnailUrl: draft.videoThumbnailUrl,
          isPublic: false, // Drafts are not public
          hasVideo: draft.metadata.hasVideo,
          createdAt: draft.metadata.createdAt,
          updatedAt: draft.metadata.lastModified,
        } as Story));
        
        console.log('[useProfile] Loaded drafts:', stories.length, 'drafts');
        console.log('[useProfile] Draft details:', stories.map(s => ({ 
          id: s.id, 
          title: s.title, 
          isPublic: s.isPublic,
          hasVideo: s.hasVideo,
          videoUrl: s.videoUrl ? 'exists' : 'missing'
        })));
        setDrafts(stories);
      }
    } catch (err: any) {
      console.error('[useProfile] Error loading drafts:', err);
      setDrafts([]);
    }
  }, [isOwnProfile, userId]);

  /**
   * Load images (for all profiles)
   */
  const loadImages = useCallback(async () => {
    try {
      const imagesResult = await getUserImagePostsAction(userId, 50, 0);
      if (imagesResult.error) {
        console.error('Failed to load images:', imagesResult.error);
      } else {
        setImages(imagesResult.images || []);
      }
    } catch (err: any) {
      console.error('Failed to load images:', err);
    }
  }, [userId]);

  const checkFollowing = useCallback(async () => {
    if (!user || user.id === userId) return;

    try {
      const { isFollowing: following } = await isFollowingAction(userId);
      setIsFollowing(following);
    } catch (error) {
      console.error('Failed to check follow status:', error);
    }
  }, [user, userId]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    if (profile && user && user.id !== userId) {
      checkFollowing();
    }
  }, [profile, user, userId, checkFollowing]);

  useEffect(() => {
    // Load drafts if viewing own profile
    if (isOwnProfile && user?.id) {
      console.log('[useProfile] Loading drafts - isOwnProfile:', isOwnProfile, 'userId:', user.id);
      loadDrafts();
    } else {
      console.log('[useProfile] Skipping draft load - isOwnProfile:', isOwnProfile, 'user:', user?.id);
      setDrafts([]); // Clear drafts if not own profile
    }
  }, [isOwnProfile, loadDrafts, user?.id]);

  useEffect(() => {
    // Load images for all profiles
    loadImages();
  }, [loadImages]);

  /**
   * Handle follow state change with optimistic update
   */
  const handleFollowChange = useCallback(
    (newIsFollowing: boolean) => {
      setIsFollowing(newIsFollowing);
      if (profile) {
        setProfile({
          ...profile,
          followerCount: newIsFollowing
            ? (profile.followerCount || 0) + 1
            : Math.max(0, (profile.followerCount || 0) - 1),
        });
      }
    },
    [profile]
  );

  // ============================================================================
  // Return
  // ============================================================================

  return useMemo(
    () => ({
      profile,
      stories,
      drafts,
      images,
      isLoading,
      error,
      isFollowing,
      isOwnProfile,
      refetch: loadProfile,
      refetchDrafts: loadDrafts,
      refetchImages: loadImages,
      handleFollowChange,
    }),
    [
      profile,
      stories,
      drafts,
      images,
      isLoading,
      error,
      isFollowing,
      isOwnProfile,
      loadProfile,
      loadDrafts,
      loadImages,
      handleFollowChange,
    ]
  );
}
