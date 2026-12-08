import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

const page = (file) => fileURLToPath(new URL(`src/${file}`, import.meta.url));

export default defineConfig({
  root: "src",
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    // two pages: the cat (index.html) and the reminders window
    rollupOptions: { input: { main: page("index.html"), reminders: page("reminders.html") } },
  },
  server: { port: 1420, strictPort: true, open: !process.env.TAURI_ENV_PLATFORM },
  clearScreen: false,
});
