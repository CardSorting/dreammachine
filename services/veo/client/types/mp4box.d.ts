/**
 * Shared MP4Box type definitions
 * Provides TypeScript types for MP4Box.js library
 */

/**
 * MP4 file interface from MP4Box
 */
export interface MP4File {
  onReady?: (info: MP4Info) => void;
  onError?: (module: string, message: string) => void;
  getInfo(): MP4Info | null;
  getSampleIterator(trackId: number, start?: number, end?: number): AsyncIterable<MP4Sample>;
  appendBuffer(buffer: ArrayBuffer & { fileStart?: number }): number;
  flush(): void;
  stop(): void;
}

/**
 * MP4 file information
 */
export interface MP4Info {
  duration: number;
  timescale: number;
  tracks: MP4Track[];
}

/**
 * MP4 track information
 */
export interface MP4Track {
  id: number;
  type: 'vide' | 'soun' | 'subp' | 'text';
  codec: string;
  track_width?: number;
  track_height?: number;
}

/**
 * MP4 sample data
 */
export interface MP4Sample {
  data: Uint8Array;
  dts: number;
  duration: number;
  is_sync: boolean;
}
