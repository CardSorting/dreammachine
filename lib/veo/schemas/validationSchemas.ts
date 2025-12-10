/**
 * Zod validation schemas for Veo operations
 * Provides runtime type validation with descriptive error messages
 */

import { z } from 'zod';
import type { VeoVideoConfig, VeoVideoExtensionConfig, VeoReferenceImage } from '@/services/veo/types';

// Base schemas
export const promptSchema = z.string()
  .min(1, 'Prompt cannot be empty')
  .max(500, 'Prompt must be 500 characters or less')
  .trim();

export const imageDataSchema = z.string()
  .min(1, 'Image data is required')
  .regex(
    /^data:image\/(jpeg|jpg|png|webp);base64,/i,
    'Image must be base64 encoded JPEG, PNG, or WebP'
  );

export const videoUriSchema = z.string()
  .url('Video URI must be a valid URL')
  .refine((uri) => uri.startsWith('gs://') || uri.startsWith('https://'), {
    message: 'Video URI must be a Google Storage URI (gs://) or HTTPS URL',
  });

export const audioIdSchema = z.string()
  .uuid('Audio ID must be a valid UUID');

export const storyIdSchema = z.string()
  .uuid('Story ID must be a valid UUID');

export const pageNumberSchema = z.number()
  .int('Page number must be an integer')
  .min(0, 'Page number must be non-negative')
  .optional();

export const operationNameSchema = z.string()
  .min(1, 'Operation name is required')
  .trim();

// Complex schemas
export const veoVideoConfigSchema: z.ZodType<VeoVideoConfig> = z.object({
  aspectRatio: z.enum(['9:16', '16:9']).optional(),
  resolution: z.enum(['720p', '1080p']).optional(),
  durationSeconds: z.enum(['4', '6', '8']).optional(),
  negativePrompt: z.string().max(200, 'Negative prompt must be 200 characters or less').optional(),
  personGeneration: z.enum(['allow_all', 'allow_adult', 'dont_allow']).optional(),
  numberOfVideos: z.number().int('Number of videos must be an integer').min(1, 'Must generate at least 1 video').max(10, 'Cannot generate more than 10 videos').optional(),
});

export const veoVideoExtensionConfigSchema: z.ZodType<VeoVideoExtensionConfig> = z.object({
  extensionSeconds: z.number()
    .int('Extension seconds must be an integer')
    .min(7, 'Minimum extension is 7 seconds')
    .max(140, 'Maximum extension is 140 seconds (20 extensions)'),
  prompt: z.string().max(500, 'Prompt must be 500 characters or less').optional(),
  maxExtensions: z.number().int('Max extensions must be an integer').min(1, 'Minimum 1 extension').max(20, 'Maximum 20 extensions').optional(),
});

export const veoReferenceImageSchema: z.ZodType<VeoReferenceImage> = z.object({
  imageData: imageDataSchema,
  referenceType: z.enum(['character', 'asset', 'style']),
});

export const veoReferenceImagesSchema = z.array(veoReferenceImageSchema)
  .min(1, 'At least one reference image is required')
  .max(3, 'Maximum 3 reference images allowed');

// Action input schemas
export const generateVeoVideoActionSchema = z.object({
  prompt: promptSchema,
  config: veoVideoConfigSchema.optional(),
  storyId: storyIdSchema.optional(),
  pageNumber: pageNumberSchema,
  returnOperationOnly: z.boolean().optional(),
});

export const extendVeoVideoActionSchema = z.object({
  videoUrl: videoUriSchema,
  prompt: promptSchema,
  extensionConfig: veoVideoExtensionConfigSchema,
  baseConfig: veoVideoConfigSchema.optional(),
  storyId: storyIdSchema.optional(),
  pageNumber: pageNumberSchema,
});

export const generateVeoVideoWithReferencesActionSchema = z.object({
  prompt: promptSchema,
  referenceImages: veoReferenceImagesSchema,
  config: veoVideoConfigSchema.optional(),
  storyId: storyIdSchema.optional(),
  pageNumber: pageNumberSchema,
});

export const extendVeoVideoWithAudioActionSchema = z.object({
  videoUri: videoUriSchema,
  audioId: audioIdSchema,
  extensionConfig: veoVideoExtensionConfigSchema,
  storyId: storyIdSchema,
  pageNumber: pageNumberSchema.optional(),
});

export const getVideoAndAudioBlobsActionSchema = z.object({
  videoUri: videoUriSchema,
  audioId: audioIdSchema,
  storyId: storyIdSchema,
});
