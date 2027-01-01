import { createContext, useContext, useEffect, useMemo, useState } from "react";

import { api, clearTokens, getStoredTokens, saveTokens } from "./api.js";
import { fetchCurrentUser } from "./library.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      if (!getStoredTokens()?.access) {
        setLoading(false);
        return;
      }

      try {
        const profile = await fetchCurrentUser();
        if (active) {
          setUser(profile);
        }
      } catch (error) {
        if (active && [401, 403].includes(error.response?.status)) {
          clearTokens();
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    function expireSession() {
      setUser(null);
    }

    window.addEventListener("classvault:auth-expired", expireSession);
    return () => window.removeEventListener("classvault:auth-expired", expireSession);
  }, []);

  async function login(credentials) {
    const response = await api.post("/token/", credentials);
    const { access, refresh } = response.data || {};

    if (!access || !refresh) {
      throw new Error("The login response did not include the expected JWT token pair.");
    }

    saveTokens(access, refresh);

    try {
      const profile = await fetchCurrentUser();
      setUser(profile);
      return profile;
    } catch (error) {
      clearTokens();
      throw error;
    }
  }

  function logout() {
    clearTokens();
    setUser(null);
  }

  function updateUser(profile) {
    setUser(profile);
  }

  const value = useMemo(
    () => ({ user, loading, login, logout, updateUser }),
    [user, loading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }

  return context;
}
