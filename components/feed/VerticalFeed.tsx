'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { StoryCard } from './StoryCard';
import { VideoStoryCard } from './VideoStoryCard';
import { ImagePostFeedCard } from './ImagePostFeedCard';
import type { Story } from '@/types';
// FeedImagePost type definition
type FeedImagePost = {
  id: string;
  storyId: string;
  pageIndex: number;
  imageUrl: string;
  imagePrompt: string;
  format: 'square' | 'portrait';
  createdAt: string;
  creator_name?: string;
  creator_username?: string;
  creator_avatar?: string;
  creator_id?: string;
  likeCount?: number;
  commentCount?: number;
  bookmarkCount?: number;
};
import type { UnifiedFeedItem } from '@/app/feed/types';

interface VerticalFeedProps {
  items?: UnifiedFeedItem[]; // Unified feed items (preferred)
  stories?: Story[]; // Legacy support
  images?: FeedImagePost[]; // Legacy support
  onLoadMore?: () => void;
  hasMore?: boolean;
  isLoading?: boolean;
  onStoryChange?: (storyId: string) => void;
  onItemView?: (itemIndex: number, totalItems: number) => void; // For pre-composition triggers
  activeTab?: 'foryou' | 'following' | 'trending';
  isAuthenticated?: boolean;
}

export const VerticalFeed: React.FC<VerticalFeedProps> = ({
  items: unifiedItems,
  stories = [],
  images = [],
  onLoadMore,
  hasMore = false,
  isLoading = false,
  onStoryChange,
  onItemView,
  activeTab = 'foryou',
  isAuthenticated = false,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isScrolling, setIsScrolling] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const scrollTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Use unified items if provided, otherwise fall back to legacy combination
  const feedItems: UnifiedFeedItem[] = React.useMemo(() => {
    if (unifiedItems && unifiedItems.length > 0) {
      return unifiedItems;
    }

    // Legacy fallback: combine stories and images
    const legacyItems: UnifiedFeedItem[] = [];
    
    // Add stories as unified items
    stories.forEach(story => {
      if (story.id) {
        legacyItems.push({
          id: story.id,
          type: story.hasVideo && story.videoUrl ? 'video' : 'story',
          createdAt: story.createdAt || new Date().toISOString(),
          userId: story.userId || '',
          creatorName: story.creatorName || story.creator?.fullName,
          creatorAvatar: story.creatorAvatar || story.creator?.avatarUrl,
          creatorUsername: story.creator?.username,
          viewCount: story.viewCount || story.videoViews || 0,
          likeCount: story.likeCount || 0,
          commentCount: story.commentCount || 0,
          bookmarkCount: story.bookmarkCount || 0,
          trendingScore: story.trendingScore,
          story,
          isLiked: story.isLiked,
          isBookmarked: story.isBookmarked,
        });
      }
    });

    // Add images as unified items
    images.forEach(image => {
      if (image.id) {
        legacyItems.push({
          id: image.id,
          type: 'image',
          createdAt: image.createdAt,
          userId: image.userId,
          creatorName: image.creator_name,
          creatorAvatar: image.creator_avatar,
          creatorUsername: image.creator_username,
          trendingScore: image.trending_score,
          image,
        });
      }
    });

    // Sort by creation date (newest first) for legacy items
    legacyItems.sort((a, b) => {
      const aDate = new Date(a.createdAt).getTime();
      const bDate = new Date(b.createdAt).getTime();
      return bDate - aDate;
    });

    return legacyItems;
  }, [unifiedItems, stories, images]);

  // Reset currentIndex when feed items change or become empty
  useEffect(() => {
    if (feedItems.length === 0) {
      setCurrentIndex(0);
    } else if (currentIndex >= feedItems.length) {
      setCurrentIndex(0);
    }
  }, [feedItems.length, currentIndex]);

  // Handle scroll to snap to feed items
  useEffect(() => {
    // Don't set up scroll handlers if there are no items
    if (feedItems.length === 0) return;
    
    const container = containerRef.current;
    if (!container) return;

    const handleScroll = () => {
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }

      setIsScrolling(true);

      scrollTimeoutRef.current = setTimeout(() => {
        setIsScrolling(false);
        
        // Find the closest story card
        const cards = container.querySelectorAll('[data-story-index]');
        if (cards.length === 0) return;
        
        let closestIndex = 0;
        let closestDistance = Infinity;

        cards.forEach((card, index) => {
          const rect = card.getBoundingClientRect();
          const distance = Math.abs(rect.top);
          
          if (distance < closestDistance) {
            closestDistance = distance;
            closestIndex = index;
          }
        });

        if (closestIndex !== currentIndex && closestIndex < feedItems.length) {
          setCurrentIndex(closestIndex);
          const item = feedItems[closestIndex];
          if (onStoryChange && item.id) {
            onStoryChange(item.id);
          }
          // Trigger pre-composition check when viewing items
          if (onItemView) {
            onItemView(closestIndex, feedItems.length);
          }
        }
      }, 150);
    };

    container.addEventListener('scroll', handleScroll);
    return () => {
      container.removeEventListener('scroll', handleScroll);
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }
    };
  }, [currentIndex, feedItems, onStoryChange]);

  // Load more when near the end
  useEffect(() => {
    // Don't set up scroll handlers if there are no items
    if (feedItems.length === 0) return;
    if (!hasMore || isLoading || !onLoadMore) return;

    const container = containerRef.current;
    if (!container) return;

    const handleScroll = () => {
      const scrollBottom = container.scrollHeight - container.scrollTop - container.clientHeight;
      
      if (scrollBottom < 500) {
        onLoadMore();
      }
    };

    container.addEventListener('scroll', handleScroll);
    return () => container.removeEventListener('scroll', handleScroll);
  }, [hasMore, isLoading, onLoadMore, feedItems.length]);

  // Snap to current item on index change
  useEffect(() => {
    // Don't try to snap if there are no items
    if (feedItems.length === 0) return;
    if (isScrolling) return;

    const container = containerRef.current;
    if (!container) return;

    // Ensure currentIndex is valid
    if (currentIndex >= feedItems.length) {
      setCurrentIndex(0);
      return;
    }

    const currentCard = container.querySelector(`[data-story-index="${currentIndex}"]`) as HTMLElement;
    if (currentCard) {
      currentCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [currentIndex, isScrolling, feedItems.length]);

  const handleNext = () => {
    if (currentIndex < feedItems.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else if (hasMore && onLoadMore) {
      onLoadMore();
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  if (feedItems.length === 0 && !isLoading) {
    // Contextual messaging based on active tab
    const getEmptyStateContent = () => {
      switch (activeTab) {
        case 'following':
          if (!isAuthenticated) {
            return {
              icon: (
                <svg className="w-20 h-20 text-stone-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              ),
              title: 'Sign in to see stories from people you follow',
              description: 'Follow creators to see their latest stories in your feed',
              showAction: true,
            };
          }
          return {
            icon: (
              <svg className="w-20 h-20 text-stone-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
            ),
            title: 'No stories from people you follow',
            description: 'Start following creators to see their stories here',
            showAction: false,
          };
        case 'trending':
          return {
            icon: (
              <svg className="w-20 h-20 text-stone-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
              </svg>
            ),
            title: 'No trending stories right now',
            description: 'Check back soon to discover what\'s popular',
            showAction: false,
          };
        case 'foryou':
        default:
          if (!isAuthenticated) {
            return {
              icon: (
                <svg className="w-20 h-20 text-stone-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                </svg>
              ),
              title: 'Discover amazing stories',
              description: 'Sign in to get personalized story recommendations',
              showAction: true,
            };
          }
          return {
            icon: (
              <svg className="w-20 h-20 text-stone-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
              </svg>
            ),
            title: 'Your feed is empty',
            description: 'Follow more creators or check out trending stories',
            showAction: false,
          };
      }
    };

    const content = getEmptyStateContent();

    return (
      <div className="h-screen flex items-center justify-center bg-black">
        <div className="text-center px-6 max-w-md mx-auto animate-fade-in">
          {/* Icon with animated background */}
          <div className="relative mb-8 flex justify-center">
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-32 h-32 bg-stone-900 rounded-full opacity-50 animate-pulse"></div>
            </div>
            <div className="relative z-10 p-6 bg-stone-900/50 rounded-full backdrop-blur-sm border border-stone-800">
              {content.icon}
            </div>
          </div>

          {/* Title */}
          <h2 className="text-2xl font-semibold text-white mb-3">
            {content.title}
          </h2>

          {/* Description */}
          <p className="text-stone-400 text-base mb-8 leading-relaxed">
            {content.description}
          </p>

          {/* Action button for sign in */}
          {content.showAction && !isAuthenticated && (
            <Link
              href="/auth"
              className="inline-flex items-center px-6 py-3 bg-white text-black font-medium rounded-lg hover:bg-stone-100 transition-colors duration-200"
            >
              Sign In
              <svg className="w-5 h-5 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
              </svg>
            </Link>
          )}

          {/* Decorative elements */}
          <div className="mt-12 flex justify-center gap-2">
            {[...Array(3)].map((_, i) => (
              <div
                key={i}
                className="w-2 h-2 bg-stone-700 rounded-full animate-pulse"
                style={{ animationDelay: `${i * 0.2}s` }}
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="h-screen overflow-y-scroll snap-y snap-mandatory scrollbar-hide"
      style={{ scrollBehavior: 'smooth' }}
    >
      {feedItems.map((item, index) => {
        // Render based on unified item type
        if (item.type === 'image' && item.image) {
          return (
            <div
              key={`image-${item.id}`}
              data-story-index={index}
              className="h-screen snap-start snap-always"
            >
              <ImagePostFeedCard
                image={item.image}
                isActive={index === currentIndex && !isScrolling}
                onNext={index === feedItems.length - 1 ? handleNext : undefined}
                onPrev={index === 0 ? handlePrev : undefined}
              />
            </div>
          );
        }

        // Render video or story
        if (item.story) {
          const isVideo = item.type === 'video';
          
          return (
            <div
              key={`${item.type}-${item.id}`}
              data-story-index={index}
              className="h-screen snap-start snap-always"
            >
              {isVideo ? (
                <VideoStoryCard
                  story={item.story}
                  isActive={index === currentIndex && !isScrolling}
                  onNext={index === feedItems.length - 1 ? handleNext : undefined}
                  onPrev={index === 0 ? handlePrev : undefined}
                  onVideoEnd={() => {
                    if (index === feedItems.length - 1 && handleNext) {
                      handleNext();
                    }
                  }}
                />
              ) : (
                <StoryCard
                  story={item.story}
                  isActive={index === currentIndex && !isScrolling}
                  onNext={index === feedItems.length - 1 ? handleNext : undefined}
                  onPrev={index === 0 ? handlePrev : undefined}
                />
              )}
            </div>
          );
        }

        // Fallback for invalid items
        return null;
      })}

      {isLoading && (
        <div className="h-screen flex items-center justify-center bg-black">
          <div className="flex flex-col items-center justify-center">
            <div className="relative w-16 h-16 mb-6">
              <div className="absolute inset-0 border-4 border-stone-800 rounded-full"></div>
              <div 
                className="absolute inset-0 border-4 border-white rounded-full border-t-transparent animate-spin"
              ></div>
            </div>
            <h3 className="text-lg font-medium text-white mb-2">Loading more stories...</h3>
            <p className="text-stone-400 text-sm">Please wait</p>
          </div>
        </div>
      )}

      {!hasMore && feedItems.length > 0 && (
        <div className="h-screen flex items-center justify-center bg-black">
          <div className="text-center px-6 max-w-md mx-auto">
            <div className="mb-6 flex justify-center">
              <div className="w-16 h-16 bg-stone-900 rounded-full flex items-center justify-center border border-stone-800">
                <svg className="w-8 h-8 text-stone-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
            </div>
            <h3 className="text-xl font-semibold text-white mb-2">You're all caught up!</h3>
            <p className="text-stone-400">Check back later for new stories.</p>
          </div>
        </div>
      )}

      <style jsx>{`
        .scrollbar-hide {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }
        @keyframes fade-in {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-fade-in {
          animation: fade-in 0.5s ease-out;
        }
      `}</style>
    </div>
  );
};
