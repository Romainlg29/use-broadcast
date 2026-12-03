import { fileURLToPath } from "node:url";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vite";

const fromRoot = (file: string) => fileURLToPath(new URL(file, import.meta.url));

export default defineConfig({
  plugins: [svelte()],
  build: {
    rollupOptions: {
      input: {
        angular: fromRoot("angular.html"),
        svelte: fromRoot("svelte.html"),
        vue: fromRoot("vue.html"),
        zustand: fromRoot("zustand.html"),
      },
    },
  },
});
