/**
 * Authentication state hook
 * 
 * Provides reactive authentication state management using Supabase auth state changes.
 * This hook handles user, session, and profile state synchronization.
 */

'use client';

import { useEffect, useState, useCallback } from 'react';
import { User, Session, AuthError } from '@supabase/supabase-js';
import { createClient } from '../../client';
import { ensureAuthState } from '../client';
import { getCurrentProfile } from '../services/profileService';
import type { Profile } from '../types';
import { hasValidSession } from '../utils/sessionUtils';

export interface AuthState {
  user: User | null;
  profile: Profile | null;
  session: Session | null;
  loading: boolean;
  error: AuthError | null;
}

/**
 * Hook for managing authentication state
 * 
 * @returns Auth state object with user, profile, session, loading, and error
 * 
 * @example
 * ```tsx
 * function MyComponent() {
 *   const { user, profile, loading, error } = useAuthState();
 *   
 *   if (loading) return <Loading />;
 *   if (error) return <Error message={error.message} />;
 *   if (!user) return <LoginPrompt />;
 *   
 *   return <div>Welcome, {profile?.full_name || user.email}</div>;
 * }
 * ```
 */
export function useAuthState(): AuthState {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<AuthError | null>(null);
  const supabase = createClient();

  /**
   * Load user profile
   */
  const loadProfile = useCallback(async (userId: string) => {
    try {
      const profileData = await getCurrentProfile();
      setProfile(profileData);
    } catch (err) {
      console.error('Error loading profile:', err);
      // Don't set auth error for profile loading errors
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Initialize auth state
   */
  useEffect(() => {
    let mounted = true;

    // Get initial user using modern getUser() API
    // This automatically refreshes the session if needed
    supabase.auth.getUser().then(({ data: { user }, error: getUserError }) => {
      if (!mounted) return;

      if (getUserError) {
        setError(getUserError);
        setLoading(false);
        return;
      }

      // Get session for full session data
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (!mounted) return;

        setSession(session);
        setUser(user ?? null);

        if (user) {
          loadProfile(user.id);
        } else {
          setLoading(false);
        }
      });
    });

    // Listen for auth changes
    const cleanup = ensureAuthState(async (event, session) => {
      if (!mounted) return;

      try {
        setSession(session);
        setUser(session?.user ?? null);
        setError(null);

        if (session?.user) {
          await loadProfile(session.user.id);
        } else {
          setProfile(null);
          setLoading(false);
        }
      } catch (err) {
        console.error('Error in auth state change:', err);
        setLoading(false);
      }
    });

    return () => {
      mounted = false;
      cleanup();
    };
  }, [supabase, loadProfile]);

  return {
    user,
    profile,
    session,
    loading,
    error,
  };
}

/**
 * Hook to check if user is authenticated
 * 
 * @returns True if user is authenticated
 * 
 * @example
 * ```tsx
 * function ProtectedComponent() {
 *   const isAuthenticated = useIsAuthenticated();
 *   
 *   if (!isAuthenticated) {
 *     return <Redirect to="/login" />;
 *   }
 *   
 *   return <div>Protected content</div>;
 * }
 * ```
 */
export function useIsAuthenticated(): boolean {
  const { user, session } = useAuthState();
  return hasValidSession(user, session);
}

/**
 * Hook to get current user (non-null when authenticated)
 * 
 * @returns User object or null
 * 
 * @example
 * ```tsx
 * function UserProfile() {
 *   const user = useUser();
 *   
 *   if (!user) return null;
 *   
 *   return <div>{user.email}</div>;
 * }
 * ```
 */
export function useUser(): User | null {
  const { user } = useAuthState();
  return user;
}

/**
 * Hook to get current profile
 * 
 * @returns Profile object or null
 * 
 * @example
 * ```tsx
 * function ProfileDisplay() {
 *   const profile = useProfile();
 *   
 *   if (!profile) return null;
 *   
 *   return <div>{profile.full_name}</div>;
 * }
 * ```
 */
export function useProfile(): Profile | null {
  const { profile } = useAuthState();
  return profile;
}

/**
 * Hook to get current session
 * 
 * @returns Session object or null
 * 
 * @example
 * ```tsx
 * function TokenDisplay() {
 *   const session = useSession();
 *   
 *   if (!session) return null;
 *   
 *   return <div>Access token: {session.access_token.substring(0, 20)}...</div>;
 * }
 * ```
 */
export function useSession(): Session | null {
  const { session } = useAuthState();
  return session;
}

