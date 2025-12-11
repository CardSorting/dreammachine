/**
 * MP4 Parser Service
 * Handles MP4 container parsing using MP4Box.js
 */

import * as MP4Box from 'mp4box';
import type { IMP4ParserService } from '../interfaces';
import type { MP4File } from '../types/mp4box';
import { VideoDecodingError } from '../errors/audioReplacementErrors';

/**
 * MP4 parser service implementation
 */
export class MP4ParserService implements IMP4ParserService {
  /**
   * Parse MP4 container from blob
   */
  async parseContainer(videoBlob: Blob): Promise<MP4File> {
    const arrayBuffer = await videoBlob.arrayBuffer();
    const mp4File = MP4Box.createFile() as unknown as MP4File;

    return new Promise<MP4File>((resolve, reject) => {
      mp4File.onError = (_module: string, message: string) => {
        reject(
          new VideoDecodingError(
            `MP4Box parse error: ${message}`,
            new Error(message)
          )
        );
      };

      mp4File.onReady = (_info) => {
        resolve(mp4File);
      };

      // Feed data to MP4Box
      const buffer = arrayBuffer as ArrayBuffer & { fileStart?: number };
      buffer.fileStart = 0;
      mp4File.appendBuffer(buffer);
      mp4File.flush();
    });
  }
}
