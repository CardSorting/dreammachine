/**
 * Error types for audio replacement operations
 * Provides specific error classes for better error handling and debugging
 */

/**
 * Base error class for audio replacement operations
 */
export class AudioReplacementError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly cause?: Error
  ) {
    super(message);
    this.name = 'AudioReplacementError';
    Object.setPrototypeOf(this, AudioReplacementError.prototype);
  }
}

/**
 * Error thrown when WebCodecs API is not available
 */
export class WebCodecsNotSupportedError extends AudioReplacementError {
  constructor() {
    super(
      'WebCodecs API is not supported in this browser. Please use a modern browser that supports WebCodecs (Chrome 94+, Edge 94+, etc.)',
      'WEBCODECS_NOT_SUPPORTED'
    );
    this.name = 'WebCodecsNotSupportedError';
  }
}

/**
 * Error thrown when video codec detection fails
 */
export class VideoCodecDetectionError extends AudioReplacementError {
  constructor(cause?: Error) {
    super(
      'Failed to detect video codec from video blob',
      'VIDEO_CODEC_DETECTION_FAILED',
      cause
    );
    this.name = 'VideoCodecDetectionError';
  }
}

/**
 * Error thrown when video decoding fails
 */
export class VideoDecodingError extends AudioReplacementError {
  constructor(message: string = 'Failed to decode video track', cause?: Error) {
    super(message, 'VIDEO_DECODING_FAILED', cause);
    this.name = 'VideoDecodingError';
  }
}

/**
 * Error thrown when no video frames are extracted
 */
export class NoFramesExtractedError extends AudioReplacementError {
  constructor() {
    super(
      'No video frames were extracted from the video',
      'NO_FRAMES_EXTRACTED'
    );
    this.name = 'NoFramesExtractedError';
  }
}

/**
 * Error thrown when video encoding fails
 */
export class VideoEncodingError extends AudioReplacementError {
  constructor(message: string = 'Failed to encode video frames', cause?: Error) {
    super(message, 'VIDEO_ENCODING_FAILED', cause);
    this.name = 'VideoEncodingError';
  }
}

/**
 * Error thrown when audio encoding fails
 */
export class AudioEncodingError extends AudioReplacementError {
  constructor(message: string = 'Failed to encode audio track', cause?: Error) {
    super(message, 'AUDIO_ENCODING_FAILED', cause);
    this.name = 'AudioEncodingError';
  }
}

/**
 * Error thrown when muxing fails
 */
export class MuxingError extends AudioReplacementError {
  constructor(message: string = 'Failed to mux video and audio', cause?: Error) {
    super(message, 'MUXING_FAILED', cause);
    this.name = 'MuxingError';
  }
}

/**
 * Error thrown when encoder flush fails
 */
export class EncoderFlushError extends AudioReplacementError {
  constructor(
    encoderType: 'video' | 'audio',
    message: string = `Failed to flush ${encoderType} encoder`,
    cause?: Error
  ) {
    super(message, `ENCODER_FLUSH_FAILED_${encoderType.toUpperCase()}`, cause);
    this.name = 'EncoderFlushError';
  }
}
