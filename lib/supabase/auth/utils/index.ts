/**
 * Authentication utilities
 * 
 * Centralized exports for all authentication utilities
 * 
 * NOTE: verifySession is server-only and is NOT exported here.
 * Import it directly from './verifySession' in server-side code.
 */

export * from './routeProtection';
export * from './validation';
export * from './sessionUtils';
export * from './signOutUtils';
// verifySession is server-only - import directly from './verifySession' in server code

