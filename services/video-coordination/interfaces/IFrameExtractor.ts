/**
 * Frame Extractor Interface
 */

/**
 * Frame extraction options
 */
export interface FrameExtractionOptions {
  timestamp?: number;
  useWebCodecs?: boolean;
}

/**
 * Extracted frame result
 */
export interface ExtractedFrame {
  imageData: ImageData;
  timestamp: number;
  width: number;
  height: number;
}

/**
 * Frame extractor interface
 * Abstracts video frame extraction (deprecated - frame extraction has been removed)
 */
export interface IFrameExtractor {
  /**
   * Initialize the extractor
   */
  initialize(): Promise<void>;

  /**
   * Extract a frame at a specific timestamp
   * @param options - Extraction options
   * @returns Extracted frame data
   */
  extractFrame(options: FrameExtractionOptions): Promise<ExtractedFrame>;

  /**
   * Dispose and cleanup resources
   */
  dispose(): void;
}
