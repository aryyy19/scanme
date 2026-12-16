import { createContext, useContext, useEffect, useState } from "react";
import { api } from "../utils/api";
const AuthContext = createContext(null);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!localStorage.getItem("scanme_token")) {
      setLoading(false);
      return;
    }
    api
      .get("/me")
      .then((r) => setUser(r.data))
      .catch(() => localStorage.removeItem("scanme_token"))
      .finally(() => setLoading(false));
  }, []);
  function accept(data) {
    localStorage.setItem("scanme_token", data.token);
    setUser(data.user);
  }
  async function logout() {
    try {
      await api.post("/logout");
    } finally {
      localStorage.removeItem("scanme_token");
      setUser(null);
    }
  }
  return (
    <AuthContext.Provider value={{ user, loading, accept, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
export const useAuth = () => useContext(AuthContext);
