import { NextRequest, NextResponse } from 'next/server';
import { enqueueStory } from '@/lib/queues/queueService';
import { getCurrentUser } from '@/lib/neon/auth/server';
import type { StoryGenerationJobData } from '@/lib/queues/types';

/**
 * POST /api/story-generation/jobs
 * 
 * Submit a story generation job to the queue
 * Requires authentication
 * 
 * @param request - Next.js request object
 * @returns Job ID
 */
// Vercel Hobby plan: max 10s, Pro plan: max 60s
export const maxDuration = 10;

export async function POST(request: NextRequest) {
  try {
    // Require authentication
    const user = await getCurrentUser();
    
    if (!user) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { type, input, audioId } = body;

    // Validate required fields
    if (!type || !input) {
      return NextResponse.json(
        { error: 'Missing required fields: type, input' },
        { status: 400 }
      );
    }

    // Validate type
    if (type !== 'generate-story-text' && type !== 'generate-story-audio') {
      return NextResponse.json(
        { error: 'Invalid type. Must be "generate-story-text" or "generate-story-audio"' },
        { status: 400 }
      );
    }

    // Validate input based on type
    if (type === 'generate-story-text') {
      if (!input.text || typeof input.text !== 'string') {
        return NextResponse.json(
          { error: 'Missing or invalid text input' },
          { status: 400 }
        );
      }
    } else if (type === 'generate-story-audio') {
      if (!input.audioBase64 || !input.mimeType) {
        return NextResponse.json(
          { error: 'Missing required audio fields: audioBase64, mimeType' },
          { status: 400 }
        );
      }
    }

    // Create job data
    const jobData: Omit<StoryGenerationJobData, 'jobId'> = {
      userId: user.id,
      type,
      input: {
        ...input,
        // Include audioId in input if provided (for audio type)
        ...(type === 'generate-story-audio' && audioId && { audioId }),
      },
    };

    // Enqueue the job using unified service
    const jobId = await enqueueStory(jobData);

    return NextResponse.json({ jobId }, { status: 201 });
  } catch (error) {
    console.error('Error submitting story generation job:', error);
    return NextResponse.json(
      {
        error: 'Failed to submit story generation job',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

