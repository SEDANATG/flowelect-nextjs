'use client';

import { useState, useEffect, useCallback, createContext, useContext } from 'react';
import { api } from '@/lib/api';

interface AuthUser {
  hcte_code: string;
  phone: string;
}

interface AuthContextType {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (hcteCode: string, otp: string) => Promise<boolean>;
  requestOtp: (hcteCode: string, checkOnly?: boolean, channel?: 'sms' | 'whatsapp') => Promise<{ success: boolean; message: string; masked_phone?: string; [key: string]: unknown }>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    api.getProfile()
      .then((result) => {
        if (!mounted) return;
        if (result.success && result.data) {
          setUser({
            hcte_code: result.data.hcte_code,
            phone: result.data.phone,
          });
        }
      })
      .catch(() => {
        if (mounted) setUser(null);
      })
      .finally(() => {
        if (mounted) setIsLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const requestOtp = useCallback(async (hcteCode: string, checkOnly = false, channel?: 'sms' | 'whatsapp') => {
    try {
      const result = await api.requestOtp(hcteCode, checkOnly, channel);
      return {
        ...result,
        success: result.success,
        message: result.message || '',
        masked_phone: result.masked_phone,
      };
    } catch (error: unknown) {
      const axiosError = error as { response?: { data?: { message?: string } } };
      return {
        success: false,
        message: axiosError.response?.data?.message || 'Identifiant HCTE introuvable.',
      };
    }
  }, []);

  const login = useCallback(async (hcteCode: string, otp: string) => {
    try {
      const result = await api.verifyOtp(hcteCode, otp);
      if (result.success && result.user) {
        setUser(result.user);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, []);

  const logout = useCallback(() => {
    api.clearTokens();
    setUser(null);
  }, []);

  const value = {
    user,
    isAuthenticated: !!user,
    isLoading,
    login,
    requestOtp,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
