/**
 * Authentication operation interfaces
 * 
 * These interfaces abstract Supabase client operations, allowing better
 * decoupling and dependency injection. They enable testing and flexibility
 * without directly depending on Supabase client implementations.
 * 
 * ⚠️ IMPORTANT: This module must NOT import any client or server-specific code.
 */

import type { User, Session, AuthError } from '@supabase/supabase-js';

/**
 * Interface for authentication operations
 * 
 * This interface abstracts the Supabase auth API, allowing implementations
 * to be swapped or mocked for testing.
 */
export interface AuthOperations {
  /**
   * Get the current authenticated user
   * Automatically refreshes expired sessions
   */
  getUser(): Promise<{ data: { user: User | null }; error: AuthError | null }>;
  
  /**
   * Get the current session
   */
  getSession(): Promise<{ data: { session: Session | null }; error: AuthError | null }>;
  
  /**
   * Sign up a new user
   */
  signUp(params: {
    email: string;
    password: string;
    options?: {
      data?: Record<string, unknown>;
    };
  }): Promise<{
    data: { user: User | null; session: Session | null };
    error: AuthError | null;
  }>;
  
  /**
   * Sign in with email and password
   */
  signInWithPassword(params: {
    email: string;
    password: string;
  }): Promise<{
    data: { user: User; session: Session };
    error: AuthError | null;
  }>;
  
  /**
   * Sign out the current user
   */
  signOut(params?: { scope?: 'global' | 'local' }): Promise<{ error: AuthError | null }>;
  
  /**
   * Sign in with OAuth provider
   */
  signInWithOAuth(params: {
    provider: string;
    options?: {
      redirectTo?: string;
      queryParams?: Record<string, string>;
    };
  }): Promise<{
    data: { url: string } | null;
    error: AuthError | null;
  }>;
  
  /**
   * Request password reset email
   */
  resetPasswordForEmail(
    email: string,
    options?: { redirectTo?: string }
  ): Promise<{ error: AuthError | null }>;
  
  /**
   * Update user password
   */
  updateUser(params: { password: string }): Promise<{
    data: { user: User };
    error: AuthError | null;
  }>;
  
  /**
   * Exchange OAuth code for session
   */
  exchangeCodeForSession(code: string): Promise<{
    data: { user: User; session: Session };
    error: AuthError | null;
  }>;
  
  /**
   * Subscribe to auth state changes
   */
  onAuthStateChange(
    callback: (event: string, session: Session | null) => void
  ): { data: { subscription: { unsubscribe: () => void } } };
}

/**
 * Interface for profile operations
 * 
 * This interface abstracts profile loading, allowing different implementations
 * for client and server contexts.
 */
export interface ProfileOperations {
  /**
   * Get the current user's profile
   */
  getCurrentProfile(): Promise<import('../types').Profile | null>;
}

/**
 * Auth client factory interface
 * 
 * This interface abstracts client creation, allowing dependency injection
 * and better testability.
 */
export interface AuthClientFactory {
  /**
   * Create an auth operations instance
   */
  createAuthOperations(): AuthOperations;
  
  /**
   * Create a profile operations instance
   */
  createProfileOperations(): ProfileOperations;
}

