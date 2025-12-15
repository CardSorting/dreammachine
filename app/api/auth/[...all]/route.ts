/**
 * Better Auth API route handler
 * 
 * This route handles all Better Auth API requests.
 * It proxies requests to the Better Auth server instance.
 */

import { auth } from '@/lib/neon/auth/server';
import { toNextJsHandler } from 'better-auth/next-js';

export const { GET, POST } = toNextJsHandler(auth);
