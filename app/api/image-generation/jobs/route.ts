import { NextRequest, NextResponse } from 'next/server';
import { enqueueImage } from '@/lib/queues/queueService';
import { getServerUser } from '@/lib/supabase/auth/server';
import type { ImageGenerationJobData } from '@/lib/queues/types';

/**
 * POST /api/image-generation/jobs
 * 
 * Submit an image generation job to the queue
 * Requires authentication
 * 
 * @param request - Next.js request object
 * @returns Job ID
 */
export const maxDuration = 60;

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

    const body = await request.json();
    const { storyId, pageIndex, imagePrompt, styleModifier, format, priority } = body;

    // Validate required fields
    if (!storyId || typeof pageIndex !== 'number' || !imagePrompt || !styleModifier || !format) {
      return NextResponse.json(
        { error: 'Missing required fields: storyId, pageIndex, imagePrompt, styleModifier, format' },
        { status: 400 }
      );
    }

    // Validate format
    if (format !== 'square' && format !== 'portrait') {
      return NextResponse.json(
        { error: 'Invalid format. Must be "square" or "portrait"' },
        { status: 400 }
      );
    }

    // Validate priority if provided
    if (priority && !['high', 'medium', 'low'].includes(priority)) {
      return NextResponse.json(
        { error: 'Invalid priority. Must be "high", "medium", or "low"' },
        { status: 400 }
      );
    }

    // Create job data
    const jobData: Omit<ImageGenerationJobData, 'jobId'> = {
      userId: user.id,
      storyId,
      pageIndex,
      imagePrompt,
      styleModifier,
      format,
      priority: priority || 'medium',
    };

    // Enqueue the job using unified service
    // Use enqueueImage for type-safe convenience, falls back to enqueueImageGeneration for backward compatibility
    const jobId = await enqueueImage(jobData);

    return NextResponse.json({ jobId }, { status: 201 });
  } catch (error) {
    console.error('Error submitting image generation job:', error);
    return NextResponse.json(
      {
        error: 'Failed to submit image generation job',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
