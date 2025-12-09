/**
 * Client-side services (read-only)
 * 
 * All exports from this module are client-side only and must be used
 * in React components marked with 'use client'.
 * 
 * Note: All mutation operations (create, update, delete) must use server actions
 * from @/app/actions instead of client services for security and consistency.
 */

export * from './storyService';
export * from './profileService';

