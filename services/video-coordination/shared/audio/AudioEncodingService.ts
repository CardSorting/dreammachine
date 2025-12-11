/**
 * Audio Encoding Service
 * Handles audio encoding orchestration with progress tracking
 */

import { processAudioTrack } from './audioProcessing';
import type { IEncoderManager } from '../../interfaces/IEncoderManager';

/**
 * Audio encoding service interface
 */
export interface IAudioEncodingService {
  /**
   * Encode audio track
   * @param audioBuffer - Audio buffer to encode
   * @param encoderManager - Encoder manager instance
   * @param signal - Abort signal
   * @param onProgress - Progress callback (0-1)
   * @returns Success status and error count
   */
  encodeAudio(
    audioBuffer: AudioBuffer,
    encoderManager: IEncoderManager,
    signal: AbortSignal,
    onProgress?: (progress: number) => void
  ): Promise<{ success: boolean; errorCount: number }>;
}

/**
 * Audio encoding service implementation
 */
export class AudioEncodingService implements IAudioEncodingService {
  /**
   * Encode audio track
   * Uses IEncoderManager interface for consistent encoding with error handling
   */
  async encodeAudio(
    audioBuffer: AudioBuffer,
    encoderManager: IEncoderManager,
    signal: AbortSignal,
    onProgress?: (progress: number) => void
  ): Promise<{ success: boolean; errorCount: number }> {
    // Check if audio encoding is available and healthy
    if (!encoderManager.isAudioEncodingHealthy()) {
      console.warn('⚠️  Skipping audio encoding (audio encoder not configured or unhealthy)');
      return { success: false, errorCount: encoderManager.getAudioErrorCount() };
    }

    // Reset error count before encoding
    encoderManager.resetAudioErrorCount();

    try {
      // Process audio track with progress reporting
      const result = await processAudioTrack(
        encoderManager,
        audioBuffer,
        signal,
        onProgress
      );

      // Check encoding result
      const errorCount = encoderManager.getAudioErrorCount();
      const success = result.success && errorCount === 0;

      if (success) {
        console.log('✅ Audio encoding completed successfully');
      } else {
        if (errorCount > 10) {
          console.warn(`⚠️  Audio encoding had ${errorCount} errors, continuing with video only`);
        } else if (errorCount > 0) {
          console.warn(`⚠️  Audio encoding completed with ${errorCount} errors (continuing with video)`);
        }
      }

      return { success, errorCount };
    } catch (audioError: unknown) {
      const errorMsg = audioError instanceof Error ? audioError.message : String(audioError);
      console.warn('⚠️  Audio encoding failed, continuing with video only:', errorMsg);
      
      // Continue without audio - video will still be generated
      return {
        success: false,
        errorCount: encoderManager.getAudioErrorCount(),
      };
    }
  }
}
