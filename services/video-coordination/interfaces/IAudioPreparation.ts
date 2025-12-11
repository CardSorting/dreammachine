/**
 * Audio Preparation Service Interface
 */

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
