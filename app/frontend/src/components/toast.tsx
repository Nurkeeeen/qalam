import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { IconCheck, IconClose } from "./icons";

type Tone = "success" | "error";
interface Toast { id: number; text: string; tone: Tone }

const Ctx = createContext<(text: string, tone?: Tone) => void>(() => {});

/** Короткие уведомления о результате действия («Отклик отправлен», ошибки) — вместо alert(). */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((text: string, tone: Tone = "success") => {
    const id = Date.now() + Math.random();
    setItems((xs) => [...xs, { id, text, tone }]);
    setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), 3500);
  }, []);
  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-20 z-[60] flex flex-col items-center gap-2 px-4" aria-live="polite">
        {items.map((x) => (
          <div key={x.id} role="status"
            className={`pointer-events-auto flex w-full max-w-sm animate-fade-up items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-white shadow-lift ${x.tone === "success" ? "bg-night" : "bg-rose-600"}`}>
            {x.tone === "success" ? <IconCheck className="h-5 w-5 shrink-0 text-violet-300" /> : <IconClose className="h-5 w-5 shrink-0" />}
            <span className="flex-1">{x.text}</span>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
