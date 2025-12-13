/**
 * Runtime guards to prevent client/server code mixing
 * 
 * These guards help ensure that shared code doesn't accidentally
 * import or use client/server-specific code, maintaining proper
 * decoupling between client and server implementations.
 */

/**
 * Check if code is running on the client side
 * 
 * @returns True if running in browser, false if on server
 */
export function isClientSide(): boolean {
  return typeof window !== 'undefined';
}

/**
 * Check if code is running on the server side
 * 
 * @returns True if running on server, false if in browser
 */
export function isServerSide(): boolean {
  return typeof window === 'undefined';
}

/**
 * Assert that code is running on the client side
 * 
 * @param message - Optional error message
 * @throws Error if not running on client side
 */
export function assertClientSide(message?: string): void {
  if (!isClientSide()) {
    throw new Error(
      message ??
      'This code must run on the client side. Ensure you are using the client-side implementation.'
    );
  }
}

/**
 * Assert that code is running on the server side
 * 
 * @param message - Optional error message
 * @throws Error if not running on server side
 */
export function assertServerSide(message?: string): void {
  if (!isServerSide()) {
    throw new Error(
      message ??
      'This code must run on the server side. Ensure you are using the server-side implementation.'
    );
  }
}

/**
 * Prevent shared code from importing client-specific modules
 * 
 * This should be called at the top of shared modules to ensure
 * they don't accidentally import client or server-specific code.
 * 
 * @param moduleName - Name of the module being checked
 */
export function preventClientServerMixing(moduleName: string): void {
  // This is a no-op at runtime but serves as documentation
  // The 'server-only' and 'use client' directives in Next.js
  // provide build-time enforcement, but this helps with clarity
  if (process.env.NODE_ENV === 'development') {
    // In development, we could add runtime checks if needed
    // For now, we rely on TypeScript and Next.js build-time checks
  }
}

