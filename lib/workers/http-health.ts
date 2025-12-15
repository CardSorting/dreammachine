/**
 * HTTP Health Server for Workers
 * 
 * Provides a simple HTTP endpoint for health checks.
 * Used by Fly.io to monitor worker process health.
 * 
 * @module lib/workers/http-health
 */

import http from 'http';
import { HealthService } from './services/HealthService';
import { WorkerRegistry } from './services/WorkerRegistry';
import { ConnectionService } from './services/ConnectionService';
import { createLogger } from './logger';

const logger = createLogger('http-health');

// Global health service instance (initialized by bootstrap)
let globalHealthService: HealthService | null = null;

/**
 * Set the global health service instance
 * Called by bootstrap after initialization
 */
export function setHealthService(healthService: HealthService): void {
  globalHealthService = healthService;
}

/**
 * Get the global health service instance
 */
function getHealthService(): HealthService {
  if (!globalHealthService) {
    throw new Error('Health service not initialized. Call bootstrapWorkers first.');
  }
  return globalHealthService;
}

/**
 * Health server configuration
 */
export interface HealthServerConfig {
  /** Port to listen on (default: 8080) */
  port?: number;
  /** Host to bind to (default: 0.0.0.0) */
  host?: string;
}

/**
 * Create and start a health HTTP server
 */
export function createHealthServer(config: HealthServerConfig = {}): http.Server {
  const port = config.port ?? parseInt(process.env.HEALTH_PORT ?? '8080', 10);
  const host = config.host ?? '0.0.0.0';

  const server = http.createServer(async (req, res) => {
    // Add timeout to prevent hanging requests
    req.setTimeout(5000, () => {
      if (!res.headersSent) {
        res.writeHead(504, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'timeout', error: 'Request timeout' }));
      }
    });

    // Handle request errors to prevent crashes
    req.on('error', (error) => {
      logger.error('Request error', { error: error.message });
      if (!res.headersSent) {
        try {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ status: 'error', error: 'Bad request' }));
        } catch (e) {
          // Response already sent or closed
        }
      }
    });

    // Only handle GET /health
    if (req.method === 'GET' && (req.url === '/health' || req.url === '/')) {
      try {
        const health = await getHealthService().getHealthStatus();
        
        const response = JSON.stringify({
          status: health.healthy ? 'healthy' : 'unhealthy',
          ...health,
        }, null, 2);

        res.writeHead(health.healthy ? 200 : 503, {
          'Content-Type': 'application/json',
        });
        res.end(response);
      } catch (error) {
        logger.error('Health check error', { error: error instanceof Error ? error.message : 'Unknown error' });
        if (!res.headersSent) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            status: 'error',
            error: error instanceof Error ? error.message : 'Unknown error',
          }));
        }
      }
    } else if (req.method === 'GET' && req.url === '/metrics') {
      // Prometheus-compatible metrics endpoint
      try {
        const health = await getHealthService().getHealthStatus();
        const metrics = health.metrics;
        
        const lines = [
          '# HELP worker_jobs_processed_total Total number of jobs processed',
          '# TYPE worker_jobs_processed_total counter',
          `worker_jobs_processed_total ${metrics.jobsProcessed}`,
          '',
          '# HELP worker_jobs_failed_total Total number of failed jobs',
          '# TYPE worker_jobs_failed_total counter',
          `worker_jobs_failed_total ${metrics.jobsFailed}`,
          '',
          '# HELP worker_jobs_active Current number of active jobs',
          '# TYPE worker_jobs_active gauge',
          `worker_jobs_active ${metrics.jobsActive}`,
          '',
          '# HELP worker_avg_processing_time_ms Average job processing time in milliseconds',
          '# TYPE worker_avg_processing_time_ms gauge',
          `worker_avg_processing_time_ms ${metrics.averageProcessingTimeMs}`,
          '',
          '# HELP worker_uptime_seconds Worker process uptime in seconds',
          '# TYPE worker_uptime_seconds gauge',
          `worker_uptime_seconds ${health.uptime}`,
          '',
          '# HELP worker_healthy Whether the worker is healthy (1=healthy, 0=unhealthy)',
          '# TYPE worker_healthy gauge',
          `worker_healthy ${health.healthy ? 1 : 0}`,
          '',
          '# HELP redis_connected Whether Redis is connected (1=connected, 0=disconnected)',
          '# TYPE redis_connected gauge',
          `redis_connected ${health.redis.connected ? 1 : 0}`,
          '',
        ];

        res.writeHead(200, { 'Content-Type': 'text/plain' });
        res.end(lines.join('\n'));
      } catch (error) {
        logger.error('Metrics endpoint error', { error: error instanceof Error ? error.message : 'Unknown error' });
        if (!res.headersSent) {
          res.writeHead(500, { 'Content-Type': 'text/plain' });
          res.end(`# Error: ${error instanceof Error ? error.message : 'Unknown error'}\n`);
        }
      }
    } else {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Not found' }));
    }
  });

  server.listen(port, host, () => {
    logger.info('Health server started', { port, host });
  });

  server.on('error', (error) => {
    logger.error('Health server error', { error: error.message });
    // Don't crash - the server will attempt to recover
  });

  // Handle client errors (e.g., connection reset) gracefully
  server.on('clientError', (error, socket) => {
    logger.warn('Client error', { error: error.message });
    if (socket.writable) {
      socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
    }
  });

  return server;
}

/**
 * Stop the health server gracefully
 */
export function stopHealthServer(server: http.Server): Promise<void> {
  return new Promise((resolve) => {
    server.close(() => {
      logger.info('Health server stopped');
      resolve();
    });
  });
}

