import React, { useEffect, useState, type ReactNode } from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Link, NavLink, Navigate, Route, Routes, useLocation } from "react-router-dom";
import "./index.css";
import { AuthProvider, useAuth } from "./auth";
import { I18nProvider, useI18n } from "./i18n";
import { IconClose, IconHeart, IconMenu, IconPlus } from "./components/icons";
import { NotificationBell } from "./components/Notifications";
import { ToastProvider } from "./components/toast";
import { Avatar } from "./components/ui";
import { FavoritesProvider } from "./favorites";
import Account from "./pages/Account";
import Admin from "./pages/Admin";
import Catalog from "./pages/Catalog";
import CustomerPage from "./pages/CustomerPage";
import DesignerPage from "./pages/DesignerPage";
import Favorites from "./pages/Favorites";
import Home from "./pages/Home";
import { Login, Register } from "./pages/Auth";
import MyOrders from "./pages/MyOrders";
import NewOrder from "./pages/NewOrder";
import OrderPage from "./pages/OrderPage";
import Orders from "./pages/Orders";
import Privacy from "./pages/Privacy";
import Profile from "./pages/Profile";
import { ThemeToggle } from "./theme";

function LangSwitch() {
  const { lang, setLang } = useI18n();
  return (
    <div className="flex rounded-xl bg-slate-100 p-0.5 text-xs font-bold" role="group" aria-label="Язык / Тіл">
      {(["kk", "ru"] as const).map((l) => (
        <button key={l} onClick={() => setLang(l)} aria-pressed={lang === l}
          className={`min-h-8 rounded-[10px] px-2.5 uppercase transition ${lang === l ? "bg-surface text-ink shadow-sm" : "text-ink-mute hover:text-ink"}`}>{l}</button>
      ))}
    </div>
  );
}

function Header() {
  const { t } = useI18n();
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => { setOpen(false); }, [loc.pathname]); // мобильное меню закрывается при переходе

  const links = [
    { to: "/designers", label: t("nav.designers"), show: true },
    { to: "/orders", label: t("nav.orders"), show: true, end: true },
    { to: "/me/orders", label: t("nav.myOrders"), show: !!user },
    { to: "/me/favorites", label: t("nav.favorites"), show: !!user, mobileOnly: true },
    { to: "/me/profile", label: t("nav.profile"), show: user?.role === "designer" },
    { to: "/admin", label: t("nav.admin"), show: user?.role === "admin" },
    { to: "/me/account", label: t("nav.account"), show: !!user },
  ].filter((l) => l.show);
  const desktopLinks = links.filter((l) => !("mobileOnly" in l));
  const canPost = !user || user.role === "customer";
  const cls = ({ isActive }: { isActive: boolean }) =>
    `rounded-xl px-3 py-2 text-sm font-medium transition ${isActive ? "bg-brand-50 text-brand-700" : "text-ink-soft hover:bg-slate-100 hover:text-ink"}`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-surface/85 backdrop-blur-lg">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
        <Link to="/" className="flex items-center gap-2 font-display text-xl font-extrabold tracking-tight">
          <img src="/favicon.svg" alt="" className="h-8 w-8" /> <span className="hidden min-[400px]:inline">Qalam</span>
        </Link>
        <nav className="ml-4 hidden items-center gap-1 lg:flex" aria-label="Основная навигация">
          {desktopLinks.map((l) => <NavLink key={l.to} to={l.to} end={l.end} className={cls}>{l.label}</NavLink>)}
        </nav>
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <LangSwitch />
          <ThemeToggle />
          {user && (
            <NavLink to="/me/favorites" className={({ isActive }) => `btn-icon hidden sm:inline-flex ${isActive ? "bg-accent-50 text-accent-600" : ""}`} aria-label={t("nav.favorites")} title={t("nav.favorites")}>
              <IconHeart className="h-5 w-5" />
            </NavLink>
          )}
          <NotificationBell />
          {canPost && (
            <Link to="/orders/new" className="btn-primary hidden sm:inline-flex">
              <IconPlus className="h-4 w-4" /> {t("nav.newOrder")}
            </Link>
          )}
          {user ? (
            <div className="hidden items-center gap-2 lg:flex">
              <span className="flex items-center gap-2 text-sm font-medium text-ink-soft"><Avatar name={user.name} size="sm" /><span className="max-w-32 truncate">{user.name}</span></span>
              <button className="btn-ghost btn-sm" onClick={logout}>{t("nav.logout")}</button>
            </div>
          ) : (
            <div className="hidden items-center gap-2 lg:flex">
              <Link to="/login" className="btn-ghost">{t("nav.login")}</Link>
              <Link to="/register" className="btn-secondary">{t("nav.register")}</Link>
            </div>
          )}
          <button className="btn-ghost h-10 w-10 p-0 lg:hidden" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={t("nav.menu")}>
            {open ? <IconClose className="h-5 w-5" /> : <IconMenu className="h-5 w-5" />}
          </button>
        </div>
      </div>
      {open && (
        <div className="animate-fade-up border-t border-slate-200/70 bg-surface px-4 pb-5 pt-3 lg:hidden">
          <nav className="flex flex-col gap-1" aria-label={t("nav.menu")}>
            {links.map((l) => <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => `${cls({ isActive })} py-3 text-base`}>{l.label}</NavLink>)}
          </nav>
          <div className="mt-4 grid gap-2">
            {canPost && <Link to="/orders/new" className="btn-primary btn-lg sm:hidden"><IconPlus className="h-4 w-4" /> {t("nav.newOrder")}</Link>}
            {user ? (
              <button className="btn-ghost btn-lg" onClick={logout}>{t("nav.logout")} · {user.name}</button>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link to="/login" className="btn-ghost btn-lg">{t("nav.login")}</Link>
                <Link to="/register" className="btn-secondary btn-lg">{t("nav.register")}</Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

function Footer() {
  const { t } = useI18n();
  return (
    <footer className="mt-16 border-t border-slate-200/70 bg-surface">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-[2fr_1fr_1fr]">
        <div className="space-y-2">
          <Link to="/" className="flex items-center gap-2 font-display text-lg font-extrabold"><img src="/favicon.svg" alt="" className="h-7 w-7" /> Qalam</Link>
          <p className="max-w-sm text-sm text-ink-mute">{t("home.subtitle")}</p>
        </div>
        <nav className="flex flex-col gap-2 text-sm">
          <Link to="/designers" className="text-ink-soft hover:text-brand-700">{t("nav.designers")}</Link>
          <Link to="/orders" className="text-ink-soft hover:text-brand-700">{t("nav.orders")}</Link>
          <Link to="/orders/new" className="text-ink-soft hover:text-brand-700">{t("nav.newOrder")}</Link>
        </nav>
        <nav className="flex flex-col gap-2 text-sm">
          <Link to="/register" className="text-ink-soft hover:text-brand-700">{t("home.forDesignersCta")}</Link>
          <Link to="/privacy" className="text-ink-soft hover:text-brand-700">{t("footer.privacy")}</Link>
        </nav>
      </div>
      <div className="border-t border-slate-100 px-4 py-4 text-center text-xs text-ink-mute">
        {t("footer.note")} · {t("footer.photos")} <a className="link" href="https://unsplash.com/license" target="_blank" rel="noreferrer">Unsplash License</a>
      </div>
    </footer>
  );
}

function RequireAuth({ children, role }: { children: ReactNode; role?: string }) {
  const { user, ready } = useAuth();
  if (!ready) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

function App() {
  return (
    <div className="flex min-h-screen flex-col">
      <ScrollToTop />
      <Header />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-10">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/designers" element={<Catalog />} />
          <Route path="/designers/:id" element={<DesignerPage />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/orders/new" element={<RequireAuth role="customer"><NewOrder /></RequireAuth>} />
          <Route path="/orders/:id" element={<OrderPage />} />
          <Route path="/me/orders" element={<RequireAuth><MyOrders /></RequireAuth>} />
          <Route path="/me/favorites" element={<RequireAuth><Favorites /></RequireAuth>} />
          <Route path="/customers/:id" element={<CustomerPage />} />
          <Route path="/me/profile" element={<RequireAuth role="designer"><Profile /></RequireAuth>} />
          <Route path="/me/account" element={<RequireAuth><Account /></RequireAuth>} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/admin" element={<RequireAuth role="admin"><Admin /></RequireAuth>} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <I18nProvider>
        <AuthProvider>
          <FavoritesProvider>
            <ToastProvider>
              <App />
            </ToastProvider>
          </FavoritesProvider>
        </AuthProvider>
      </I18nProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
