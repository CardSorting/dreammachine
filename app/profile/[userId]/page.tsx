'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { LoadingState } from '@/components/LoadingState';
import { PublicStoryCard } from '@/components/PublicStoryCard';
import { FollowButton } from '@/components/social/FollowButton';
import { getPublicProfileAction, getUserPublicStoriesAction, isFollowingAction } from '@/app/actions/social';
import { useAuth } from '@/hooks/useAuth';
import type { UserProfile, Story } from '@/types';
import Link from 'next/link';

export default function ProfilePage() {
  const params = useParams();
  const userId = params.userId as string;
  const { user } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [stories, setStories] = useState<Story[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFollowing, setIsFollowing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (userId) {
      loadProfile();
    }
  }, [userId]);

  useEffect(() => {
    if (profile && user && user.id !== userId) {
      checkFollowing();
    }
  }, [profile, user, userId]);

  const loadProfile = async () => {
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
  };

  const checkFollowing = async () => {
    if (!user) return;

    try {
      const { isFollowing: following } = await isFollowingAction(userId);
      setIsFollowing(following);
    } catch (error) {
      console.error('Failed to check follow status:', error);
    }
  };

  const handleFollowChange = (newIsFollowing: boolean) => {
    setIsFollowing(newIsFollowing);
    if (profile) {
      setProfile({
        ...profile,
        followerCount: newIsFollowing
          ? (profile.followerCount || 0) + 1
          : Math.max(0, (profile.followerCount || 0) - 1),
      });
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center">
        <LoadingState status="Loading profile..." />
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-8 bg-white rounded-2xl shadow-xl border border-red-100">
          <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h3 className="text-xl font-bold text-stone-800 mb-2">Profile Not Found</h3>
          <p className="text-stone-600 mb-6">{error || 'The profile you are looking for does not exist.'}</p>
          <Link href="/discover">
            <button className="px-6 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors">
              Back to Discover
            </button>
          </Link>
        </div>
      </div>
    );
  }

  const isOwnProfile = user?.id === userId;

  return (
    <div className="min-h-screen bg-stone-50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Profile Header */}
        <div className="bg-white rounded-2xl shadow-sm border border-stone-200 p-8 mb-6">
          <div className="flex flex-col md:flex-row items-center md:items-start gap-6">
            {/* Avatar */}
            <div className="flex-shrink-0">
              {profile.avatarUrl ? (
                <img
                  src={profile.avatarUrl}
                  alt={profile.fullName || profile.username || 'Profile'}
                  className="w-24 h-24 rounded-full border-4 border-indigo-100"
                />
              ) : (
                <div className="w-24 h-24 rounded-full bg-indigo-500 border-4 border-indigo-100 flex items-center justify-center">
                  <span className="text-3xl text-white font-bold">
                    {profile.fullName?.charAt(0).toUpperCase() || profile.username?.charAt(0).toUpperCase() || '?'}
                  </span>
                </div>
              )}
            </div>

            {/* Profile Info */}
            <div className="flex-1 text-center md:text-left">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-4">
                <div>
                  <h1 className="text-3xl font-bold text-stone-800 mb-2">
                    {profile.username || profile.fullName || 'Anonymous'}
                  </h1>
                  {profile.fullName && profile.username && (
                    <p className="text-stone-600">@{profile.username}</p>
                  )}
                </div>
                {!isOwnProfile && (
                  <FollowButton
                    userId={userId}
                    initialIsFollowing={isFollowing}
                    onFollowChange={handleFollowChange}
                  />
                )}
                {isOwnProfile && (
                  <Link href="/stories">
                    <button className="px-6 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors">
                      Manage Stories
                    </button>
                  </Link>
                )}
              </div>

              {profile.bio && (
                <p className="text-stone-700 mb-4">{profile.bio}</p>
              )}

              {/* Stats */}
              <div className="flex items-center gap-6">
                <div className="text-center">
                  <div className="text-2xl font-bold text-stone-800">{profile.storyCount || 0}</div>
                  <div className="text-sm text-stone-600">Stories</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-stone-800">{profile.followerCount || 0}</div>
                  <div className="text-sm text-stone-600">Followers</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-stone-800">{profile.followingCount || 0}</div>
                  <div className="text-sm text-stone-600">Following</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Stories Grid */}
        <div>
          <h2 className="text-2xl font-bold text-stone-800 mb-4">
            {isOwnProfile ? 'Your Stories' : 'Stories'}
          </h2>
          
          {stories.length === 0 ? (
            <div className="bg-white rounded-xl shadow-sm border border-stone-200 p-12 text-center">
              <div className="w-16 h-16 bg-stone-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-stone-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-stone-800 mb-2">No stories yet</h3>
              <p className="text-stone-600">
                {isOwnProfile
                  ? "Create your first story to get started!"
                  : "This user hasn't shared any stories yet."
                }
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {stories.map((story) => (
                <PublicStoryCard key={story.id} story={story} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
