import type Redis from 'ioredis';
import type { RedisConnectionState } from './types';
import { createErrorContext, getTroubleshootingTip } from './errors';
import { redisConfig } from './config';

/**
 * Event handler configuration
 */
export interface EventHandlerConfig {
  onStateChange?: (state: RedisConnectionState) => void;
  onError?: (error: Error, context: Record<string, unknown>) => void;
  onReconnect?: (attempt: number, delay: number) => void;
  onReady?: () => void;
  onClose?: () => void;
}

/**
 * Set up Redis connection event handlers
 * 
 * @param connection - Redis connection instance
 * @param state - Connection state object to update
 * @param config - Optional event handler callbacks
 */
export function setupConnectionEventHandlers(
  connection: Redis,
  state: RedisConnectionState,
  config?: EventHandlerConfig
): void {
  connection.on('connect', () => {
    state.status = 'connecting';
    console.log('✅ Redis connection: connecting...');
    config?.onStateChange?.({ ...state });
  });

  connection.on('ready', () => {
    state.status = 'ready';
    state.connectedAt = new Date();
    state.lastError = undefined;
    console.log('✅ Redis connection: ready');
    config?.onStateChange?.({ ...state });
    config?.onReady?.();
  });

  connection.on('error', (err: Error) => {
    state.status = 'error';
    state.lastError = err;

    const errorContext = createErrorContext(err, {
      status: connection.status,
    });

    console.error('❌ Redis connection error:', errorContext);

    const tip = getTroubleshootingTip(err, {
      host: redisConfig.host,
      port: redisConfig.port,
    });

    if (tip) {
      console.error(`💡 Tip: ${tip}`);
    }

    config?.onError?.(err, errorContext);
    config?.onStateChange?.({ ...state });
  });

  connection.on('close', () => {
    state.status = 'disconnected';
    console.log('⚠️ Redis connection: closed');
    config?.onStateChange?.({ ...state });
    config?.onClose?.();
  });

  connection.on('reconnecting', (delay: number) => {
    state.status = 'connecting';
    state.reconnectCount++;
    console.log(
      `🔄 Redis connection: reconnecting (attempt ${state.reconnectCount}, delay: ${delay}ms)...`
    );
    config?.onReconnect?.(state.reconnectCount, delay);
    config?.onStateChange?.({ ...state });
  });

  connection.on('end', () => {
    state.status = 'disconnected';
    console.log('⚠️ Redis connection: ended');
    config?.onStateChange?.({ ...state });
    config?.onClose?.();
  });
}
