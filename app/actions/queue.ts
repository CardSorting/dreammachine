'use server';

/**
 * Story generation queue actions removed
 * Videos are now generated directly without queue processing
 * 
 * These actions are no longer used:
 * - enqueueStoryGenerationTextAction
 * - enqueueStoryGenerationAudioAction
 * 
 * Video generation happens directly in the create page using VideoGenerationOrchestrator
 */

