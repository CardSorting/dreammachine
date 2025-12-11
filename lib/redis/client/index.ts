/**
 * Client-safe Redis exports
 * 
 * This module exports only interfaces and types that can be safely imported
 * in client-side code (React components, hooks, etc.) without bundling
 * server-only dependencies.
 * 
 * IMPORTANT: These are type-only exports. Actual implementations are server-only.
 * To use cache functionality from client code, you should:
 * 1. Use the ICacheService interface for type safety
 * 2. Access cache through API routes or server actions
 * 3. Use dynamic imports for server-side code that needs cache access
 * 
 * @module lib/redis/client
 */

// Cache service interface (client-safe)
export type {
  ICacheService,
  CacheLookupRequest,
} from '../interfaces/ICacheService';
