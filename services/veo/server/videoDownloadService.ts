'use server';

/**
 * Server-side video download service
 * Handles downloading videos from Veo URIs
 */

import { getVeoClient } from '../core/veoClient';

/**
 * Download video blob from Veo URI
 * @param videoUri - URI of the Veo video
 * @returns Video blob
 */
export async function downloadVideoFromUri(videoUri: string): Promise<Blob> {
  const client = getVeoClient();
  return client.downloadVideo(videoUri);
}
