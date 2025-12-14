'use client';

import React from 'react';
import type { Story } from '../types';
import { Link } from '@/i18n/routing';
import { Button } from './Button';

interface StoryListProps {
  stories: Story[];
  onDelete?: (storyId: string) => void;
  deletingId?: string | null;
}

export const StoryList: React.FC<StoryListProps> = ({ stories, onDelete, deletingId }) => {
  if (stories.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-stone-600 mb-4">No videos found.</p>
        <Link href="/create">
          <Button>Create Your First Video</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {stories.map((story) => {
        const hasVideo = story.hasVideo || false;
        const videoUrl = story.videoUrl;

        return (
          <div
            key={story.id}
            className="bg-white rounded-xl shadow-sm border border-stone-200 overflow-hidden hover:shadow-md transition-shadow"
          >
            {hasVideo && videoUrl ? (
              <a
                href={videoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="block p-6"
              >
                <h3 className="text-xl font-semibold text-stone-800 mb-2 line-clamp-2">
                  {story.title}
                </h3>
                <p className="text-sm text-stone-600 mb-4 flex items-center gap-1">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                  Video
                </p>
              </a>
            ) : (
              <div className="p-6">
                <h3 className="text-xl font-semibold text-stone-800 mb-2 line-clamp-2">
                  {story.title}
                </h3>
                <p className="text-sm text-stone-600 mb-4">No video available</p>
              </div>
            )}
            {onDelete && story.id && (
              <div className="px-6 pb-6">
                <Button
                  variant="outline"
                  onClick={() => onDelete(story.id!)}
                  isLoading={deletingId === story.id}
                  className="w-full text-red-600 hover:text-red-700 border-red-300 hover:border-red-400"
                >
                  Delete
                </Button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

