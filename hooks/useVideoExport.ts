import { useState, useRef, useEffect } from 'react';
import { Story } from '../types';
import { VideoExportPipeline, PipelineState } from '../services/videoExportPipeline';
import { useAuth } from './useAuth';

export type ExportState = PipelineState;

export const useVideoExport = (story: Story) => {
  const { user } = useAuth();
  const [exportState, setExportState] = useState<ExportState>('idle');
  const [progress, setProgress] = useState(0);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  
  const pipelineRef = useRef<VideoExportPipeline | null>(null);

  // Initialize pipeline
  useEffect(() => {
    pipelineRef.current = new VideoExportPipeline({
      onProgress: (percent) => setProgress(percent),
      onStateChange: (state) => {
        setExportState(state);
        // Update recordedUrl when ready
        if (state === 'ready' && pipelineRef.current?.getResult()) {
          setRecordedUrl(pipelineRef.current.getResult()!.videoUrl);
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
    });

    return () => {
      if (pipelineRef.current) {
        pipelineRef.current.cleanup();
      }
    };
  }, []);

  const startExport = async () => {
    if (exportState === 'ready' && recordedUrl) {
      downloadVideo(recordedUrl);
      return;
    }

    if (!pipelineRef.current) return;

    setErrorMsg(null);
    setProgress(0);

    try {
      await pipelineRef.current.startExport(story);
    } catch (err: any) {
      if (err.message === 'Export aborted') {
        console.log("Export aborted");
      } else {
        console.error("Export failed", err);
        setErrorMsg(err.message || "An unknown error occurred.");
      }
    }
  };

  const uploadVideo = async (description?: string) => {
    if (!pipelineRef.current || !story.id || !user) {
      setErrorMsg('Video or story information missing');
      return;
    }

    if (exportState !== 'ready') {
      setErrorMsg('Video must be rendered before upload');
      return;
    }

    setErrorMsg(null);

    try {
      await pipelineRef.current.uploadVideo(story.id, description);
    } catch (err: any) {
      console.error("Upload failed", err);
      setErrorMsg(err.message || "Upload failed");
    }
  };

  const cancelExport = () => {
    if (pipelineRef.current) {
      pipelineRef.current.cancel();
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
