import react from "@vitejs/plugin-react";
import { defaultClientConditions, defineConfig } from "vite";

export default defineConfig({
  root: import.meta.dirname,
  plugins: [react()],
  resolve: {
    conditions: ["@gridwright-js/source", ...defaultClientConditions],
  },
  build: { outDir: "dist", emptyOutDir: true },
  server: { port: 5275 },
  preview: { port: 5275 },
});
