/**
 * List All Queues Diagnostics API
 * 
 * @module app/api/queues/diagnostics/list/route
 */

import { NextRequest, NextResponse } from 'next/server';
import { QueueDiagnostics } from '@/lib/queues/diagnostics/QueueDiagnostics';

/**
 * GET /api/queues/diagnostics/list
 * 
 * Get diagnostics for all queues
 */
export async function GET(request: NextRequest) {
  try {
    const diagnostics = await QueueDiagnostics.diagnoseAll();

    return NextResponse.json(
      {
        queues: diagnostics,
        count: diagnostics.length,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error listing queue diagnostics:', error);
    return NextResponse.json(
      {
        error: 'Failed to list queue diagnostics',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
