/**
 * Bottom Navigation Component
 * 
 * Separated UI component for bottom navigation bar.
 */

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

// =============================================================================
// Component Props
// =============================================================================

export interface BottomNavigationProps {
  userId: string | null;
}

// =============================================================================
// Component Implementation
// =============================================================================

export const BottomNavigation: React.FC<BottomNavigationProps> = ({ userId }) => {
  const pathname = usePathname();

  const isActiveRoute = (route: string) => {
    return pathname === route || pathname?.endsWith(route) || pathname?.includes(route);
  };

  const navItems = [
    {
      href: '/feed',
      label: 'Feed',
      icon: (
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
        />
      ),
      isActive: isActiveRoute('/feed'),
    },
    {
      href: '/create',
      label: 'Create',
      icon: (
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2.5}
          d="M12 4v16m8-8H4"
        />
      ),
      isActive: isActiveRoute('/create'),
      isSpecial: true,
    },
    {
      href: '/bookmarks',
      label: 'Saved',
      icon: (
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z"
        />
      ),
      isActive: isActiveRoute('/bookmarks'),
    },
    {
      href: userId ? `/profile/${userId}` : '/auth',
      label: 'Profile',
      icon: (
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
        />
      ),
      isActive: pathname?.includes('/profile'),
    },
  ];

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-50 bg-black/95 backdrop-blur-lg border-t border-stone-800"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="max-w-2xl mx-auto px-2">
        <div className="flex items-center justify-around h-16">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`
                flex flex-col items-center justify-center flex-1 py-2 transition-colors relative
                ${item.isActive
                  ? 'text-white'
                  : 'text-stone-500 hover:text-stone-300'
                }
              `}
            >
              {item.isSpecial ? (
                <div
                  className={`
                    w-12 h-12 rounded-full flex items-center justify-center mb-1 transition-colors
                    ${item.isActive
                      ? 'bg-white text-black'
                      : 'bg-stone-800 text-stone-400 hover:bg-stone-700'
                    }
                  `}
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    {item.icon}
                  </svg>
                </div>
              ) : (
                <svg
                  className="w-6 h-6 mb-1"
                  fill={item.isActive ? 'currentColor' : 'none'}
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  {item.icon}
                </svg>
              )}
              <span className="text-xs font-medium">{item.label}</span>
              {item.isActive && (
                <div className="absolute top-0 left-1/2 transform -translate-x-1/2 w-1 h-1 bg-white rounded-full" />
              )}
            </Link>
          ))}
        </div>
      </div>
    </nav>
  );
};
