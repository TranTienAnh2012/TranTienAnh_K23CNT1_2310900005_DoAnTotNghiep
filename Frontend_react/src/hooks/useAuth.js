import React, { useState, useEffect, createContext, useContext } from 'react';
import { authService } from '../services/authService';
import toast from '../utils/notify';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => authService.getSavedUser());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function checkAuth() {
      const token = localStorage.getItem('smartedu_token');
      if (token) {
        try {
          const res = await authService.getCurrentUser();
          if (res?.success && res?.data) {
            setUser(res.data);
            localStorage.setItem('smartedu_user', JSON.stringify(res.data));
          } else {
            authService.logout();
            setUser(null);
          }
        } catch (error) {
          console.warn('Lỗi kiểm tra phiên xác thực:', error.message);
          authService.logout();
          setUser(null);
        }
      } else {
        authService.logout();
        setUser(null);
      }
      setLoading(false);
    }
    checkAuth();
  }, []);

  const login = async (username, password) => {
    const res = await authService.login(username, password);
    if (res.success && res.data?.user) {
      setUser(res.data.user);
    }
    return res;
  };

  const loginFace = async (formDataOrPayload) => {
    const res = await authService.loginFace(formDataOrPayload);
    if (res.success && res.data?.user) {
      setUser(res.data.user);
    }
    return res;
  };

  const clearSession = () => {
    authService.logout();
    setUser(null);
  };

  const logout = () => {
    authService.logout();
    setUser(null);
    toast.flash('success', 'Đã đăng xuất khỏi hệ thống.');
    window.location.href = '/';
  };

  const hasToken = Boolean(typeof window !== 'undefined' && localStorage.getItem('smartedu_token'));
  const verifiedUser = hasToken ? user : null;

  return React.createElement(
    AuthContext.Provider,
    {
      value: {
        user: verifiedUser,
        loading,
        login,
        loginFace,
        checkFaceAccount: authService.checkFaceAccount,
        logout,
        clearSession,
        isAuthenticated: Boolean(verifiedUser)
      }
    },
    children
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
