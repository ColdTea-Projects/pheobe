import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

const page = (file) => fileURLToPath(new URL(`src/${file}`, import.meta.url));

export default defineConfig({
  root: "src",
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    // three pages: the cat (index.html), the reminders window and the cat editor
    rollupOptions: {
      input: { main: page("index.html"), reminders: page("reminders.html"), custom: page("custom.html") },
    },
  },
  server: { port: 1420, strictPort: true, open: !process.env.TAURI_ENV_PLATFORM },
  clearScreen: false,
});
