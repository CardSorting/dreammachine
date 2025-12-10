import { Story, WordTiming } from '../types';
import { getAudio } from './storageService';
import * as Mp4Muxer from 'mp4-muxer';
import { decodeAudioBlob, processAudioTrack } from '../utils/audioProcessing';
import { drawFrame, CANVAS_WIDTH, CANVAS_HEIGHT } from '../utils/canvasRenderer';
import { ImageBufferService } from './imageBufferService';
import { getWordTimingsForPage } from './wordTiming/client/wordTimingClient';
import { extractAndSplitTranscriptAction } from '@/app/actions/wordTiming';
import { VideoResourceCoordinator } from './videoResourceCoordinator';

const FPS = 30;
const VIDEO_BITRATE = 6_000_000; // 6 Mbps
const AUDIO_BITRATE = 128_000;

export type ProgressCallback = (percent: number) => void;

/**
 * Main entry point to render a story into an MP4 Blob.
 * Optimized for long stories using buffered image loading.
 * 
 * Used by VideoExportPipeline for the video export flow.
 */
export const renderStoryToVideo = async (
  story: Story, 
  signal: AbortSignal,
  onProgress: ProgressCallback
): Promise<Blob> => {

  // 1. Validation & Setup
  if (typeof VideoEncoder === 'undefined' || typeof AudioEncoder === 'undefined') {
    throw new Error("WebCodecs API not supported.");
  }

  await document.fonts.ready;

  if (!story.audioId) throw new Error("Audio ID missing.");
  const audioBlob = await getAudio(story.audioId);
  if (!audioBlob) throw new Error("Audio file not found.");

  onProgress(5);

  // 2. Decode Audio
  const audioBuffer = await decodeAudioBlob(audioBlob);
  const audioDuration = audioBuffer.duration;
  
  // 3. Extract actual audio transcript and word timings for karaoke-style rendering
  // Use server action to extract word timings (client-safe boundary)
  let pageSegments: Array<{ transcript: string; wordTimings: WordTiming[] }> | null = null;
  try {
    const result = await extractAndSplitTranscriptAction(audioBlob, story, audioDuration);
    if (result.success && result.pages) {
      // Convert server response to page segments format
      pageSegments = result.pages.map(segment => ({
        transcript: segment.transcript,
        wordTimings: segment.wordTimings.map(wt => ({
          word: wt.word,
          startTime: wt.startTime,
          endTime: wt.endTime,
          confidence: wt.confidence
        }))
      }));
    }
  } catch (error) {
    console.warn('Could not extract audio transcript, will use estimated timings:', error);
  }

  // 4. Prepare word timings and transcripts for each page
  // Use strategy pattern if we have full transcription, otherwise use client-side estimation
  const storyWithTimings = { ...story };
  
  if (pageSegments) {
    // Use extracted word timings from audio
    storyWithTimings.pages = story.pages.map((page, index) => {
      const segment = pageSegments![index];
      // If page already has word timings, prefer those (may be more accurate)
      const wordTimings = page.wordTimings && page.wordTimings.length > 0 
        ? page.wordTimings 
        : segment.wordTimings;
      
      return {
        ...page,
        transcript: segment.transcript || page.transcript,
        wordTimings: wordTimings
      };
    });
  } else {
    // Fallback: Estimate word timings using client-side utilities
    storyWithTimings.pages = story.pages.map((page, index) => {
      // If word timings don't exist, estimate them from narration
      if (!page.wordTimings || page.wordTimings.length === 0) {
        const pageStartTime = page.startTime || 0;
        const nextPageStartTime = index + 1 < story.pages.length 
          ? (story.pages[index + 1].startTime ?? audioDuration)
          : audioDuration;
        
        const estimatedTimings = getWordTimingsForPage(page, nextPageStartTime);
        return {
          ...page,
          wordTimings: estimatedTimings
        };
      }
      return page;
    });
  }
  
  // 5. Initialize Image Buffer (use portrait images for video export)
  const imageBuffer = new ImageBufferService(storyWithTimings, true);

  // 6. Initialize Video Resource Coordinator (pre-initializes all video extractors)
  const videoCoordinator = new VideoResourceCoordinator();
  try {
    onProgress(8);
    await videoCoordinator.initializeForStory(storyWithTimings, imageBuffer);
    onProgress(10);
  } catch (error) {
    console.error('Failed to initialize video resources:', error);
    // Continue with rendering - will fallback to static images
  }

  // 7. Setup Encoders & Muxer
  const muxer = new Mp4Muxer.Muxer({
    target: new Mp4Muxer.ArrayBufferTarget(),
    video: { codec: 'avc', width: CANVAS_WIDTH, height: CANVAS_HEIGHT },
    audio: { codec: 'aac', numberOfChannels: audioBuffer.numberOfChannels, sampleRate: audioBuffer.sampleRate },
    fastStart: 'in-memory',
  });

  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (e) => console.error("VideoEncoder error", e)
  });

  const audioEncoder = new AudioEncoder({
    output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
    error: (e) => console.error("AudioEncoder error", e)
  });

  try {
    videoEncoder.configure({
      codec: 'avc1.4d002a', // Main Profile Level 4.2
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
      bitrate: VIDEO_BITRATE,
      framerate: FPS
    });

    audioEncoder.configure({
      codec: 'mp4a.40.2',
      numberOfChannels: audioBuffer.numberOfChannels,
      sampleRate: audioBuffer.sampleRate,
      bitrate: AUDIO_BITRATE
    });

    // 8. Encode Audio Track
    if (signal.aborted) throw new Error("Aborted");
    processAudioTrack(audioEncoder, audioBuffer, signal);

    // 9. Render & Encode Video Track
    const canvas = document.createElement('canvas');
    canvas.width = CANVAS_WIDTH;
    canvas.height = CANVAS_HEIGHT;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error("Could not create canvas context");

    const duration = audioBuffer.duration;
    const totalFrames = Math.ceil(duration * FPS);

    for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
      if (signal.aborted) throw new Error("Aborted");
      if (videoEncoder.state !== 'configured') throw new Error("VideoEncoder closed unexpectedly");

      // Backpressure
      if (videoEncoder.encodeQueueSize > 5) {
        await new Promise(r => setTimeout(r, 10));
      }

      const timeInSeconds = frameIdx / FPS;
      const timestampMicro = timeInSeconds * 1_000_000;

      // Identify active page to fetch images from buffer
      let activePageIndex = 0;
      for (let i = 0; i < storyWithTimings.pages.length; i++) {
        if ((storyWithTimings.pages[i].startTime || 0) <= timeInSeconds + 0.1) {
          activePageIndex = i;
        } else {
          break;
        }
      }

      // Fetch images from buffer (awaiting here allows the buffer to manage memory)
      const currentImage = await imageBuffer.getImage(activePageIndex);
      
      // Look ahead for crossfade
      let nextImage = null;
      if (activePageIndex + 1 < storyWithTimings.pages.length) {
         // Only fetch next image if we are close to transition (optimization)
         const nextStartTime = storyWithTimings.pages[activePageIndex + 1].startTime;
         if (nextStartTime && nextStartTime - timeInSeconds < 2.0) {
             nextImage = await imageBuffer.getImage(activePageIndex + 1);
         }
      }

      // Draw with karaoke-style word timings (now supports Veo videos)
      // Get pre-created renderer from coordinator
      const renderer = videoCoordinator.getRenderer(activePageIndex);
      await drawFrame({ 
        ctx, 
        story: storyWithTimings, 
        timeInSeconds, 
        currentImage, 
        nextImage,
        renderer 
      });

      // Encode
      const frame = new VideoFrame(canvas, { timestamp: timestampMicro });
      videoEncoder.encode(frame, { keyFrame: frameIdx % (FPS * 2) === 0 });
      frame.close();

      // Report Progress (10% -> 100%)
      if (frameIdx % 30 === 0) {
        onProgress(10 + (frameIdx / totalFrames) * 90);
      }
    }

    // 7. Flush & Finalize
    await audioEncoder.flush();
    await videoEncoder.flush();
    muxer.finalize();

    const buffer = muxer.target.buffer;
    return new Blob([buffer], { type: 'video/mp4' });

  } finally {
    // Cleanup
    if (videoEncoder.state !== 'closed') videoEncoder.close();
    if (audioEncoder.state !== 'closed') audioEncoder.close();
    videoCoordinator.dispose();
  }
};