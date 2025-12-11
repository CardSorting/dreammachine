'use client';

import React, { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { LoginForm } from './LoginForm';
import { SignUpForm } from './SignUpForm';
import { OAuthButtons } from './OAuthButtons';
import { useAuth } from '../../hooks/useAuth';
import { Button } from '../Button';
import { ErrorDisplay } from './ErrorDisplay';
import { getAuthenticatedRedirect } from '../../lib/supabase/auth/utils/routeProtection';

type AuthMode = 'login' | 'signup' | 'reset';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: AuthMode;
  onSuccess?: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  initialMode = 'login',
  onSuccess,
}) => {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const router = useRouter();
  const searchParams = useSearchParams();

  if (!isOpen) return null;

  const handleSuccess = () => {
    // Check for returnTo parameter and redirect user to their intended destination
    const returnTo = searchParams.get('returnTo');
    if (returnTo) {
      const redirectPath = getAuthenticatedRedirect('/dashboard', returnTo);
      router.push(redirectPath);
    } else {
      // Default behavior: call onSuccess callback if provided
      onSuccess?.();
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-8 shadow-2xl relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-stone-400 hover:text-stone-600 transition-colors"
          aria-label="Close"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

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
              onSwitchToSignUp={() => setMode('signup')}
              onSwitchToReset={() => setMode('reset')}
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
              onSwitchToLogin={() => setMode('login')}
            />
          </>
        )}

        {mode === 'reset' && (
          <ResetPasswordForm
            onSuccess={() => {
              setMode('login');
            }}
            onSwitchToLogin={() => setMode('login')}
          />
        )}
      </div>
    </div>
  );
};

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

