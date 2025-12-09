'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { LoadingState } from '@/components/LoadingState';
import { getUserStoriesAction } from '@/app/actions/stories';
import type { Story } from '@/types';
import Link from 'next/link';

export default function DashboardPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [stories, setStories] = React.useState<Story[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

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

  if (loading || isLoading) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center">
        <LoadingState status="Loading dashboard..." />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-stone-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="mb-8">
          <h1 className="text-4xl font-serif font-bold text-stone-800 mb-2">Dashboard</h1>
          <p className="text-stone-600">Manage your stories and view your activity</p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white rounded-xl p-6 shadow-sm border border-stone-200">
            <div className="text-3xl font-bold text-indigo-600 mb-2">{stories.length}</div>
            <div className="text-stone-600">Total Stories</div>
          </div>
          <div className="bg-white rounded-xl p-6 shadow-sm border border-stone-200">
            <div className="text-3xl font-bold text-indigo-600 mb-2">
              {stories.reduce((acc, story) => acc + story.pages.length, 0)}
            </div>
            <div className="text-stone-600">Total Pages</div>
          </div>
          <div className="bg-white rounded-xl p-6 shadow-sm border border-stone-200">
            <Link
              href="/create"
              className="block text-indigo-600 hover:text-indigo-700 font-semibold"
            >
              Create New Story →
            </Link>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-stone-200">
          <div className="p-6 border-b border-stone-200">
            <h2 className="text-2xl font-serif font-bold text-stone-800">Recent Stories</h2>
          </div>
          {stories.length === 0 ? (
            <div className="p-12 text-center">
              <p className="text-stone-600 mb-4">You haven't created any stories yet.</p>
              <Link
                href="/create"
                className="inline-block px-6 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
              >
                Create Your First Story
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-stone-200">
              {stories.slice(0, 5).map((story) => (
                <Link
                  key={story.id}
                  href={`/stories/${story.id}`}
                  className="block p-6 hover:bg-stone-50 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-lg font-semibold text-stone-800 mb-1">{story.title}</h3>
                      <p className="text-sm text-stone-600">
                        {story.pages.length} pages
                      </p>
                    </div>
                    <svg
                      className="w-5 h-5 text-stone-400"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </div>
                </Link>
              ))}
            </div>
          )}
          {stories.length > 5 && (
            <div className="p-6 border-t border-stone-200 text-center">
              <Link
                href="/stories"
                className="text-indigo-600 hover:text-indigo-700 font-semibold"
              >
                View All Stories →
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

