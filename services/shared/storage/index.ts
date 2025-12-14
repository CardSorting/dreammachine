/**
 * Shared storage utilities
 * @module services/shared/storage
 * 
 * NOTE: Server-only functions (uploadImageToPermanentStorage, batchUploadImages) 
 * are not exported here to prevent client bundling. Import them directly from 
 * './ImageUploadService' when needed on the server.
 */

// Client-safe utilities (no server-only dependencies)
export {
  isReplicateUrl,
  needsPermanentStorage,
} from './clientUtils';

// Types (safe to export)
export type {
  ImageUploadOptions,
  ImageUploadResult,
} from './ImageUploadService';
