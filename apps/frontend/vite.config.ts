import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/cytoscape")) {
            return "vendor-cytoscape";
          }
          if (id.includes("node_modules/recharts")) {
            return "vendor-recharts";
          }
          if (id.includes("node_modules/framer-motion")) {
            return "vendor-framer-motion";
          }
          if (id.includes("node_modules/@heroui") || id.includes("node_modules/@base-ui")) {
            return "vendor-ui";
          }
        },
      },
    },
  },
  // @ts-expect-error vitest options
  test: {
    environment: "jsdom",
    globals: true,
    pool: "forks",
    forks: {
      singleFork: true,
    },
    isolate: true,
    fileParallelism: false,
    maxWorkers: 1,
    testTimeout: 30000,
  },
});