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

import { useEffect, useState, useCallback, useRef, useMemo, startTransition } from 'react';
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
// Create client once at module level (singleton pattern)
// This avoids recreating it on every hook instance
let sharedClient: ReturnType<typeof createClient> | null = null;

function getOrCreateClient(): ReturnType<typeof createClient> {
  if (!sharedClient) {
    try {
      sharedClient = createClient();
    } catch (err) {
      // Client creation will throw if config is invalid
      // This is handled in the hook initialization
      throw err;
    }
  }
  return sharedClient;
}

export function useAuthState(): AuthState {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<AuthError | null>(null);
  
  const mountedRef = useRef(true);
  const profileLoadingRef = useRef(false);
  const initializationRef = useRef(false);
  
  // Profile operations - can be injected for testing
  // Default implementation uses client service
  const profileOpsRef = useRef<ProfileOperations | null>(null);

  /**
   * Load user profile with deduplication and optimized timeout
   * Uses injected profile operations if available, otherwise falls back to default
   */
  const loadProfile = useCallback(async (userId: string) => {
    // Prevent concurrent profile loads
    if (profileLoadingRef.current) {
      return;
    }
    
    profileLoadingRef.current = true;
    
    // Reduced timeout for faster failure recovery (2 seconds instead of 5)
    const timeoutId = setTimeout(() => {
      if (mountedRef.current && profileLoadingRef.current) {
        profileLoadingRef.current = false;
        if (process.env.NODE_ENV === 'development') {
          console.warn('[useAuthState] Profile load timeout after 2 seconds');
        }
      }
    }, 2000);
    
    try {
      // Use injected profile operations if available, otherwise use default
      const profileOps = profileOpsRef.current || {
        getCurrentProfile,
      };
      
      const profileData = await profileOps.getCurrentProfile();
      clearTimeout(timeoutId);
      
      if (mountedRef.current) {
        // Use startTransition for non-urgent profile update
        startTransition(() => {
          setProfile(profileData);
        });
      }
    } catch (err) {
      clearTimeout(timeoutId);
      
      // Profile loading errors are non-critical - don't set auth error
      if (process.env.NODE_ENV === 'development') {
        console.error('[useAuthState] Profile load error:', err);
      }
      if (mountedRef.current) {
        startTransition(() => {
          setProfile(null);
        });
      }
    } finally {
      clearTimeout(timeoutId);
      profileLoadingRef.current = false;
    }
  }, []);

  /**
   * Handle auth state changes from Supabase
   * This is called automatically by onAuthStateChange for all auth events
   * Optimized to batch state updates and use transitions for non-urgent updates
   */
  const handleAuthChange = useCallback(
    (event: AuthChangeEvent, session: Session | null) => {
      if (!mountedRef.current) return;

      const user = session?.user ?? null;

      // Batch state updates for better performance
      startTransition(() => {
        setSession(session);
        setUser(user);
        setError(null);
      });

      // Handle different auth events
      switch (event) {
        case 'SIGNED_IN':
        case 'TOKEN_REFRESHED':
        case 'USER_UPDATED':
          // Set loading to false immediately for faster UI updates
          setLoading(false);
          // Load profile in background if user is authenticated (don't block)
          if (user) {
            loadProfile(user.id).catch((err) => {
              // Profile loading errors are non-critical
              if (process.env.NODE_ENV === 'development') {
                console.error('[useAuthState] Background profile load error in handleAuthChange:', err);
              }
            });
          }
          break;
        
        case 'SIGNED_OUT':
          startTransition(() => {
            setProfile(null);
          });
          setLoading(false);
          break;
        
        case 'PASSWORD_RECOVERY':
          // User is recovering password, don't load profile yet
          setLoading(false);
          break;
        
        default:
          // For other events, ensure loading state is cleared
          if (!user) {
            setLoading(false);
          }
      }
    },
    [loadProfile]
  );

  /**
   * Initialize auth state
   * Uses native Supabase getUser() which automatically refreshes expired sessions
   * Optimized to create client once and batch state updates
   */
  useEffect(() => {
    mountedRef.current = true;
    let subscription: { unsubscribe: () => void } | null = null;

    // Initialize auth state using native Supabase session management
    // getUser() automatically refreshes expired sessions and provides the user
    // This is the key fix: getUser() will read from cookies if localStorage is empty
    // The @supabase/ssr package syncs cookies to localStorage, but on page refresh
    // localStorage might be empty before the sync happens. getUser() handles this by
    // checking cookies and refreshing the session if needed.
    const initializeAuth = async () => {
      // Prevent multiple initializations
      if (initializationRef.current) return;
      initializationRef.current = true;

      // Get or create shared client (singleton)
      let supabase: ReturnType<typeof createClient>;
      try {
        supabase = getOrCreateClient();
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

      // Subscribe to auth state changes AFTER client is created
      // This handles all auth events (sign in, sign out, token refresh, etc.)
      try {
        const {
          data: { subscription: authSubscription },
        } = supabase.auth.onAuthStateChange(handleAuthChange);
        subscription = authSubscription;
      } catch (err) {
        console.error('[useAuthState] Failed to set up auth subscription:', err);
      }

      try {
        // Call getUser() and getSession() in parallel for faster initialization
        // getUser() automatically refreshes expired sessions and reads from cookies
        // This is the critical fix for session persistence on page refresh
        const [userResult, sessionResult] = await Promise.all([
          supabase.auth.getUser(),
          supabase.auth.getSession(),
        ]);
        
        if (!mountedRef.current) return;

        const { data: { user }, error: getUserError } = userResult;
        const session = sessionResult.data.session;

        // Check for configuration errors (invalid URL or key)
        if (getUserError) {
          const errorMessage = getUserError.message || '';
          const isConfigError = 
            errorMessage.includes('Invalid API key') || 
            errorMessage.includes('Invalid URL') ||
            errorMessage.includes('fetch failed') ||
            errorMessage.includes('NetworkError');
          
          if (isConfigError) {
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
          const isRecoverableError = 
            errorMessage.includes('session missing') || 
            errorMessage.includes('Invalid Refresh Token') ||
            errorMessage.includes('JWT');
          
          if (!isRecoverableError) {
            setError(getUserError);
          }
          setLoading(false);
          return;
        }

        // Batch state updates for better performance
        startTransition(() => {
          setUser(user ?? null);
          setSession(session);
        });

        // Set loading to false immediately so redirect can happen
        // Profile loading is non-critical and can happen in background
        setLoading(false);

        // Load profile in background if user is authenticated (don't block redirect)
        if (user) {
          // Fire and forget - profile will update when loaded
          loadProfile(user.id).catch((err) => {
            // Profile loading errors are non-critical
            if (process.env.NODE_ENV === 'development') {
              console.error('[useAuthState] Background profile load error:', err);
            }
          });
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
      initializationRef.current = false;
      if (subscription) {
        subscription.unsubscribe();
      }
    };
  }, [handleAuthChange, loadProfile]);

  // Memoize return value to prevent unnecessary re-renders
  return useMemo(
    () => ({
      user,
      profile,
      session,
      loading,
      error,
    }),
    [user, profile, session, loading, error]
  );
}

/**
 * Hook to check if user is authenticated
 * Optimized to avoid unnecessary re-renders by memoizing the result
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
  return useMemo(() => hasValidSession(user, session), [user, session]);
}

/**
 * Hook to get current user (non-null when authenticated)
 * Optimized to avoid unnecessary re-renders by memoizing the result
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
  return useMemo(() => user, [user]);
}

/**
 * Hook to get current profile
 * Optimized to avoid unnecessary re-renders by memoizing the result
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
  return useMemo(() => profile, [profile]);
}

/**
 * Hook to get current session
 * Optimized to avoid unnecessary re-renders by memoizing the result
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
  return useMemo(() => session, [session]);
}
