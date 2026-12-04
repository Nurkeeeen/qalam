import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth";
import { useI18n } from "../i18n";

/** Полоса над шапкой в демо-сборке: честно говорит, что сервера нет, и даёт вернуть исходные данные. */
export default function DemoBar() {
  const { t } = useI18n();
  const { logout } = useAuth();
  const nav = useNavigate();
  const reset = async () => {
    (await import("./mockApi")).resetDemo();
    logout();
    nav("/");
  };
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-amber-100 px-4 py-2 text-center text-xs text-amber-900">
      <span>{t("demo.bar")}</span>
      <button className="font-semibold underline" onClick={reset}>{t("demo.reset")}</button>
    </div>
  );
}
