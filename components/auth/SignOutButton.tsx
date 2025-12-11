/**
 * Reusable SignOut button component
 * 
 * Provides a consistent signout button with loading states, error handling,
 * and visual feedback. Follows industry best practices:
 * - Single Responsibility Principle
 * - Reusability
 * - Accessibility
 * - Proper loading states
 * 
 * @example
 * ```tsx
 * <SignOutButton variant="danger" size="sm" />
 * ```
 */

'use client';

import React from 'react';
import { useSignOut } from '../../hooks/useSignOut';
import type { UseSignOutOptions } from '../../hooks/useSignOut';

/**
 * Variant styles for the signout button
 */
export type SignOutButtonVariant = 'danger' | 'ghost' | 'outline';

/**
 * Size options for the signout button
 */
export type SignOutButtonSize = 'sm' | 'md' | 'lg';

/**
 * Props for SignOutButton component
 */
export interface SignOutButtonProps extends UseSignOutOptions {
  /**
   * Visual variant of the button
   * @default 'danger'
   */
  variant?: SignOutButtonVariant;
  
  /**
   * Size of the button
   * @default 'md'
   */
  size?: SignOutButtonSize;
  
  /**
   * Custom className for additional styling
   */
  className?: string;
  
  /**
   * Custom text to display when not loading
   * @default 'Sign Out'
   */
  children?: React.ReactNode;
  
  /**
   * Custom text to display when loading
   * @default 'Signing out...'
   */
  loadingText?: string;
  
  /**
   * Whether to show loading spinner
   * @default true
   */
  showSpinner?: boolean;
  
  /**
   * Whether to show as full-width button
   * @default false
   */
  fullWidth?: boolean;
}

/**
 * Loading spinner component
 */
const LoadingSpinner: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg
    className={`animate-spin ${className}`}
    xmlns="http://www.w3.org/2000/svg"
    fill="none"
    viewBox="0 0 24 24"
    aria-hidden="true"
  >
    <circle
      className="opacity-25"
      cx="12"
      cy="12"
      r="10"
      stroke="currentColor"
      strokeWidth="4"
    />
    <path
      className="opacity-75"
      fill="currentColor"
      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
    />
  </svg>
);

/**
 * Variant style classes
 */
const variantClasses: Record<SignOutButtonVariant, string> = {
  danger: 'text-red-600 hover:bg-red-50 hover:text-red-700',
  ghost: 'text-stone-700 hover:bg-stone-50 hover:text-stone-900',
  outline: 'text-stone-700 border border-stone-300 hover:bg-stone-50 hover:border-stone-400',
};

/**
 * Size classes
 */
const sizeClasses: Record<SignOutButtonSize, { padding: string; text: string; spinner: string }> = {
  sm: {
    padding: 'px-3 py-1.5',
    text: 'text-xs',
    spinner: 'h-3 w-3',
  },
  md: {
    padding: 'px-4 py-2',
    text: 'text-sm',
    spinner: 'h-4 w-4',
  },
  lg: {
    padding: 'px-6 py-3',
    text: 'text-base',
    spinner: 'h-5 w-5',
  },
};

/**
 * Reusable SignOut button component
 */
export const SignOutButton: React.FC<SignOutButtonProps> = ({
  variant = 'danger',
  size = 'md',
  className = '',
  children = 'Sign Out',
  loadingText = 'Signing out...',
  showSpinner = true,
  fullWidth = false,
  ...signOutOptions
}) => {
  const { signOut, isSigningOut, error } = useSignOut(signOutOptions);

  const variantClass = variantClasses[variant];
  const sizeClass = sizeClasses[size];
  const widthClass = fullWidth ? 'w-full' : '';
  const alignmentClass = fullWidth ? 'text-left' : '';

  const baseClasses = `
    ${sizeClass.padding}
    ${sizeClass.text}
    ${variantClass}
    ${widthClass}
    ${alignmentClass}
    font-medium
    rounded-lg
    transition-colors
    disabled:opacity-50
    disabled:cursor-not-allowed
    flex
    items-center
    gap-2
    focus:outline-none
    focus:ring-2
    focus:ring-offset-2
    ${variant === 'danger' ? 'focus:ring-red-500' : 'focus:ring-stone-500'}
  `.trim().replace(/\s+/g, ' ');

  return (
    <>
      <button
        onClick={signOut}
        disabled={isSigningOut}
        className={`${baseClasses} ${className}`}
        aria-label={isSigningOut ? loadingText : (typeof children === 'string' ? children : 'Sign Out')}
        aria-busy={isSigningOut}
      >
        {isSigningOut && showSpinner && (
          <LoadingSpinner className={sizeClass.spinner} />
        )}
        <span>{isSigningOut ? loadingText : children}</span>
      </button>
      {error && process.env.NODE_ENV === 'development' && (
        <div className="mt-1 text-xs text-red-600" role="alert">
          Error: {error.message}
        </div>
      )}
    </>
  );
};
