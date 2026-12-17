import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  clearAuthToken,
  demoLogin as apiDemoLogin,
  getAuthToken,
  getMe,
  login as apiLogin,
  register as apiRegister,
} from '../services/api';
import type { AuthUser, LoginPayload, RegisterPayload } from '../types/documind';

export type AuthModalMode = 'signin' | 'register';

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isCheckingAuth: boolean;
  isAuthModalOpen: boolean;
  authModalMode: AuthModalMode;
  openAuthModal: (mode?: AuthModalMode) => void;
  closeAuthModal: () => void;
  setAuthModalMode: (mode: AuthModalMode) => void;
  login: (payload: LoginPayload) => Promise<AuthUser>;
  register: (payload: RegisterPayload) => Promise<AuthUser>;
  demoLogin: () => Promise<AuthUser>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState<boolean>(() => Boolean(getAuthToken()));
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('signin');

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setIsCheckingAuth(false);
      return;
    }
    let cancelled = false;
    getMe()
      .then((me) => {
        if (!cancelled) setUser(me);
      })
      .catch(() => {
        clearAuthToken();
        if (!cancelled) setUser(null);
      })
      .finally(() => {
        if (!cancelled) setIsCheckingAuth(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const openAuthModal = useCallback((mode: AuthModalMode = 'signin') => {
    setAuthModalMode(mode);
    setIsAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setIsAuthModalOpen(false);
  }, []);

  const login = useCallback(async (payload: LoginPayload): Promise<AuthUser> => {
    const res = await apiLogin(payload);
    setUser(res.user);
    setIsAuthModalOpen(false);
    return res.user;
  }, []);

  const register = useCallback(async (payload: RegisterPayload): Promise<AuthUser> => {
    const res = await apiRegister(payload);
    setUser(res.user);
    setIsAuthModalOpen(false);
    return res.user;
  }, []);

  const demoLogin = useCallback(async (): Promise<AuthUser> => {
    const res = await apiDemoLogin();
    setUser(res.user);
    setIsAuthModalOpen(false);
    return res.user;
  }, []);

  const logout = useCallback(() => {
    clearAuthToken();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isCheckingAuth,
        isAuthModalOpen,
        authModalMode,
        openAuthModal,
        closeAuthModal,
        setAuthModalMode,
        login,
        register,
        demoLogin,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
