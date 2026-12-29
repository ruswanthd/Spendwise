import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { authAPI, setMemoryCsrfToken, setOnUnauthorized } from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const { data } = await authAPI.me();
      setUser(data);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setOnUnauthorized(() => {
      setUser(null);
      setMemoryCsrfToken(null);
    });
    refreshUser();
  }, [refreshUser]);

  const login = useCallback(async (credentials) => {
    const { data } = await authAPI.login(credentials);
    setMemoryCsrfToken(data.csrf_token);
    setUser(data.user);
    return data;
  }, []);

  const register = useCallback(async (payload) => {
    const { data } = await authAPI.register(payload);
    setMemoryCsrfToken(data.csrf_token);
    setUser(data.user);
    return data;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authAPI.logout();
    } catch {
      // Clear local state regardless of network hiccup
    } finally {
      setMemoryCsrfToken(null);
      setUser(null);
    }
  }, []);

  const updateUser = useCallback((updated) => {
    setUser(updated);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        currency: user?.currency || "INR",
        login,
        register,
        logout,
        refreshUser,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
