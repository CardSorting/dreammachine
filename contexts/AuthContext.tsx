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
  signUp: (email: string, password: string, fullName?: string) => Promise<{ error: AuthError | null }>;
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
 * - Automatic session refresh via native Supabase mechanisms
 * - Consolidated error handling
 * - Efficient state updates via onAuthStateChange
 * - Proper memoization to prevent unnecessary re-renders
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
  const authActions = useAuthActions({
    onError: (error) => {
      // Log errors for debugging (errors are already handled in hooks)
      if (process.env.NODE_ENV === 'development') {
        console.error('Auth action error:', error);
      }
    },
  });

  // Combine state and actions into context value with proper memoization
  // Memoization prevents unnecessary re-renders of consuming components
  const contextValue = useMemo<AuthContextType>(
    () => ({
      // State
      user: authState.user,
      profile: authState.profile,
      session: authState.session,
      loading: authState.loading,
      error: authState.error,
      
      // Actions (already memoized in useAuthActions)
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
      authState.profile,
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

