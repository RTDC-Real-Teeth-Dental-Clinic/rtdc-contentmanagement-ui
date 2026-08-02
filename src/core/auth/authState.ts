import { createContext, useContext, useMemo } from 'react';
import type { ReactNode } from 'react';

export interface AuthState {
    token: string | null;
    isAuthenticated: boolean;
    login: (token: string) => void;
    logout: () => void;
}

export const AuthContext = createContext<AuthState | null>(null);

export function parseJwtPayload(token: string): Record<string, string> {
    try {
        return JSON.parse(atob(token.split('.')[1]));
    } catch {
        return {};
    }
}

export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
    return ctx;
}

export function useJwtClaims(): Record<string, string> {
    const { token } = useAuth();
    return useMemo(() => (token ? parseJwtPayload(token) : {}), [token]);
}

export type AuthProviderProps = { children: ReactNode };
