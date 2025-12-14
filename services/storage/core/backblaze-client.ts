/**
 * Backblaze B2 Storage Client
 * S3-compatible client for Backblaze B2 storage
 * 
 * @module services/storage/core/backblaze-client
 */

import { S3Client, PutObjectCommand, DeleteObjectCommand, DeleteObjectsCommand, HeadObjectCommand, ListObjectsV2Command, GetObjectCommand } from '@aws-sdk/client-s3';
import { backblazeConfig, getB2PublicFileUrl } from './backblaze-config';
import type { StoragePath } from './types';

/**
 * Backblaze B2 S3 client instance
 * Reuses the same client for all operations
 */
let s3Client: S3Client | null = null;

/**
 * Get or create S3 client for Backblaze B2
 */
function getS3Client(): S3Client {
  if (!s3Client) {
    s3Client = new S3Client({
      endpoint: backblazeConfig.endpoint,
      region: backblazeConfig.region,
      credentials: {
        accessKeyId: backblazeConfig.keyId,
        secretAccessKey: backblazeConfig.appKey,
      },
      forcePathStyle: true, // Backblaze requires path-style URLs
    });
  }
  return s3Client;
}

/**
 * Build full S3 key from storage path
 * Combines bucket folder prefix with file path
 */
function buildS3Key(bucketFolder: string, path: string): string {
  const cleanPath = path.startsWith('/') ? path.slice(1) : path;
  const cleanFolder = bucketFolder.replace(/\/$/, '');
  return `${cleanFolder}/${cleanPath}`;
}

/**
 * Upload file to Backblaze B2
 * 
 * @param bucketFolder - Folder prefix (e.g., 'story-images')
 * @param path - File path within the folder
 * @param data - File data (Blob, Buffer, or Uint8Array)
 * @param options - Upload options
 * @returns Public URL of uploaded file
 */
export async function uploadToB2(
  bucketFolder: string,
  path: string,
  data: Blob | Buffer | Uint8Array,
  options: {
    contentType?: string;
    cacheControl?: string;
  } = {}
): Promise<string> {
  const client = getS3Client();
  const key = buildS3Key(bucketFolder, path);

  // Convert Blob to Buffer if needed
  let body: Buffer | Uint8Array;
  if (data instanceof Blob) {
    const arrayBuffer = await data.arrayBuffer();
    body = Buffer.from(arrayBuffer);
  } else {
    body = data;
  }

  const command = new PutObjectCommand({
    Bucket: backblazeConfig.bucket,
    Key: key,
    Body: body,
    ContentType: options.contentType || 'application/octet-stream',
    CacheControl: options.cacheControl ? `max-age=${options.cacheControl}` : undefined,
  });

  await client.send(command);

  // Return public URL
  return getB2PublicFileUrl(key);
}

/**
 * Delete file from Backblaze B2
 * 
 * @param bucketFolder - Folder prefix
 * @param path - File path
 */
export async function deleteFromB2(
  bucketFolder: string,
  path: string
): Promise<void> {
  const client = getS3Client();
  const key = buildS3Key(bucketFolder, path);

  const command = new DeleteObjectCommand({
    Bucket: backblazeConfig.bucket,
    Key: key,
  });

  await client.send(command);
}

/**
 * Delete multiple files from Backblaze B2
 * 
 * @param bucketFolder - Folder prefix
 * @param paths - Array of file paths
 */
export async function deleteMultipleFromB2(
  bucketFolder: string,
  paths: string[]
): Promise<void> {
  if (paths.length === 0) {
    return;
  }

  const client = getS3Client();
  const keys = paths.map(path => ({
    Key: buildS3Key(bucketFolder, path),
  }));

  const command = new DeleteObjectsCommand({
    Bucket: backblazeConfig.bucket,
    Delete: {
      Objects: keys,
    },
  });

  await client.send(command);
}

/**
 * Check if file exists in Backblaze B2
 * 
 * @param bucketFolder - Folder prefix
 * @param path - File path
 * @returns True if file exists
 */
export async function fileExistsInB2(
  bucketFolder: string,
  path: string
): Promise<boolean> {
  try {
    const client = getS3Client();
    const key = buildS3Key(bucketFolder, path);

    const command = new HeadObjectCommand({
      Bucket: backblazeConfig.bucket,
      Key: key,
    });

    await client.send(command);
    return true;
  } catch (error: any) {
    if (error.name === 'NotFound' || error.$metadata?.httpStatusCode === 404) {
      return false;
    }
    throw error;
  }
}

/**
 * List files in Backblaze B2 folder
 * 
 * @param bucketFolder - Folder prefix
 * @param prefix - Path prefix to list
 * @param options - List options
 * @returns Array of file keys
 */
export async function listFilesInB2(
  bucketFolder: string,
  prefix: string,
  options: {
    limit?: number;
  } = {}
): Promise<Array<{ key: string; size: number; lastModified: Date }>> {
  const client = getS3Client();
  const fullPrefix = buildS3Key(bucketFolder, prefix);

  const command = new ListObjectsV2Command({
    Bucket: backblazeConfig.bucket,
    Prefix: fullPrefix,
    MaxKeys: options.limit || 1000,
  });

  const response = await client.send(command);

  return (response.Contents || []).map(obj => ({
    key: obj.Key || '',
    size: obj.Size || 0,
    lastModified: obj.LastModified || new Date(),
  }));
}

/**
 * Get public URL for a file (without checking existence)
 * 
 * @param bucketFolder - Folder prefix
 * @param path - File path
 * @returns Public URL
 */
export function getB2FileUrl(bucketFolder: string, path: string): string {
  const key = buildS3Key(bucketFolder, path);
  return getB2PublicFileUrl(key);
}

/**
 * Get file from Backblaze B2
 * 
 * @param bucketFolder - Folder prefix
 * @param path - File path
 * @returns File data and metadata
 */
export async function getFileFromB2(
  bucketFolder: string,
  path: string
): Promise<{
  body: ReadableStream<Uint8Array>;
  contentType?: string;
  contentLength?: number;
}> {
  const client = getS3Client();
  const key = buildS3Key(bucketFolder, path);

  const command = new GetObjectCommand({
    Bucket: backblazeConfig.bucket,
    Key: key,
  });

  const response = await client.send(command);

  if (!response.Body) {
    throw new Error('File not found');
  }

  return {
    body: response.Body.transformToWebStream() as ReadableStream<Uint8Array>,
    contentType: response.ContentType,
    contentLength: response.ContentLength,
  };
}
