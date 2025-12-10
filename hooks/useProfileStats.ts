'use client';

import { useMemo } from 'react';
import type { StatItem } from '@/components/ui/StatsDisplay';

interface ProfileStats {
  storyCount?: number;
  followerCount?: number;
  followingCount?: number;
}

interface UseProfileStatsOptions {
  onFollowersClick?: () => void;
  onFollowingClick?: () => void;
  onStoriesClick?: () => void;
}

/**
 * Formats a number for display (e.g., 1000 -> "1K", 1500000 -> "1.5M")
 */
function formatNumber(num: number): string {
  if (num < 1000) return num.toString();
  if (num < 1000000) return `${(num / 1000).toFixed(1)}K`.replace('.0', '');
  return `${(num / 1000000).toFixed(1)}M`.replace('.0', '');
}

export function useProfileStats(
  stats: ProfileStats,
  options: UseProfileStatsOptions = {}
): StatItem[] {
  return useMemo(() => {
    const { onFollowersClick, onFollowingClick, onStoriesClick } = options;

    return [
      {
        label: 'Stories',
        value: formatNumber(stats.storyCount || 0),
        onClick: onStoriesClick,
      },
      {
        label: 'Followers',
        value: formatNumber(stats.followerCount || 0),
        onClick: onFollowersClick,
      },
      {
        label: 'Following',
        value: formatNumber(stats.followingCount || 0),
        onClick: onFollowingClick,
      },
    ];
  }, [stats.storyCount, stats.followerCount, stats.followingCount, options]);
}
