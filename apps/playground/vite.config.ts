import react from "@vitejs/plugin-react";
import { defaultClientConditions, defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  // Resolve workspace packages to their TypeScript source so edits to core
  // show up without a rebuild.
  resolve: {
    conditions: ["@gridwright-js/source", ...defaultClientConditions],
  },
  server: { port: 5274, strictPort: true },
});
