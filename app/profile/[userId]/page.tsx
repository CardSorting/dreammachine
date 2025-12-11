'use client';

import React, { useState, useMemo } from 'react';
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
import { Header } from '@/components/Header';

type ProfileTab = 'videos' | 'stories';

export default function ProfilePage() {
  const params = useParams();
  const userId = params.userId as string;
  const { user } = useAuth();
  const { profile, stories, isLoading, error, isFollowing, handleFollowChange } = useProfile(userId);
  const [activeTab, setActiveTab] = useState<ProfileTab>('stories');
  const stats = useProfileStats({
    storyCount: profile?.storyCount,
    followerCount: profile?.followerCount,
    followingCount: profile?.followingCount,
  });

  // Filter stories based on active tab
  const filteredStories = useMemo(() => {
    if (activeTab === 'videos') {
      return stories.filter(s => s.hasVideo && s.videoUrl);
    } else {
      return stories.filter(s => !s.hasVideo || !s.videoUrl);
    }
  }, [stories, activeTab]);

  // Calculate counts for each tab
  const videoCount = useMemo(() => 
    stories.filter(s => s.hasVideo && s.videoUrl).length,
    [stories]
  );
  const storyCount = useMemo(() => 
    stories.filter(s => !s.hasVideo || !s.videoUrl).length,
    [stories]
  );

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
  const displayName = profile.fullName || profile.username || 'Anonymous';
  const username = profile.username;

  return (
    <div className="min-h-screen bg-stone-50">
      <Header />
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
                  {profile.fullName && (
                    <h1 className="text-2xl md:text-3xl font-bold text-stone-900 mb-1">
                      {profile.fullName}
                    </h1>
                  )}
                  {username && (
                    <p className="text-stone-600 text-base md:text-lg font-medium">
                      @{username}
                    </p>
                  )}
                  {!profile.fullName && !username && (
                    <h1 className="text-2xl md:text-3xl font-bold text-stone-900 mb-1">
                      {displayName}
                    </h1>
                  )}
                </div>

                {/* Action Button */}
                <div className="flex justify-center md:justify-end gap-3">
                  {!isOwnProfile ? (
                    <FollowButton
                      userId={userId}
                      initialIsFollowing={isFollowing}
                      onFollowChange={handleFollowChange}
                    />
                  ) : (
                    <>
                      <Link href="/profile/settings">
                        <Button variant="outline">Edit Profile</Button>
                      </Link>
                      <Link href="/dashboard">
                        <Button>Manage Stories</Button>
                      </Link>
                    </>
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

      {/* Tab Navigation */}
      <div className="bg-white border-b border-stone-200 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-center md:justify-start gap-8">
            <button
              onClick={() => setActiveTab('videos')}
              className={`
                py-4 px-2 text-sm md:text-base font-semibold transition-colors relative
                ${activeTab === 'videos'
                  ? 'text-indigo-600'
                  : 'text-stone-500 hover:text-stone-700'
                }
              `}
              aria-label="View videos"
              aria-selected={activeTab === 'videos'}
            >
              Videos {videoCount > 0 && (
                <span className="ml-1 text-xs font-normal">
                  ({videoCount})
                </span>
              )}
              {activeTab === 'videos' && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600" />
              )}
            </button>
            <button
              onClick={() => setActiveTab('stories')}
              className={`
                py-4 px-2 text-sm md:text-base font-semibold transition-colors relative
                ${activeTab === 'stories'
                  ? 'text-indigo-600'
                  : 'text-stone-500 hover:text-stone-700'
                }
              `}
              aria-label="View stories"
              aria-selected={activeTab === 'stories'}
            >
              Stories {storyCount > 0 && (
                <span className="ml-1 text-xs font-normal">
                  ({storyCount})
                </span>
              )}
              {activeTab === 'stories' && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Content Grid */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8">
        {activeTab === 'videos' ? (
          // Videos Tab Content
          filteredStories.length === 0 ? (
            <EmptyState
              title="No videos yet"
              description={
                isOwnProfile
                  ? "Export your stories as videos to share them here!"
                  : "This user hasn't published any videos yet."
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
              {filteredStories.map((story) => (
                <PublicStoryCard key={story.id} story={story} />
              ))}
            </div>
          )
        ) : (
          // Stories Tab Content
          filteredStories.length === 0 ? (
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
              {filteredStories.map((story) => (
                <PublicStoryCard key={story.id} story={story} />
              ))}
            </div>
          )
        )}
      </div>
    </div>
  );
}
