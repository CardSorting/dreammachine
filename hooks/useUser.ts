import { useAuth } from './useAuth';
import type { Profile } from '@/lib/neon/types';

export function useUser() {
  const { user, profile, loading } = useAuth();

  return {
    user,
    profile: profile as Profile | null,
    loading,
    isAuthenticated: !!user,
  };
}

