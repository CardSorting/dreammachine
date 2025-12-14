'use client';

import React, { useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { Button } from '../Button';
import { ErrorDisplay } from './ErrorDisplay';

interface SignUpFormProps {
  onSuccess?: () => void;
  onSwitchToLogin?: () => void;
}

export const SignUpForm: React.FC<SignUpFormProps> = ({
  onSuccess,
  onSwitchToLogin,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const { signUp } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const { error, data } = await signUp(email, password, fullName || undefined);
      // #region agent log
      const logData = {location:'components/auth/SignUpForm.tsx:31',message:'signUp result',data:{hasError:!!error,errorMessage:error?.message,hasData:!!data,hasUser:!!data?.user,hasSession:!!data?.session,userEmail:data?.user?.email},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'};
      console.log('[DEBUG]', logData);
      fetch('http://127.0.0.1:7242/ingest/f615ceba-2f94-4e1a-a539-c292a1b556f5',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(logData)}).catch(()=>{});
      // #endregion agent log

      if (error) {
        setError(error.message);
        setIsLoading(false);
      } else {
        setSuccess(true);
        setIsLoading(false);
        // Only call onSuccess if user is actually authenticated (has session)
        // After signup with email confirmation, session will be null until email is verified
        if (data?.session) {
          // #region agent log
          const logData2 = {location:'components/auth/SignUpForm.tsx:43',message:'signUp success with session, calling onSuccess',data:{hasSession:true,userEmail:data.user?.email},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'};
          console.log('[DEBUG]', logData2);
          fetch('http://127.0.0.1:7242/ingest/f615ceba-2f94-4e1a-a539-c292a1b556f5',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(logData2)}).catch(()=>{});
          // #endregion agent log
          // Show success message and wait a bit before calling onSuccess
          setTimeout(() => {
            onSuccess?.();
          }, 2000);
        } else {
          // #region agent log
          const logData3 = {location:'components/auth/SignUpForm.tsx:50',message:'signUp success but no session (email confirmation required), not calling onSuccess',data:{hasSession:false,hasUser:!!data?.user,userEmail:data?.user?.email},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'};
          console.log('[DEBUG]', logData3);
          fetch('http://127.0.0.1:7242/ingest/f615ceba-2f94-4e1a-a539-c292a1b556f5',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(logData3)}).catch(()=>{});
          // #endregion agent log
          // User needs to verify email - don't redirect, stay on auth page
        }
      }
    } catch (err) {
      // Handle unexpected errors (e.g., client creation failures)
      const errorMessage = err instanceof Error ? err.message : 'An unexpected error occurred';
      setError(errorMessage);
      setIsLoading(false);
      console.error('[SignUpForm] Unexpected error:', err);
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
          We've sent you a confirmation link. Please check your email to verify your account.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && <ErrorDisplay error={error} />}

      <div>
        <label htmlFor="fullName" className="block text-sm font-medium text-stone-700 mb-1">
          Full Name (optional)
        </label>
        <input
          id="fullName"
          type="text"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className="w-full px-4 py-2 border border-stone-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition"
          placeholder="John Doe"
        />
      </div>

      <div>
        <label htmlFor="email" className="block text-sm font-medium text-stone-700 mb-1">
          Email
        </label>
        <input
          id="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          className="w-full px-4 py-2 border border-stone-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition"
          placeholder="you@example.com"
        />
      </div>

      <div>
        <label htmlFor="password" className="block text-sm font-medium text-stone-700 mb-1">
          Password
        </label>
        <input
          id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={6}
          className="w-full px-4 py-2 border border-stone-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition"
          placeholder="••••••••"
        />
        <p className="mt-1 text-xs text-stone-500">Must be at least 6 characters</p>
      </div>

      <Button type="submit" isLoading={isLoading} className="w-full">
        Sign Up
      </Button>

      {onSwitchToLogin && (
        <div className="text-center text-sm text-stone-600">
          Already have an account?{' '}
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

