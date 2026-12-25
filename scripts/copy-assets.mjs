// Copies font assets from node_modules into public/ so the app works offline
// (MathLive equation-editor fonts, Excalidraw board fonts, and the decoders and fonts of PDF import).
import { cpSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");

const copies = [
  ["node_modules/mathlive/fonts", "public/mathlive/fonts"],
  ["node_modules/@excalidraw/excalidraw/dist/prod/fonts", "public/excalidraw-assets/fonts"],
  ["node_modules/pdfjs-dist/wasm", "public/pdfjs/wasm"],
  ["node_modules/pdfjs-dist/standard_fonts", "public/pdfjs/standard_fonts"],
];

for (const [from, to] of copies) {
  const src = resolve(root, from);
  const dest = resolve(root, to);
  if (!existsSync(src)) {
    console.warn(`[copy-assets] missing ${from} — did you run npm install?`);
    continue;
  }
  if (existsSync(dest)) continue;
  cpSync(src, dest, { recursive: true });
  console.log(`[copy-assets] ${from} -> ${to}`);
}
