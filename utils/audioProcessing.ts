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
      const timestamp = (offset / audioBuffer.sampleRate) * 1_000_000;

      // Optimization: Pre-allocate planar data array
      const expectedSize = length * audioBuffer.numberOfChannels;
      const planarData = new Float32Array(expectedSize);
      
      // Optimized: Single-pass validation and conversion to planar format
      let hasInvalidData = false;
      for (let ch = 0; ch < audioBuffer.numberOfChannels; ch++) {
        const channelData = audioBuffer.getChannelData(ch);
        const segment = channelData.subarray(offset, offset + length);
        const channelOffset = ch * length;
        
        // Convert to planar format with validation in a single pass
        for (let i = 0; i < segment.length; i++) {
          let value = segment[i];
          
          // Optimized validation: check and fix in one pass
          if (!isFinite(value) || isNaN(value)) {
            value = 0;
            hasInvalidData = true;
          } else if (value < -1 || value > 1) {
            value = Math.max(-1, Math.min(1, value));
            hasInvalidData = true;
          }
          
          planarData[channelOffset + i] = value;
        }
      }
      
      // Only log warning once per audio track (on first chunk with issues)
      if (hasInvalidData && offset === 0) {
        console.warn('⚠️  Found invalid audio data, corrected to valid range');
      }

      const audioData = new AudioData({
        format: 'f32-planar',
        sampleRate: audioBuffer.sampleRate,
        numberOfFrames: length,
        numberOfChannels: audioBuffer.numberOfChannels,
        timestamp: timestamp,
        data: planarData
      });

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