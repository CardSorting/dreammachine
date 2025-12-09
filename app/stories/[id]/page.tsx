'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { LoadingState } from '@/components/LoadingState';
import { getStoryById } from '@/lib/supabase/client/services/storyService';
import { getStoryAction, deleteStoryAction } from '@/app/actions/stories';
import { BookViewer } from '@/components/BookViewer';
import type { Story } from '@/types';
import Link from 'next/link';
import { Button } from '@/components/Button';

export default function StoryViewPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const params = useParams();
  const storyId = params.id as string;
  const [story, setStory] = useState<Story | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.push('/');
      return;
    }

    if (user && storyId) {
      loadStory();
    }
  }, [user, loading, storyId]);

  const loadStory = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const { story: loadedStory, error: storyError } = await getStoryAction(storyId);
      if (storyError) {
        setError(storyError);
      } else if (!loadedStory) {
        setError('Story not found');
      } else {
        setStory(loadedStory);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load story');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to delete this story? This action cannot be undone.')) {
      return;
    }

    try {
      setIsDeleting(true);
      const { error } = await deleteStoryAction(storyId);
      if (error) {
        alert(`Failed to delete story: ${error}`);
        setIsDeleting(false);
      } else {
        router.push('/stories');
      }
    } catch (err: any) {
      alert(`Failed to delete story: ${err.message}`);
      setIsDeleting(false);
    }
  };

  const handleReset = () => {
    router.push('/create');
  };

  if (loading || isLoading) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center">
        <LoadingState status="Loading story..." />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  if (error || !story) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-8 bg-white rounded-2xl shadow-xl border border-red-100">
          <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h3 className="text-xl font-bold text-stone-800 mb-2">Story Not Found</h3>
          <p className="text-stone-600 mb-6">{error || 'The story you are looking for does not exist.'}</p>
          <Link href="/stories">
            <Button>Back to Stories</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6 flex items-center justify-between">
          <Link href="/stories" className="text-indigo-600 hover:text-indigo-700 font-semibold">
            ← Back to Stories
          </Link>
          <Button
            variant="outline"
            onClick={handleDelete}
            isLoading={isDeleting}
            className="text-red-600 hover:text-red-700 border-red-300 hover:border-red-400"
          >
            Delete Story
          </Button>
        </div>
        <BookViewer story={story} onReset={handleReset} />
      </div>
    </div>
  );
}

