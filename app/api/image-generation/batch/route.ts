import { NextRequest, NextResponse } from 'next/server';
import { enqueueImage } from '@/lib/queues/queueService';
import { getServerUser } from '@/lib/supabase/auth/server';
import type { ImageGenerationJobData } from '@/lib/queues/types';

/**
 * POST /api/image-generation/batch
 * 
 * Submit multiple image generation jobs to the queue
 * Requires authentication
 * 
 * @param request - Next.js request object
 * @returns Array of job IDs
 */
export const maxDuration = 60;

interface BatchJobRequest {
  storyId: string;
  jobs: Array<{
    pageIndex: number;
    imagePrompt: string;
    styleModifier: string;
    format: 'square' | 'portrait';
    priority?: 'high' | 'medium' | 'low';
  }>;
}

export async function POST(request: NextRequest) {
  try {
    // Require authentication
    const { user, error: authError } = await getServerUser();
    
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }

    const body: BatchJobRequest = await request.json();
    const { storyId, jobs } = body;

    // Validate required fields
    if (!storyId || !Array.isArray(jobs) || jobs.length === 0) {
      return NextResponse.json(
        { error: 'Missing required fields: storyId and jobs array' },
        { status: 400 }
      );
    }

    // Validate each job
    for (const job of jobs) {
      if (
        typeof job.pageIndex !== 'number' ||
        !job.imagePrompt ||
        !job.styleModifier ||
        !job.format
      ) {
        return NextResponse.json(
          { error: 'Each job must have: pageIndex, imagePrompt, styleModifier, format' },
          { status: 400 }
        );
      }

      if (job.format !== 'square' && job.format !== 'portrait') {
        return NextResponse.json(
          { error: 'Invalid format. Must be "square" or "portrait"' },
          { status: 400 }
        );
      }

      if (job.priority && !['high', 'medium', 'low'].includes(job.priority)) {
        return NextResponse.json(
          { error: 'Invalid priority. Must be "high", "medium", or "low"' },
          { status: 400 }
        );
      }
    }

    // Limit batch size to prevent abuse
    const MAX_BATCH_SIZE = 100;
    if (jobs.length > MAX_BATCH_SIZE) {
      return NextResponse.json(
        { error: `Batch size exceeds maximum of ${MAX_BATCH_SIZE} jobs` },
        { status: 400 }
      );
    }

    // Enqueue all jobs
    const jobIds: string[] = [];
    const errors: Array<{ pageIndex: number; error: string }> = [];

    for (const job of jobs) {
      try {
        const jobData: Omit<ImageGenerationJobData, 'jobId'> = {
          userId: user.id,
          storyId,
          pageIndex: job.pageIndex,
          imagePrompt: job.imagePrompt,
          styleModifier: job.styleModifier,
          format: job.format,
          priority: job.priority || 'medium',
        };

        // Use unified enqueueImage service
        const jobId = await enqueueImage(jobData);
        jobIds.push(jobId);
      } catch (error) {
        errors.push({
          pageIndex: job.pageIndex,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }

    // Return results
    if (errors.length > 0) {
      return NextResponse.json(
        {
          success: true,
          jobIds,
          errors,
          message: `${jobIds.length} jobs submitted, ${errors.length} failed`,
        },
        { status: 207 } // Multi-Status
      );
    }

    return NextResponse.json(
      {
        success: true,
        jobIds,
        count: jobIds.length,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error submitting batch image generation jobs:', error);
    return NextResponse.json(
      {
        error: 'Failed to submit batch image generation jobs',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
