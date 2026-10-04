import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User, ServerHealth, ToastMessage, ToastType } from '../types';
import { getBaseApiUrl, setBaseApiUrl as saveBaseApiUrl, checkServerHealth } from '../services/api';

interface AuthContextType {
  user: User | null;
  login: (user: User) => void;
  logout: () => void;
  updateUser: (user: User) => void;
  apiUrl: string;
  updateApiUrl: (url: string) => void;
  serverHealth: ServerHealth | null;
  isCheckingHealth: boolean;
  refreshHealth: () => Promise<void>;
  toasts: ToastMessage[];
  showToast: (message: string, type?: ToastType) => void;
  removeToast: (id: string) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const USER_STORAGE_KEY = 'taskflow_auth_user';

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem(USER_STORAGE_KEY);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return null;
      }
    }
    return null;
  });

  const [apiUrl, setApiUrlState] = useState<string>(getBaseApiUrl());
  const [serverHealth, setServerHealth] = useState<ServerHealth | null>(null);
  const [isCheckingHealth, setIsCheckingHealth] = useState<boolean>(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Toast dispatcher
  const showToast = (message: string, type: ToastType = 'info') => {
    const id = `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    setToasts((prev) => [...prev, { id, type, message }]);

    setTimeout(() => {
      removeToast(id);
    }, 4500);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Check health of backend
  const refreshHealth = async () => {
    setIsCheckingHealth(true);
    try {
      const health = await checkServerHealth();
      setServerHealth(health);
    } catch (err: any) {
      setServerHealth({
        status: 'offline',
        backend: 'disconnected'
      });
    } finally {
      setIsCheckingHealth(false);
    }
  };

  useEffect(() => {
    refreshHealth();
    const interval = setInterval(refreshHealth, 15000);
    return () => clearInterval(interval);
  }, [apiUrl]);

  const login = (userData: User) => {
    setUser(userData);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(userData));
    showToast(`¡Bienvenido de nuevo, ${userData.username}!`, 'success');
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem(USER_STORAGE_KEY);
    showToast('Has cerrado sesión correctamente', 'info');
  };

  const updateUser = (userData: User) => {
    setUser(userData);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(userData));
  };

  const updateApiUrl = (newUrl: string) => {
    saveBaseApiUrl(newUrl);
    setApiUrlState(getBaseApiUrl());
    showToast(`Servidor configurado a: ${newUrl || 'Valor por defecto'}`, 'info');
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        login,
        logout,
        updateUser,
        apiUrl,
        updateApiUrl,
        serverHealth,
        isCheckingHealth,
        refreshHealth,
        toasts,
        showToast,
        removeToast
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
