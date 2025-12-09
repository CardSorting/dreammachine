import { useAuth } from './useAuth';
import type { Database } from '../lib/supabase/types';

type Profile = Database['public']['Tables']['profiles']['Row'];

export function useUser() {
  const { user, profile, loading } = useAuth();

  return {
    user,
    profile: profile as Profile | null,
    loading,
    isAuthenticated: !!user,
  };
}

