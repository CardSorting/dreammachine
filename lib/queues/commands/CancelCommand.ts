/**
 * Cancel Command
 * Encapsulates job cancellation operation
 * 
 * @module lib/queues/commands/CancelCommand
 */

import type { CancelResult } from '../repository/interfaces';
import { BaseQueueCommand } from './QueueCommand';
import { getQueueManager } from '../core/QueueManager';

/**
 * Cancel Command
 * Encapsulates job cancellation with unified error handling
 */
export class CancelCommand extends BaseQueueCommand<CancelResult> {
  constructor(
    private queueName: string,
    private jobId: string
  ) {
    super();
  }

  protected async executeInternal(): Promise<CancelResult> {
    const queueManager = getQueueManager();
    return queueManager.cancel(this.queueName, this.jobId);
  }
}
