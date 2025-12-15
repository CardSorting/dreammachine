'use server';

/**
 * Server Actions for authentication using Better Auth
 * 
 * These actions use Better Auth for consistent
 * error handling and business logic.
 */

import { auth } from '@/lib/neon/auth/server';
import { getErrorMessage } from '@/lib/neon/utils/errors';
import { redirect } from 'next/navigation';

export type OAuthProvider = 'google' | 'github';

/**
 * Sign up a new user
 * 
 * @param email - User email address
 * @param password - User password
 * @param fullName - Optional full name
 * @returns Auth result with user data or error
 */
export async function signUp(
  email: string,
  password: string,
  fullName?: string
): Promise<{ error: string | null; data?: { user: any; session: any } }> {
  try {
    const result = await auth.api.signUpEmail({
      body: {
        email,
        password,
        name: fullName,
      },
    });

    if (result.error) {
      return { error: result.error.message || 'Sign up failed' };
    }

    return {
      error: null,
      data: {
        user: result.data?.user || null,
        session: result.data?.session || null,
      },
    };
  } catch (error) {
    return { error: getErrorMessage(error) };
  }
}

/**
 * Sign in a user
 * 
 * @param email - User email address
 * @param password - User password
 * @returns Auth result with user data or error
 */
export async function signIn(
  email: string,
  password: string
): Promise<{ error: string | null; data?: { user: any; session: any } }> {
  try {
    const result = await auth.api.signInEmail({
      body: {
        email,
        password,
      },
    });

    if (result.error) {
      return { error: result.error.message || 'Sign in failed' };
    }

    return {
      error: null,
      data: {
        user: result.data?.user || null,
        session: result.data?.session || null,
      },
    };
  } catch (error) {
    return { error: getErrorMessage(error) };
  }
}

/**
 * Sign out the current user
 * 
 * This will redirect to the home page after sign out.
 * 
 * @returns Never returns (redirects)
 */
export async function signOut(): Promise<never> {
  try {
    const { cookies } = await import('next/headers');
    const cookieStore = await cookies();
    const cookieHeader = cookieStore.toString();

    await auth.api.signOut({
      headers: {
        cookie: cookieHeader,
      },
    });
  } catch (error) {
    console.error('[Auth] Error signing out:', error);
  }

  redirect('/');
}

/**
 * Sign in with OAuth provider
 * 
 * This will redirect to the OAuth provider.
 * 
 * @param provider - OAuth provider (google, github)
 * @returns Never returns (redirects)
 */
export async function signInWithOAuth(provider: OAuthProvider): Promise<never> {
  const { cookies } = await import('next/headers');
  const cookieStore = await cookies();
  const cookieHeader = cookieStore.toString();

  const result = await auth.api.signInSocial({
    body: {
      provider,
      callbackURL: `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/auth/callback`,
    },
    headers: {
      cookie: cookieHeader,
    },
  });

  if (result.data?.url) {
    redirect(result.data.url);
  }

  throw new Error('OAuth sign in failed');
}

/**
 * Request password reset email
 * 
 * @param email - User email address
 * @returns Auth result indicating success or error
 */
export async function resetPassword(
  email: string
): Promise<{ error: string | null }> {
  try {
    const result = await auth.api.forgetPassword({
      body: {
        email,
      },
    });

    if (result.error) {
      return { error: result.error.message || 'Password reset failed' };
    }

    return { error: null };
  } catch (error) {
    return { error: getErrorMessage(error) };
  }
}
