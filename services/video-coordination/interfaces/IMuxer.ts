/**
 * Muxer Service Interface
 * Updated for Mediabunny migration - methods are now async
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
  ): Promise<void>;

  /**
   * Get muxer instance for encoder manager
   */
  getMuxer(): {
    addVideoChunk: (chunk: EncodedVideoChunk, meta: EncodedVideoChunkMetadata) => Promise<void>;
    addAudioChunk: (chunk: EncodedAudioChunk, meta: EncodedAudioChunkMetadata) => Promise<void>;
  };

  /**
   * Finalize muxer and get output blob
   * @returns Final video blob
   */
  finalize(): Promise<Blob>;

  /**
   * Dispose muxer resources
   */
  dispose(): void;
}
