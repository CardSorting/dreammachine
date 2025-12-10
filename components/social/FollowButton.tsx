'use client';

import React, { useState, useEffect } from 'react';
import { toggleFollowAction } from '@/app/actions/social';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/Button';

interface FollowButtonProps {
  userId: string;
  initialIsFollowing: boolean;
  onFollowChange?: (isFollowing: boolean) => void;
  className?: string;
  variant?: 'default' | 'compact';
}

export const FollowButton: React.FC<FollowButtonProps> = ({
  userId,
  initialIsFollowing,
  onFollowChange,
  className = '',
  variant = 'default',
}) => {
  const { user } = useAuth();
  const [isFollowing, setIsFollowing] = useState(initialIsFollowing);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    setIsFollowing(initialIsFollowing);
  }, [initialIsFollowing]);

  // Don't show follow button for own profile
  if (!user || user.id === userId) {
    return null;
  }

  const handleFollow = async () => {
    if (isLoading) return;

    // Optimistic update
    const newIsFollowing = !isFollowing;
    setIsFollowing(newIsFollowing);
    setIsLoading(true);

    try {
      const { isFollowing: result, error } = await toggleFollowAction(userId);
      
      if (error) {
        // Revert on error
        setIsFollowing(isFollowing);
        console.error('Failed to toggle follow:', error);
      } else {
        setIsFollowing(result);
        if (onFollowChange) {
          onFollowChange(result);
        }
      }
    } catch (error) {
      // Revert on error
      setIsFollowing(isFollowing);
      console.error('Failed to toggle follow:', error);
    } finally {
      setIsLoading(false);
    }
  };

  if (variant === 'compact') {
    return (
      <button
        onClick={handleFollow}
        disabled={isLoading}
        className={`
          px-4 py-2 rounded-lg text-sm font-medium
          transition-all duration-200
          ${isFollowing
            ? 'bg-stone-200 text-stone-800 hover:bg-stone-300'
            : 'bg-indigo-600 text-white hover:bg-indigo-700'
          }
          disabled:opacity-50 disabled:cursor-not-allowed
          ${className}
        `}
      >
        {isFollowing ? 'Following' : 'Follow'}
      </button>
    );
  }

  return (
    <Button
      onClick={handleFollow}
      isLoading={isLoading}
      variant={isFollowing ? 'outline' : 'primary'}
      className={className}
    >
      {isFollowing ? 'Following' : 'Follow'}
    </Button>
  );
};
