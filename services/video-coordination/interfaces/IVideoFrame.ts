/**
 * Video Frame Service Interface
 */

/**
 * Video frame service interface
 */
export interface IVideoFrameService {
  /**
   * Create a VideoFrame from a canvas
   * @param canvas - Canvas element
   * @param timestamp - Timestamp in microseconds
   * @returns VideoFrame instance
   */
  createFrameFromCanvas(
    canvas: HTMLCanvasElement,
    timestamp: number
  ): Promise<VideoFrame>;

  /**
   * Validate canvas content
   * @param imageData - Image data to validate
   * @param frameIndex - Frame index
   * @param isTestMode - Whether in test mode
   * @returns Validation result
   */
  validateCanvasContent(
    imageData: ImageData,
    frameIndex: number,
    isTestMode: boolean
  ): boolean;
}
