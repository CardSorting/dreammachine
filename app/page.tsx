'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../hooks/useAuth';
import { LoadingState } from '../components/LoadingState';

/**
 * Root page with redirect logic
 * - Authenticated users → /create
 * - Unauthenticated users → /landing
 */
export default function Home() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!authLoading) {
      if (user) {
        router.push('/create');
      } else {
        router.push('/landing');
      }
    }
  }, [user, authLoading, router]);

  // Show loading while checking auth or redirecting
  return (
    <div className="h-screen flex items-center justify-center bg-stone-50">
      <LoadingState status={authLoading ? 'Loading...' : 'Redirecting...'} />
    </div>
  );
}
