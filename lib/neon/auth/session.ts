/**
 * Session management for NeonDB using Better Auth
 * 
 * Re-exports from server.ts for convenience
 */

export {
  getSession,
  getCurrentUser,
  requireUser,
  getUserId,
  requireUserId,
} from './server';
