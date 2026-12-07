import { useEffect, useState } from "react";
import { IconMoon, IconSun } from "./components/icons";
import { useI18n } from "./i18n";

type Mode = "light" | "dark" | "system";
const KEY = "qalam.theme";

function read(): Mode {
  try { return (localStorage.getItem(KEY) as Mode) || "system"; } catch { return "system"; }
}

const media = () => window.matchMedia("(prefers-color-scheme: dark)");

/** Применяет тему к <html>. Тот же код есть инлайн в index.html — чтобы не было «вспышки» светлой темы. */
export function applyTheme(mode: Mode = read()) {
  const dark = mode === "dark" || (mode === "system" && media().matches);
  document.documentElement.classList.toggle("dark", dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0E0A19" : "#7C3AED");
  return dark;
}

/** Переключатель «светлая / тёмная». По умолчанию — как в системе; выбор сохраняется. */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const { t } = useI18n();
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));

  useEffect(() => {
    const m = media();
    const onChange = () => { if (read() === "system") setDark(applyTheme("system")); };
    m.addEventListener("change", onChange);
    return () => m.removeEventListener("change", onChange);
  }, []);

  const toggle = () => {
    const next: Mode = dark ? "light" : "dark";
    try { localStorage.setItem(KEY, next); } catch { /* хранилище недоступно */ }
    setDark(applyTheme(next));
  };

  return (
    <button type="button" onClick={toggle} className={`btn-icon ${className}`} aria-label={dark ? t("theme.light") : t("theme.dark")} title={dark ? t("theme.light") : t("theme.dark")}>
      {dark ? <IconSun className="h-5 w-5" /> : <IconMoon className="h-5 w-5" />}
    </button>
  );
}
