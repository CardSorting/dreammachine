
import { useState, useRef, useEffect } from 'react';
import { Story } from '../types';
import { renderStoryToVideo } from '../services/videoExportService';
import { generateVideoThumbnail, getVideoDuration } from '../utils/videoUtils';
import { uploadStoryVideoAction } from '../app/actions/videos';
import { addHashtagsToStoryAction } from '../app/actions/hashtags';
import { useAuth } from './useAuth';

export type ExportState = 'idle' | 'preparing' | 'encoding' | 'uploading' | 'done' | 'error';

export const useVideoExport = (story: Story) => {
  const { user } = useAuth();
  const [exportState, setExportState] = useState<ExportState>('idle');
  const [progress, setProgress] = useState(0);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [videoBlob, setVideoBlob] = useState<Blob | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    };
  }, [recordedUrl]);

  const startExport = async () => {
    if (exportState === 'done' && recordedUrl) {
      downloadVideo(recordedUrl);
      return;
    }

    setExportState('preparing');
    setProgress(0);
    setErrorMsg(null);
    setUploadSuccess(false);
    abortControllerRef.current = new AbortController();

    try {
      const blob = await renderStoryToVideo(
        story, 
        abortControllerRef.current.signal,
        (percent) => {
          setProgress(percent);
          if (percent > 10) setExportState('encoding');
        }
      );

      const url = URL.createObjectURL(blob);
      setRecordedUrl(url);
      setVideoBlob(blob);
      setExportState('done');
      setProgress(100);

    } catch (err: any) {
      if (abortControllerRef.current?.signal.aborted) {
        console.log("Export aborted");
      } else {
        console.error("Export failed", err);
        setErrorMsg(err.message || "An unknown error occurred.");
        setExportState('error');
      }
    }
  };

  const uploadVideo = async (description?: string) => {
    if (!videoBlob || !story.id || !user) {
      setErrorMsg('Video or story information missing');
      return;
    }

    setExportState('uploading');
    setProgress(0);
    setErrorMsg(null);

    try {
      // Generate thumbnail
      const thumbnailBlob = await generateVideoThumbnail(videoBlob);
      
      // Get video duration
      const duration = await getVideoDuration(videoBlob);

      // Create FormData
      const formData = new FormData();
      formData.append('video', videoBlob, 'video.mp4');
      formData.append('thumbnail', thumbnailBlob, 'thumbnail.png');
      if (description) {
        formData.append('description', description);
      }
      if (duration) {
        formData.append('duration', duration.toString());
      }

      // Upload to server
      const result = await uploadStoryVideoAction(story.id, formData);

      if (result.success) {
        // Add hashtags if description contains them
        if (description) {
          await addHashtagsToStoryAction(story.id, description).catch((err) => {
            console.error('Error adding hashtags:', err);
            // Don't fail upload if hashtags fail
          });
        }
        
        setUploadSuccess(true);
        setExportState('done');
      } else {
        setErrorMsg(result.error || 'Upload failed');
        setExportState('error');
      }
    } catch (err: any) {
      console.error("Upload failed", err);
      setErrorMsg(err.message || "Upload failed");
      setExportState('error');
    }
  };

  const cancelExport = () => {
      if (abortControllerRef.current) {
          abortControllerRef.current.abort();
      }
      setExportState('idle');
  };

  const downloadVideo = (url: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = `${story.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_story.mp4`;
    a.click();
  };

  return {
    exportState,
    progress,
    recordedUrl,
    errorMsg,
    uploadSuccess,
    startExport,
    uploadVideo,
    cancelExport,
    downloadVideo
  };
};
