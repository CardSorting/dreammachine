import { NextRequest, NextResponse } from 'next/server';
import { getStatus } from '@/lib/queues/queueService';
import { getCurrentUser } from '@/lib/neon/auth/server';
import { QUEUE_NAMES } from '@/lib/queues/types';
import type { ImageGenerationJobResult } from '@/lib/queues/types';

/**
 * GET /api/image-generation/jobs/[jobId]/result
 * 
 * Get the result of a completed image generation job
 * Requires authentication to ensure users can only access their own jobs
 * 
 * @param request - Next.js request object
 * @param params - Route parameters containing jobId
 * @returns Job result (image URL or base64)
 */
// Vercel Hobby plan: max 10s, Pro plan: max 60s
export const maxDuration = 10;

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  try {
    // Require authentication
    const user = await getCurrentUser();
    
    if (!user) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }

    const { jobId } = await params;

    if (!jobId) {
      return NextResponse.json(
        { error: 'Job ID is required' },
        { status: 400 }
      );
    }

    const status = await getStatus<ImageGenerationJobResult>(QUEUE_NAMES.IMAGE_GENERATION, jobId);

    if (!status) {
      return NextResponse.json(
        { error: 'Job not found' },
        { status: 404 }
      );
    }

    // Check if job is completed
    if (status.state !== 'completed') {
      return NextResponse.json(
        { 
          error: 'Job not completed',
          state: status.state,
        },
        { status: 400 }
      );
    }

    // Extract result
    const result = status.result as ImageGenerationJobResult | undefined;

    if (!result || !result.success) {
      return NextResponse.json(
        { 
          error: result?.error || 'Job completed but no result available',
        },
        { status: 500 }
      );
    }

    // Return the result
    return NextResponse.json({
      success: true,
      imageUrl: result.imageUrl,
      imageBase64: result.imageBase64,
      pageIndex: result.pageIndex,
    });
  } catch (error) {
    console.error('Error fetching image generation job result:', error);
    return NextResponse.json(
      {
        error: 'Failed to fetch job result',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
