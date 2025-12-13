'use client';

import React, { useState, useEffect, useCallback, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { LoginForm } from '../../components/auth/LoginForm';
import { SignUpForm } from '../../components/auth/SignUpForm';
import { OAuthButtons } from '../../components/auth/OAuthButtons';
import { useAuth } from '../../hooks/useAuth';
import { Button } from '../../components/Button';
import { ErrorDisplay } from '../../components/auth/ErrorDisplay';
import { LoadingState } from '../../components/LoadingState';
import { getAuthenticatedRedirect } from '../../lib/supabase/auth/utils/routeProtection';
import { Header } from '../../components/Header';

type AuthMode = 'login' | 'signup' | 'reset';

/**
 * Auth content component that uses useSearchParams
 * Must be wrapped in Suspense boundary per Next.js 16 requirements
 */
function AuthContent() {
  const [mode, setMode] = useState<AuthMode>('login');
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading } = useAuth();

  // Get mode from URL params, default to 'login'
  useEffect(() => {
    const modeParam = searchParams.get('mode') as AuthMode;
    if (modeParam && ['login', 'signup', 'reset'].includes(modeParam)) {
      setMode(modeParam);
    }
  }, [searchParams]);

  // Redirect if already authenticated (only when not loading)
  useEffect(() => {
    if (!loading && user) {
      const returnTo = searchParams.get('returnTo');
      const redirectPath = getAuthenticatedRedirect('/feed', returnTo);
      router.replace(redirectPath);
    }
  }, [user, loading, router, searchParams]);

  const handleSuccess = useCallback(() => {
    // Check for returnTo parameter and redirect user to their intended destination
    const returnTo = searchParams.get('returnTo');
    const redirectPath = getAuthenticatedRedirect('/feed', returnTo);
    router.replace(redirectPath);
  }, [router, searchParams]);

  const updateMode = useCallback((newMode: AuthMode) => {
    setMode(newMode);
    // Update URL without navigation
    const params = new URLSearchParams(searchParams.toString());
    params.set('mode', newMode);
    router.replace(`/auth?${params.toString()}`, { scroll: false });
  }, [router, searchParams]);

  // Show loading state while checking authentication
  if (loading) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center">
        <LoadingState status="Loading..." />
      </div>
    );
  }

  // Don't render auth form if user is authenticated (redirect will happen)
  if (user) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center">
        <LoadingState status="Redirecting..." />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50">
      <Header />
      <div className="flex items-center justify-center p-4 min-h-[calc(100vh-4rem)]">
        <div className="bg-white rounded-3xl max-w-md w-full p-8 shadow-2xl relative">
        <Link
          href="/"
          className="absolute top-4 right-4 text-stone-400 hover:text-stone-600 transition-colors"
          aria-label="Close"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </Link>

        <div className="mb-6 text-center">
          <div className="w-16 h-16 bg-indigo-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
          </div>
          <h2 className="text-2xl font-serif font-bold text-stone-800">
            {mode === 'login' && 'Sign In'}
            {mode === 'signup' && 'Create Account'}
            {mode === 'reset' && 'Reset Password'}
          </h2>
        </div>

        {mode === 'login' && (
          <>
            <OAuthButtons onSuccess={handleSuccess} />
            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-stone-300"></div>
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-2 bg-white text-stone-500">Or continue with email</span>
              </div>
            </div>
            <LoginForm
              onSuccess={handleSuccess}
              onSwitchToSignUp={() => updateMode('signup')}
              onSwitchToReset={() => updateMode('reset')}
            />
          </>
        )}

        {mode === 'signup' && (
          <>
            <OAuthButtons onSuccess={handleSuccess} />
            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-stone-300"></div>
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-2 bg-white text-stone-500">Or continue with email</span>
              </div>
            </div>
            <SignUpForm
              onSuccess={handleSuccess}
              onSwitchToLogin={() => updateMode('login')}
            />
          </>
        )}

        {mode === 'reset' && (
          <ResetPasswordForm
            onSuccess={() => {
              updateMode('login');
            }}
            onSwitchToLogin={() => updateMode('login')}
          />
        )}
        </div>
      </div>
    </div>
  );
}

// Reset Password Form Component
const ResetPasswordForm: React.FC<{
  onSuccess?: () => void;
  onSwitchToLogin?: () => void;
}> = ({ onSuccess, onSwitchToLogin }) => {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const { resetPassword } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    const { error } = await resetPassword(email);

    if (error) {
      setError(error.message);
      setIsLoading(false);
    } else {
      setSuccess(true);
      setIsLoading(false);
      setTimeout(() => {
        onSuccess?.();
      }, 2000);
    }
  };

  if (success) {
    return (
      <div className="text-center space-y-4">
        <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto">
          <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h3 className="text-xl font-semibold text-stone-800">Check your email</h3>
        <p className="text-stone-600">
          We've sent you a password reset link. Please check your email.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && <ErrorDisplay error={error} />}

      <div>
        <label htmlFor="reset-email" className="block text-sm font-medium text-stone-700 mb-1">
          Email
        </label>
        <input
          id="reset-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          className="w-full px-4 py-2 border border-stone-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition"
          placeholder="you@example.com"
        />
      </div>

      <Button type="submit" isLoading={isLoading} className="w-full">
        Send Reset Link
      </Button>

      {onSwitchToLogin && (
        <div className="text-center text-sm text-stone-600">
          Remember your password?{' '}
          <button
            type="button"
            onClick={onSwitchToLogin}
            className="text-indigo-600 hover:text-indigo-700 font-semibold underline"
          >
            Sign in
          </button>
        </div>
      )}
    </form>
  );
};

/**
 * Main auth page client component
 * Wraps AuthContent in Suspense boundary to satisfy Next.js 16 requirements
 * for useSearchParams()
 */
export default function AuthPageClient() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-stone-50 flex items-center justify-center">
          <LoadingState status="Loading..." />
        </div>
      }
    >
      <AuthContent />
    </Suspense>
  );
}

