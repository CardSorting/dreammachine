/**
 * Layout component for the create page
 * Provides consistent page structure
 */

import React, { ReactNode } from 'react';
import { Header } from '@/components/Header';

interface CreatePageLayoutProps {
  children: ReactNode;
}

export const CreatePageLayout: React.FC<CreatePageLayoutProps> = ({
  children,
}) => {
  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 font-sans selection:bg-indigo-100 selection:text-indigo-900">
      <Header />

      {/* Main Content Area */}
      <main className="flex flex-col items-center justify-center min-h-[calc(100vh-4rem)]">
        {children}
      </main>

      {/* Footer */}
      <footer className="w-full py-6 text-center text-stone-400 text-sm border-t border-stone-200 bg-white">
        <p>Powered by Google Gemini 3 Pro & Nano Banana Pro</p>
      </footer>
    </div>
  );
};
