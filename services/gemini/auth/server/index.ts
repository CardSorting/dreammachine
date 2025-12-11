/**
 * Gemini Server Auth Exports
 * Server-only authentication functions for Gemini service
 * 
 * @module services/gemini/auth/server
 * @server-only This module should NEVER be imported in client-side code
 */

// Server-only code - should only be used on the server
// Using runtime checks instead of 'server-only' to allow SSR imports
if (typeof window !== 'undefined') {
  throw new Error('Gemini server auth exports can only be used on the server');
}

export {
  verifyServerAuth,
  getServerUserId,
} from './GeminiServerAuth';
