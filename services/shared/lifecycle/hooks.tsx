'use client';

/**
 * Lifecycle Hooks
 * React hooks for service lifecycle management
 * 
 * @module services/shared/lifecycle/hooks
 */

import React, { createContext, useContext, useEffect, useState, useRef, useCallback } from 'react';
import type { ServiceStatus } from './types';
import { getServiceContainer, ServiceContainer } from './ServiceContainer';

// ============================================================================
// Context
// ============================================================================

const ServiceContainerContext = createContext<ServiceContainer | null>(null);

export interface ServiceProviderProps {
  children: React.ReactNode;
  container?: ServiceContainer;
}

/**
 * Service provider component
 * Provides service container to children
 */
export function ServiceProvider({ children, container }: ServiceProviderProps) {
  const containerRef = useRef(container || getServiceContainer());
  
  // Cleanup on unmount
  useEffect(() => {
    return () => {
      containerRef.current.disposeAll();
    };
  }, []);
  
  return (
    <ServiceContainerContext.Provider value={containerRef.current}>
      {children}
    </ServiceContainerContext.Provider>
  );
}

// ============================================================================
// Hooks
// ============================================================================

/**
 * Get service container from context
 */
function useServiceContainer(): ServiceContainer {
  const container = useContext(ServiceContainerContext);
  return container || getServiceContainer();
}

/**
 * Use a service with automatic lifecycle management
 * 
 * @example
 * ```tsx
 * function MyComponent() {
 *   const { service, status, error } = useService<MyService>('myService');
 *   
 *   if (status === 'initializing') return <Loading />;
 *   if (status === 'error') return <Error error={error} />;
 *   
 *   return <div>{service.getData()}</div>;
 * }
 * ```
 */
export function useService<T>(serviceName: string): {
  service: T | null;
  status: ServiceStatus;
  error: Error | null;
  reload: () => void;
} {
  const container = useServiceContainer();
  const [service, setService] = useState<T | null>(null);
  const [status, setStatus] = useState<ServiceStatus>('uninitialized');
  const [error, setError] = useState<Error | null>(null);
  const mountedRef = useRef(true);
  
  const loadService = useCallback(async () => {
    if (!mountedRef.current) return;
    
    setStatus('initializing');
    setError(null);
    
    try {
      const instance = await container.get<T>(serviceName);
      
      if (mountedRef.current) {
        setService(instance);
        setStatus('ready');
      }
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err : new Error(String(err)));
        setStatus('error');
      }
    }
  }, [container, serviceName]);
  
  useEffect(() => {
    mountedRef.current = true;
    loadService();
    
    return () => {
      mountedRef.current = false;
    };
  }, [loadService]);
  
  return {
    service,
    status,
    error,
    reload: loadService,
  };
}

/**
 * Get service status
 */
export function useServiceStatus(serviceName: string): ServiceStatus {
  const container = useServiceContainer();
  const [status, setStatus] = useState<ServiceStatus>(() => 
    container.getStatus(serviceName) || 'uninitialized'
  );
  
  useEffect(() => {
    // Poll status (simple implementation)
    const interval = setInterval(() => {
      const currentStatus = container.getStatus(serviceName);
      if (currentStatus && currentStatus !== status) {
        setStatus(currentStatus);
      }
    }, 100);
    
    return () => clearInterval(interval);
  }, [container, serviceName, status]);
  
  return status;
}
