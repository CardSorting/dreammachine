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
      for (const chunk of processedChunks) {
        if (signal.aborted) return;
        if (audioEncoder.state !== 'configured') return;

        const planarData = new Float32Array(chunk.planarData);
        const audioData = new AudioData({
          format: 'f32-planar',
          sampleRate: chunk.sampleRate,
          numberOfFrames: chunk.length,
          numberOfChannels: chunk.numberOfChannels,
          timestamp: chunk.timestamp,
          data: planarData
        });

        audioEncoder.encode(audioData);
        audioData.close();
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

      const length = Math.min(samplesPerChunk, totalSamples - offset);
      const timestamp = (offset / audioBuffer.sampleRate) * 1_000_000;

      const planarData = new Float32Array(length * audioBuffer.numberOfChannels);
      
      for (let ch = 0; ch < audioBuffer.numberOfChannels; ch++) {
        const channelData = audioBuffer.getChannelData(ch);
        const segment = channelData.subarray(offset, offset + length);
        
        // Create a new validated array instead of modifying the segment in place
        // This ensures we have clean data without NaN/Inf
        const validatedSegment = new Float32Array(segment.length);
        for (let i = 0; i < segment.length; i++) {
          let value = segment[i];
          // Clamp to valid range [-1, 1] and ensure finite
          if (!isFinite(value) || isNaN(value)) {
            value = 0;
          } else {
            value = Math.max(-1, Math.min(1, value));
          }
          validatedSegment[i] = value;
        }
        
        planarData.set(validatedSegment, ch * length);
      }

      // Final validation pass on planar data
      // Double-check all values are valid before encoding
      let hasInvalidData = false;
      for (let i = 0; i < planarData.length; i++) {
        const value = planarData[i];
        if (!isFinite(value) || isNaN(value)) {
          planarData[i] = 0;
          hasInvalidData = true;
        } else if (value < -1 || value > 1) {
          planarData[i] = Math.max(-1, Math.min(1, value));
          hasInvalidData = true;
        }
      }
      
      if (hasInvalidData) {
        console.warn('⚠️  Found invalid audio data, corrected to valid range');
      }
      
      // Ensure we have the correct amount of data
      const expectedSize = length * audioBuffer.numberOfChannels;
      if (planarData.length !== expectedSize) {
        console.warn(`Audio data size mismatch: expected ${expectedSize}, got ${planarData.length}`);
        // Create a new array with the correct size
        const correctedData = new Float32Array(expectedSize);
        const copyLength = Math.min(planarData.length, expectedSize);
        for (let i = 0; i < copyLength; i++) {
          correctedData[i] = isFinite(planarData[i]) ? Math.max(-1, Math.min(1, planarData[i])) : 0;
        }
        for (let i = copyLength; i < expectedSize; i++) {
          correctedData[i] = 0;
        }
        planarData = correctedData;
      }

      const audioData = new AudioData({
        format: 'f32-planar',
        sampleRate: audioBuffer.sampleRate,
        numberOfFrames: length,
        numberOfChannels: audioBuffer.numberOfChannels,
        timestamp: timestamp,
        data: planarData
      });

      audioEncoder.encode(audioData);
      audioData.close();
    }
  }
};