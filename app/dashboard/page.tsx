'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { LoadingState } from '@/components/LoadingState';
import { 
  deleteStoryAction, 
  toggleStoryVisibilityAction,
} from '@/app/actions/stories';
import { getUserVideosAction } from '@/app/actions/videos';
import { VideoCard, type Video } from '@/components/dashboard/VideoCard';
import { StatsCards } from '@/components/dashboard/StatsCards';
import { FilterBar, type FilterType, type SortType } from '@/components/dashboard/FilterBar';
import { Pagination } from '@/components/dashboard/Pagination';
import { EmptyState, ToastContainer } from '@/components/ui';
import { Header } from '@/components/Header';
import { useToast } from '@/hooks/useToast';
import { ConfirmDialog } from '@/components/ui';

type TabType = 'all' | 'drafts' | 'published';

export default function DashboardPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const { toasts, removeToast, success, error: showError } = useToast();
  const [videos, setVideos] = useState<Video[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabType>('all');
  const [filter, setFilter] = useState<FilterType>('all');
  const [sort, setSort] = useState<SortType>('updated');
  const [searchQuery, setSearchQuery] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 12;

  useEffect(() => {
    if (!loading && !user) {
      router.push('/');
      return;
    }

    if (user) {
      loadVideos();
    }
  }, [user, loading]);

  const loadVideos = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const { videos: userVideos, error: videosError } = await getUserVideosAction();
      if (videosError) {
        setError(videosError);
      } else {
        setVideos(userVideos);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load videos');
    } finally {
      setIsLoading(false);
    }
  };

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, filter, searchQuery, sort]);

  // Filter and sort videos
  const filteredAndSortedVideos = useMemo(() => {
    let result = [...videos];

    // Apply tab filter
    if (activeTab === 'drafts') {
      result = result.filter(v => !v.isPublic);
    } else if (activeTab === 'published') {
      result = result.filter(v => v.isPublic);
    }

    // Apply additional filters
    if (filter === 'public') {
      result = result.filter(v => v.isPublic);
    } else if (filter === 'private') {
      result = result.filter(v => !v.isPublic);
    }

    // Apply search
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      result = result.filter(v => v.title.toLowerCase().includes(query));
    }

    // Apply sorting
    result.sort((a, b) => {
      switch (sort) {
        case 'updated':
          return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
        case 'created':
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        case 'views':
          return (b.videoViews || 0) - (a.videoViews || 0);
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
  }, [videos, activeTab, filter, searchQuery, sort]);

  // Paginate videos
  const paginatedVideos = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return filteredAndSortedVideos.slice(startIndex, endIndex);
  }, [filteredAndSortedVideos, currentPage, itemsPerPage]);

  const totalPages = Math.ceil(filteredAndSortedVideos.length / itemsPerPage);

  const handleDelete = async (videoId: string) => {
    try {
      setDeletingId(videoId);
      const video = videos.find(v => v.id === videoId);
      const { error } = await deleteStoryAction(videoId); // Using story action for now
      if (error) {
        showError(`Failed to delete video: ${error}`);
      } else {
        setVideos(videos.filter((v) => v.id !== videoId));
        success(`"${video?.title || 'Video'}" has been deleted`);
      }
    } catch (err: any) {
      showError(`Failed to delete video: ${err.message}`);
    } finally {
      setDeletingId(null);
    }
  };

  const handleToggleVisibility = async (videoId: string, isPublic: boolean) => {
    try {
      setTogglingId(videoId);
      const { error } = await toggleStoryVisibilityAction(videoId, isPublic); // Using story action for now
      if (error) {
        showError(`Failed to update video visibility: ${error}`);
      } else {
        setVideos(videos.map(v => v.id === videoId ? { ...v, isPublic } : v));
        success(`Video ${isPublic ? 'published' : 'set to private'}`);
      }
    } catch (err: any) {
      showError(`Failed to update video visibility: ${err.message}`);
    } finally {
      setTogglingId(null);
    }
  };

  // Bulk delete drafts
  const draftsToDelete = useMemo(() => {
    if (activeTab !== 'drafts') return [];
    return filteredAndSortedVideos.filter(v => !v.isPublic);
  }, [activeTab, filteredAndSortedVideos]);

  const handleBulkDeleteConfirm = async () => {
    if (draftsToDelete.length === 0) return;
    
    try {
      setBulkDeleting(true);
      const deletePromises = draftsToDelete
        .filter(video => video.id)
        .map(video => deleteStoryAction(video.id)); // Using story action for now
      const results = await Promise.all(deletePromises);
      
      const errors = results.filter(r => r.error);
      if (errors.length > 0) {
        showError(`Failed to delete ${errors.length} of ${draftsToDelete.length} drafts`);
      } else {
        success(`Successfully deleted ${draftsToDelete.length} draft${draftsToDelete.length > 1 ? 's' : ''}`);
        await loadVideos();
      }
    } catch (err: any) {
      showError(`Failed to delete drafts: ${err.message}`);
    } finally {
      setBulkDeleting(false);
      setShowBulkDeleteConfirm(false);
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
          <p className="text-stone-600">Manage your videos and view your activity</p>
        </div>

        {/* Error Display */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
            {error}
          </div>
        )}

        {/* Stats Cards */}
        <StatsCards videos={videos} />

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
                all: videos.length,
                drafts: videos.filter(v => !v.isPublic).length,
                published: videos.filter(v => v.isPublic).length,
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

        {/* Filter Bar with Bulk Actions */}
        <div className="mb-6 flex items-center justify-between gap-4 flex-wrap">
          <FilterBar
            filter={filter}
            sort={sort}
            searchQuery={searchQuery}
            onFilterChange={setFilter}
            onSortChange={setSort}
            onSearchChange={setSearchQuery}
          />
          {activeTab === 'drafts' && draftsToDelete.length > 0 && (
            <button
              onClick={() => setShowBulkDeleteConfirm(true)}
              disabled={bulkDeleting}
              className="px-4 py-2 bg-red-600 text-white text-sm font-semibold rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
              Delete All Drafts ({draftsToDelete.length})
            </button>
          )}
        </div>

        {/* Videos Grid */}
        {filteredAndSortedVideos.length === 0 ? (
          <EmptyState
            title={
              searchQuery
                ? 'No videos found'
                : activeTab === 'drafts'
                ? 'No drafts yet'
                : activeTab === 'published'
                ? 'No published videos yet'
                : 'No videos yet'
            }
            description={
              searchQuery
                ? `No videos match "${searchQuery}". Try adjusting your search or filters.`
                : activeTab === 'drafts'
                ? 'Your private videos (drafts) will appear here. Create a video and keep it private to get started.'
                : activeTab === 'published'
                ? 'Your public videos will appear here. Make a video public to share it with others.'
                : 'You haven\'t created any videos yet. Get started by creating your first video!'
            }
            action={
              !searchQuery
                ? {
                    label: 'Create Your First Video',
                    href: '/create',
                  }
                : undefined
            }
          />
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
              {paginatedVideos.map((video) => (
                <VideoCard
                  key={video.id}
                  video={video}
                  onDelete={handleDelete}
                  onToggleVisibility={handleToggleVisibility}
                  deletingId={deletingId}
                  togglingId={togglingId}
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
                totalItems={filteredAndSortedVideos.length}
              />
            )}

            {/* Results count */}
            {totalPages <= 1 && (
              <div className="text-center text-sm text-stone-600 mb-4">
                Showing {filteredAndSortedVideos.length} of {videos.length} videos
              </div>
            )}
          </>
        )}
      </div>

      {/* Toast Container */}
      <ToastContainer
        toasts={toasts}
        onClose={removeToast}
      />

      {/* Bulk Delete Confirmation Modal */}
      <ConfirmDialog
        isOpen={showBulkDeleteConfirm}
        title="Delete All Drafts"
        message={`Are you sure you want to delete all ${draftsToDelete.length} draft${draftsToDelete.length > 1 ? 's' : ''}? This action cannot be undone and all associated data will be permanently removed.`}
        confirmText={`Delete ${draftsToDelete.length}`}
        cancelText="Cancel"
        variant="danger"
        onConfirm={handleBulkDeleteConfirm}
        onCancel={() => setShowBulkDeleteConfirm(false)}
        isLoading={bulkDeleting}
      />
    </div>
  );
}
