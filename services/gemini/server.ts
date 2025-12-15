/**
 * Gemini Service - Server-Only Exports
 * Exports for server-side usage only
 * 
 * ⚠️ WARNING: This module contains server-only code and should only be imported
 * in server-side code (Server Actions, API routes, Server Components).
 * 
 * Use dynamic imports in code that might run client-side to prevent bundling issues.
 * 
 * @module services/gemini/server
 */

// Core service (server-only due to UsageTracker dependency)
export { GeminiService, type GeminiServiceOptions } from './core/GeminiService';
export { GeminiServiceFactory } from './factories/GeminiServiceFactory';

// Server-only auth
export {
  verifyServerAuth,
  getServerUserId,
} from './auth/server/GeminiServerAuth';

// Server-only usage tracking
export * from './auth/UsageTracker';
