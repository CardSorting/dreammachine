'use client';

import React from 'react';
import { Link } from '@/i18n/routing';
import { formatHashtag } from '@/utils/hashtagUtils';

interface HashtagListProps {
  hashtags: string[];
  className?: string;
  maxDisplay?: number;
}

export const HashtagList: React.FC<HashtagListProps> = ({
  hashtags,
  className = '',
  maxDisplay,
}) => {
  if (!hashtags || hashtags.length === 0) {
    return null;
  }

  const displayHashtags = maxDisplay ? hashtags.slice(0, maxDisplay) : hashtags;
  const remainingCount = maxDisplay && hashtags.length > maxDisplay ? hashtags.length - maxDisplay : 0;

  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      {displayHashtags.map((hashtag, index) => {
        const normalized = hashtag.startsWith('#') ? hashtag.slice(1) : hashtag;
        const formatted = formatHashtag(hashtag);
        
        return (
          <Link
            key={index}
            href={`/hashtags/${normalized}`}
            className="text-indigo-400 hover:text-indigo-300 text-sm font-medium transition-colors"
          >
            {formatted}
          </Link>
        );
      })}
      {remainingCount > 0 && (
        <span className="text-stone-400 text-sm">
          +{remainingCount} more
        </span>
      )}
    </div>
  );
};
