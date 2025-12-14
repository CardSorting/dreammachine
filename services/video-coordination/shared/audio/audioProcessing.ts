/**
 * Audio processing utilities
 * Shared utilities for audio decoding, validation, and encoding
 */

import { AudioWorkerManager } from '../../../../utils/audioWorkerManager';
import type { IEncoderManager } from '../../interfaces/IEncoderManager';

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
 * Trims an AudioBuffer to a specific duration
 * Creates a new AudioBuffer with only the first N seconds of audio
 * 
 * @param audioBuffer - Original audio buffer
 * @param maxDuration - Maximum duration in seconds
 * @returns Trimmed AudioBuffer
 */
export const trimAudioBuffer = (audioBuffer: AudioBuffer, maxDuration: number): AudioBuffer => {
  if (audioBuffer.duration <= maxDuration) {
    return audioBuffer;
  }

  const audioCtx = new AudioContext();
  const sampleRate = audioBuffer.sampleRate;
  const numberOfChannels = audioBuffer.numberOfChannels;
  const maxLength = Math.floor(sampleRate * maxDuration);

  // Create new buffer with trimmed length
  const trimmedBuffer = audioCtx.createBuffer(
    numberOfChannels,
    maxLength,
    sampleRate
  );

  // Copy channel data up to maxLength
  for (let channel = 0; channel < numberOfChannels; channel++) {
    const originalData = audioBuffer.getChannelData(channel);
    const trimmedData = trimmedBuffer.getChannelData(channel);
    trimmedData.set(originalData.subarray(0, maxLength));
  }

  return trimmedBuffer;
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
 * Processes the audio buffer and encodes it using the encoder manager.
 * Chunks data into appropriate sizes for the AudioEncoder.
 * 
 * Optimized to use EncoderManager for consistent backpressure handling
 * Uses Web Worker for non-blocking audio processing when available
 */
export const processAudioTrack = async (
  encoderManager: IEncoderManager,
  audioBuffer: AudioBuffer,
  signal: AbortSignal,
  onProgress?: (progress: number) => void
): Promise<{ success: boolean; errorCount: number }> => {
  const samplesPerChunk = Math.floor(audioBuffer.sampleRate / 10); // 100ms chunks
  const totalSamples = audioBuffer.length;
  let errorCount = 0;
  let processedChunks = 0;

  // Check if Web Workers are supported
  if (typeof Worker !== 'undefined') {
    // Use Web Worker for parallel processing
    const workerManager = new AudioWorkerManager();
    
    try {
      // Process audio chunks in worker
      const processedChunksFromWorker = await workerManager.processAudioBuffer(
        audioBuffer,
        samplesPerChunk
      );

      // Encode processed chunks using encoder manager
      for (const chunk of processedChunksFromWorker) {
        if (signal.aborted) {
          return { success: false, errorCount };
        }

        if (encoderManager.getAudioEncoderState() !== 'configured') {
          return { success: false, errorCount };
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
          await encoderManager.encodeAudioData(audioData);
          processedChunks++;
          
          // Report progress if callback provided
          if (onProgress) {
            onProgress(processedChunks / processedChunksFromWorker.length);
          }
        } catch (encodeError: unknown) {
          errorCount++;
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
    const totalChunks = Math.ceil(totalSamples / samplesPerChunk);
    
    for (let offset = 0; offset < totalSamples; offset += samplesPerChunk) {
      if (signal.aborted) {
        return { success: false, errorCount };
      }

      if (encoderManager.getAudioEncoderState() !== 'configured') {
        return { success: false, errorCount };
      }

      const length = Math.min(samplesPerChunk, totalSamples - offset);

      // Use consolidated utility for audio data creation
      const result = createAudioData(audioBuffer, offset, length);
      if (!result) {
        errorCount++;
        continue;
      }

      const { audioData, hasInvalidData } = result;

      // Only log warning once per audio track (on first chunk with issues)
      if (hasInvalidData && offset === 0) {
        console.warn('⚠️  Found invalid audio data, corrected to valid range');
      }

      try {
        await encoderManager.encodeAudioData(audioData);
        processedChunks++;
        
        // Report progress if callback provided
        if (onProgress) {
          onProgress(processedChunks / totalChunks);
        }
      } catch (encodeError: unknown) {
        errorCount++;
        const errorMsg = encodeError instanceof Error ? encodeError.message : String(encodeError);
        console.warn(`⚠️  Audio encoding error at offset ${offset}: ${errorMsg}`);
        // Continue to next chunk instead of throwing
      } finally {
        audioData.close();
      }
    }
  }

  return { 
    success: errorCount < totalSamples / samplesPerChunk * 0.1, // Allow up to 10% errors
    errorCount 
  };
};
