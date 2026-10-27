import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthContext } from './useAuth';
import { api } from '../api';
import { tokenStore } from '../api/http';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // Solo "cargando" si hay un token guardado que validar
  const [loading, setLoading] = useState(() => Boolean(tokenStore.get()));

  useEffect(() => {
    if (!tokenStore.get()) return;
    api.me()
      .then(setUser)
      .catch(() => tokenStore.clear())
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const onUnauthorized = () => setUser(null);
    window.addEventListener('ss:unauthorized', onUnauthorized);
    return () => window.removeEventListener('ss:unauthorized', onUnauthorized);
  }, []);

  const startSession = useCallback(({ token, user: u }) => {
    tokenStore.set(token);
    setUser(u);
    return u;
  }, []);

  const value = useMemo(() => ({
    user,
    loading,
    setUser,
    login: async (credentials) => startSession(await api.login(credentials)),
    faceLogin: async (data) => startSession(await api.faceLogin(data)),
    logout: () => {
      tokenStore.clear();
      setUser(null);
    },
  }), [user, loading, startSession]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
