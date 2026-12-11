import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, getAuthToken, setAuthToken } from '@/lib/api';

const AuthContext = createContext(undefined);

export function AuthProvider({ children }) {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setProfile(null);
      return null;
    }
    try {
      const data = await apiRequest('/api/auth/me');
      setProfile(data.user);
      return data.user;
    } catch {
      setAuthToken(null);
      setProfile(null);
      return null;
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    refreshProfile().finally(() => {
      if (mounted) setLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, [refreshProfile]);

  const setSessionUser = useCallback((token, user) => {
    setAuthToken(token);
    setProfile(user);
  }, []);

  const signOut = useCallback(async () => {
    setAuthToken(null);
    setProfile(null);
  }, []);

  return (
    <AuthContext.Provider value={{ profile, loading, setSessionUser, refreshProfile, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
