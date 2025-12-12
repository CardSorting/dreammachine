'use client';

import { useState, useEffect, useCallback } from 'react';
import { getPublicProfileAction, getUserPublicStoriesAction, isFollowingAction } from '@/app/actions/social';
import { getUserDraftsAction } from '@/app/actions/stories';
import { useAuth } from '@/hooks/useAuth';
import type { UserProfile, Story } from '@/types';

interface UseProfileReturn {
  profile: UserProfile | null;
  stories: Story[];
  drafts: Story[];
  isLoading: boolean;
  error: string | null;
  isFollowing: boolean;
  refetch: () => Promise<void>;
  refetchDrafts: () => Promise<void>;
  handleFollowChange: (newIsFollowing: boolean) => void;
}

export function useProfile(userId: string): UseProfileReturn {
  const { user } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [stories, setStories] = useState<Story[]>([]);
  const [drafts, setDrafts] = useState<Story[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFollowing, setIsFollowing] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  const loadDrafts = useCallback(async () => {
    if (!userId || !user || user.id !== userId) return;

    try {
      const draftsResult = await getUserDraftsAction();
      if (draftsResult.error) {
        console.error('Failed to load drafts:', draftsResult.error);
      } else {
        setDrafts(draftsResult.stories || []);
      }
    } catch (err: any) {
      console.error('Failed to load drafts:', err);
    }
  }, [userId, user]);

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
    if (user && user.id === userId) {
      loadDrafts();
    }
  }, [user, userId, loadDrafts]);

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

  return {
    profile,
    stories,
    drafts,
    isLoading,
    error,
    isFollowing,
    refetch: loadProfile,
    refetchDrafts: loadDrafts,
    handleFollowChange,
  };
}
