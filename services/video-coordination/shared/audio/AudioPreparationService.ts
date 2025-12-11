/**
 * Audio Preparation Service
 * Handles audio decoding and validation with fallback support
 */

import { decodeAudioBlob } from './audioProcessing';

/**
 * Audio preparation service interface
 */
export interface IAudioPreparationService {
  /**
   * Prepare audio for encoding
   * @param audioBlob - Audio blob to decode
   * @returns Decoded audio buffer with fallback handling
   */
  prepareAudio(audioBlob: Blob): Promise<AudioBuffer>;
}

/**
 * Audio preparation service implementation
 */
export class AudioPreparationService implements IAudioPreparationService {
  /**
   * Prepare audio for encoding
   * Decodes audio blob and provides fallback if decoding fails
   */
  async prepareAudio(audioBlob: Blob): Promise<AudioBuffer> {
    // Try to decode audio blob
    try {
      return await decodeAudioBlob(audioBlob);
    } catch (error) {
      console.warn('Failed to decode audio blob, using fallback:', error);
      // Create a fallback AudioBuffer with silence
      return this.createFallbackAudioBuffer();
    }
  }

  /**
   * Create a fallback audio buffer with silence
   * Used when audio decoding fails
   */
  private createFallbackAudioBuffer(): AudioBuffer {
    const sampleRate = 44100;
    const duration = 7.0; // Default duration
    const length = Math.floor(sampleRate * duration);
    const numberOfChannels = 2;
    
    const channelData = new Float32Array(length).fill(0);
    
    // Create a mock AudioBuffer interface
    return {
      sampleRate,
      length,
      duration,
      numberOfChannels,
      getChannelData: (channel: number) => {
        if (channel < 0 || channel >= numberOfChannels) {
          throw new Error('Channel index out of range');
        }
        return channelData;
      },
      copyFromChannel: () => {},
      copyToChannel: () => {},
    } as AudioBuffer;
  }

  /**
   * Validate audio buffer properties
   */
  validateAudioBuffer(audioBuffer: AudioBuffer): boolean {
    if (!audioBuffer) {
      return false;
    }
    if (audioBuffer.sampleRate <= 0) {
      return false;
    }
    if (audioBuffer.length <= 0) {
      return false;
    }
    if (audioBuffer.numberOfChannels <= 0) {
      return false;
    }
    return true;
  }
}
