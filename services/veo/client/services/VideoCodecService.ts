/**
 * Video Codec Service
 * Handles video codec normalization and detection
 */

import type { IVideoCodecService } from '../interfaces';
import type { MP4Track } from '../types/mp4box';

/**
 * Video codec service implementation
 */
export class VideoCodecService implements IVideoCodecService {
  /**
   * Default codec to use when normalization fails
   */
  private readonly DEFAULT_CODEC = 'avc1.42E01E'; // H.264 Baseline Profile Level 3.0

  /**
   * Normalize codec string from MP4Box format to VideoDecoder format
   */
  normalizeCodec(codec: string): string {
    // MP4Box returns codec like "avc1.42E01E" or "hev1.1.6.L93.B0"
    // We need to normalize it for VideoDecoder
    if (codec.startsWith('avc1')) {
      // H.264/AVC - extract profile and level
      return codec;
    } else if (codec.startsWith('hev1') || codec.startsWith('hvc1')) {
      // H.265/HEVC
      return codec;
    } else if (codec.startsWith('vp09')) {
      // VP9
      return codec;
    } else if (codec.startsWith('av01')) {
      // AV1
      return codec;
    }

    // Default to H.264 Baseline if unknown
    return this.DEFAULT_CODEC;
  }

  /**
   * Get codec from track
   */
  getCodecFromTrack(track: MP4Track): string {
    return this.normalizeCodec(track.codec);
  }
}
