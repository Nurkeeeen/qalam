import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, type FavKind, type Favorite } from "./api";
import { useAuth } from "./auth";

interface FavCtx {
  items: Favorite[];
  has: (kind: FavKind, id: number) => boolean;
  /** Возвращает true, если добавлено, false — если убрано. */
  toggle: (kind: FavKind, id: number) => Promise<boolean>;
}

const Ctx = createContext<FavCtx>({ items: [], has: () => false, toggle: async () => false });

/** Избранное пользователя: загружается один раз после входа, сердечки на всех страницах синхронны. */
export function FavoritesProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [items, setItems] = useState<Favorite[]>([]);

  useEffect(() => {
    if (!user) { setItems([]); return; }
    api<Favorite[]>("/api/favorites").then(setItems).catch(() => setItems([]));
  }, [user]);

  const has = useCallback((kind: FavKind, id: number) => items.some((f) => f.kind === kind && f.target_id === id), [items]);

  const toggle = useCallback(async (kind: FavKind, id: number) => {
    if (has(kind, id)) {
      setItems((xs) => xs.filter((f) => !(f.kind === kind && f.target_id === id))); // оптимистично
      await api(`/api/favorites/${kind}/${id}`, { method: "DELETE" });
      return false;
    }
    setItems((xs) => [{ kind, target_id: id }, ...xs]);
    await api("/api/favorites", { method: "POST", json: { kind, target_id: id } });
    return true;
  }, [has]);

  return <Ctx.Provider value={{ items, has, toggle }}>{children}</Ctx.Provider>;
}

export const useFavorites = () => useContext(Ctx);
