'use client';

import React from 'react';
import type { Story } from '../types';
import Link from 'next/link';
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
        <p className="text-stone-600 mb-4">No stories found.</p>
        <Link href="/create">
          <Button>Create Your First Story</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {stories.map((story) => (
        <div
          key={story.id}
          className="bg-white rounded-xl shadow-sm border border-stone-200 overflow-hidden hover:shadow-md transition-shadow"
        >
          <Link href={`/stories/${story.id}`}>
            <div className="p-6">
              <h3 className="text-xl font-semibold text-stone-800 mb-2 line-clamp-2">
                {story.title}
              </h3>
              <p className="text-sm text-stone-600 mb-4">
                {story.pages.length} {story.pages.length === 1 ? 'page' : 'pages'}
              </p>
            </div>
          </Link>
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
      ))}
    </div>
  );
};

