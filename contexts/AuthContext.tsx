'use client';

import React, { createContext, useContext, useMemo, useEffect, useState } from 'react';
import { useAuthState } from '../hooks/useAuthState';
import { useAuthActions } from '../hooks/useAuthActions';
import type { User, Session } from 'better-auth/types';
import type { Profile } from '@/lib/neon/types';

export type OAuthProvider = 'google' | 'github';

/**
 * Combined authentication context type
 * Merges state and actions for a complete auth experience
 */
interface AuthContextType {
  // State
  user: User | null;
  profile: Profile | null;
  session: Session | null;
  loading: boolean;
  error: Error | null;
  
  // Actions
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string, fullName?: string) => Promise<{ error: Error | null; data?: { user: User | null; session: Session | null } }>;
  signOut: () => Promise<{ error: Error | null }>;
  signInWithOAuth: (provider: OAuthProvider, redirectTo?: string) => Promise<{ error: Error | null }>;
  resetPassword: (email: string) => Promise<{ error: Error | null }>;
  
  // Loading state for actions
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/**
 * Optimized authentication provider component
 * 
 * Combines auth state and actions into a single context provider.
 * Uses Better Auth for session management.
 * 
 * Features:
 * - Better Auth session management
 * - Consolidated error handling
 * - Efficient state updates
 * - Optimized memoization to prevent unnecessary re-renders
 * 
 * @example
 * ```tsx
 * <AuthProvider>
 *   <App />
 * </AuthProvider>
 * ```
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Get auth state (user, session, loading, error)
  const authState = useAuthState();
  const [profile, setProfile] = useState<Profile | null>(null);
  
  // Fetch profile when user changes
  useEffect(() => {
    async function fetchProfile() {
      if (!authState.user?.id) {
        setProfile(null);
        return;
      }

      try {
        const response = await fetch(`/api/profiles/${authState.user.id}`);
        if (response.ok) {
          const data = await response.json();
          setProfile(data);
        }
      } catch (error) {
        console.error('[AuthProvider] Error fetching profile:', error);
        setProfile(null);
      }
    }

    fetchProfile();
  }, [authState.user?.id]);
  
  // Get auth actions with consolidated error handling
  const authActions = useAuthActions({
    onError: (error) => {
      if (process.env.NODE_ENV === 'development') {
        console.error('[AuthProvider] Action error:', error);
      }
    },
  });

  // Combine state and actions into context value with optimized memoization
  const contextValue = useMemo<AuthContextType>(
    () => ({
      // State
      user: authState.user,
      profile,
      session: authState.session,
      loading: authState.loading,
      error: authState.error,
      
      // Actions (already memoized in useAuthActions via useCallback)
      signIn: authActions.signIn,
      signUp: authActions.signUp,
      signOut: authActions.signOut,
      signInWithOAuth: authActions.signInWithOAuth,
      resetPassword: authActions.resetPassword,
      
      // Loading state for actions
      isLoading: authActions.isLoading,
    }),
    [
      authState.user,
      profile,
      authState.session,
      authState.loading,
      authState.error,
      authActions.signIn,
      authActions.signUp,
      authActions.signOut,
      authActions.signInWithOAuth,
      authActions.resetPassword,
      authActions.isLoading,
    ]
  );

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}

/**
 * Hook to access authentication context
 * 
 * Provides type-safe access to auth state and actions.
 * 
 * @returns Auth context with state and actions
 * @throws Error if used outside AuthProvider
 * 
 * @example
 * ```tsx
 * function MyComponent() {
 *   const { user, signIn, loading } = useAuth();
 *   
 *   if (loading) return <Loading />;
 *   if (!user) return <LoginForm onSignIn={signIn} />;
 *   
 *   return <div>Welcome, {user.email}</div>;
 * }
 * ```
 */
export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

