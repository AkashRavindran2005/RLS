import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import client from '../api/client';

const AuthContext = createContext(null);

/** Decode JWT payload without a library */
function decodeJWT(token) {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
}

/** Check if a token is expired */
function isTokenExpired(token) {
  const payload = decodeJWT(token);
  if (!payload || !payload.exp) return true;
  return Date.now() >= payload.exp * 1000;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState(null);

  // ── Initialize from localStorage on mount ──
  useEffect(() => {
    const storedToken = localStorage.getItem('access_token');
    const storedUser = localStorage.getItem('user');

    if (storedToken && !isTokenExpired(storedToken)) {
      setToken(storedToken);
      if (storedUser) {
        try {
          setUser(JSON.parse(storedUser));
        } catch {
          // If user JSON is corrupt, decode from token
          const payload = decodeJWT(storedToken);
          if (payload) {
            const u = {
              id: payload.sub || payload.user_id,
              email: payload.email || '',
              full_name: payload.full_name || '',
              role: payload.role || 'viewer',
              org_id: payload.org_id || null,
            };
            setUser(u);
            localStorage.setItem('user', JSON.stringify(u));
          }
        }
      } else {
        const payload = decodeJWT(storedToken);
        if (payload) {
          const u = {
            id: payload.sub || payload.user_id,
            email: payload.email || '',
            full_name: payload.full_name || '',
            role: payload.role || 'viewer',
            org_id: payload.org_id || null,
          };
          setUser(u);
          localStorage.setItem('user', JSON.stringify(u));
        }
      }
    } else if (storedToken && isTokenExpired(storedToken)) {
      // Try refreshing
      const refreshToken = localStorage.getItem('refresh_token');
      if (refreshToken) {
        client
          .post('/v1/auth/refresh', { refresh_token: refreshToken })
          .then(({ data }) => {
            localStorage.setItem('access_token', data.access_token);
            if (data.refresh_token) {
              localStorage.setItem('refresh_token', data.refresh_token);
            }
            setToken(data.access_token);
            const payload = decodeJWT(data.access_token);
            if (payload) {
              const u = {
                id: payload.sub || payload.user_id,
                email: payload.email || '',
                full_name: payload.full_name || '',
                role: payload.role || 'viewer',
                org_id: payload.org_id || null,
              };
              setUser(u);
              localStorage.setItem('user', JSON.stringify(u));
            }
          })
          .catch(() => {
            clearAuth();
          });
      } else {
        clearAuth();
      }
    }
    setLoading(false);
  }, []);

  function clearAuth() {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
  }

  // ── Login ──
  const login = useCallback(async (email, password) => {
    setAuthError(null);
    setLoading(true);
    try {
      const { data } = await client.post('/v1/auth/login', { email, password });
      localStorage.setItem('access_token', data.access_token);
      localStorage.setItem('refresh_token', data.refresh_token);
      setToken(data.access_token);

      // Extract user from token payload or response
      const userData = data.user || (() => {
        const payload = decodeJWT(data.access_token);
        return payload
          ? {
              id: payload.sub || payload.user_id,
              email: payload.email || email,
              full_name: payload.full_name || '',
              role: payload.role || 'viewer',
              org_id: payload.org_id || null,
            }
          : null;
      })();

      if (userData) {
        setUser(userData);
        localStorage.setItem('user', JSON.stringify(userData));
      }

      return data;
    } catch (err) {
      const message =
        err.response?.data?.detail ||
        err.response?.data?.message ||
        'Login failed. Please check your credentials.';
      setAuthError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  // ── Register ──
  const register = useCallback(async (formData) => {
    setAuthError(null);
    setLoading(true);
    try {
      const { data } = await client.post('/v1/auth/register', formData);
      return data;
    } catch (err) {
      const message =
        err.response?.data?.detail ||
        err.response?.data?.message ||
        'Registration failed. Please try again.';
      setAuthError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  // ── Logout ──
  const logout = useCallback(() => {
    clearAuth();
    window.location.href = '/login';
  }, []);

  // ── Refresh ──
  const refresh = useCallback(async () => {
    const refreshToken = localStorage.getItem('refresh_token');
    if (!refreshToken) {
      clearAuth();
      return;
    }
    try {
      const { data } = await client.post('/v1/auth/refresh', {
        refresh_token: refreshToken,
      });
      localStorage.setItem('access_token', data.access_token);
      if (data.refresh_token) {
        localStorage.setItem('refresh_token', data.refresh_token);
      }
      setToken(data.access_token);
    } catch {
      clearAuth();
    }
  }, []);

  const isAuthenticated = !!token && !!user;
  const role = user?.role || null;

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated,
        role,
        loading,
        authError,
        setAuthError,
        login,
        register,
        logout,
        refresh,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export default AuthContext;
