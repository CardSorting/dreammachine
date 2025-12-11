'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../hooks/useAuth';
import { LoadingState } from '../components/LoadingState';
import { Header } from '../components/Header';
import { LandingPage } from '../components/landing/LandingPage';

/**
 * Root page / Home entry point
 * - Authenticated users → redirect to /dashboard
 * - Unauthenticated users → show landing page
 */
export default function Home() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!authLoading && user) {
      router.push('/dashboard');
    }
  }, [user, authLoading, router]);

  // Show loading while checking auth
  if (authLoading) {
    return (
      <div className="h-screen flex items-center justify-center bg-stone-50">
        <LoadingState status="Loading..." />
      </div>
    );
  }

  // Show landing page for unauthenticated users
  if (!user) {
    return (
      <div className="min-h-screen bg-stone-50 text-stone-900 font-sans selection:bg-indigo-100 selection:text-indigo-900">
        <Header />
        <LandingPage />
      </div>
    );
  }

  // Show loading while redirecting authenticated users
  return (
    <div className="h-screen flex items-center justify-center bg-stone-50">
      <LoadingState status="Redirecting..." />
    </div>
  );
}
