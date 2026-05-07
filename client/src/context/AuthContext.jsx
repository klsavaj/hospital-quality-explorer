import { createContext, useContext, useState } from "react";

const AuthContext = createContext(null);

function isTokenExpired(token) {
  try {
    const payload = JSON.parse(atob(token.split(".")[1]));
    return payload.exp * 1000 < Date.now();
  } catch {
    return true;
  }
}

function loadAuth() {
  const token = localStorage.getItem("token");
  if (!token || isTokenExpired(token)) {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    return { token: null, user: null };
  }
  const user = localStorage.getItem("user");
  return { token, user: user ? JSON.parse(user) : null };
}

export function AuthProvider({ children }) {
  const [{ token, user }, setAuth] = useState(loadAuth);

  function login(tokenValue, userValue) {
    localStorage.setItem("token", tokenValue);
    localStorage.setItem("user", JSON.stringify(userValue));
    setAuth({ token: tokenValue, user: userValue });
  }

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setAuth({ token: null, user: null });
  }

  function updateUser(partial) {
    setAuth((prev) => {
      if (!prev.user) return prev;
      const next = { ...prev.user, ...partial };
      localStorage.setItem("user", JSON.stringify(next));
      return { ...prev, user: next };
    });
  }

  return (
    <AuthContext.Provider value={{ token, user, login, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
