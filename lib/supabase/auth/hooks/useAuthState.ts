/**
 * Optimized authentication state hook
 * 
 * Uses Supabase's native session management with automatic refresh.
 * Leverages onAuthStateChange for reactive updates and getUser() for initial state.
 * 
 * ⚠️ CLIENT-ONLY: This hook must only be used in client components.
 * 
 * Best practices:
 * - Uses getUser() which automatically refreshes expired sessions (native Supabase)
 * - Single subscription to onAuthStateChange for all auth events
 * - Efficient profile loading with deduplication
 * - Proper cleanup and error handling
 * - Minimal re-renders through optimized state updates
 */

'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { User, Session, AuthError, AuthChangeEvent } from '@supabase/supabase-js';
import { createClient } from '../../client';
import { getCurrentProfile } from '../../client/services/profileService';
import type { Profile } from '../types';
import { hasValidSession } from '../utils/sessionUtils';
import type { ProfileOperations } from '../core/interfaces';

// Note: This hook is client-only by design (uses React hooks and 'use client' directive)
// The 'use client' directive ensures this code only runs on the client
// Runtime guards are not needed here as React hooks cannot be used on the server anyway

export interface AuthState {
  user: User | null;
  profile: Profile | null;
  session: Session | null;
  loading: boolean;
  error: AuthError | null;
}

/**
 * Hook for managing authentication state with optimized native session management
 * 
 * Features:
 * - Native Supabase session refresh via getUser() (automatic)
 * - Reactive updates via onAuthStateChange
 * - Efficient profile loading with deduplication
 * - Proper cleanup and error handling
 * - Optimized to prevent unnecessary re-renders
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
  
  const mountedRef = useRef(true);
  const profileLoadingRef = useRef(false);
  
  // Create client inside useEffect to avoid issues with SSR and ensure proper initialization
  // Store client in a ref to avoid recreating it on every render
  const clientRef = useRef<ReturnType<typeof createClient> | null>(null);
  
  // Profile operations - can be injected for testing
  // Default implementation uses client service
  const profileOpsRef = useRef<ProfileOperations | null>(null);

  /**
   * Load user profile with deduplication
   * Uses injected profile operations if available, otherwise falls back to default
   */
  const loadProfile = useCallback(async (userId: string) => {
    // Prevent concurrent profile loads
    if (profileLoadingRef.current) {
      // If already loading, return early - the existing call will set loading to false
      return;
    }
    
    profileLoadingRef.current = true;
    
    // Add timeout to prevent infinite loading
    const timeoutId = setTimeout(() => {
      if (mountedRef.current && profileLoadingRef.current) {
        profileLoadingRef.current = false;
        setLoading(false);
        if (process.env.NODE_ENV === 'development') {
          console.warn('[useAuthState] Profile load timeout after 5 seconds');
        }
      }
    }, 5000); // 5 second timeout
    
    try {
      // Use injected profile operations if available, otherwise use default
      const profileOps = profileOpsRef.current || {
        getCurrentProfile,
      };
      
      const profileData = await profileOps.getCurrentProfile();
      clearTimeout(timeoutId);
      
      if (mountedRef.current) {
        setProfile(profileData);
      }
    } catch (err) {
      clearTimeout(timeoutId);
      
      // Profile loading errors are non-critical - don't set auth error
      if (process.env.NODE_ENV === 'development') {
        console.error('[useAuthState] Profile load error:', err);
      }
      if (mountedRef.current) {
        setProfile(null);
      }
    } finally {
      clearTimeout(timeoutId);
      profileLoadingRef.current = false;
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, []);

  /**
   * Handle auth state changes from Supabase
   * This is called automatically by onAuthStateChange for all auth events
   */
  const handleAuthChange = useCallback(
    async (event: AuthChangeEvent, session: Session | null) => {
      if (!mountedRef.current) return;

      // Update session and user state immediately
      setSession(session);
      setUser(session?.user ?? null);
      setError(null);

      // Handle different auth events
      switch (event) {
        case 'SIGNED_IN':
        case 'TOKEN_REFRESHED':
        case 'USER_UPDATED':
          // Load profile for authenticated users
          if (session?.user) {
            await loadProfile(session.user.id);
          } else {
            setLoading(false);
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
   * Uses native Supabase getUser() which automatically refreshes expired sessions
   */
  useEffect(() => {
    mountedRef.current = true;
    let isInitialized = false;
    let subscription: { unsubscribe: () => void } | null = null;

    // Initialize auth state using native Supabase session management
    // getUser() automatically refreshes expired sessions and provides the user
    // This is the key fix: getUser() will read from cookies if localStorage is empty
    // The @supabase/ssr package syncs cookies to localStorage, but on page refresh
    // localStorage might be empty before the sync happens. getUser() handles this by
    // checking cookies and refreshing the session if needed.
    const initializeAuth = async () => {
      if (isInitialized) return;
      isInitialized = true;

      // Create client if not already created
      if (!clientRef.current) {
        try {
          clientRef.current = createClient();
        } catch (err) {
          // If client creation fails (e.g., invalid config), log and set error state
          const errorMessage = err instanceof Error ? err.message : 'Unknown error';
          console.error('[useAuthState] Failed to create Supabase client:', errorMessage);
          
          if (mountedRef.current) {
            setError({
              name: 'AuthError',
              message: 'Failed to initialize Supabase client. This usually means NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY were not set as build arguments during deployment. Please check your deployment configuration.',
              status: 500,
            } as AuthError);
            setLoading(false);
          }
          return;
        }
      }
      
      // Validate that the client was created successfully
      if (!clientRef.current) {
        if (mountedRef.current) {
          setError({
            name: 'AuthError',
            message: 'Supabase client is not available. Please check your configuration.',
            status: 500,
          } as AuthError);
          setLoading(false);
        }
        return;
      }

      const supabase = clientRef.current;

      // Subscribe to auth state changes AFTER client is created
      // This fixes the race condition where subscription was set up before client existed
      // This handles all auth events (sign in, sign out, token refresh, etc.)
      if (!subscription) {
        try {
          const {
            data: { subscription: authSubscription },
          } = supabase.auth.onAuthStateChange(handleAuthChange);
          subscription = authSubscription;
        } catch (err) {
          console.error('[useAuthState] Failed to set up auth subscription:', err);
        }
      }

      try {
        // Call getUser() first - it automatically refreshes expired sessions
        // and will read from cookies if localStorage is empty (page refresh scenario)
        // This is the critical fix for session persistence on page refresh
        const userResult = await supabase.auth.getUser();
        
        if (!mountedRef.current) return;

        const { data: { user }, error: getUserError } = userResult;

        // Check for configuration errors (invalid URL or key)
        if (getUserError) {
          const errorMessage = getUserError.message || '';
          // Check if this is a configuration error (invalid URL, key, etc.)
          if (errorMessage.includes('Invalid API key') || 
              errorMessage.includes('Invalid URL') ||
              errorMessage.includes('fetch failed') ||
              errorMessage.includes('NetworkError')) {
            console.error('[useAuthState] Supabase configuration error detected:', errorMessage);
            if (mountedRef.current) {
              setError({
                name: 'AuthError',
                message: 'Supabase configuration is invalid. This usually means NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY were not set correctly as build arguments during deployment.',
                status: 500,
              } as AuthError);
              setLoading(false);
            }
            return;
          }
          
          // Only set error for non-missing-session errors
          // "Invalid Refresh Token" can occur when cookies are stale - this is recoverable
          if (!errorMessage.includes('session missing') && 
              !errorMessage.includes('Invalid Refresh Token') &&
              !errorMessage.includes('JWT')) {
            setError(getUserError);
          }
          setLoading(false);
          return;
        }

        // After getUser(), get the session (which may have been refreshed from cookies)
        const sessionResult = await supabase.auth.getSession();
        const session = sessionResult.data.session;

        // Update state atomically - user and session together
        setUser(user ?? null);
        setSession(session);

        // Load profile if user is authenticated
        if (user) {
          await loadProfile(user.id);
        } else {
          setLoading(false);
        }
      } catch (err) {
        if (mountedRef.current) {
          if (process.env.NODE_ENV === 'development') {
            console.error('[useAuthState] Initialization error:', err);
          }
          setError(err as AuthError);
          setLoading(false);
        }
      }
    };

    // Initialize auth state
    initializeAuth();

    // Cleanup
    return () => {
      mountedRef.current = false;
      if (subscription) {
        subscription.unsubscribe();
      }
    };
  }, [handleAuthChange, loadProfile]);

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
