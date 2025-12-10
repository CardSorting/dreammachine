/**
 * Audio Worker Manager
 * Manages Web Worker lifecycle for audio processing
 * 
 * Phase 3.2 (Audio Encoding Optimization) — Implemented
 * Uses Web Worker for non-blocking audio chunk preparation
 */

export interface ProcessedAudioChunk {
  offset: number;
  length: number;
  timestamp: number;
  sampleRate: number;
  numberOfChannels: number;
  planarData: ArrayBuffer; // Transferable ArrayBuffer
}

export class AudioWorkerManager {
  private worker: Worker | null = null;
  private workerUrl: string | null = null;

  /**
   * Initialize the worker
   */
  async initialize(): Promise<void> {
    if (this.worker) {
      return;
    }

    // Create worker from inline code (Next.js compatible)
    const workerCode = this.getWorkerCode();
    const blob = new Blob([workerCode], { type: 'application/javascript' });
    this.workerUrl = URL.createObjectURL(blob);
    this.worker = new Worker(this.workerUrl);
  }

  /**
   * Get the worker code as a string
   */
  private getWorkerCode(): string {
    return `
      function processAudioChunk(channelBuffers, offset, length, sampleRate, numberOfChannels) {
        const timestamp = (offset / sampleRate) * 1_000_000;
        
        // Create views for each channel
        const channelViews = channelBuffers.map(buf => new Float32Array(buf));
        
        // Create planar data array
        const planarData = new Float32Array(length * numberOfChannels);
        
        for (let ch = 0; ch < numberOfChannels; ch++) {
          const channel = channelViews[ch];
          const segment = channel.subarray(offset, offset + length);
          planarData.set(segment, ch * length);
        }

        return {
          offset,
          length,
          timestamp,
          sampleRate,
          numberOfChannels,
          planarData: planarData.buffer,
        };
      }

      self.onmessage = function(event) {
        try {
          const { type, audioData } = event.data;

          if (type === 'init' && audioData) {
            const { channelBuffers, sampleRate, numberOfChannels, totalSamples, samplesPerChunk } = audioData;
            const chunks = [];
            
            for (let offset = 0; offset < totalSamples; offset += samplesPerChunk) {
              const chunkLength = Math.min(samplesPerChunk, totalSamples - offset);
              const result = processAudioChunk(
                channelBuffers,
                offset,
                chunkLength,
                sampleRate,
                numberOfChannels
              );
              chunks.push(result);
            }

            // Transfer all ArrayBuffers back
            const transferList = chunks.map(chunk => chunk.planarData);
            self.postMessage({
              type: 'complete',
              chunks,
            }, transferList);
          }
        } catch (error) {
          self.postMessage({
            type: 'error',
            error: error instanceof Error ? error.message : 'Unknown error',
          });
        }
      };
    `;
  }

  /**
   * Process audio buffer in worker
   */
  async processAudioBuffer(
    audioBuffer: AudioBuffer,
    samplesPerChunk: number
  ): Promise<ProcessedAudioChunk[]> {
    if (!this.worker) {
      await this.initialize();
    }

    if (!this.worker) {
      throw new Error('Failed to initialize audio worker');
    }

    // Extract channel data as ArrayBuffers
    // We need to copy the buffers since we can't transfer them (they're views)
    const channelBuffers: ArrayBuffer[] = [];
    for (let i = 0; i < audioBuffer.numberOfChannels; i++) {
      const channelData = audioBuffer.getChannelData(i);
      // Create a copy of the buffer for the worker
      const bufferCopy = channelData.buffer.slice(
        channelData.byteOffset,
        channelData.byteOffset + channelData.byteLength
      );
      channelBuffers.push(bufferCopy);
    }

    return new Promise<ProcessedAudioChunk[]>((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Audio processing timeout'));
      }, 60000); // 60 second timeout

      const messageHandler = (event: MessageEvent<{ type: string; chunks?: ProcessedAudioChunk[]; error?: string }>) => {
        const { type, chunks, error } = event.data;

        if (type === 'complete' && chunks) {
          clearTimeout(timeout);
          this.worker?.removeEventListener('message', messageHandler);
          resolve(chunks);
        } else if (type === 'error') {
          clearTimeout(timeout);
          this.worker?.removeEventListener('message', messageHandler);
          reject(new Error(error || 'Unknown error in audio worker'));
        }
      };

      this.worker!.addEventListener('message', messageHandler);

      // Transfer copied channel buffers to worker (original buffers remain on main thread)
      this.worker!.postMessage(
        {
          type: 'init',
          audioData: {
            channelBuffers,
            sampleRate: audioBuffer.sampleRate,
            numberOfChannels: audioBuffer.numberOfChannels,
            totalSamples: audioBuffer.length,
            samplesPerChunk,
          },
        },
        channelBuffers // Transfer ownership of copied buffers
      );
    });
  }

  /**
   * Cleanup worker resources
   */
  terminate(): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    if (this.workerUrl) {
      URL.revokeObjectURL(this.workerUrl);
      this.workerUrl = null;
    }
  }
}
