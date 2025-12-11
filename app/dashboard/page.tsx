'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { LoadingState } from '@/components/LoadingState';
import { 
  getUserStoriesAction, 
  deleteStoryAction, 
  toggleStoryVisibilityAction,
  duplicateStoryAction 
} from '@/app/actions/stories';
import type { Story } from '@/types';
import { EnhancedStoryCard } from '@/components/dashboard/EnhancedStoryCard';
import { StatsCards } from '@/components/dashboard/StatsCards';
import { FilterBar, type FilterType, type SortType } from '@/components/dashboard/FilterBar';
import { Pagination } from '@/components/dashboard/Pagination';
import { EmptyState } from '@/components/ui';
import { Header } from '@/components/Header';

type TabType = 'all' | 'drafts' | 'published';

export default function DashboardPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [stories, setStories] = useState<Story[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabType>('all');
  const [filter, setFilter] = useState<FilterType>('all');
  const [sort, setSort] = useState<SortType>('updated');
  const [searchQuery, setSearchQuery] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 12;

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

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, filter, searchQuery, sort]);

  // Filter and sort stories
  const filteredAndSortedStories = useMemo(() => {
    let result = [...stories];

    // Apply tab filter
    if (activeTab === 'drafts') {
      result = result.filter(s => !s.isPublic);
    } else if (activeTab === 'published') {
      result = result.filter(s => s.isPublic);
    }

    // Apply additional filters
    if (filter === 'public') {
      result = result.filter(s => s.isPublic);
    } else if (filter === 'private') {
      result = result.filter(s => !s.isPublic);
    } else if (filter === 'with-video') {
      result = result.filter(s => s.hasVideo);
    } else if (filter === 'without-video') {
      result = result.filter(s => !s.hasVideo);
    }

    // Apply search
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      result = result.filter(s => s.title.toLowerCase().includes(query));
    }

    // Apply sorting
    result.sort((a, b) => {
      switch (sort) {
        case 'updated':
          // Since we don't have updated_at in Story type, use created_at equivalent
          // For now, just maintain original order (stories are already sorted by created_at desc from server)
          return 0;
        case 'created':
          // Same as above
          return 0;
        case 'views':
          return (b.viewCount || 0) - (a.viewCount || 0);
        case 'likes':
          return (b.likeCount || 0) - (a.likeCount || 0);
        case 'title-asc':
          return a.title.localeCompare(b.title);
        case 'title-desc':
          return b.title.localeCompare(a.title);
        default:
          return 0;
      }
    });

    return result;
  }, [stories, activeTab, filter, searchQuery, sort]);

  // Paginate stories
  const paginatedStories = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return filteredAndSortedStories.slice(startIndex, endIndex);
  }, [filteredAndSortedStories, currentPage, itemsPerPage]);

  const totalPages = Math.ceil(filteredAndSortedStories.length / itemsPerPage);

  const handleDelete = async (storyId: string) => {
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

  const handleToggleVisibility = async (storyId: string, isPublic: boolean) => {
    try {
      setTogglingId(storyId);
      const { error } = await toggleStoryVisibilityAction(storyId, isPublic);
      if (error) {
        alert(`Failed to update story visibility: ${error}`);
      } else {
        setStories(stories.map(s => s.id === storyId ? { ...s, isPublic } : s));
      }
    } catch (err: any) {
      alert(`Failed to update story visibility: ${err.message}`);
    } finally {
      setTogglingId(null);
    }
  };

  const handleDuplicate = async (storyId: string) => {
    try {
      setDuplicatingId(storyId);
      const { id: newStoryId, error } = await duplicateStoryAction(storyId);
      if (error) {
        alert(`Failed to duplicate story: ${error}`);
      } else if (newStoryId) {
        // Reload stories to get the new duplicate
        await loadStories();
      }
    } catch (err: any) {
      alert(`Failed to duplicate story: ${err.message}`);
    } finally {
      setDuplicatingId(null);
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
      <Header />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-serif font-bold text-stone-800 mb-2">Dashboard</h1>
          <p className="text-stone-600">Manage your stories and view your activity</p>
        </div>

        {/* Error Display */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
            {error}
          </div>
        )}

        {/* Stats Cards */}
        <StatsCards stories={stories} />

        {/* Tabs */}
        <div className="mb-6 border-b border-stone-200">
          <nav className="flex space-x-8" aria-label="Tabs">
            {(['all', 'drafts', 'published'] as TabType[]).map((tab) => {
              const tabLabels = {
                all: 'All Content',
                drafts: 'Drafts',
                published: 'Published',
              };
              
              const tabCounts = {
                all: stories.length,
                drafts: stories.filter(s => !s.isPublic).length,
                published: stories.filter(s => s.isPublic).length,
              };

              return (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`
                    py-4 px-1 border-b-2 font-medium text-sm transition-colors
                    ${
                      activeTab === tab
                        ? 'border-indigo-500 text-indigo-600'
                        : 'border-transparent text-stone-500 hover:text-stone-700 hover:border-stone-300'
                    }
                  `}
                >
                  {tabLabels[tab]}
                  <span className="ml-2 bg-stone-100 py-0.5 px-2 rounded-full text-xs">
                    {tabCounts[tab]}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Filter Bar */}
        <FilterBar
          filter={filter}
          sort={sort}
          searchQuery={searchQuery}
          onFilterChange={setFilter}
          onSortChange={setSort}
          onSearchChange={setSearchQuery}
        />

        {/* Stories Grid */}
        {filteredAndSortedStories.length === 0 ? (
          <EmptyState
            title={
              searchQuery
                ? 'No stories found'
                : activeTab === 'drafts'
                ? 'No drafts yet'
                : activeTab === 'published'
                ? 'No published stories yet'
                : 'No stories yet'
            }
            description={
              searchQuery
                ? `No stories match "${searchQuery}". Try adjusting your search or filters.`
                : activeTab === 'drafts'
                ? 'Your private stories (drafts) will appear here. Create a story and keep it private to get started.'
                : activeTab === 'published'
                ? 'Your public stories will appear here. Make a story public to share it with others.'
                : 'You haven\'t created any stories yet. Get started by creating your first story!'
            }
            action={
              !searchQuery
                ? {
                    label: 'Create Your First Story',
                    href: '/create',
                  }
                : undefined
            }
          />
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
              {paginatedStories.map((story) => (
                <EnhancedStoryCard
                  key={story.id}
                  story={story}
                  onDelete={handleDelete}
                  onToggleVisibility={handleToggleVisibility}
                  onDuplicate={handleDuplicate}
                  deletingId={deletingId}
                  togglingId={togglingId}
                  duplicatingId={duplicatingId}
                />
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={setCurrentPage}
                itemsPerPage={itemsPerPage}
                totalItems={filteredAndSortedStories.length}
              />
            )}

            {/* Results count */}
            {totalPages <= 1 && (
              <div className="text-center text-sm text-stone-600 mb-4">
                Showing {filteredAndSortedStories.length} of {stories.length} stories
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
