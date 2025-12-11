/**
 * Query keys for React Query
 * Centralized query key management following React Query best practices
 */

/**
 * Query key factory for job status
 */
export const jobStatusKeys = {
  all: ['jobStatus'] as const,
  detail: (jobId: string) => [...jobStatusKeys.all, jobId] as const,
};

/**
 * Query key factory for story generation
 */
export const storyGenerationKeys = {
  all: ['storyGeneration'] as const,
  detail: (storyId: string) => [...storyGenerationKeys.all, storyId] as const,
};
