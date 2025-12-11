/**
 * Audio Encoding Service Interface
 */

import type { EncoderManager } from '../shared/encoding/EncoderManager';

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
    encoderManager: EncoderManager,
    signal: AbortSignal,
    onProgress?: (progress: number) => void
  ): Promise<{ success: boolean; errorCount: number }>;
}
