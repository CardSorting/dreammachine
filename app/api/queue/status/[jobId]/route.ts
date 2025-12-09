import { NextRequest, NextResponse } from 'next/server';
import { getJobStatus } from '@/lib/queues/queueService';

/**
 * GET /api/queue/status/[jobId]
 * 
 * Get the status of a story generation job
 * 
 * @param request - Next.js request object
 * @param params - Route parameters containing jobId
 * @returns Job status information
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  try {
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

