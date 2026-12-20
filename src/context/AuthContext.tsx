import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  apiFetch,
  getAuthToken,
  setAuthToken,
  type PaymentRecord,
  type PublicInfo,
  type UserProfile,
} from '../lib/api';

interface AuthContextValue {
  user: UserProfile | null;
  latestPayment: PaymentRecord | null;
  publicInfo: PublicInfo | null;
  loadingInfo: boolean;
  setSession: (token: string, user: UserProfile, latestPayment?: PaymentRecord | null) => void;
  refreshMe: () => Promise<UserProfile | null>;
  refreshPublicInfo: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [latestPayment, setLatestPayment] = useState<PaymentRecord | null>(null);
  const [publicInfo, setPublicInfo] = useState<PublicInfo | null>(null);
  const [loadingInfo, setLoadingInfo] = useState(true);

  const refreshPublicInfo = useCallback(async () => {
    try {
      const info = await apiFetch<PublicInfo>('/api/public/info');
      setPublicInfo(info);
    } catch (err) {
      console.error('Failed to load public info:', err);
    } finally {
      setLoadingInfo(false);
    }
  }, []);

  const refreshMe = useCallback(async () => {
    if (!getAuthToken()) return null;
    try {
      const data = await apiFetch<{ user: UserProfile; latestPayment: PaymentRecord | null }>('/api/auth/me');
      setUser(data.user);
      setLatestPayment(data.latestPayment || null);
      return data.user;
    } catch {
      setAuthToken(null);
      setUser(null);
      setLatestPayment(null);
      return null;
    }
  }, []);

  useEffect(() => {
    refreshPublicInfo();
  }, [refreshPublicInfo]);

  const setSession = useCallback((token: string, nextUser: UserProfile, nextPayment: PaymentRecord | null = null) => {
    setAuthToken(token);
    setUser(nextUser);
    setLatestPayment(nextPayment);
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore network errors on logout
    }
    setAuthToken(null);
    setUser(null);
    setLatestPayment(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        latestPayment,
        publicInfo,
        loadingInfo,
        setSession,
        refreshMe,
        refreshPublicInfo,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
