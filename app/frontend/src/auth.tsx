import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api, type User } from "./api";

interface AuthCtx {
  user: User | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (data: { email: string; password: string; name: string; role: "designer" | "customer"; consent: true }) => Promise<User>;
  logout: () => void;
}

const Ctx = createContext<AuthCtx>(null as unknown as AuthCtx);

function store(tok: string | null) {
  try {
    if (tok) localStorage.setItem("qalam.token", tok);
    else localStorage.removeItem("qalam.token");
  } catch { /* хранилище недоступно */ }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    api<User>("/api/auth/me")
      .then(setUser)
      .catch(() => store(null))
      .finally(() => setReady(true));
  }, []);

  const apply = (r: { access_token: string; user: User }) => {
    store(r.access_token);
    setUser(r.user);
    return r.user;
  };

  const value: AuthCtx = {
    user,
    ready,
    login: async (email, password) => apply(await api("/api/auth/login", { method: "POST", json: { email, password } })),
    register: async (data) => apply(await api("/api/auth/register", { method: "POST", json: data })),
    logout: () => {
      store(null);
      setUser(null);
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
