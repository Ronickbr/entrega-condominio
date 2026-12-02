import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { api } from '../lib/api';
import { Usuario } from '../types';

interface AuthContextType {
  usuario: Usuario | null;
  loading: boolean;
  login: (email: string, senha: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  isAuthenticated: boolean;
  hasPapel: (...papeis: string[]) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const initAuth = async () => {
      localStorage.removeItem('token');
      try { const response = await api.get('/auth/me'); setUsuario(response.data); } catch { setUsuario(null); }
      setLoading(false);
    };
    initAuth();
  }, []);

  const login = async (email: string, senha: string) => {
    const response = await api.post('/auth/login', { email, senha });
    setUsuario(response.data.usuario);
  };

  const logout = async () => {
    await api.post('/auth/logout');
    setUsuario(null);
  };

  const hasPapel = (...papeis: string[]) => {
    return usuario ? papeis.includes(usuario.papel) : false;
  };

  const refreshUser = async () => {
    const response = await api.get('/auth/me');
    setUsuario(response.data);
  };

  return (
    <AuthContext.Provider value={{
      usuario,
      loading,
      login,
      logout,
      refreshUser,
      isAuthenticated: !!usuario,
      hasPapel,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth deve ser usado dentro de AuthProvider');
  }
  return context;
}
