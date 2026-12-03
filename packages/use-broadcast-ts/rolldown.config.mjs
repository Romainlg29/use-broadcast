import { defineConfig } from "rolldown";

export default defineConfig({
  input: {
    index: "src/index.ts",
    core: "src/core.ts",
    react: "src/react.ts",
    zustand: "src/zustand.ts",
    vue: "src/vue.ts",
    angular: "src/angular.ts",
    svelte: "src/svelte.ts",
  },
  external: ["react", "vue", "@angular/core", "svelte/store", "zustand/vanilla", "zustand"],
  output: {
    dir: "dist",
    format: "es",
    sourcemap: true,
    entryFileNames: "[name].js",
    chunkFileNames: "chunks/[name]-[hash].js",
    minify: false,
  },
  treeshake: true,
});
