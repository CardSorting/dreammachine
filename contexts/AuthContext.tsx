'use client';

import React, { createContext, useContext, useMemo } from 'react';
import { AuthError } from '@supabase/supabase-js';
import { useAuthState } from '../lib/supabase/auth/hooks/useAuthState';
import { useAuthActions } from '../lib/supabase/auth/hooks/useAuthActions';
import type { Profile } from '../lib/supabase/auth/types';
import type { User, Session } from '@supabase/supabase-js';
import type { OAuthProvider } from '../lib/supabase/auth/types';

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
  error: AuthError | null;
  
  // Actions
  signIn: (email: string, password: string) => Promise<{ error: AuthError | null }>;
  signUp: (email: string, password: string, fullName?: string) => Promise<{ error: AuthError | null; data?: { user: User | null; session: Session | null } }>;
  signOut: () => Promise<{ error: AuthError | null }>;
  signInWithOAuth: (provider: OAuthProvider, redirectTo?: string) => Promise<{ error: AuthError | null }>;
  resetPassword: (email: string) => Promise<{ error: AuthError | null }>;
  
  // Loading state for actions
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/**
 * Optimized authentication provider component
 * 
 * Combines auth state and actions into a single context provider.
 * Uses optimized hooks with native Supabase session management.
 * 
 * Features:
 * - Native Supabase session refresh (automatic via getUser())
 * - Consolidated error handling
 * - Efficient state updates via onAuthStateChange
 * - Optimized memoization to prevent unnecessary re-renders
 * - World-class structure following industry best practices
 * 
 * @example
 * ```tsx
 * <AuthProvider>
 *   <App />
 * </AuthProvider>
 * ```
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Get auth state (user, profile, session, loading, error)
  // Uses optimized useAuthState with native Supabase session management
  const authState = useAuthState();
  
  // Get auth actions with consolidated error handling
  // Actions are already memoized in useAuthActions hook
  const authActions = useAuthActions({
    onError: (error) => {
      // Log errors in development only
      if (process.env.NODE_ENV === 'development') {
        console.error('[AuthProvider] Action error:', error);
      }
    },
  });

  // Combine state and actions into context value with optimized memoization
  // Only re-creates context value when actual dependencies change
  // This prevents unnecessary re-renders of consuming components
  const contextValue = useMemo<AuthContextType>(
    () => ({
      // State
      user: authState.user,
      profile: authState.profile,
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
      // Only include primitive values and stable references
      authState.user,
      authState.profile,
      authState.session,
      authState.loading,
      authState.error,
      // Actions are stable references from useCallback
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

