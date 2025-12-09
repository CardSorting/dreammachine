'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { LoadingState } from '@/components/LoadingState';
import { getUserStories } from '@/lib/supabase/client/services/storyService';
import { deleteStoryAction, getUserStoriesAction } from '@/app/actions/stories';
import type { Story } from '@/types';
import Link from 'next/link';
import { Button } from '@/components/Button';

export default function StoriesPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [stories, setStories] = useState<Story[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) {
      router.push('/');
      return;
    }

    if (user) {
      loadStories();
    }
  }, [user, loading]);

  const loadStories = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const { stories: userStories, error: storiesError } = await getUserStoriesAction();
      if (storiesError) {
        setError(storiesError);
      } else {
        setStories(userStories);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load stories');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async (storyId: string) => {
    if (!confirm('Are you sure you want to delete this story? This action cannot be undone.')) {
      return;
    }

    try {
      setDeletingId(storyId);
      const { error } = await deleteStoryAction(storyId);
      if (error) {
        alert(`Failed to delete story: ${error}`);
      } else {
        setStories(stories.filter((s) => s.id !== storyId));
      }
    } catch (err: any) {
      alert(`Failed to delete story: ${err.message}`);
    } finally {
      setDeletingId(null);
    }
  };

  if (loading || isLoading) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center">
        <LoadingState status="Loading stories..." />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-stone-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-serif font-bold text-stone-800 mb-2">My Stories</h1>
            <p className="text-stone-600">View and manage all your saved stories</p>
          </div>
          <Link href="/create">
            <Button>Create New Story</Button>
          </Link>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
            {error}
          </div>
        )}

        {stories.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm border border-stone-200 p-12 text-center">
            <p className="text-stone-600 mb-4">You haven't created any stories yet.</p>
            <Link href="/create">
              <Button>Create Your First Story</Button>
            </Link>
          </div>
        ) : (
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
                <div className="px-6 pb-6 flex gap-2">
                  <Link href={`/stories/${story.id}`} className="flex-1">
                    <Button variant="outline" className="w-full">View</Button>
                  </Link>
                  <Button
                    variant="outline"
                    onClick={() => story.id && handleDelete(story.id)}
                    isLoading={deletingId === story.id}
                    className="text-red-600 hover:text-red-700 border-red-300 hover:border-red-400"
                  >
                    Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

