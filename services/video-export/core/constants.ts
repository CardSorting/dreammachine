/**
 * Video Export Constants
 * Shared constants for video export functionality
 */

import { CANVAS_WIDTH, CANVAS_HEIGHT } from '../../video-coordination/shared/rendering/canvasConstants';

export const DEFAULT_FPS = 30;
export const DEFAULT_VIDEO_BITRATE = 6_000_000; // 6 Mbps
export const DEFAULT_AUDIO_BITRATE = 128_000; // 128 kbps
export const DEFAULT_VIDEO_CODEC = 'avc1.4d002a'; // Main Profile Level 4.2
export const DEFAULT_AUDIO_CODEC = 'mp4a.40.2';
export const DEFAULT_KEYFRAME_INTERVAL = 60; // 2 seconds at 30fps

export const VIDEO_EXPORT_WIDTH = CANVAS_WIDTH;
export const VIDEO_EXPORT_HEIGHT = CANVAS_HEIGHT;
