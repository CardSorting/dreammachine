'use client';

import React, { useState, useMemo, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ProgressDisplay } from '@/components/ui/ProgressDisplay';
import { PublicStoryCard } from '@/components/PublicStoryCard';
import { EnhancedStoryCard } from '@/components/dashboard/EnhancedStoryCard';
import { FollowButton } from '@/components/social/FollowButton';
import { Button } from '@/components/Button';
import { useAuth } from '@/hooks/useAuth';
import { useProfile } from '@/hooks/useProfile';
import { useProfileStats } from '@/hooks/useProfileStats';
import { useDraftManagement, useDraftClickHandler } from '@/hooks/useDraftManagement';
import { Avatar } from '@/components/ui/Avatar';
import { StatsDisplay } from '@/components/ui/StatsDisplay';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Header } from '@/components/Header';
import { ImagePostCard } from '@/components/profile/ImagePostCard';

type ProfileTab = 'videos' | 'images' | 'drafts';

export default function ProfilePageClient() {
  const params = useParams();
  const userId = params.userId as string;
  const { user } = useAuth();
  const { profile, stories, drafts, images, isLoading, error, isFollowing, handleFollowChange, refetch, refetchDrafts, refetchImages } = useProfile(userId);
  const isOwnProfile = user?.id === userId;
  const [activeTab, setActiveTab] = useState<ProfileTab>(isOwnProfile ? 'drafts' : 'videos');
  
  // Use centralized draft management hook
  const {
    operationState,
    handleEdit: handleEditDraft,
    handleDelete: handleDeleteDraft,
    handleDuplicate: handleDuplicateDraft,
    handleToggleVisibility,
  } = useDraftManagement({
    onRefresh: refetchDrafts,
    onRefreshPublic: refetch,
  });

  // Extract operation states for backward compatibility with EnhancedStoryCard
  const { deletingId, duplicatingId, togglingId } = operationState;

  // Handle tab switch after publishing
  const handleVisibilityToggle = useCallback(
    async (storyId: string, isPublic: boolean) => {
      const success = await handleToggleVisibility(storyId, isPublic);
      if (success && isPublic) {
        // Switch to videos tab after publishing
        setTimeout(() => setActiveTab('videos'), 1000);
      }
    },
    [handleToggleVisibility]
  );

  // Click handler for draft cards
  const handleDraftClick = useDraftClickHandler(handleEditDraft);

  const stats = useProfileStats({
    storyCount: profile?.storyCount,
    followerCount: profile?.followerCount,
    followingCount: profile?.followingCount,
  });

  // Filter videos (only public stories with videos)
  const videos = useMemo(() => 
    stories.filter(s => s.hasVideo && s.videoUrl),
    [stories]
  );

  // Calculate counts for each tab
  const videoCount = useMemo(() => videos.length, [videos]);
  const imageCount = useMemo(() => images.length, [images]);
  const draftCount = useMemo(() => drafts.length, [drafts]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center">
        <ProgressDisplay status="Loading profile..." variant="spinner" size="lg" />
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
          href: '/feed',
        }}
      />
    );
  }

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
                  <h1 className="text-2xl md:text-3xl font-bold text-stone-900 mb-1">
                    {profile.fullName || displayName}
                  </h1>
                  {username && (
                    <p className="text-stone-600 text-base md:text-lg font-medium">
                      @{username}
                    </p>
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
                      <Link href="/feed">
                        <Button>View Feed</Button>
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
              onClick={() => setActiveTab('images')}
              className={`
                py-4 px-2 text-sm md:text-base font-semibold transition-colors relative
                ${activeTab === 'images'
                  ? 'text-indigo-600'
                  : 'text-stone-500 hover:text-stone-700'
                }
              `}
              aria-label="View images"
              aria-selected={activeTab === 'images'}
            >
              Images {imageCount > 0 && (
                <span className="ml-1 text-xs font-normal">
                  ({imageCount})
                </span>
              )}
              {activeTab === 'images' && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600" />
              )}
            </button>
            {isOwnProfile && (
              <button
                onClick={() => setActiveTab('drafts')}
                className={`
                  py-4 px-2 text-sm md:text-base font-semibold transition-colors relative
                  ${activeTab === 'drafts'
                    ? 'text-indigo-600'
                    : 'text-stone-500 hover:text-stone-700'
                  }
                `}
                aria-label="View drafts"
                aria-selected={activeTab === 'drafts'}
              >
                Drafts {draftCount > 0 && (
                  <span className="ml-1 text-xs font-normal">
                    ({draftCount})
                  </span>
                )}
                {activeTab === 'drafts' && (
                  <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600" />
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Content Grid */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8">
        {activeTab === 'videos' ? (
          // Videos Tab Content
          videos.length === 0 ? (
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
              {videos.map((story) => (
                <PublicStoryCard key={story.id} story={story} />
              ))}
            </div>
          )
        ) : activeTab === 'images' ? (
          // Images Tab Content
          images.length === 0 ? (
            <EmptyState
              title="No images yet"
              description={
                isOwnProfile
                  ? "Images from your video generations will appear here automatically!"
                  : "This user hasn't generated any images yet."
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
              {images.map((image) => (
                <ImagePostCard key={image.id} image={image} />
              ))}
            </div>
          )
        ) : (
          // Drafts Tab Content (only visible for own profile)
          drafts.length === 0 ? (
            <EmptyState
              title="No drafts yet"
              description="Create and save stories as drafts to manage them here."
              action={{
                label: 'Create Story',
                href: '/create',
              }}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
              {drafts.map((story) => (
                <div
                  key={story.id}
                  onClick={(e) => handleDraftClick(e, story.id!)}
                  className="cursor-pointer transition-transform hover:scale-[1.02]"
                >
                  <EnhancedStoryCard
                    story={story}
                    onDelete={handleDeleteDraft}
                    onToggleVisibility={handleVisibilityToggle}
                    onDuplicate={handleDuplicateDraft}
                    deletingId={deletingId}
                    togglingId={togglingId}
                    duplicatingId={duplicatingId}
                  />
                </div>
              ))}
            </div>
          )
        )}
      </div>
    </div>
  );
}
