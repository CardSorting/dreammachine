import { NextRequest, NextResponse } from 'next/server';
import { getImageGenerationJobStatus, cancelImageGenerationJob } from '@/lib/queues/queueService';
import { getServerUser } from '@/lib/supabase/auth/server';

/**
 * GET /api/image-generation/jobs/[jobId]
 * 
 * Get the status of an image generation job
 * Requires authentication to ensure users can only access their own jobs
 * 
 * @param request - Next.js request object
 * @param params - Route parameters containing jobId
 * @returns Job status information
 */

export const maxDuration = 60;

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  try {
    // Require authentication
    const { user, error: authError } = await getServerUser();
    
    if (authError || !user) {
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

    const status = await getImageGenerationJobStatus(jobId);

    if (!status) {
      return NextResponse.json(
        { error: 'Job not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(status);
  } catch (error) {
    console.error('Error fetching image generation job status:', error);
    return NextResponse.json(
      {
        error: 'Failed to fetch job status',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/image-generation/jobs/[jobId]
 * 
 * Cancel an image generation job
 * Requires authentication
 * 
 * @param request - Next.js request object
 * @param params - Route parameters containing jobId
 * @returns Success status
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  try {
    // Require authentication
    const { user, error: authError } = await getServerUser();
    
    if (authError || !user) {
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

    const result = await cancelImageGenerationJob(jobId);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || 'Failed to cancel job' },
        { status: result.error === 'Job not found' ? 404 : 400 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error canceling image generation job:', error);
    return NextResponse.json(
      {
        error: 'Failed to cancel job',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
