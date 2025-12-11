/**
 * Muxer Service Interface
 */

/**
 * Muxer service interface
 */
export interface IMuxerService {
  /**
   * Initialize muxer with video and audio configuration
   * @param videoConfig - Video configuration
   * @param audioConfig - Audio configuration (optional)
   */
  initialize(
    videoConfig: { width: number; height: number },
    audioConfig?: { numberOfChannels: number; sampleRate: number }
  ): void;

  /**
   * Get muxer instance for encoder manager
   */
  getMuxer(): {
    addVideoChunk: (chunk: EncodedVideoChunk, meta: EncodedVideoChunkMetadata) => void;
    addAudioChunk: (chunk: EncodedAudioChunk, meta: EncodedAudioChunkMetadata) => void;
  };

  /**
   * Finalize muxer and get output blob
   * @returns Final video blob
   */
  finalize(): Blob;

  /**
   * Dispose muxer resources
   */
  dispose(): void;
}
