/**
 * Queue Lifecycle Manager
 * 
 * Coordinates startup/shutdown of queues, workers, and Redis connections.
 * Prevents circular restart loops and ensures graceful shutdown.
 * 
 * @module lib/queues/lifecycle
 */

import { closeAllQueues, getQueueNames } from './factory';
import { closeAllWorkers, getWorkerNames } from './workerFactory';
import { shutdownConnections } from '../redis/core/UnifiedConnectionManager';

/**
 * Lifecycle state
 */
export type LifecycleState = 
  | 'uninitialized'  // Initial state
  | 'starting'       // Startup in progress
  | 'running'        // Normal operation
  | 'stopping'       // Shutdown in progress
  | 'stopped'        // Fully stopped
  | 'error';         // Error state

/**
 * Lifecycle event
 */
export interface LifecycleEvent {
  type: 'state_change' | 'error' | 'warning';
  previousState?: LifecycleState;
  newState?: LifecycleState;
  message?: string;
  error?: Error;
  timestamp: Date;
}

/**
 * Lifecycle event handler
 */
export type LifecycleEventHandler = (event: LifecycleEvent) => void;

/**
 * Lifecycle manager for coordinating startup/shutdown
 * Implements single-responsibility and prevents circular dependencies
 */
class LifecycleManager {
  private state: LifecycleState = 'uninitialized';
  private shutdownHandlers: Array<() => Promise<void> | void> = [];
  private eventHandlers: Set<LifecycleEventHandler> = new Set();
  private signalHandlersRegistered = false;
  private shutdownPromise: Promise<void> | null = null;
  private shutdownReason: string | null = null;

  /**
   * Get current lifecycle state
   */
  getState(): LifecycleState {
    return this.state;
  }

  /**
   * Check if lifecycle is in a terminal state
   */
  isTerminal(): boolean {
    return this.state === 'stopped' || this.state === 'error';
  }

  /**
   * Check if lifecycle can accept new work
   */
  canAcceptWork(): boolean {
    return this.state === 'running';
  }

  /**
   * Register a shutdown handler
   * Handlers are called in reverse order of registration (LIFO)
   */
  registerShutdownHandler(handler: () => Promise<void> | void): () => void {
    this.shutdownHandlers.push(handler);
    
    // Return unregister function
    return () => {
      const index = this.shutdownHandlers.indexOf(handler);
      if (index > -1) {
        this.shutdownHandlers.splice(index, 1);
      }
    };
  }

  /**
   * Register an event handler
   */
  addEventListener(handler: LifecycleEventHandler): () => void {
    this.eventHandlers.add(handler);
    return () => this.eventHandlers.delete(handler);
  }

  /**
   * Emit a lifecycle event
   */
  private emitEvent(event: Omit<LifecycleEvent, 'timestamp'>): void {
    const fullEvent: LifecycleEvent = {
      ...event,
      timestamp: new Date(),
    };

    for (const handler of this.eventHandlers) {
      try {
        handler(fullEvent);
      } catch (error) {
        console.error('Error in lifecycle event handler:', error);
      }
    }
  }

  /**
   * Transition to a new state
   */
  private transitionTo(newState: LifecycleState, reason?: string): void {
    const previousState = this.state;
    
    // Prevent invalid transitions
    if (!this.isValidTransition(previousState, newState)) {
      console.warn(`Invalid lifecycle transition: ${previousState} -> ${newState}`);
      return;
    }

    this.state = newState;
    
    this.emitEvent({
      type: 'state_change',
      previousState,
      newState,
      message: reason,
    });

    console.log(`📊 Lifecycle: ${previousState} -> ${newState}${reason ? ` (${reason})` : ''}`);
  }

  /**
   * Check if a state transition is valid
   */
  private isValidTransition(from: LifecycleState, to: LifecycleState): boolean {
    const validTransitions: Record<LifecycleState, LifecycleState[]> = {
      uninitialized: ['starting', 'error'],
      starting: ['running', 'stopping', 'error'],
      running: ['stopping', 'error'],
      stopping: ['stopped', 'error'],
      stopped: ['starting'], // Can restart from stopped
      error: ['starting', 'stopping', 'stopped'], // Can recover or cleanup from error
    };

    return validTransitions[from]?.includes(to) ?? false;
  }

  /**
   * Start the lifecycle manager
   */
  start(): void {
    if (this.state !== 'uninitialized' && this.state !== 'stopped') {
      console.warn(`Cannot start lifecycle from state: ${this.state}`);
      return;
    }

    this.transitionTo('starting');

    // Register signal handlers only once
    if (!this.signalHandlersRegistered) {
      this.setupSignalHandlers();
      this.signalHandlersRegistered = true;
    }

    this.transitionTo('running');
    console.log('✅ Lifecycle manager started');
  }

  /**
   * Set up signal handlers for graceful shutdown
   * 
   * RACE CONDITION PREVENTION:
   * - Uses once() to prevent duplicate handlers
   * - Checks state before processing signals
   * - Coordinates with UnifiedConnectionManager to avoid conflicts
   */
  private setupSignalHandlers(): void {
    let shutdownInProgress = false;
    
    const handleSignal = async (signal: string) => {
      // Prevent multiple shutdown attempts (race condition protection)
      if (shutdownInProgress || this.state === 'stopping' || this.state === 'stopped') {
        console.log(`Ignoring ${signal}: shutdown already in progress`);
        return;
      }

      shutdownInProgress = true;
      console.log(`\n${signal} received, initiating graceful shutdown...`);
      this.shutdownReason = signal;
      
      try {
        await this.shutdown();
        process.exit(0);
      } catch (error) {
        console.error('Error during shutdown:', error);
        process.exit(1);
      }
    };

    // Use once() to prevent duplicate handlers (critical for preventing race conditions)
    const signals: NodeJS.Signals[] = ['SIGTERM', 'SIGINT'];
    for (const signal of signals) {
      // Remove any existing handlers first to prevent duplicates
      process.removeAllListeners(signal);
      // Register with once() to ensure single execution
      process.once(signal, () => handleSignal(signal));
    }

    // Handle uncaught exceptions and unhandled rejections
    this.setupErrorHandlers();
  }

  /**
   * Set up error handlers
   */
  private setupErrorHandlers(): void {
    process.on('uncaughtException', (error) => {
      // Filter common non-fatal connection errors
      if (this.isIgnorableConnectionError(error)) {
        if (process.env.NODE_ENV === 'development') {
          console.debug('Client connection reset (expected):', error.message);
        }
        return;
      }

      console.error('⨯ Uncaught exception:', error);
      this.emitEvent({ type: 'error', error, message: 'Uncaught exception' });
      
      // Don't exit immediately - allow graceful shutdown
    });

    process.on('unhandledRejection', (reason, promise) => {
      const error = reason instanceof Error ? reason : new Error(String(reason));
      
      // Filter connection errors
      if (this.isIgnorableConnectionError(error)) {
        if (process.env.NODE_ENV === 'development') {
          console.debug('Connection rejection (expected):', String(reason));
        }
        return;
      }

      console.error('⨯ Unhandled rejection:', reason);
      this.emitEvent({ type: 'error', error, message: 'Unhandled rejection' });
    });
  }

  /**
   * Check if an error is an ignorable connection error
   */
  private isIgnorableConnectionError(error: Error | unknown): boolean {
    if (!error) return false;

    const errorCode = (error as NodeJS.ErrnoException)?.code;
    const errorMessage = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();

    // Common connection reset errors that are expected in web applications
    const ignorableCodes = ['ECONNRESET', 'ECONNABORTED', 'EPIPE', 'ETIMEDOUT'];
    const ignorableMessages = ['aborted', 'econnreset', 'connection reset', 'client closed'];

    if (errorCode && ignorableCodes.includes(errorCode)) {
      return true;
    }

    return ignorableMessages.some(msg => errorMessage.includes(msg));
  }

  /**
   * Shutdown all components gracefully
   */
  async shutdown(): Promise<void> {
    // Return existing shutdown promise if already in progress
    if (this.shutdownPromise) {
      return this.shutdownPromise;
    }

    // Prevent shutdown from invalid states
    if (this.state === 'stopped') {
      console.warn('Already stopped');
      return;
    }

    // Create and store shutdown promise to prevent concurrent shutdowns
    this.shutdownPromise = this.performShutdown();
    return this.shutdownPromise;
  }

  /**
   * Perform the actual shutdown
   */
  private async performShutdown(): Promise<void> {
    this.transitionTo('stopping', this.shutdownReason || 'Shutdown requested');
    console.log('🛑 Starting graceful shutdown...');

    const errors: Error[] = [];
    const shutdownTimeout = 30000; // 30 second timeout

    // Create timeout promise
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('Shutdown timeout')), shutdownTimeout);
    });

    try {
      // Execute shutdown with timeout
      await Promise.race([
        this.executeShutdownSequence(errors),
        timeoutPromise,
      ]);
    } catch (error) {
      if (error instanceof Error && error.message === 'Shutdown timeout') {
        console.error('⚠️ Shutdown timed out after 30 seconds');
        errors.push(error);
      } else {
        throw error;
      }
    }

    // Transition to final state
    if (errors.length > 0) {
      console.warn(`⚠️ Shutdown completed with ${errors.length} error(s)`);
      this.transitionTo('stopped', 'Shutdown with errors');
    } else {
      console.log('✅ Graceful shutdown completed');
      this.transitionTo('stopped', 'Clean shutdown');
    }

    // Clear shutdown promise
    this.shutdownPromise = null;
    this.shutdownReason = null;
  }

  /**
   * Execute the shutdown sequence
   */
  private async executeShutdownSequence(errors: Error[]): Promise<void> {
    // Step 1: Execute registered shutdown handlers (reverse order)
    console.log('Executing shutdown handlers...');
    for (let i = this.shutdownHandlers.length - 1; i >= 0; i--) {
      try {
        await this.shutdownHandlers[i]();
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        errors.push(err);
        console.error('Error in shutdown handler:', err.message);
      }
    }

    // Step 2: Close all workers (they need to finish current jobs)
    const workerNames = getWorkerNames();
    if (workerNames.length > 0) {
      console.log(`Closing ${workerNames.length} workers...`);
      try {
        await closeAllWorkers();
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        errors.push(err);
        console.error('Error closing workers:', err.message);
      }
    }

    // Step 3: Close all queues
    const queueNames = getQueueNames();
    if (queueNames.length > 0) {
      console.log(`Closing ${queueNames.length} queues...`);
      try {
        await closeAllQueues();
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        errors.push(err);
        console.error('Error closing queues:', err.message);
      }
    }

    // Step 4: Close Redis connections (using unified manager)
    console.log('Closing Redis connections...');
    try {
      await shutdownConnections();
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      errors.push(err);
      console.error('Error closing Redis connections:', err.message);
    }
  }

  /**
   * Force shutdown (immediate, no graceful cleanup)
   */
  async forceShutdown(): Promise<void> {
    this.transitionTo('stopping', 'Force shutdown');
    console.log('🛑 Force shutdown initiated...');

    try {
      // Try to close everything quickly
      await Promise.allSettled([
        closeAllWorkers(),
        closeAllQueues(),
        shutdownConnections(),
      ]);
    } catch (error) {
      console.error('Error during force shutdown:', error);
    }

    this.transitionTo('stopped', 'Force shutdown complete');
    console.log('✅ Force shutdown completed');
  }

  /**
   * Reset lifecycle manager (for testing)
   * @internal
   */
  reset(): void {
    this.state = 'uninitialized';
    this.shutdownHandlers = [];
    this.eventHandlers.clear();
    this.shutdownPromise = null;
    this.shutdownReason = null;
  }
}

// Singleton instance
const lifecycleManager = new LifecycleManager();

// ============================================================================
// Public API
// ============================================================================

/**
 * Start the lifecycle manager
 */
export function startLifecycle(): void {
  lifecycleManager.start();
}

/**
 * Shutdown all components gracefully
 */
export async function shutdownLifecycle(): Promise<void> {
  await lifecycleManager.shutdown();
}

/**
 * Force shutdown (immediate, no graceful cleanup)
 */
export async function forceShutdownLifecycle(): Promise<void> {
  await lifecycleManager.forceShutdown();
}

/**
 * Get current lifecycle state
 */
export function getLifecycleState(): LifecycleState {
  return lifecycleManager.getState();
}

/**
 * Check if lifecycle can accept new work
 */
export function canAcceptWork(): boolean {
  return lifecycleManager.canAcceptWork();
}

/**
 * Register a shutdown handler
 * Returns an unregister function
 */
export function registerShutdownHandler(
  handler: () => Promise<void> | void
): () => void {
  return lifecycleManager.registerShutdownHandler(handler);
}

/**
 * Add a lifecycle event listener
 * Returns an unsubscribe function
 */
export function addLifecycleEventListener(
  handler: LifecycleEventHandler
): () => void {
  return lifecycleManager.addEventListener(handler);
}
