'use client';

/**
 * Profile Hook
 * 
 * Manages profile data loading including stories and images.
 * 
 * @module hooks/useProfile
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import { getPublicProfileAction, getUserPublicStoriesAction, getUserImagePostsAction } from '@/app/actions/social';
import { useAuth } from '@/contexts/AuthContext';
import type { UserProfile, Story } from '@/types';
import type { ImagePost } from '@/components/profile/ImagePostCard';

// ============================================================================
// Types
// ============================================================================

interface UseProfileReturn {
  profile: UserProfile | null;
  stories: Story[];
  images: ImagePost[];
  isLoading: boolean;
  error: string | null;
  isOwnProfile: boolean;
  refetch: () => Promise<void>;
  refetchImages: () => Promise<void>;
}

// ============================================================================
// Hook Implementation
// ============================================================================

export function useProfile(userId: string): UseProfileReturn {
  const { user } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [stories, setStories] = useState<Story[]>([]);
  const [images, setImages] = useState<ImagePost[]>([]);
  const [isLoading, setIsLoading] = useState(true);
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

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    // Load images for all profiles
    loadImages();
  }, [loadImages]);

  // ============================================================================
  // Return
  // ============================================================================

  return useMemo(
    () => ({
      profile,
      stories,
      images,
      isLoading,
      error,
      isOwnProfile,
      refetch: loadProfile,
      refetchImages: loadImages,
    }),
    [
      profile,
      stories,
      images,
      isLoading,
      error,
      isOwnProfile,
      loadProfile,
      loadImages,
    ]
  );
}
