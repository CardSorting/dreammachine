/**
 * Connection State Management
 * 
 * Provides a type-safe, immutable state container for Redis connection state.
 * Implements the State pattern for clean state transitions.
 * 
 * @module lib/redis/core/ConnectionState
 */

/**
 * Connection status enumeration
 */
export type ConnectionStatus = 
  | 'idle'           // Initial state, no connection attempted
  | 'connecting'     // Connection in progress
  | 'ready'          // Connected and ready for commands
  | 'reconnecting'   // Reconnecting after disconnect
  | 'closing'        // Graceful shutdown in progress
  | 'closed'         // Connection closed
  | 'error';         // Error state

/**
 * Connection state interface
 */
export interface IConnectionState {
  readonly status: ConnectionStatus;
  readonly connectedAt: Date | null;
  readonly lastError: Error | null;
  readonly reconnectCount: number;
  readonly lastReconnectAt: Date | null;
  readonly metadata: Readonly<Record<string, unknown>>;
}

/**
 * Connection state transitions
 */
type StateTransition = {
  from: ConnectionStatus[];
  to: ConnectionStatus;
};

/**
 * Valid state transitions
 */
const VALID_TRANSITIONS: Record<ConnectionStatus, ConnectionStatus[]> = {
  idle: ['connecting'],
  connecting: ['ready', 'error', 'closing'],
  ready: ['reconnecting', 'closing', 'error'],
  reconnecting: ['ready', 'error', 'closing'],
  closing: ['closed', 'error'],
  closed: ['connecting'], // Can restart from closed
  error: ['connecting', 'closing', 'closed'], // Can retry or cleanup from error
};

/**
 * Immutable connection state container
 */
export class ConnectionState implements IConnectionState {
  readonly status: ConnectionStatus;
  readonly connectedAt: Date | null;
  readonly lastError: Error | null;
  readonly reconnectCount: number;
  readonly lastReconnectAt: Date | null;
  readonly metadata: Readonly<Record<string, unknown>>;

  constructor(
    status: ConnectionStatus = 'idle',
    connectedAt: Date | null = null,
    lastError: Error | null = null,
    reconnectCount: number = 0,
    lastReconnectAt: Date | null = null,
    metadata: Record<string, unknown> = {}
  ) {
    this.status = status;
    this.connectedAt = connectedAt;
    this.lastError = lastError;
    this.reconnectCount = reconnectCount;
    this.lastReconnectAt = lastReconnectAt;
    this.metadata = Object.freeze({ ...metadata });
  }

  /**
   * Create a new state with updated status
   */
  withStatus(status: ConnectionStatus): ConnectionState {
    if (!this.isValidTransition(status)) {
      console.warn(`Invalid state transition: ${this.status} -> ${status}`);
    }
    return new ConnectionState(
      status,
      status === 'ready' ? new Date() : this.connectedAt,
      status === 'ready' ? null : this.lastError,
      this.reconnectCount,
      status === 'reconnecting' ? new Date() : this.lastReconnectAt,
      this.metadata
    );
  }

  /**
   * Create a new state with error
   */
  withError(error: Error): ConnectionState {
    return new ConnectionState(
      'error',
      this.connectedAt,
      error,
      this.reconnectCount,
      this.lastReconnectAt,
      this.metadata
    );
  }

  /**
   * Create a new state for reconnection
   */
  withReconnect(): ConnectionState {
    return new ConnectionState(
      'reconnecting',
      this.connectedAt,
      this.lastError,
      this.reconnectCount + 1,
      new Date(),
      this.metadata
    );
  }

  /**
   * Create a new state with metadata
   */
  withMetadata(key: string, value: unknown): ConnectionState {
    return new ConnectionState(
      this.status,
      this.connectedAt,
      this.lastError,
      this.reconnectCount,
      this.lastReconnectAt,
      { ...this.metadata, [key]: value }
    );
  }

  /**
   * Create initial state
   */
  static initial(): ConnectionState {
    return new ConnectionState();
  }

  /**
   * Check if a transition is valid
   */
  isValidTransition(to: ConnectionStatus): boolean {
    return VALID_TRANSITIONS[this.status]?.includes(to) ?? false;
  }

  /**
   * Check if connection is usable
   */
  isUsable(): boolean {
    return this.status === 'ready';
  }

  /**
   * Check if connection can be started
   */
  canStart(): boolean {
    return this.status === 'idle' || this.status === 'closed' || this.status === 'error';
  }

  /**
   * Get uptime in milliseconds (if connected)
   */
  getUptime(): number | null {
    if (!this.connectedAt || this.status !== 'ready') {
      return null;
    }
    return Date.now() - this.connectedAt.getTime();
  }

  /**
   * Convert to plain object for logging/serialization
   */
  toJSON(): Record<string, unknown> {
    return {
      status: this.status,
      connectedAt: this.connectedAt?.toISOString() ?? null,
      lastError: this.lastError?.message ?? null,
      reconnectCount: this.reconnectCount,
      lastReconnectAt: this.lastReconnectAt?.toISOString() ?? null,
      uptime: this.getUptime(),
    };
  }
}

