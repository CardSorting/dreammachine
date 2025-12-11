import { NextRequest, NextResponse } from 'next/server';
import { getJobStatus } from '@/lib/queues/queueService';
import { getServerUser } from '@/lib/supabase/auth/server';

/**
 * GET /api/queue/status/[jobId]
 * 
 * Get the status of a story generation job
 * Requires authentication to ensure users can only access their own jobs
 * 
 * @param request - Next.js request object
 * @param params - Route parameters containing jobId
 * @returns Job status information
 */

// Configure max duration for this API route (in seconds)
// Set to 5 minutes for video processing job status checks
export const maxDuration = 300;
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

    const status = await getJobStatus(jobId);

    if (!status) {
      return NextResponse.json(
        { error: 'Job not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(status);
  } catch (error) {
    console.error('Error fetching job status:', error);
    return NextResponse.json(
      {
        error: 'Failed to fetch job status',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

