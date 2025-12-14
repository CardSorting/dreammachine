'use client';

import React, { useState } from 'react';
import { Button } from './Button';
import { VideoGenerationResult } from '@/services/video-generation';
import { useAuth } from '@/hooks/useAuth';
import { uploadVideoAction } from '@/app/actions/videos';
import { useRouter } from 'next/navigation';

interface VideoPreviewProps {
  videoResult: VideoGenerationResult;
  onReset: () => void;
}

export const VideoPreview: React.FC<VideoPreviewProps> = ({ videoResult, onReset }) => {
  const { user } = useAuth();
  const router = useRouter();
  const [description, setDescription] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = videoResult.videoUrl;
    a.download = `${videoResult.story.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_video.mp4`;
    a.click();
  };

  const handleUpload = async () => {
    if (!user) {
      setError('Please sign in to upload videos');
      return;
    }

    setIsUploading(true);
    setError(null);

    try {
      // Create FormData for upload
      const formData = new FormData();
      formData.append('video', videoResult.videoBlob, 'video.mp4');
      formData.append('thumbnail', videoResult.metadata.thumbnail, 'thumbnail.jpg');
      formData.append('duration', videoResult.metadata.duration.toString());
      if (description.trim()) {
        formData.append('description', description.trim());
      }

      // Upload video (this will create a video record)
      const result = await uploadVideoAction(formData);

      if (result.success) {
        setUploadSuccess(true);
      } else {
        setError(result.error || 'Upload failed');
      }
    } catch (err: any) {
      setError(err.message || 'Upload failed');
    } finally {
      setIsUploading(false);
    }
  };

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

          {user && (
            <>
              {!uploadSuccess ? (
                <div className="flex-1 space-y-2">
                  <input
                    type="text"
                    placeholder="Add description or hashtags (optional)"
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
                  onClick={() => router.push('/feed')}
                  className="flex-1"
                >
                  View in Feed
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
