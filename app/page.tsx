'use client';

import React, { useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useAuth } from '../hooks/useAuth';
import { ProgressDisplay } from '../components/ui/ProgressDisplay';
import { Header } from '../components/Header';
import { LandingPage } from '../components/landing/LandingPage';
// Simple redirect helper - replace route protection utility
function getAuthenticatedRedirect(defaultPath: string, returnTo: string | null): string {
  // Validate returnTo parameter
  if (returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//')) {
    // Prevent redirect loops - don't redirect back to homepage
    if (returnTo === '/' || returnTo === '/auth') {
      return defaultPath;
    }
    return returnTo;
  }
  return defaultPath;
}

// Prevent static generation since this page depends on auth state and uses event handlers
export const dynamic = 'force-dynamic';

/**
 * Home content component that uses useSearchParams
 * Must be wrapped in Suspense boundary per Next.js 16 requirements
 */
function HomeContent() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!authLoading && user) {
      // Check for returnTo parameter to redirect user to their intended destination
      const returnTo = searchParams.get('returnTo');
      // Redirect to /create (main app) instead of /feed which redirects to /create
      const redirectPath = getAuthenticatedRedirect('/create', returnTo);
      router.push(redirectPath);
    }
  }, [user, authLoading, router, searchParams]);

  // Show loading while checking auth
  if (authLoading) {
    return (
      <div className="h-screen flex items-center justify-center bg-stone-50">
        <ProgressDisplay status="Loading..." variant="spinner" size="lg" />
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
      <ProgressDisplay status="Redirecting..." variant="spinner" size="lg" />
    </div>
  );
}

/**
 * Root page / Home entry point
 * - Authenticated users → redirect to /create or returnTo path
 * - Unauthenticated users → show landing page
 * 
 * Wraps HomeContent in Suspense boundary to satisfy Next.js 16 requirements
 * for useSearchParams()
 */
export default function Home() {
  return (
    <Suspense
      fallback={
        <div className="h-screen flex items-center justify-center bg-stone-50">
          <ProgressDisplay status="Loading..." variant="spinner" size="lg" />
        </div>
      }
    >
      <HomeContent />
    </Suspense>
  );
}

