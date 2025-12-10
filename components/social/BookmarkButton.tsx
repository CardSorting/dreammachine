'use client';

import React, { useState, useEffect } from 'react';
import { toggleBookmarkAction } from '@/app/actions/social';
import { useAuth } from '@/hooks/useAuth';

interface BookmarkButtonProps {
  storyId: string;
  initialIsBookmarked: boolean;
  onBookmarkChange?: (isBookmarked: boolean) => void;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const BookmarkButton: React.FC<BookmarkButtonProps> = ({
  storyId,
  initialIsBookmarked,
  onBookmarkChange,
  className = '',
  size = 'md',
}) => {
  const { user } = useAuth();
  const [isBookmarked, setIsBookmarked] = useState(initialIsBookmarked);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    setIsBookmarked(initialIsBookmarked);
  }, [initialIsBookmarked]);

  const handleBookmark = async (e: React.MouseEvent) => {
    e.stopPropagation();
    
    if (!user) {
      return;
    }

    if (isLoading) return;

    // Optimistic update
    const newIsBookmarked = !isBookmarked;
    setIsBookmarked(newIsBookmarked);
    setIsLoading(true);

    try {
      const { isBookmarked: result, error } = await toggleBookmarkAction(storyId);
      
      if (error) {
        // Revert on error
        setIsBookmarked(isBookmarked);
        console.error('Failed to toggle bookmark:', error);
      } else {
        setIsBookmarked(result);
        if (onBookmarkChange) {
          onBookmarkChange(result);
        }
      }
    } catch (error) {
      // Revert on error
      setIsBookmarked(isBookmarked);
      console.error('Failed to toggle bookmark:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const sizeClasses = {
    sm: 'w-8 h-8',
    md: 'w-10 h-10',
    lg: 'w-12 h-12',
  };

  const iconSizes = {
    sm: 'w-5 h-5',
    md: 'w-6 h-6',
    lg: 'w-7 h-7',
  };

  return (
    <button
      onClick={handleBookmark}
      disabled={!user || isLoading}
      className={`
        flex items-center justify-center
        ${sizeClasses[size]}
        transition-all duration-200
        ${isBookmarked ? 'text-indigo-600' : 'text-stone-600'}
        hover:scale-110 active:scale-95
        disabled:opacity-50 disabled:cursor-not-allowed
        ${className}
      `}
      aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark story'}
    >
      <svg
        className={iconSizes[size]}
        fill={isBookmarked ? 'currentColor' : 'none'}
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z"
        />
      </svg>
    </button>
  );
};
