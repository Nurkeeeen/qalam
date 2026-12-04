import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Link, MemoryRouter, NavLink, Navigate, Route, Routes } from "react-router-dom";
import "./index.css";
import { AuthProvider, useAuth } from "./auth";
import { I18nProvider, useI18n } from "./i18n";
import Account from "./pages/Account";
import Admin from "./pages/Admin";
import Catalog from "./pages/Catalog";
import DesignerPage from "./pages/DesignerPage";
import Home from "./pages/Home";
import { Login, Register } from "./pages/Auth";
import MyOrders from "./pages/MyOrders";
import NewOrder from "./pages/NewOrder";
import OrderPage from "./pages/OrderPage";
import Orders from "./pages/Orders";
import Privacy from "./pages/Privacy";
import Profile from "./pages/Profile";
import type { ReactNode } from "react";
import { DEMO } from "./api";
import DemoBar from "./demo/DemoBar";

const LOGO = "data:image/svg+xml," + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#1f8a7e"/><path d="M9 23 L21 7 L24 10 L12 26 L8 27 Z" fill="#f2b544"/></svg>',
);
// В демо-сборке (страница в iframe) адресная строка недоступна — маршруты держим в памяти
const Router = DEMO ? MemoryRouter : BrowserRouter;

function Header() {
  const { t, lang, setLang } = useI18n();
  const { user, logout } = useAuth();
  const nav = ({ isActive }: { isActive: boolean }) =>
    `rounded-lg px-3 py-2 text-sm font-medium ${isActive ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:text-ink"}`;
  return (
    <header className="z-40 sm:sticky sm:top-0 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-3">
        <Link to="/" className="mr-4 flex items-center gap-2 text-xl font-bold">
          <img src={LOGO} alt="" className="h-7 w-7" /> Qalam
        </Link>
        <nav className="flex flex-wrap gap-1">
          <NavLink to="/designers" className={nav}>{t("nav.designers")}</NavLink>
          <NavLink to="/orders" end className={nav}>{t("nav.orders")}</NavLink>
          {user?.role === "customer" && <NavLink to="/orders/new" className={nav}>{t("nav.newOrder")}</NavLink>}
          {user && <NavLink to="/me/orders" className={nav}>{t("nav.myOrders")}</NavLink>}
          {user?.role === "designer" && <NavLink to="/me/profile" className={nav}>{t("nav.profile")}</NavLink>}
          {user?.role === "admin" && <NavLink to="/admin" className={nav}>{t("nav.admin")}</NavLink>}
          {user && <NavLink to="/me/account" className={nav}>{t("nav.account")}</NavLink>}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <div className="flex overflow-hidden rounded-lg border border-slate-300 text-xs font-semibold" role="group" aria-label="Язык / Тіл">
            {(["kk", "ru"] as const).map((l) => (
              <button key={l} onClick={() => setLang(l)} aria-pressed={lang === l}
                className={`px-2.5 py-1.5 uppercase ${lang === l ? "bg-ink text-white" : "bg-white"}`}>{l}</button>
            ))}
          </div>
          {user ? (
            <>
              <span className="hidden text-sm text-slate-600 sm:inline">{user.name}</span>
              <button className="btn-ghost" onClick={logout}>{t("nav.logout")}</button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-ghost">{t("nav.login")}</Link>
              <Link to="/register" className="btn-primary">{t("nav.register")}</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

function RequireAuth({ children, role }: { children: ReactNode; role?: string }) {
  const { user, ready } = useAuth();
  if (!ready) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function App() {
  const { t } = useI18n();
  return (
    <div className="flex min-h-screen flex-col">
      {DEMO && <DemoBar />}
      <Header />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/designers" element={<Catalog />} />
          <Route path="/designers/:id" element={<DesignerPage />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/orders/new" element={<RequireAuth role="customer"><NewOrder /></RequireAuth>} />
          <Route path="/orders/:id" element={<OrderPage />} />
          <Route path="/me/orders" element={<RequireAuth><MyOrders /></RequireAuth>} />
          <Route path="/me/profile" element={<RequireAuth role="designer"><Profile /></RequireAuth>} />
          <Route path="/me/account" element={<RequireAuth><Account /></RequireAuth>} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/admin" element={<RequireAuth role="admin"><Admin /></RequireAuth>} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
        {t("footer.note")} · <Link to="/privacy" className="underline">{t("footer.privacy")}</Link>
      </footer>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Router>
      <I18nProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </I18nProvider>
    </Router>
  </React.StrictMode>,
);
