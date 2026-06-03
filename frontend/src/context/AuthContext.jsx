import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import axios from 'axios';

const AuthContext = createContext(null);

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};

export function AuthProvider({ children }) {
  const [user, setUser]               = useState(null);
  const [token, setToken]             = useState(() => localStorage.getItem('hpdn_token'));
  const [isAuthenticated, setIsAuth]  = useState(false);
  const [isLoading, setIsLoading]     = useState(true);

  // Set axios default Authorization header whenever token changes
  useEffect(() => {
    if (token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    } else {
      delete axios.defaults.headers.common['Authorization'];
    }
  }, [token]);

  // On mount: validate token with backend
  const validateToken = useCallback(async (tok) => {
    if (!tok) {
      setIsLoading(false);
      return;
    }
    try {
      axios.defaults.headers.common['Authorization'] = `Bearer ${tok}`;
      const res = await axios.get('http://localhost:5000/api/auth/me');
      const userData = res.data?.data || res.data;
      setUser(userData);
      setIsAuth(true);
    } catch {
      localStorage.removeItem('hpdn_token');
      setToken(null);
      setUser(null);
      setIsAuth(false);
      delete axios.defaults.headers.common['Authorization'];
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    validateToken(token);
  }, []); // eslint-disable-line

  const login = async (email, password) => {
    const res = await axios.post('http://localhost:5000/api/auth/login', { email, password });
    const payload = res.data?.data || res.data;
    const { token: tok, user: u } = payload;
    localStorage.setItem('hpdn_token', tok);
    setToken(tok);
    setUser(u);
    setIsAuth(true);
    return payload;
  };

  const register = async (username, email, password) => {
    const res = await axios.post('http://localhost:5000/api/auth/register', { username, email, password });
    return res.data;
  };

  const logout = () => {
    localStorage.removeItem('hpdn_token');
    setToken(null);
    setUser(null);
    setIsAuth(false);
    delete axios.defaults.headers.common['Authorization'];
  };

  return (
    <AuthContext.Provider value={{ user, token, isAuthenticated, isLoading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export default AuthContext;
