import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

// `npm run build:demo` — демо-сборка без сервера в один HTML-файл (dist-demo/index.html):
// API эмулируется в браузере (src/demo/mockApi.ts), страницу можно открыть с телефона.
export default defineConfig(({ mode }) => ({
  plugins: [react(), ...(mode === "demo" ? [viteSingleFile()] : [])],
  build: mode === "demo" ? { outDir: "dist-demo" } : {},
  server: { port: 5173, proxy: { "/api": "http://localhost:8000" } },
}));
