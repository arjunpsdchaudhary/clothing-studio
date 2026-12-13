import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  resolve: {
    dedupe: ["react", "react-dom", "react-konva", "konva"]
  },
  server: {
    // Allow proxied preview hosts (Arena sandbox previews) while keeping the
    // dev server bound to 0.0.0.0 for remote access.
    host: true,
    allowedHosts: true
  },
  preview: {
    host: true,
    allowedHosts: true
  },
  build: {
    outDir: "dist"
  }
});
