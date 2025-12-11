/**
 * Queue Command Interface
 * Command pattern for encapsulating queue operations
 * 
 * @module lib/queues/commands/QueueCommand
 */

/**
 * Command result interface
 */
export interface CommandResult<T = any> {
  success: boolean;
  data?: T;
  error?: string;
}

/**
 * Queue Command Interface
 * Encapsulates queue operations as commands with unified error handling
 */
export interface IQueueCommand<TResult = any> {
  /**
   * Execute the command
   * 
   * @returns Command result
   */
  execute(): Promise<CommandResult<TResult>>;
}

/**
 * Base Queue Command
 * Provides common functionality for all queue commands
 */
export abstract class BaseQueueCommand<TResult = any>
  implements IQueueCommand<TResult>
{
  /**
   * Execute the command
   * Wraps execution with error handling and logging
   * 
   * @returns Command result
   */
  async execute(): Promise<CommandResult<TResult>> {
    try {
      const result = await this.executeInternal();
      return {
        success: true,
        data: result,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error(`[QueueCommand] ${this.constructor.name} failed:`, errorMessage);
      
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Internal execution logic
   * To be implemented by subclasses
   * 
   * @returns Command result data
   */
  protected abstract executeInternal(): Promise<TResult>;
}
