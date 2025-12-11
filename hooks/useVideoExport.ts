import { useState, useRef, useEffect } from 'react';
import { Story } from '../types';
import { createVideoExportService, PipelineState, VideoExportServiceOptions } from '../services/video-export';
import { useAuth } from './useAuth';

export type ExportState = PipelineState;

export const useVideoExport = (story: Story) => {
  const { user } = useAuth();
  const [exportState, setExportState] = useState<ExportState>('idle');
  const [progress, setProgress] = useState(0);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  
  const serviceRef = useRef<ReturnType<typeof createVideoExportService> | null>(null);

  // Initialize unified video export service
  useEffect(() => {
    const options: VideoExportServiceOptions = {
      onProgress: (percent) => setProgress(percent),
      onStateChange: (state) => {
        setExportState(state);
        // Update recordedUrl when ready
        if (state === 'ready' && serviceRef.current?.getResult()) {
          setRecordedUrl(serviceRef.current.getResult()!.videoUrl);
        }
        // Reset upload success when starting new export
        if (state === 'preparing' || state === 'rendering') {
          setUploadSuccess(false);
        }
        // Track upload success
        if (state === 'completed') {
          setUploadSuccess(true);
        }
      }
    };

    serviceRef.current = createVideoExportService(options);

    return () => {
      if (serviceRef.current) {
        serviceRef.current.cleanup();
      }
    };
  }, []);

  const startExport = async () => {
    if (exportState === 'ready' && recordedUrl) {
      downloadVideo(recordedUrl);
      return;
    }

    if (!serviceRef.current) return;

    setErrorMsg(null);
    setProgress(0);

    try {
      await serviceRef.current.exportStory(story);
    } catch (err: any) {
      if (err.message === 'Export aborted' || err.message?.includes('aborted')) {
        console.log("Export aborted");
      } else {
        console.error("Export failed", err);
        setErrorMsg(err.message || "An unknown error occurred.");
      }
    }
  };

  const uploadVideo = async (description?: string) => {
    if (!serviceRef.current || !story.id || !user) {
      setErrorMsg('Video or story information missing');
      return;
    }

    if (exportState !== 'ready') {
      setErrorMsg('Video must be rendered before upload');
      return;
    }

    setErrorMsg(null);

    try {
      await serviceRef.current.uploadVideo(story.id, description);
    } catch (err: any) {
      console.error("Upload failed", err);
      setErrorMsg(err.message || "Upload failed");
    }
  };

  const cancelExport = () => {
    if (serviceRef.current) {
      serviceRef.current.cancel();
    }
    setErrorMsg(null);
    setProgress(0);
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
