import { useState, useCallback } from 'react';
import axios from 'axios';
import { AuthContext, type AuthProviderProps } from './authState';

export function AuthProvider({ children }: AuthProviderProps) {
    const [token, setToken] = useState<string | null>(() => localStorage.getItem('jwt'));

    const login = useCallback((t: string) => {
        localStorage.setItem('jwt', t);
        setToken(t);
    }, []);

    const logout = useCallback(() => {
        // Best-effort: revoke the httpOnly refresh token cookie on the server
        axios.post('/api/auth/logout', null, { withCredentials: true }).catch(() => { });
        localStorage.removeItem('jwt');
        setToken(null);
    }, []);

    return (
        <AuthContext.Provider value={{ token, isAuthenticated: !!token, login, logout }}>
            {children}
        </AuthContext.Provider>
    );
}
