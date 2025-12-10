'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { LoadingState } from '@/components/LoadingState';
import { PublicStoryCard } from '@/components/PublicStoryCard';
import { FollowButton } from '@/components/social/FollowButton';
import { Button } from '@/components/Button';
import { useAuth } from '@/hooks/useAuth';
import { useProfile } from '@/hooks/useProfile';
import { useProfileStats } from '@/hooks/useProfileStats';
import { Avatar, StatsDisplay, EmptyState, ErrorState } from '@/components/ui';

export default function ProfilePage() {
  const params = useParams();
  const userId = params.userId as string;
  const { user } = useAuth();
  const { profile, stories, isLoading, error, isFollowing, handleFollowChange } = useProfile(userId);
  const stats = useProfileStats({
    storyCount: profile?.storyCount,
    followerCount: profile?.followerCount,
    followingCount: profile?.followingCount,
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center">
        <LoadingState status="Loading profile..." />
      </div>
    );
  }

  if (error || !profile) {
    return (
      <ErrorState
        title="Profile Not Found"
        message={error || 'The profile you are looking for does not exist.'}
        action={{
          label: 'Back to Discover',
          href: '/discover',
        }}
      />
    );
  }

  const isOwnProfile = user?.id === userId;
  const displayName = profile.username || profile.fullName || 'Anonymous';
  const username = profile.username;

  return (
    <div className="min-h-screen bg-stone-50">
      {/* TikTok-Style Profile Header */}
      <div className="bg-white border-b border-stone-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8">
          <div className="flex flex-col md:flex-row items-start gap-6 md:gap-8">
            {/* Large Avatar */}
            <div className="flex-shrink-0 mx-auto md:mx-0">
              <Avatar
                src={profile.avatarUrl}
                alt={displayName}
                size="xl"
                fallbackInitial={profile.fullName || profile.username}
                borderColor="border-indigo-100"
                borderWidth={4}
              />
            </div>

            {/* Profile Info - Vertical Layout */}
            <div className="flex-1 w-full">
              <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 mb-4">
                <div className="text-center md:text-left">
                  <h1 className="text-2xl md:text-3xl font-bold text-stone-900 mb-1">
                    {displayName}
                  </h1>
                  {profile.fullName && username && (
                    <p className="text-stone-600 text-sm md:text-base">@{username}</p>
                  )}
                </div>

                {/* Action Button */}
                <div className="flex justify-center md:justify-end">
                  {!isOwnProfile ? (
                    <FollowButton
                      userId={userId}
                      initialIsFollowing={isFollowing}
                      onFollowChange={handleFollowChange}
                    />
                  ) : (
                    <Link href="/stories">
                      <Button>Manage Stories</Button>
                    </Link>
                  )}
                </div>
              </div>

              {/* Bio */}
              {profile.bio && (
                <p className="text-stone-700 mb-4 text-center md:text-left text-sm md:text-base">
                  {profile.bio}
                </p>
              )}

              {/* Horizontal Stats Bar */}
              <div className="flex justify-center md:justify-start">
                <StatsDisplay stats={stats} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Stories Grid */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8">
        <h2 className="text-xl md:text-2xl font-bold text-stone-800 mb-4 md:mb-6">
          {isOwnProfile ? 'Your Stories' : 'Stories'}
        </h2>

        {stories.length === 0 ? (
          <EmptyState
            title="No stories yet"
            description={
              isOwnProfile
                ? "Create your first story to get started!"
                : "This user hasn't shared any stories yet."
            }
            action={
              isOwnProfile
                ? {
                    label: 'Create Story',
                    href: '/create',
                  }
                : undefined
            }
          />
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 md:gap-4">
            {stories.map((story) => (
              <PublicStoryCard key={story.id} story={story} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
