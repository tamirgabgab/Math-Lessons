import { loadSetting, onSettingsChange } from "../settings";
import cm400 from "./cm-400.woff2?inline";
import cm700 from "./cm-700.woff2?inline";
import david400 from "./david-400.woff2?inline";
import david700 from "./david-700.woff2?inline";
import davidLatin400 from "./david-latin-400.woff2?inline";
import davidLatin700 from "./david-latin-700.woff2?inline";
import frank400 from "./frank-400.woff2?inline";
import frank700 from "./frank-700.woff2?inline";

/** The font of the text around formulas. The formulas themselves are always in the font of LaTeX. */
export type TextFont = "paper" | "david" | "modern";

/** An SVG picture can't use a font of the page, so these two are written into every picture that uses them (`withFonts`). */
const HEBREW = "U+0590-05FF,U+20AA";
const REST = "U+0020-00FF,U+2013-2026,U+2212";
interface Face { family: string; weight: "400" | "700"; range: string; url: string }
const FACES: Face[] = [
  { family: "ML Paper", weight: "400", range: HEBREW, url: frank400 },
  { family: "ML Paper", weight: "700", range: HEBREW, url: frank700 },
  { family: "ML Paper", weight: "400", range: REST, url: cm400 },
  { family: "ML Paper", weight: "700", range: REST, url: cm700 },
  { family: "ML David", weight: "400", range: HEBREW, url: david400 },
  { family: "ML David", weight: "700", range: HEBREW, url: david700 },
  { family: "ML David", weight: "400", range: REST, url: davidLatin400 },
  { family: "ML David", weight: "700", range: REST, url: davidLatin700 },
];

/** Without quotes, so that it can stand in any attribute. A family that isn't embedded has to be installed on the computer. */
export const FAMILIES: Record<TextFont, string> = {
  paper: "ML Paper, David, Times New Roman, serif",
  david: "ML David, David, Times New Roman, serif",
  modern: "Segoe UI, Arial, sans-serif",
};

export const textFont = (): string => FAMILIES[loadSetting("textFont")] ?? FAMILIES.paper;

let installed = false;
/** Gives the fonts to the page, for the interface and for measuring. A font from bytes is ready at once, so nothing has to wait. */
export function installFonts() {
  if (installed || typeof document === "undefined" || typeof FontFace === "undefined") return;
  installed = true;
  // the cards of the interface (.rich)
  const show = () => document.documentElement.style.setProperty("--text-font", textFont());
  show();
  onSettingsChange(show);
  for (const f of FACES) {
    const bytes = Uint8Array.from(atob(f.url.slice(f.url.indexOf(",") + 1)), (c) => c.charCodeAt(0));
    document.fonts.add(new FontFace(f.family, bytes, { weight: f.weight, unicodeRange: f.range }));
  }
}

/** Writes into the picture the fonts that it names: the bold ones only when something is bold. */
export function withFonts(svg: string): string {
  const bold = /<(b|h1|h2)[ >]/.test(svg);
  const faces = FACES.filter((f) => svg.includes(f.family) && (f.weight === "400" || bold));
  if (!faces.length) return svg;
  const css = faces.map((f) => `@font-face{font-family:"${f.family}";font-weight:${f.weight};unicode-range:${f.range};src:url(${f.url})}`).join("");
  return svg.replace(/^<svg [^>]*>/, (tag) => `${tag}<style>${css}</style>`);
}
