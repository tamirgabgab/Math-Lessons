import type { BinaryFileData, BinaryFiles } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, ExcalidrawImageElement, FileId } from "@excalidraw/excalidraw/element/types";
import { firstView } from "../board/firstView";
import { wrapRaster, type PhotoData } from "../board/photo";
import { addFile, pictureElement, storeIn } from "../board/svgElement";
import { makeThumbnail } from "../export/snapshots";
import { equationDefaults, renderEquation, signAt } from "../math/insertEquation";
import { latexToSvg } from "../math/latexToSvg";
import { paraDefaults, renderPara } from "../para/insertParagraph";
import { formulaSpans } from "../para/parse";
import { loadPdf, onWhite, pageSize, renderPage } from "../pdf/pdf";
import { loadSetting } from "../settings";
import { newPage, type Page } from "../storage/db";
import { askConfirm } from "../ui/dialogs";
import { pagesOf, type Piece } from "./pieces";
import { readFile } from "./read";
import type { Files } from "./unzip";

/** As high as a sheet of A4 whose width is the one of the text, about. */
const PAGE = 1000;
/** A picture is kept with twice the points that it has on the board. */
const SHARP = 2;

export interface Built { title: string; pages: Page[]; files: BinaryFiles }

const TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", bmp: "image/bmp", svg: "image/svg+xml", pdf: "application/pdf" };
const typeOf = (path: string) => TYPES[path.replace(/^.*\./, "").toLowerCase()];

/** A picture of the file, in the size that it has on the board. null: the browser can't draw it. */
async function pictureOf({ file, width, share }: Piece & { t: "picture" }, files: Files, most: number) {
  const type = typeOf(file);
  if (!type) return null;
  try {
    const data = await files.get(file)!();
    let source: HTMLImageElement | HTMLCanvasElement;
    let own: { width: number; height: number };
    if (type === TYPES.pdf) {
      const doc = await loadPdf(data.buffer);
      source = await renderPage(doc, 1, most * SHARP);
      const points = await pageSize(doc, 1);
      own = { width: (points.width * 96) / 72, height: (points.height * 96) / 72 };
      void doc.loadingTask.destroy();
    } else {
      const image = new Image();
      image.src = URL.createObjectURL(new Blob([data], { type }));
      await image.decode().finally(() => URL.revokeObjectURL(image.src));
      source = image;
      // an SVG may have no size of its own
      own = { width: image.naturalWidth || most, height: image.naturalHeight || most / 2 };
    }
    const w = Math.max(10, Math.min(most, width ?? (share ? share * most : own.width)));
    const size = { width: w, height: (w * own.height) / own.width };
    const points = type === TYPES.svg || type === TYPES.pdf ? w * SHARP : Math.min(own.width, w * SHARP);
    return { ...size, dataURL: onWhite(points, (points * own.height) / own.width, (ctx) => ctx.drawImage(source, 0, 0, ctx.canvas.width, ctx.canvas.height)) };
  } catch {
    return null;
  }
}

interface Item { el: ExcalidrawElement; height: number; heading?: boolean }

/** Reads a file and builds its pages. Asks before it goes on when something isn't in them; null when the answer is no. */
export async function pagesFromFile(file: File, action: string): Promise<Built | null> {
  const { title, pages, left, files: inside } = await readFile(file);
  if (!pages.length) throw new Error("לא מצאתי בקובץ טקסט, משוואות או תמונות");
  const files: BinaryFiles = {};
  const store = storeIn(files);
  const text = paraDefaults();
  const math = equationDefaults();
  const [lineGap, itemGap] = [loadSetting("lineGap"), loadSetting("itemGap")];
  const leave = (what: string) => left.set(what, (left.get(what) ?? 0) + 1);

  const drawable = (latex: string) => {
    try {
      // MathJax writes the name of a command that it doesn't know in red
      if (/"red"/.test(latexToSvg(latex, { ...text, inline: true }).svg) && !latex.includes("red")) leave("פקודות LaTeX שהלוח לא מכיר, ומסומנות באדום");
      return true;
    } catch {
      leave("נוסחאות שלא הצלחתי לקרוא, ונכנסו כטקסט");
      return false;
    }
  };
  /** A formula that can't be drawn stays as words, and can be put right on the board. */
  const words = (latex: string) => `\\$${latex}\\$`;
  const paragraph = (source: string) => {
    for (const { from, to } of formulaSpans(source).reverse()) if (!drawable(source.slice(from, to))) source = source.slice(0, from - 1) + words(source.slice(from, to)) + source.slice(to + 1);
    const { rendered, data } = renderPara({ source, ...text });
    return pictureElement(addFile(store, rendered.svg), rendered, data, { x: -rendered.width, y: 0 });
  };
  const draw = async (piece: Piece): Promise<ExcalidrawImageElement | null> => {
    if (piece.t === "picture") {
      const picture = await pictureOf(piece, inside, text.width);
      if (!picture) {
        leave("תמונות מסוג שהדפדפן לא מציג (EMF, WMF, EPS)");
        return null;
      }
      const id = crypto.randomUUID() as FileId;
      const colors = loadSetting("invertImages") ? "board" : "original";
      const [dataURL, mimeType] = colors === "board" ? [wrapRaster(picture.dataURL, picture.width, picture.height), "image/svg+xml"] : [picture.dataURL, /^data:([^;]+)/.exec(picture.dataURL)![1]];
      files[id] = { id, dataURL, mimeType, created: Date.now() } as BinaryFileData;
      return pictureElement(id, picture, { kind: "photo", colors } satisfies PhotoData, { x: -picture.width, y: 0 });
    }
    if (piece.t === "text") return paragraph(piece.source);
    if (!drawable(piece.latex)) return paragraph(words(piece.latex));
    const { rendered, data } = renderEquation({ latex: piece.latex, ...math, ...(piece.number ? { number: piece.number } : {}) });
    return pictureElement(addFile(store, rendered.svg), rendered, data, { x: -rendered.width, y: 0 });
  };

  const built: Page[] = [];
  for (const { name, pieces } of pages) {
    const items: Item[] = [];
    /** Equations one after the other, which meet at their relation sign. */
    let rows: ExcalidrawImageElement[] = [];
    const align = () => {
      if (rows.length < 2) return void (rows = []);
      const signs = rows.map((el) => signAt(el.customData as Parameters<typeof signAt>[0]));
      const at = Math.max(...signs.map((s) => s ?? 0));
      const right = Math.max(...rows.map((el, i) => (signs[i] === null ? el.width : at - signs[i]! + el.width)));
      rows.forEach((el, i) => Object.assign(el, { x: -right + (signs[i] === null ? 0 : at - signs[i]!) }));
      rows = [];
    };
    for (const piece of pieces) {
      const el = await draw(piece);
      if (!el) continue;
      const even = piece.t === "math" && piece.even === true;
      if (!even) align();
      if (el.customData?.kind === "math") rows.push(el);
      const last = items[items.length - 1];
      if (last) last.height += even ? lineGap : itemGap;
      items.push({ el, height: el.height, heading: piece.t === "text" && piece.heading });
    }
    align();
    const starts = pagesOf(items, PAGE);
    for (const [i, from] of starts.entries()) {
      let y = 0;
      const elements = items.slice(from, starts[i + 1]).map(({ el, height }) => {
        const placed = { ...el, y };
        y += height;
        return placed;
      });
      if (elements.length) built.push({ ...newPage(loadSetting("pageBackground")), ...(name && !i ? { name } : {}), elements, view: firstView(text.width), thumbnail: await makeThumbnail(elements, files) });
    }
  }
  if (!built.length) throw new Error("לא הצלחתי לקרוא את מה שבקובץ");
  const missing = [...left].map(([what, n]) => (n > 1 ? `${what} (${n})` : what));
  if (missing.length && !(await askConfirm({ title: "הקובץ נקרא, חוץ מכמה דברים", message: `לא נכנסו, או נכנסו אחרת: ${missing.join("; ")}.`, action }))) return null;
  return { title, pages: built, files };
}
