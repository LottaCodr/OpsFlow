import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const apiTarget = process.env.API_PROXY_TARGET || "http://127.0.0.1:8000";
const proxy = {
  "/api": { target: apiTarget, changeOrigin: true },
  "/sanctum": { target: apiTarget, changeOrigin: true },
};

export default defineConfig({
  plugins: [react()],
  server: { host: "0.0.0.0", port: 5173, allowedHosts: true, proxy },
  preview: { host: "0.0.0.0", port: 5173, allowedHosts: true, proxy },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          charts: ["recharts"],
          react: ["react", "react-dom", "react-router-dom"],
        },
      },
    },
  },
});
