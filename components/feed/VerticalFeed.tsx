'use client';

import React, { useState, useEffect, useRef } from 'react';
import { StoryCard } from './StoryCard';
import { VideoStoryCard } from './VideoStoryCard';
import { LoadingState } from '@/components/LoadingState';
import type { Story } from '@/types';

interface VerticalFeedProps {
  stories: Story[];
  onLoadMore?: () => void;
  hasMore?: boolean;
  isLoading?: boolean;
  onStoryChange?: (storyId: string) => void;
}

export const VerticalFeed: React.FC<VerticalFeedProps> = ({
  stories,
  onLoadMore,
  hasMore = false,
  isLoading = false,
  onStoryChange,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isScrolling, setIsScrolling] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const scrollTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Reset currentIndex when stories change or become empty
  useEffect(() => {
    if (stories.length === 0) {
      setCurrentIndex(0);
    } else if (currentIndex >= stories.length) {
      setCurrentIndex(0);
    }
  }, [stories.length, currentIndex]);

  // Handle scroll to snap to stories
  useEffect(() => {
    // Don't set up scroll handlers if there are no stories
    if (stories.length === 0) return;
    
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

        if (closestIndex !== currentIndex && closestIndex < stories.length) {
          setCurrentIndex(closestIndex);
          if (onStoryChange && stories[closestIndex]) {
            onStoryChange(stories[closestIndex].id!);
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
  }, [currentIndex, stories, onStoryChange]);

  // Load more when near the end
  useEffect(() => {
    // Don't set up scroll handlers if there are no stories
    if (stories.length === 0) return;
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
  }, [hasMore, isLoading, onLoadMore, stories.length]);

  // Snap to current story on index change
  useEffect(() => {
    // Don't try to snap if there are no stories
    if (stories.length === 0) return;
    if (isScrolling) return;

    const container = containerRef.current;
    if (!container) return;

    // Ensure currentIndex is valid
    if (currentIndex >= stories.length) {
      setCurrentIndex(0);
      return;
    }

    const currentCard = container.querySelector(`[data-story-index="${currentIndex}"]`) as HTMLElement;
    if (currentCard) {
      currentCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [currentIndex, isScrolling, stories.length]);

  const handleNext = () => {
    if (currentIndex < stories.length - 1) {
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

  if (stories.length === 0 && !isLoading) {
    return (
      <div className="h-screen flex items-center justify-center bg-stone-50">
        <div className="text-center">
          <p className="text-stone-600 text-lg mb-4">No stories available</p>
          <p className="text-stone-500">Check back later for new content!</p>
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
      {stories.map((story, index) => {
        const isVideo = story.hasVideo && story.videoUrl;
        const StoryComponent = isVideo ? VideoStoryCard : StoryCard;
        
        return (
          <div
            key={story.id || index}
            data-story-index={index}
            className="h-screen snap-start snap-always"
          >
            {isVideo ? (
              <VideoStoryCard
                story={story}
                isActive={index === currentIndex && !isScrolling}
                onNext={index === stories.length - 1 ? handleNext : undefined}
                onPrev={index === 0 ? handlePrev : undefined}
                onVideoEnd={() => {
                  if (index === stories.length - 1 && handleNext) {
                    handleNext();
                  }
                }}
              />
            ) : (
              <StoryCard
                story={story}
                isActive={index === currentIndex && !isScrolling}
                onNext={index === stories.length - 1 ? handleNext : undefined}
                onPrev={index === 0 ? handlePrev : undefined}
              />
            )}
          </div>
        );
      })}

      {isLoading && (
        <div className="h-screen flex items-center justify-center bg-stone-50">
          <LoadingState status="Loading more stories..." />
        </div>
      )}

      {!hasMore && stories.length > 0 && (
        <div className="h-screen flex items-center justify-center bg-stone-50">
          <div className="text-center">
            <p className="text-stone-600 text-lg mb-2">You're all caught up!</p>
            <p className="text-stone-500">Check back later for new stories.</p>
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
      `}</style>
    </div>
  );
};
