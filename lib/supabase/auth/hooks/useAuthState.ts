/**
 * Optimized authentication state hook
 * 
 * Uses Supabase's native auth state management with automatic session refresh.
 * Leverages onAuthStateChange for reactive updates and getUser() for initial state.
 * 
 * Best practices:
 * - Uses getUser() which automatically refreshes expired sessions
 * - Single subscription to onAuthStateChange for all auth events
 * - Efficient profile loading with proper error handling
 * - Automatic cleanup on unmount
 */

'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { User, Session, AuthError, AuthChangeEvent } from '@supabase/supabase-js';
import { createClient } from '../../client';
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
 * Hook for managing authentication state with optimized session management
 * 
 * Features:
 * - Automatic session refresh via getUser()
 * - Reactive updates via onAuthStateChange
 * - Efficient profile loading
 * - Proper cleanup and error handling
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
  const mountedRef = useRef(true);
  const profileLoadingRef = useRef(false);

  /**
   * Load user profile with deduplication
   */
  const loadProfile = useCallback(async (userId: string) => {
    // Prevent concurrent profile loads
    if (profileLoadingRef.current) return;
    
    profileLoadingRef.current = true;
    try {
      const profileData = await getCurrentProfile();
      if (mountedRef.current) {
        setProfile(profileData);
      }
    } catch (err) {
      console.error('Error loading profile:', err);
      // Don't set auth error for profile loading errors - profile is optional
      if (mountedRef.current) {
        setProfile(null);
      }
    } finally {
      profileLoadingRef.current = false;
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, []);

  /**
   * Handle auth state changes
   */
  const handleAuthChange = useCallback(
    async (event: AuthChangeEvent, session: Session | null) => {
      if (!mountedRef.current) return;

      setSession(session);
      setUser(session?.user ?? null);
      setError(null);

      // Handle different auth events
      switch (event) {
        case 'SIGNED_IN':
        case 'TOKEN_REFRESHED':
        case 'USER_UPDATED':
          if (session?.user) {
            await loadProfile(session.user.id);
          }
          break;
        
        case 'SIGNED_OUT':
          setProfile(null);
          setLoading(false);
          break;
        
        case 'PASSWORD_RECOVERY':
          // User is recovering password, don't load profile yet
          setLoading(false);
          break;
        
        default:
          // For other events, ensure loading state is cleared
          if (!session?.user) {
            setLoading(false);
          }
      }
    },
    [loadProfile]
  );

  /**
   * Initialize auth state
   */
  useEffect(() => {
    mountedRef.current = true;
    let authSubscription: { data: { subscription: { unsubscribe: () => void } } } | null = null;

    // Get initial user state using getUser() which auto-refreshes sessions
    const initializeAuth = async () => {
      try {
        const { data: { user }, error: getUserError } = await supabase.auth.getUser();
        
        if (!mountedRef.current) return;

        if (getUserError) {
          setError(getUserError);
          setLoading(false);
          return;
        }

        // Get session for complete session data
        const { data: { session } } = await supabase.auth.getSession();
        
        if (!mountedRef.current) return;

        setSession(session);
        setUser(user ?? null);

        if (user) {
          await loadProfile(user.id);
        } else {
          setLoading(false);
        }
      } catch (err) {
        if (mountedRef.current) {
          console.error('Error initializing auth:', err);
          setError(err as AuthError);
          setLoading(false);
        }
      }
    };

    // Subscribe to auth state changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(handleAuthChange);
    
    authSubscription = { data: { subscription } };

    // Initialize auth state
    initializeAuth();

    // Cleanup
    return () => {
      mountedRef.current = false;
      subscription.unsubscribe();
    };
  }, [supabase, handleAuthChange, loadProfile]);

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
