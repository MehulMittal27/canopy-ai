import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/* api/main.py lets only these two ports in. On another port every answer would be blocked, so better no start at all. */
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true },
  preview: { port: 3000, strictPort: true },
});
