'use client';

import React, { useState } from 'react';
import { Story } from '../types';
import { Button } from './Button';
import { useVideoExport } from '../hooks/useVideoExport';
import { useAuth } from '../hooks/useAuth';
import { useRouter } from 'next/navigation';

interface VideoExportModalProps {
  story: Story;
  onClose: () => void;
}

export const VideoExportModal: React.FC<VideoExportModalProps> = ({ story, onClose }) => {
  const { user } = useAuth();
  const router = useRouter();
  const [description, setDescription] = useState('');
  
  const {
    exportState,
    progress,
    recordedUrl,
    errorMsg,
    uploadSuccess,
    startExport,
    uploadVideo,
    cancelExport,
    downloadVideo
  } = useVideoExport(story);

  const handleClose = () => {
    if (exportState === 'preparing' || exportState === 'rendering' || exportState === 'uploading') {
        cancelExport();
    }
    onClose();
  };

  const handleUpload = async () => {
    await uploadVideo(description.trim() || undefined);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-white rounded-3xl max-w-lg w-full p-8 shadow-2xl relative">
        
        {exportState !== 'idle' && (
          <button 
            onClick={handleClose} 
            className="absolute top-4 right-4 text-stone-400 hover:text-stone-600 p-2"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}

        <div className="text-center">
          <div className="w-20 h-20 bg-indigo-100 rounded-full flex items-center justify-center mx-auto mb-6">
            {(exportState === 'ready' || exportState === 'completed') ? (
              <svg className="w-10 h-10 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            ) : exportState === 'error' ? (
              <svg className="w-10 h-10 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            ) : (
              <svg className="w-10 h-10 text-indigo-600 animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
            )}
          </div>

          <h3 className="text-2xl font-serif font-bold text-stone-800 mb-2">
            {exportState === 'idle' && "Export to Video"}
            {exportState === 'preparing' && "Preparing Assets..."}
            {exportState === 'rendering' && "Rendering Video..."}
            {exportState === 'ready' && "Ready to Download!"}
            {exportState === 'uploading' && "Uploading to Feed..."}
            {exportState === 'completed' && "Uploaded Successfully!"}
            {exportState === 'error' && "Export Failed"}
          </h3>

          <p className="text-stone-500 mb-8">
            {exportState === 'idle' && "Create a high-quality 1080p MP4 video of your story for Instagram, TikTok, or YouTube."}
            {(exportState === 'preparing' || exportState === 'rendering') && "Please keep this tab open. We are rendering your video offline for maximum quality."}
            {exportState === 'ready' && "Your video has been rendered successfully. Upload it to share with others!"}
            {exportState === 'uploading' && "Uploading your video to the feed..."}
            {exportState === 'completed' && "Your video has been uploaded and is now available in the feed!"}
            {exportState === 'error' && (errorMsg || "Something went wrong.")}
          </p>

          {(exportState === 'preparing' || exportState === 'rendering' || exportState === 'uploading') && (
            <div className="w-full bg-stone-100 rounded-full h-3 mb-2 overflow-hidden">
              <div 
                className="bg-indigo-600 h-3 rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              ></div>
            </div>
          )}

          {/* Description Input - Show upfront for better UX */}
          {(exportState === 'idle' || exportState === 'ready') && user && (
            <div className="mb-6">
              <label className="block text-sm font-medium text-stone-700 mb-2">
                Video Description (optional)
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Add a caption or description for your video..."
                className="w-full px-4 py-2 border border-stone-300 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500"
                rows={3}
                maxLength={500}
                disabled={exportState === 'ready' && !uploadSuccess}
              />
              <div className="text-xs text-stone-500 text-right mt-1">
                {description.length}/500
              </div>
            </div>
          )}

          <div className="flex justify-center gap-3">
            {exportState === 'idle' && (
              <>
                <Button variant="secondary" onClick={handleClose}>Cancel</Button>
                <Button onClick={startExport}>Start Rendering</Button>
              </>
            )}

            {exportState === 'ready' && (
              <>
                {user ? (
                  <>
                    <Button variant="secondary" onClick={() => recordedUrl && downloadVideo(recordedUrl)}>
                      Download Only
                    </Button>
                    <Button onClick={handleUpload}>
                      Upload to Feed
                    </Button>
                  </>
                ) : (
                  <>
                    <Button variant="secondary" onClick={handleClose}>Close</Button>
                    <Button onClick={() => recordedUrl && downloadVideo(recordedUrl)}>
                      Download Video
                    </Button>
                  </>
                )}
              </>
            )}

            {exportState === 'completed' && (
              <>
                <Button variant="secondary" onClick={handleClose}>Close</Button>
                <Button onClick={() => router.push(user ? `/profile/${user.id}` : '/')}>
                  View Profile
                </Button>
              </>
            )}
             
            {exportState === 'error' && (
              <>
                <Button variant="secondary" onClick={handleClose}>Close</Button>
                <Button onClick={startExport}>Try Again</Button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
