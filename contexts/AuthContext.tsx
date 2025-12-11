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
 * Authentication provider component
 * 
 * Combines auth state and actions into a single context provider.
 * Uses the new hooks-based architecture for better separation of concerns.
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
  const authState = useAuthState();
  
  // Get auth actions with error handling
  const authActions = useAuthActions({
    onError: (error) => {
      // Error is already handled in useAuthState, but we can add additional handling here
      console.error('Auth action error:', error);
    },
  });

  // Combine state and actions into context value
  const contextValue = useMemo<AuthContextType>(
    () => ({
      // State
      user: authState.user,
      profile: authState.profile,
      session: authState.session,
      loading: authState.loading,
      error: authState.error,
      
      // Actions
      signIn: authActions.signIn,
      signUp: authActions.signUp,
      signOut: authActions.signOut,
      signInWithOAuth: authActions.signInWithOAuth,
      resetPassword: authActions.resetPassword,
      
      // Loading state
      isLoading: authActions.isLoading,
    }),
    [authState, authActions]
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

