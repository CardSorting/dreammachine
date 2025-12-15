'use client';

import React, { ErrorInfo, ReactNode } from 'react';

interface Props {
  children?: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
  resetKeys?: Array<string | number>;
  resetOnPropsChange?: boolean;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends React.Component<Props, State> {
  private resetTimeoutId: number | null = null;
  
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { 
      hasError: true,
      error,
    };
  }

  componentDidUpdate(prevProps: Props) {
    const { resetKeys, resetOnPropsChange } = this.props;
    const { hasError } = this.state;

    // Reset error boundary when resetKeys change
    if (hasError && prevProps.resetKeys) {
      const hasResetKeyChanged = prevProps.resetKeys.some((key, index) => {
        return resetKeys?.[index] !== key;
      });

      if (hasResetKeyChanged) {
        this.resetErrorBoundary();
      }
    }

    // Reset error boundary when props change (if enabled)
    if (hasError && resetOnPropsChange && prevProps.children !== this.props.children) {
      this.resetErrorBoundary();
    }
  }

  componentWillUnmount() {
    if (this.resetTimeoutId !== null) {
      clearTimeout(this.resetTimeoutId);
    }
  }

  resetErrorBoundary = () => {
    if (this.resetTimeoutId !== null) {
      clearTimeout(this.resetTimeoutId);
    }

    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    });
  };

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    // Extract comprehensive error information
    const errorDetails = {
      name: error.name,
      message: error.message || '(no message)',
      stack: error.stack,
      toString: error.toString(),
      componentStack: errorInfo.componentStack,
      // Capture any additional error properties
      ...Object.getOwnPropertyNames(error).reduce((acc, key) => {
        if (key !== 'name' && key !== 'message' && key !== 'stack') {
          try {
            acc[key] = (error as any)[key];
          } catch {
            // Ignore properties that can't be accessed
          }
        }
        return acc;
      }, {} as Record<string, any>),
    };

    // Log detailed error information for debugging
    console.error('[ErrorBoundary] ========== ERROR CAUGHT ==========');
    console.error('[ErrorBoundary] Error Name:', errorDetails.name);
    console.error('[ErrorBoundary] Error Message:', errorDetails.message);
    console.error('[ErrorBoundary] Error toString():', errorDetails.toString);
    console.error('[ErrorBoundary] Error Stack:', errorDetails.stack);
    console.error('[ErrorBoundary] Component Stack:', errorDetails.componentStack);
    
    // Check for common error patterns
    if (errorDetails.message.includes('auth') || errorDetails.message.includes('authentication')) {
      console.error('[ErrorBoundary] ⚠️ Authentication-related error detected!');
      console.error('[ErrorBoundary] This may indicate a configuration issue. Check BETTER_AUTH_SECRET and DATABASE_URL environment variables.');
    }
    
    if (errorDetails.message.includes('hydration') || errorDetails.message.includes('Hydration')) {
      console.error('[ErrorBoundary] ⚠️ Hydration error detected!');
      console.error('[ErrorBoundary] This may indicate a server/client mismatch.');
    }

    // Log any additional properties
    const additionalProps = Object.keys(errorDetails).filter(
      key => !['name', 'message', 'stack', 'toString', 'componentStack'].includes(key)
    );
    if (additionalProps.length > 0) {
      console.error('[ErrorBoundary] Additional error properties:', 
        additionalProps.reduce((acc, key) => {
          acc[key] = errorDetails[key as keyof typeof errorDetails];
          return acc;
        }, {} as Record<string, any>)
      );
    }

    // Log environment info (non-sensitive)
    console.error('[ErrorBoundary] Environment:', {
      NODE_ENV: process.env.NODE_ENV,
      hasWindow: typeof window !== 'undefined',
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'N/A',
      url: typeof window !== 'undefined' ? window.location.href : 'N/A',
    });

    console.error('[ErrorBoundary] ====================================');
    
    // Store error info in state for potential display
    this.setState({
      error,
      errorInfo,
    });

    // Call optional error callback
    if (this.props.onError) {
      try {
        this.props.onError(error, errorInfo);
      } catch (callbackError) {
        console.error('[ErrorBoundary] Error in onError callback:', callbackError);
      }
    }

    // In production, you might want to send this to an error tracking service
    if (process.env.NODE_ENV === 'production') {
      // Example: Send to error tracking service
      // errorTrackingService.captureException(error, { extra: errorInfo });
      
      // Also try to send basic error info to console (some browsers allow logging to external services)
      // For now, we'll just log comprehensively to console
    }
  }

  render() {
    if (this.state.hasError) {
      // Use custom fallback if provided
      if (this.props.fallback) {
        return this.props.fallback;
      }

      // Default error UI
      const errorMessage = this.state.error?.message || 'An unexpected error occurred';
      const isProduction = process.env.NODE_ENV === 'production';
      
      return (
        <div className="flex flex-col items-center justify-center h-full w-full p-6 text-center text-stone-500 bg-stone-100 rounded-lg">
          <svg className="w-10 h-10 mb-2 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <span className="text-sm font-medium mb-1">Something went wrong</span>
          {errorMessage && errorMessage !== '(no message)' && (
            <p className="text-xs text-stone-400 mt-1 mb-3 max-w-md">
              {errorMessage.length > 100 ? `${errorMessage.substring(0, 100)}...` : errorMessage}
            </p>
          )}
          <div className="flex gap-2">
            <button
              onClick={this.resetErrorBoundary}
              className="px-4 py-2 text-xs bg-stone-200 text-stone-700 rounded hover:bg-stone-300 transition-colors"
            >
              Try again
            </button>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-xs bg-indigo-600 text-white rounded hover:bg-indigo-700 transition-colors"
            >
              Refresh page
            </button>
          </div>
          {(isProduction || process.env.NODE_ENV === 'development') && this.state.error && (
            <details className="mt-4 text-xs text-left max-w-md w-full">
              <summary className="cursor-pointer text-stone-400 hover:text-stone-600">
                {isProduction ? 'Error details (check console for more info)' : 'Error details'}
              </summary>
              <pre className="mt-2 p-2 bg-stone-200 rounded text-xs overflow-auto max-h-64">
                {this.state.error.toString()}
                {this.state.error.stack && `\n\n${this.state.error.stack}`}
                {this.state.errorInfo?.componentStack && `\n\nComponent Stack:\n${this.state.errorInfo.componentStack}`}
              </pre>
            </details>
          )}
        </div>
      );
    }

    return this.props.children;
  }
}