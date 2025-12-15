/**
 * Auth state hook using Better Auth
 */

'use client';

import { useEffect, useState } from 'react';
import { authClient } from '@/lib/neon/auth/client';
import type { User, Session } from 'better-auth/types';

export interface AuthState {
  user: User | null;
  session: Session | null;
  loading: boolean;
  error: Error | null;
}

/**
 * Hook to get current auth state
 */
export function useAuthState(): AuthState {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let mounted = true;

    async function loadSession() {
      try {
        setLoading(true);
        const result = await authClient.auth.getSession();
        
        if (!mounted) return;

        if (result.data) {
          setSession(result.data.session);
          setUser(result.data.user);
        } else {
          setSession(null);
          setUser(null);
        }
        setError(null);
      } catch (err) {
        if (!mounted) return;
        setError(err instanceof Error ? err : new Error('Failed to load session'));
        setSession(null);
        setUser(null);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    loadSession();

    // Set up interval to refresh session periodically
    const interval = setInterval(loadSession, 5 * 60 * 1000); // Every 5 minutes

    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  return { user, session, loading, error };
}
