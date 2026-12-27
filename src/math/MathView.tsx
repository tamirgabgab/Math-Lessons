import { useMemo } from "react";
import { latexToSvg, svgToDataURL } from "./latexToSvg";

const cache = new Map<string, { url: string; width: number; height: number } | null>();

export function pictureOf(latex: string, fontSize: number) {
  const key = `${fontSize}|${latex}`;
  if (!cache.has(key)) {
    try {
      const r = latexToSvg(latex, { fontSize, color: "#1e1e1e", pixelScale: 2 });
      cache.set(key, { url: svgToDataURL(r.svg), width: r.width, height: r.height });
    } catch {
      cache.set(key, null);
    }
    if (cache.size > 800) cache.delete(cache.keys().next().value!);
  }
  return cache.get(key)!;
}

/** A formula as a picture. It is drawn in black; the dark theme inverts it (see .math-img in app.css). */
export function MathView({ latex, fontSize = 18, fit = false }: { latex: string; fontSize?: number; fit?: boolean }) {
  const img = useMemo(() => pictureOf(latex, fontSize), [latex, fontSize]);
  if (!img) return <code dir="ltr">{latex}</code>;
  return <img className="math-img" src={img.url} alt={latex} style={{ width: img.width, maxWidth: fit ? "100%" : undefined }} />;
}
