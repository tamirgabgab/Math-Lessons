import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

/** Parts of Excalidraw that the app never opens: diagrams from Mermaid code, and the languages other than Hebrew. */
const UNUSED = /mermaid-to-excalidraw|excalidraw[\\/]dist[\\/]prod[\\/]locales[\\/](?!he-IL|en-)/;

/** Chunks that only the unused parts need. They are not downloaded in advance for working offline. */
const unusedChunks = new Set<string>();
const findUnusedChunks: Plugin = {
  name: "find-unused-chunks",
  generateBundle(_, bundle) {
    const needed = new Set<string>();
    const visit = (file: string) => {
      const chunk = bundle[file];
      if (needed.has(file) || chunk?.type !== "chunk" || (chunk.isDynamicEntry && UNUSED.test(chunk.facadeModuleId ?? ""))) return;
      needed.add(file);
      [...chunk.imports, ...chunk.dynamicImports].forEach(visit);
    };
    const chunks = Object.values(bundle).filter((c) => c.type === "chunk");
    chunks.filter((c) => c.isEntry).forEach((c) => visit(c.fileName));
    for (const c of chunks) if (!needed.has(c.fileName)) unusedChunks.add(c.fileName);
  },
};

export default defineConfig({
  plugins: [
    react(),
    findUnusedChunks,
    // Installable app ("Install" in Chrome/Edge) that keeps working offline for drawing and
    // equations. GeoGebra/Desmos graphs always need the internet.
    VitePWA({
      // a new version waits for the teacher; src/pwa.ts registers the worker and offers it
      registerType: "prompt",
      injectRegister: false,
      includeAssets: ["favicon.svg", "apple-touch-icon.png"],
      manifest: {
        name: "לוח שיעורים — מתמטיקה, פיזיקה והסתברות",
        short_name: "לוח שיעורים",
        description: "לוח לשיעורים פרטיים: ציור, פסקאות ומשוואות LaTeX, וגרפים של Desmos",
        lang: "he",
        dir: "rtl",
        theme_color: "#2f5bea",
        background_color: "#f6f7fb",
        display: "standalone",
        start_url: "/",
        scope: "/",
        icons: [
          { src: "pwa-192.png", sizes: "192x192", type: "image/png" },
          { src: "pwa-512.png", sizes: "512x512", type: "image/png" },
          { src: "maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        clientsClaim: true, // the first visit already works offline
        // the board bundle is large (Excalidraw + MathJax)
        maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
        globPatterns: ["**/*.{js,mjs,css,html,svg,png,woff2,wasm}"],
        // the Chinese/Japanese fallback font is 13 MB — only download it if ever needed
        globIgnores: ["**/Xiaolai/**"],
        manifestTransforms: [(entries) => ({ manifest: entries.filter((e) => !unusedChunks.has(e.url)), warnings: [] })],
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/(ggb|desmos|cas)\.html/],
        runtimeCaching: [
          {
            urlPattern: /\/excalidraw-assets\/fonts\/Xiaolai\//,
            handler: "CacheFirst",
            options: { cacheName: "cjk-fonts", expiration: { maxEntries: 300 } },
          },
        ],
      },
    }),
  ],
  // Relative asset paths, so the built site also works when hosted under a sub-path.
  base: "./",
  // Lessons are stored per browser origin (including the port), so always use the same port.
  server: { port: 5173, strictPort: true },
  test: {
    environment: "node",
    // rendering hundreds of formulas takes seconds when the computer is busy
    testTimeout: 30_000,
    // agent worktrees under .claude/ hold a second copy of the repo
    exclude: ["**/node_modules/**", "**/dist/**", ".claude/**"],
  },
});
