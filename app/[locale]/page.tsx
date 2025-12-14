'use client';

import React, { useEffect, Suspense } from 'react';
import { useSafeTranslations } from '@/hooks/useSafeTranslations';
import { useSearchParams } from 'next/navigation';
import { useRouter } from '@/i18n/routing';
import { useAuth } from '../../hooks/useAuth';
import { LoadingState } from '../../components/LoadingState';
import { Header } from '../../components/Header';
import { LandingPage } from '../../components/landing/LandingPage';
import { getAuthenticatedRedirect } from '../../lib/supabase/auth/utils/routeProtection';

// Prevent static generation since this page depends on auth state and uses event handlers
export const dynamic = 'force-dynamic';

/**
 * Home content component that uses useSearchParams
 * Must be wrapped in Suspense boundary per Next.js 16 requirements
 */
function HomeContent() {
  const t = useSafeTranslations('common');
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!authLoading && user) {
      // Check for returnTo parameter to redirect user to their intended destination
      const returnTo = searchParams.get('returnTo');
      const redirectPath = getAuthenticatedRedirect('/feed', returnTo);
      router.push(redirectPath);
    }
  }, [user, authLoading, router, searchParams]);

  // Show loading while checking auth
  if (authLoading) {
    return (
      <div className="h-screen flex items-center justify-center bg-stone-50">
        <LoadingState status={t('loading')} />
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
      <LoadingState status={t('redirecting')} />
    </div>
  );
}

/**
 * Root page / Home entry point
 * - Authenticated users → redirect to /feed or returnTo path
 * - Unauthenticated users → show landing page
 * 
 * Wraps HomeContent in Suspense boundary to satisfy Next.js 16 requirements
 * for useSearchParams()
 */
export default function Home() {
  const t = useSafeTranslations('common');
  
  return (
    <Suspense
      fallback={
        <div className="h-screen flex items-center justify-center bg-stone-50">
          <LoadingState status={t('loading', { defaultValue: 'Loading...' })} />
        </div>
      }
    >
      <HomeContent />
    </Suspense>
  );
}

