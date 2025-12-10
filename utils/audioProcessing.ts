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
        planarData.set(segment, ch * length);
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