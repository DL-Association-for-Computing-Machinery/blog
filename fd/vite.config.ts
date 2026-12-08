import { defineConfig, loadEnv } from "vite";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
export default defineConfig(({ mode, command }) => {
  if (command === "build") return { plugins: [react()] };
  const backendDir = fileURLToPath(new URL("../bd/", import.meta.url));
  const port =
    process.env.PORT || loadEnv(mode, backendDir, "PORT").PORT || "4000";
  return {
    plugins: [react()],
    server: {
      port: 5173,
      strictPort: true,
      proxy: { "/api": `http://127.0.0.1:${port}` },
    },
  };
});
