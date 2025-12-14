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
import { ErrorBoundary } from '../../components/ErrorBoundary';

type AuthMode = 'login' | 'signup' | 'reset';

/**
 * Auth content component that uses useSearchParams
 * Must be wrapped in Suspense boundary per Next.js 16 requirements
 */
function AuthContent() {
  const [mode, setMode] = useState<AuthMode>('login');
  const [urlError, setUrlError] = useState<string | null>(null);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, session, loading, error: authError } = useAuth();

  // Get mode and error from URL params
  useEffect(() => {
    const modeParam = searchParams.get('mode') as AuthMode;
    if (modeParam && ['login', 'signup', 'reset'].includes(modeParam)) {
      setMode(modeParam);
    }
    
    // Check for error in URL params (from OAuth redirects, etc.)
    const errorParam = searchParams.get('error');
    const errorDescParam = searchParams.get('error_description');
    if (errorParam) {
      // Decode and format error message
      const errorMessage = errorDescParam 
        ? `${decodeURIComponent(errorParam)}: ${decodeURIComponent(errorDescParam)}`
        : decodeURIComponent(errorParam);
      setUrlError(errorMessage);
      
      // Clear error from URL to prevent showing it again on refresh
      const params = new URLSearchParams(searchParams.toString());
      params.delete('error');
      params.delete('error_description');
      router.replace(`/auth?${params.toString()}`, { scroll: false });
    }
  }, [searchParams, router]);

  // Redirect if already authenticated (only when not loading AND has session)
  // User without session means email confirmation is pending - don't redirect
  useEffect(() => {
    // #region agent log
    const logData = {location:'app/auth/AuthPageClient.tsx:56',message:'auth redirect useEffect triggered',data:{hasUser:!!user,hasSession:!!session,userEmail:user?.email,loading,willRedirect:!loading && !!user && !!session},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'};
    console.log('[DEBUG]', logData);
    fetch('http://127.0.0.1:7242/ingest/f615ceba-2f94-4e1a-a539-c292a1b556f5',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(logData)}).catch(()=>{});
    // #endregion agent log
    
    // Only redirect if user has a valid session (not just a user object)
    // After signup with email confirmation, user exists but session is null
    if (!loading && user && session) {
      const returnTo = searchParams.get('returnTo');
      const redirectPath = getAuthenticatedRedirect('/feed', returnTo);
      // #region agent log
      const logData2 = {location:'app/auth/AuthPageClient.tsx:65',message:'redirecting authenticated user from useEffect',data:{hasUser:true,hasSession:true,userEmail:user?.email,redirectPath},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'};
      console.log('[DEBUG]', logData2);
      fetch('http://127.0.0.1:7242/ingest/f615ceba-2f94-4e1a-a539-c292a1b556f5',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(logData2)}).catch(()=>{});
      // #endregion agent log
      router.replace(redirectPath);
    } else if (!loading && user && !session) {
      // #region agent log
      const logData3 = {location:'app/auth/AuthPageClient.tsx:72',message:'user exists but no session (email confirmation pending), not redirecting',data:{hasUser:true,hasSession:false,userEmail:user?.email},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'};
      console.log('[DEBUG]', logData3);
      fetch('http://127.0.0.1:7242/ingest/f615ceba-2f94-4e1a-a539-c292a1b556f5',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(logData3)}).catch(()=>{});
      // #endregion agent log
    }
  }, [user, session, loading, router, searchParams]);

  const handleSuccess = useCallback(() => {
    // #region agent log
    const logData = {location:'app/auth/AuthPageClient.tsx:64',message:'handleSuccess called',data:{hasUser:!!user,userEmail:user?.email,loading,redirecting:true},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'};
    console.log('[DEBUG]', logData);
    fetch('http://127.0.0.1:7242/ingest/f615ceba-2f94-4e1a-a539-c292a1b556f5',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(logData)}).catch(()=>{});
    // #endregion agent log
    
    // Only redirect if user is actually authenticated with a session
    // After signup with email confirmation, user exists but session is null
    if (!user || !session) {
      // #region agent log
      const logData2 = {location:'app/auth/AuthPageClient.tsx:70',message:'handleSuccess: user not authenticated or no session, not redirecting',data:{hasUser:!!user,hasSession:!!session,loading},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'};
      console.log('[DEBUG]', logData2);
      fetch('http://127.0.0.1:7242/ingest/f615ceba-2f94-4e1a-a539-c292a1b556f5',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(logData2)}).catch(()=>{});
      // #endregion agent log
      return; // Stay on auth page until user verifies email and gets a session
    }
    
    // Check for returnTo parameter and redirect user to their intended destination
    const returnTo = searchParams.get('returnTo');
    const redirectPath = getAuthenticatedRedirect('/feed', returnTo);
      // #region agent log
      const logData3 = {location:'app/auth/AuthPageClient.tsx:78',message:'handleSuccess: redirecting authenticated user',data:{hasUser:true,hasSession:true,userEmail:user?.email,redirectPath},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'};
      console.log('[DEBUG]', logData3);
      fetch('http://127.0.0.1:7242/ingest/f615ceba-2f94-4e1a-a539-c292a1b556f5',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(logData3)}).catch(()=>{});
      // #endregion agent log
    router.replace(redirectPath);
  }, [router, searchParams, user, session, loading]);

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

  // Don't render auth form if user is authenticated with session (redirect will happen)
  // User without session means email confirmation is pending - show auth form
  if (user && session) {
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

        {/* Display URL error (from OAuth redirects) or auth context error */}
        {(urlError || authError) && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
            <div className="flex items-start gap-2">
              <svg className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div className="flex-1">
                <p className="text-sm text-red-700">
                  {urlError || authError?.message || 'An error occurred'}
                </p>
                {urlError && (
                  <button
                    onClick={() => setUrlError(null)}
                    className="mt-1 text-xs text-red-600 hover:text-red-800 underline"
                  >
                    Dismiss
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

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

    try {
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
    } catch (err) {
      // Handle unexpected errors (e.g., client creation failures)
      const errorMessage = err instanceof Error ? err.message : 'An unexpected error occurred';
      setError(errorMessage);
      setIsLoading(false);
      console.error('[ResetPasswordForm] Unexpected error:', err);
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
 * Also wraps in ErrorBoundary to catch any unexpected errors
 */
export default function AuthPageClient() {
  return (
    <ErrorBoundary
      onError={(error, errorInfo) => {
        // Log detailed error information for debugging
        console.error('[AuthPageClient] ErrorBoundary caught error:', {
          error: {
            name: error.name,
            message: error.message,
            stack: error.stack,
          },
          componentStack: errorInfo.componentStack,
        });
        
        // Check for common error patterns
        const errorMsg = error.message || '';
        if (errorMsg.includes('Supabase') || errorMsg.includes('supabase')) {
          console.error('[AuthPageClient] ⚠️ Supabase-related error detected');
          console.error('[AuthPageClient] This may indicate a configuration issue. Check NEXT_PUBLIC_SUPABASE_* environment variables.');
        }
      }}
      fallback={
        <div className="min-h-screen bg-stone-50 flex items-center justify-center p-6">
          <div className="max-w-md w-full text-center">
            <div className="mb-4">
              <svg className="w-16 h-16 mx-auto text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold text-stone-900 mb-2">Authentication Error</h1>
            <p className="text-stone-600 mb-6">
              We encountered an error loading the authentication page. This may be due to a configuration issue.
            </p>
            <div className="flex gap-2 justify-center">
              <button
                onClick={() => window.location.reload()}
                className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
              >
                Refresh Page
              </button>
              <button
                onClick={() => window.location.href = '/'}
                className="px-4 py-2 bg-stone-200 text-stone-700 rounded-lg hover:bg-stone-300 transition-colors"
              >
                Go Home
              </button>
            </div>
            {process.env.NODE_ENV === 'development' && (
              <p className="mt-4 text-xs text-stone-500">
                Check the browser console for detailed error information.
              </p>
            )}
          </div>
        </div>
      }
    >
      <Suspense
        fallback={
          <div className="min-h-screen bg-stone-50 flex items-center justify-center">
            <LoadingState status="Loading..." />
          </div>
        }
      >
        <AuthContent />
      </Suspense>
    </ErrorBoundary>
  );
}

