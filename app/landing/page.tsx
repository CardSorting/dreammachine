'use client';

import React from 'react';
import { Header } from '../../components/Header';
import { LandingPage } from '../../components/landing/LandingPage';

/**
 * Dedicated landing page route
 * Accessible at /landing
 * Displays the full landing page with all sections
 */
export default function LandingPageRoute() {
  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 font-sans selection:bg-indigo-100 selection:text-indigo-900">
      <Header />
      <LandingPage />
    </div>
  );
}

