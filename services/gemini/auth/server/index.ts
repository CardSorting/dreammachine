/**
 * Gemini Server Auth Exports
 * Server-only authentication functions for Gemini service
 * 
 * @module services/gemini/auth/server
 * @server-only This module should NEVER be imported in client-side code
 */

import 'server-only';

export {
  verifyServerAuth,
  getServerUserId,
} from './GeminiServerAuth';
