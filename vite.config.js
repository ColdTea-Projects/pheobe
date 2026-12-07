import { defineConfig } from "vite";

export default defineConfig({
  root: "src",
  build: { outDir: "../dist", emptyOutDir: true },
  server: { port: 1420, strictPort: true, open: !process.env.TAURI_ENV_PLATFORM },
  clearScreen: false,
});
