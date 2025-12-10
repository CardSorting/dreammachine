'use client';

import React, { useState, useEffect } from 'react';
import { toggleStoryLikeAction } from '@/app/actions/social';
import { useAuth } from '@/hooks/useAuth';

interface LikeButtonProps {
  storyId: string;
  initialLikeCount: number;
  initialIsLiked: boolean;
  onLikeChange?: (isLiked: boolean, newCount: number) => void;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const LikeButton: React.FC<LikeButtonProps> = ({
  storyId,
  initialLikeCount,
  initialIsLiked,
  onLikeChange,
  className = '',
  size = 'md',
}) => {
  const { user } = useAuth();
  const [isLiked, setIsLiked] = useState(initialIsLiked);
  const [likeCount, setLikeCount] = useState(initialLikeCount);
  const [isAnimating, setIsAnimating] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    setIsLiked(initialIsLiked);
    setLikeCount(initialLikeCount);
  }, [initialIsLiked, initialLikeCount]);

  const handleLike = async (e: React.MouseEvent) => {
    e.stopPropagation();
    
    if (!user) {
      // Could show auth modal here
      return;
    }

    if (isLoading) return;

    // Optimistic update
    const newIsLiked = !isLiked;
    const newCount = newIsLiked ? likeCount + 1 : Math.max(0, likeCount - 1);
    
    setIsLiked(newIsLiked);
    setLikeCount(newCount);
    setIsAnimating(newIsLiked);
    setIsLoading(true);

    try {
      const { isLiked: result, error } = await toggleStoryLikeAction(storyId);
      
      if (error) {
        // Revert on error
        setIsLiked(isLiked);
        setLikeCount(likeCount);
        console.error('Failed to toggle like:', error);
      } else {
        setIsLiked(result);
        if (onLikeChange) {
          onLikeChange(result, result ? likeCount + 1 : Math.max(0, likeCount - 1));
        }
      }
    } catch (error) {
      // Revert on error
      setIsLiked(isLiked);
      setLikeCount(likeCount);
      console.error('Failed to toggle like:', error);
    } finally {
      setIsLoading(false);
      setTimeout(() => setIsAnimating(false), 600);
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

  const textSizes = {
    sm: 'text-xs',
    md: 'text-sm',
    lg: 'text-base',
  };

  return (
    <button
      onClick={handleLike}
      disabled={!user || isLoading}
      className={`
        flex flex-col items-center gap-1
        ${sizeClasses[size]}
        transition-all duration-200
        ${isLiked ? 'text-red-500' : 'text-stone-600'}
        hover:scale-110 active:scale-95
        disabled:opacity-50 disabled:cursor-not-allowed
        ${className}
      `}
      aria-label={isLiked ? 'Unlike story' : 'Like story'}
    >
      <div className="relative">
        <svg
          className={`
            ${iconSizes[size]}
            transition-all duration-300
            ${isAnimating ? 'scale-150' : 'scale-100'}
            ${isLiked ? 'fill-current' : ''}
          `}
          fill={isLiked ? 'currentColor' : 'none'}
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
          />
        </svg>
        {isAnimating && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-full h-full rounded-full bg-red-500/20 animate-ping" />
          </div>
        )}
      </div>
      {likeCount > 0 && (
        <span className={`${textSizes[size]} font-medium`}>
          {likeCount > 999 ? `${(likeCount / 1000).toFixed(1)}k` : likeCount}
        </span>
      )}
    </button>
  );
};
