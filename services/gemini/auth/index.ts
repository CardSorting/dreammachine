/**
 * Auth exports
 * 
 * ⚠️ IMPORTANT: This module only exports client-safe code.
 * For server-side auth utilities, import directly from:
 * - '@/services/gemini/auth/server' - Server-only auth functions
 * - '@/services/gemini/auth/UsageTracker' - Server-only usage tracking
 */

// Client-safe auth exports
export * from './client';

// NOTE: Server-side utilities (UsageTracker, server auth) are NOT exported here
// to prevent client bundling. Import them directly from their respective modules.
