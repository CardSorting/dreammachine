/**
 * Shared utilities for Supabase operations
 * 
 * These utilities can be used by both client and server code.
 * They provide common functionality like type conversion, shared types,
 * and core operations that work with any Supabase client instance.
 * 
 * ⚠️ IMPORTANT: This module must NOT import any client or server-specific code.
 * It only exports shared utilities that work with any Supabase client type.
 */

export * from './converters';
export * from './types';
export * from './core';
export * from './guards';

