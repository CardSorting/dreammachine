'use client';

import React, { useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { Button } from '../Button';
import { ErrorDisplay } from './ErrorDisplay';
import { getAuthErrorMessage } from '../../lib/errors/authErrors';

// Simple validation function
function validateSignInForm(email: string, password: string): { isValid: boolean; errors: { email?: string; password?: string } } {
  const errors: { email?: string; password?: string } = {};
  
  if (!email || !email.includes('@')) {
    errors.email = 'Please enter a valid email address';
  }
  
  if (!password || password.length < 6) {
    errors.password = 'Password must be at least 6 characters';
  }
  
  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

interface LoginFormProps {
  onSuccess?: () => void;
  onSwitchToSignUp?: () => void;
  onSwitchToReset?: () => void;
}

export const LoginForm: React.FC<LoginFormProps> = ({
  onSuccess,
  onSwitchToSignUp,
  onSwitchToReset,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const { signIn } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    // Trim and normalize inputs
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedPassword = password.trim();

    // Client-side validation
    const validation = validateSignInForm(trimmedEmail, trimmedPassword);
    if (!validation.isValid) {
      setFieldErrors(validation.errors);
      return;
    }

    setIsLoading(true);

    try {
      const { error } = await signIn(trimmedEmail, trimmedPassword);

      if (error) {
        // Use user-friendly error message
        setError(getAuthErrorMessage(error));
        setIsLoading(false);
      } else {
        onSuccess?.();
      }
    } catch (err) {
      // Handle unexpected errors
      setError(err instanceof Error ? err.message : 'An unexpected error occurred');
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && <ErrorDisplay error={error} />}

      <div>
        <label htmlFor="email" className="block text-sm font-medium text-stone-700 mb-1">
          Email
        </label>
        <input
          id="email"
          type="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            // Clear field error when user starts typing
            if (fieldErrors.email) {
              setFieldErrors((prev) => ({ ...prev, email: undefined }));
            }
          }}
          required
          className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition ${
            fieldErrors.email
              ? 'border-red-300 focus:border-red-500 focus:ring-red-500'
              : 'border-stone-300'
          }`}
          placeholder="you@example.com"
          disabled={isLoading}
        />
        {fieldErrors.email && (
          <p className="mt-1 text-sm text-red-600">{fieldErrors.email}</p>
        )}
      </div>

      <div>
        <label htmlFor="password" className="block text-sm font-medium text-stone-700 mb-1">
          Password
        </label>
        <input
          id="password"
          type="password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            // Clear field error when user starts typing
            if (fieldErrors.password) {
              setFieldErrors((prev) => ({ ...prev, password: undefined }));
            }
          }}
          required
          className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition ${
            fieldErrors.password
              ? 'border-red-300 focus:border-red-500 focus:ring-red-500'
              : 'border-stone-300'
          }`}
          placeholder="••••••••"
          disabled={isLoading}
        />
        {fieldErrors.password && (
          <p className="mt-1 text-sm text-red-600">{fieldErrors.password}</p>
        )}
      </div>

      {onSwitchToReset && (
        <div className="text-right">
          <button
            type="button"
            onClick={onSwitchToReset}
            className="text-sm text-indigo-600 hover:text-indigo-700 underline"
          >
            Forgot password?
          </button>
        </div>
      )}

      <Button type="submit" isLoading={isLoading} disabled={isLoading} className="w-full">
        Sign In
      </Button>

      {onSwitchToSignUp && (
        <div className="text-center text-sm text-stone-600">
          Don't have an account?{' '}
          <button
            type="button"
            onClick={onSwitchToSignUp}
            className="text-indigo-600 hover:text-indigo-700 font-semibold underline"
          >
            Sign up
          </button>
        </div>
      )}
    </form>
  );
};

