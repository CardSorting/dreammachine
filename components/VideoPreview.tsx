'use client';

import React, { useState, useCallback } from 'react';
import { Button } from './Button';
import type { VideoGenerationResult } from '@/services/video-generation/client';
import { useAuth } from '@/contexts/AuthContext';
import { uploadStoryVideoAction, uploadVideoAction } from '@/app/actions/videos';
import { useRouter } from 'next/navigation';
import { VideoShareButton } from './video/VideoShareButton';

// ============================================================================
// Types
// ============================================================================

interface VideoPreviewProps {
  videoResult: VideoGenerationResult;
  onReset: () => void;
}

type UploadState = 'idle' | 'uploading' | 'success' | 'error';

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Generate safe filename from title
 */
function generateVideoFilename(title: string): string {
  return `${title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_video.mp4`;
}

/**
 * Create form data for video upload
 */
function createVideoFormData(
  videoBlob: Blob,
  thumbnailBlob: Blob,
  duration: number,
  description?: string
): FormData {
  const formData = new FormData();
  formData.append('video', videoBlob, 'video.mp4');
  formData.append('thumbnail', thumbnailBlob, 'thumbnail.jpg');
  formData.append('duration', duration.toString());
  if (description?.trim()) {
    formData.append('description', description.trim());
  }
  return formData;
}

// ============================================================================
// Component
// ============================================================================

export const VideoPreview: React.FC<VideoPreviewProps> = ({ videoResult, onReset }) => {
  const { user } = useAuth();
  const router = useRouter();
  const [description, setDescription] = useState('');
  const [uploadState, setUploadState] = useState<UploadState>('idle');
  const [error, setError] = useState<string | null>(null);

  // Computed states
  const isUploading = uploadState === 'uploading';
  const uploadSuccess = uploadState === 'success';

  /**
   * Handle video download
   */
  const handleDownload = useCallback(() => {
    const a = document.createElement('a');
    a.href = videoResult.videoUrl;
    a.download = generateVideoFilename(videoResult.story.title);
    a.click();
  }, [videoResult]);

  /**
   * Upload video to existing story
   */
  const uploadToStory = useCallback(
    async (storyId: string, formData: FormData): Promise<boolean> => {
      // Upload video to existing story (stories are auto-published)
      const uploadResult = await uploadStoryVideoAction(storyId, formData);
      if (!uploadResult.success) {
        throw new Error(uploadResult.error || 'Failed to upload video');
      }

      return true;
    },
    []
  );

  /**
   * Create new video record (when no story exists)
   */
  const createNewVideo = useCallback(
    async (formData: FormData): Promise<boolean> => {
      const result = await uploadVideoAction(formData);
      if (!result.success) {
        throw new Error(result.error || 'Failed to upload video');
      }
      return true;
    },
    []
  );

  /**
   * Handle upload to feed
   */
  const handleUpload = useCallback(async () => {
    if (!user) {
      setError('Please sign in to upload videos');
      return;
    }

    setUploadState('uploading');
    setError(null);

    try {
      // Validate required data
      if (!videoResult.videoBlob) {
        throw new Error('Video blob is missing');
      }
      if (!videoResult.metadata.thumbnail) {
        throw new Error('Thumbnail is missing');
      }

      const formData = createVideoFormData(
        videoResult.videoBlob,
        videoResult.metadata.thumbnail,
        videoResult.metadata.duration,
        description
      );

      // Use existing story if available, otherwise create new video
      if (videoResult.story.id) {
        await uploadToStory(videoResult.story.id, formData);
      } else {
        await createNewVideo(formData);
      }

      setUploadState('success');
      
      // Navigate to profile after a short delay to show success message
      setTimeout(() => {
        router.push(user ? `/profile/${user.id}` : '/');
      }, 1500);
    } catch (err: any) {
      console.error('Upload error:', err);
      setError(err.message || 'Upload failed. Please try again.');
      setUploadState('error');
    }
  }, [user, videoResult, description, uploadToStory, createNewVideo, router]);

  return (
    <div className="w-full max-w-4xl mx-auto space-y-6">
      <div className="bg-white rounded-2xl shadow-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-2xl font-serif font-bold text-stone-800">
            {videoResult.story.title}
          </h2>
          <Button variant="secondary" onClick={onReset}>
            Create New Video
          </Button>
        </div>

        {/* Video Player */}
        <div className="aspect-video bg-stone-100 rounded-lg overflow-hidden mb-6">
          <video
            src={videoResult.videoUrl}
            controls
            className="w-full h-full"
            poster={URL.createObjectURL(videoResult.metadata.thumbnail)}
          >
            Your browser does not support the video tag.
          </video>
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-4">
          <Button onClick={handleDownload} className="flex-1">
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            Download Video
          </Button>

          {/* Share button - available even before upload */}
          <VideoShareButton
            videoId={videoResult.story.id || 'preview'}
            videoUrl={videoResult.videoUrl}
            videoTitle={videoResult.story.title}
            variant="button"
            className="flex-1"
          />

          {user && (
            <>
              {!uploadSuccess ? (
                <div className="flex-1 space-y-2">
                  <input
                    type="text"
                    placeholder="Add description (optional)"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full px-4 py-2 border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    disabled={isUploading}
                  />
                  <Button
                    onClick={handleUpload}
                    disabled={isUploading}
                    className="w-full"
                  >
                    {isUploading ? 'Uploading...' : 'Upload to Feed'}
                  </Button>
                </div>
              ) : (
                <Button
                  onClick={() => router.push(user ? `/profile/${user.id}` : '/')}
                  className="flex-1"
                >
                  View Profile
                </Button>
              )}
            </>
          )}
        </div>

        {error && (
          <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
            {error}
          </div>
        )}

        {uploadSuccess && (
          <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-lg text-green-700 text-sm">
            Video uploaded successfully!
          </div>
        )}
      </div>
    </div>
  );
};
