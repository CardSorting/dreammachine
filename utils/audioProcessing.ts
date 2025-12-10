import { AudioWorkerManager } from './audioWorkerManager';

/**
 * Decodes a Blob into an AudioBuffer.
 */
export const decodeAudioBlob = async (audioBlob: Blob): Promise<AudioBuffer> => {
  const audioCtx = new AudioContext();
  try {
    const arrayBuffer = await audioBlob.arrayBuffer();
    return await audioCtx.decodeAudioData(arrayBuffer);
  } finally {
    await audioCtx.close();
  }
};

/**
 * Validates and normalizes audio sample value to valid range [-1, 1]
 * Returns normalized value and indicates if correction was needed
 */
export function normalizeAudioSample(value: number): { value: number; wasCorrected: boolean } {
  let corrected = false;
  let normalized = value;

  if (!isFinite(value) || isNaN(value)) {
    normalized = 0;
    corrected = true;
  } else if (value < -1 || value > 1) {
    normalized = Math.max(-1, Math.min(1, value));
    corrected = true;
  }

  return { value: normalized, wasCorrected: corrected };
}

/**
 * Converts AudioBuffer channel data to planar format with validation
 * Planar format: [ch0_sample0, ch0_sample1, ..., ch1_sample0, ch1_sample1, ...]
 */
export function convertToPlanarFormat(
  audioBuffer: AudioBuffer,
  offset: number,
  length: number
): { planarData: Float32Array; hasInvalidData: boolean } {
  const expectedSize = length * audioBuffer.numberOfChannels;
  const planarData = new Float32Array(expectedSize);
  let hasInvalidData = false;

  // Single-pass validation and conversion to planar format
  for (let ch = 0; ch < audioBuffer.numberOfChannels; ch++) {
    const channelData = audioBuffer.getChannelData(ch);
    const segment = channelData.subarray(offset, offset + length);
    const channelOffset = ch * length;

    // Convert to planar format with validation in a single pass
    for (let i = 0; i < segment.length; i++) {
      const { value, wasCorrected } = normalizeAudioSample(segment[i]);
      planarData[channelOffset + i] = value;
      if (wasCorrected && !hasInvalidData) {
        hasInvalidData = true;
      }
    }
  }

  return { planarData, hasInvalidData };
}

/**
 * Creates AudioData from AudioBuffer segment with proper error handling
 */
export function createAudioData(
  audioBuffer: AudioBuffer,
  offset: number,
  length: number
): { audioData: AudioData; hasInvalidData: boolean } | null {
  const timestamp = (offset / audioBuffer.sampleRate) * 1_000_000;
  const { planarData, hasInvalidData } = convertToPlanarFormat(audioBuffer, offset, length);

  try {
    const audioData = new AudioData({
      format: 'f32-planar',
      sampleRate: audioBuffer.sampleRate,
      numberOfFrames: length,
      numberOfChannels: audioBuffer.numberOfChannels,
      timestamp,
      data: planarData,
    });

    return { audioData, hasInvalidData };
  } catch (error) {
    console.error('Failed to create AudioData:', error);
    return null;
  }
}

/**
 * Processes the audio buffer and encodes it into the muxer.
 * Chunks data into appropriate sizes for the AudioEncoder.
 * 
 * Phase 3.2 (Audio Encoding Optimization) — Implemented
 * Uses Web Worker for non-blocking audio processing
 */
export const processAudioTrack = async (
  audioEncoder: AudioEncoder, 
  audioBuffer: AudioBuffer, 
  signal: AbortSignal
): Promise<void> => {
  const samplesPerChunk = Math.floor(audioBuffer.sampleRate / 10); // 100ms chunks
  
  // Check if Web Workers are supported
  if (typeof Worker !== 'undefined') {
    // Use Web Worker for parallel processing
    const workerManager = new AudioWorkerManager();
    
    try {
      // Process audio chunks in worker
      const processedChunks = await workerManager.processAudioBuffer(
        audioBuffer,
        samplesPerChunk
      );

      // Encode processed chunks on main thread (AudioEncoder must be on main thread)
      // Optimization: Add backpressure handling for audio encoding
      for (const chunk of processedChunks) {
        if (signal.aborted) return;
        if (audioEncoder.state !== 'configured') return;

        // Handle backpressure (if AudioEncoder supports encodeQueueSize)
        if ('encodeQueueSize' in audioEncoder && (audioEncoder as any).encodeQueueSize > 10) {
          await new Promise(r => setTimeout(r, 5));
        }

        const planarData = new Float32Array(chunk.planarData);
        const audioData = new AudioData({
          format: 'f32-planar',
          sampleRate: chunk.sampleRate,
          numberOfFrames: chunk.length,
          numberOfChannels: chunk.numberOfChannels,
          timestamp: chunk.timestamp,
          data: planarData
        });

        try {
          audioEncoder.encode(audioData);
        } catch (encodeError: unknown) {
          const errorMsg = encodeError instanceof Error ? encodeError.message : String(encodeError);
          console.warn(`⚠️  Audio encoding error: ${errorMsg}`);
          // Continue to next chunk instead of throwing
        } finally {
          audioData.close();
        }
      }
    } finally {
      workerManager.terminate();
    }
  } else {
    // Fallback to synchronous processing if Workers are not supported
    const totalSamples = audioBuffer.length;
    
    for (let offset = 0; offset < totalSamples; offset += samplesPerChunk) {
      if (signal.aborted) return;
      if (audioEncoder.state !== 'configured') return;

      // Handle backpressure (if AudioEncoder supports encodeQueueSize)
      if ('encodeQueueSize' in audioEncoder && (audioEncoder as any).encodeQueueSize > 10) {
        await new Promise(r => setTimeout(r, 5));
      }

      const length = Math.min(samplesPerChunk, totalSamples - offset);

      // Use consolidated utility for audio data creation
      const result = createAudioData(audioBuffer, offset, length);
      if (!result) {
        // Skip this chunk if creation failed
        continue;
      }

      const { audioData, hasInvalidData } = result;

      // Only log warning once per audio track (on first chunk with issues)
      if (hasInvalidData && offset === 0) {
        console.warn('⚠️  Found invalid audio data, corrected to valid range');
      }

      try {
        audioEncoder.encode(audioData);
      } catch (encodeError: unknown) {
        const errorMsg = encodeError instanceof Error ? encodeError.message : String(encodeError);
        console.warn(`⚠️  Audio encoding error at offset ${offset}: ${errorMsg}`);
        // Continue to next chunk instead of throwing
      } finally {
        audioData.close();
      }
    }
  }
};