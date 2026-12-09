import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiFetch, API_BASE_URL } from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState('');
  const [licenseClass, setLicenseClassState] = useState(
    () => 'Clase B'
  );

  const setLicenseClass = (cls) => {
    if (user?.id) localStorage.setItem(`selectedLicenseClass:${user.id}`, cls);
    setLicenseClassState(cls);
  };

  const refreshUser = useCallback(async () => {
    const currentToken = localStorage.getItem('token');
    if (!currentToken) return null;
    try {
      const userData = await apiFetch('/users/me');
      if (localStorage.getItem('token') !== currentToken) return null;
      setSessionError('');
      setUser(userData);
      const savedClass = localStorage.getItem(`selectedLicenseClass:${userData.id}`);
      setLicenseClassState(['Clase B', 'Clase C'].includes(savedClass) ? savedClass : (userData.license_class || 'Clase B'));
      return userData;
    } catch (err) {
      if (localStorage.getItem('token') !== currentToken) return null;
      if (err.status === 401) {
        localStorage.removeItem('token');
        setToken(null);
        setUser(null);
        setSessionError('');
      } else {
        setSessionError(err.message);
      }
      return null;
    }
  }, []);

  useEffect(() => {
    if (!token) {
      setUser(null);
      setSessionError('');
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    refreshUser().finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [token, refreshUser]);

  useEffect(() => {
    function expireSession() {
      localStorage.removeItem('token');
      setToken(null);
      setUser(null);
      setSessionError('');
    }
    window.addEventListener('vialapp:session-expired', expireSession);
    return () => window.removeEventListener('vialapp:session-expired', expireSession);
  }, []);

  const login = async (usernameOrEmail, password) => {
    const formData = new URLSearchParams();
    formData.append('username', usernameOrEmail);
    formData.append('password', password);

    const res = await fetch(`${API_BASE_URL}/users/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: formData,
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || 'Credenciales incorrectas');
    }

    const data = await res.json();
    localStorage.setItem('token', data.access_token);
    setSessionError('');
    setLoading(true);
    setToken(data.access_token);
  };

  const register = async ({ username, email, password, license_class }) => {
    await apiFetch('/users/', {
      method: 'POST',
      body: JSON.stringify({ username, email, password, license_class }),
    });
    await login(email, password);
  };

  const logout = () => {
    localStorage.removeItem('token');
    setToken(null);
    setUser(null);
    setSessionError('');
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        sessionError,
        login,
        register,
        logout,
        refreshUser,
        licenseClass,
        setLicenseClass,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
