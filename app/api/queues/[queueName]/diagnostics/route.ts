/**
 * Queue Diagnostics API
 * 
 * Provides diagnostic endpoints for debugging queue issues
 * 
 * @module app/api/queues/[queueName]/diagnostics/route
 */

import { NextRequest, NextResponse } from 'next/server';
import { QueueDiagnostics } from '@/lib/queues/diagnostics/QueueDiagnostics';

/**
 * GET /api/queues/[queueName]/diagnostics
 * 
 * Get comprehensive diagnostics for a queue
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ queueName: string }> }
) {
  try {
    const { queueName } = await params;

    if (!queueName) {
      return NextResponse.json(
        { error: 'Queue name is required' },
        { status: 400 }
      );
    }

    const diagnostics = await QueueDiagnostics.diagnose(queueName);

    return NextResponse.json(diagnostics, { status: 200 });
  } catch (error) {
    console.error('Error getting queue diagnostics:', error);
    return NextResponse.json(
      {
        error: 'Failed to get queue diagnostics',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
