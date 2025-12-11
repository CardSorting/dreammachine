/**
 * Video Track Service
 * Handles video track extraction and metadata parsing from MP4 files
 */

import type { IVideoTrackService } from '../interfaces';
import type { MP4File, MP4Track, MP4Info } from '../types/mp4box';
import { VideoDecodingError } from '../errors/audioReplacementErrors';

/**
 * Video track service implementation
 */
export class VideoTrackService implements IVideoTrackService {
  /**
   * Get video track from MP4 file
   */
  getVideoTrack(mp4File: MP4File): MP4Track | null {
    const info = mp4File.getInfo();
    if (!info) return null;

    for (const track of info.tracks) {
      if (track.type === 'vide') {
        return track;
      }
    }
    return null;
  }

  /**
   * Get video dimensions from track
   */
  getVideoDimensions(track: MP4Track): { width: number; height: number } {
    const width = track.track_width || 0;
    const height = track.track_height || 0;

    if (width === 0 || height === 0) {
      throw new VideoDecodingError('Unable to determine video dimensions');
    }

    return { width, height };
  }

  /**
   * Get video metadata from MP4 file
   */
  getVideoMetadata(mp4File: MP4File): { duration: number; timescale: number } {
    const info = mp4File.getInfo();
    if (!info) {
      throw new VideoDecodingError('Unable to get MP4 file info');
    }

    return {
      duration: info.duration || 0,
      timescale: info.timescale || 1000,
    };
  }
}
