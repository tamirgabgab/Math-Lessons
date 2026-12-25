import type { PDFDocumentProxy } from "pdfjs-dist";
import { boardSize, type Crop } from "./crop";

/** The file stays open until the app is reloaded, so the next question starts where the last one was taken. */
export const opened: { doc: PDFDocumentProxy | null; name: string; page: number } = { doc: null, name: "", page: 1 };

// absolute, because the worker resolves relative addresses against its own file
const assets = () => new URL(`${import.meta.env.BASE_URL}pdfjs/`, document.baseURI).href;

/** The PDF library is large, so it is loaded only when a file is opened. The file never leaves the computer. */
export async function openPdf(file: File): Promise<PDFDocumentProxy> {
  const [pdfjs, { default: workerUrl }] = await Promise.all([import("pdfjs-dist"), import("pdfjs-dist/build/pdf.worker.min.mjs?url")]);
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  let doc: PDFDocumentProxy;
  try {
    // wasm decodes scanned pages, standard_fonts are for files that don't embed theirs (see scripts/copy-assets.mjs)
    doc = await pdfjs.getDocument({ data: await file.arrayBuffer(), wasmUrl: `${assets()}wasm/`, standardFontDataUrl: `${assets()}standard_fonts/` }).promise;
  } catch (e) {
    const name = (e as Error).name;
    throw new Error(name === "PasswordException" ? "הקובץ מוגן בסיסמה. אפשר לשמור עותק בלי סיסמה ולנסות שוב" : "לא הצלחתי לפתוח את הקובץ. כדאי לבדוק שהוא קובץ PDF תקין");
  }
  void opened.doc?.loadingTask.destroy();
  Object.assign(opened, { doc, name: file.name, page: 1 });
  return doc;
}

export async function pageSize(doc: PDFDocumentProxy, n: number) {
  const { width, height } = (await doc.getPage(n)).getViewport({ scale: 1 });
  return { width, height };
}

/** Draws a page, `width` pixels wide. */
export async function renderPage(doc: PDFDocumentProxy, n: number, width: number): Promise<HTMLCanvasElement> {
  const page = await doc.getPage(n);
  const viewport = page.getViewport({ scale: width / page.getViewport({ scale: 1 }).width });
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  await page.render({ canvas, viewport }).promise;
  return canvas;
}

/** A part of a page as a picture for the board, sharp also when the board is zoomed in. */
export async function cropPage(doc: PDFDocumentProxy, n: number, crop: Crop) {
  const size = await pageSize(doc, n);
  const board = boardSize(size, crop);
  const full = await renderPage(doc, n, Math.min(5000, (2 * board.width) / crop.w));
  const out = document.createElement("canvas");
  out.width = Math.max(1, Math.round(full.width * crop.w));
  out.height = Math.max(1, Math.round(full.height * crop.h));
  const ctx = out.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.drawImage(full, -Math.round(full.width * crop.x), -Math.round(full.height * crop.y));
  let dataURL = out.toDataURL("image/png");
  // printed text is small as PNG; a scanned page isn't
  if (dataURL.length > 2_000_000) dataURL = out.toDataURL("image/jpeg", 0.88);
  return { dataURL, ...board };
}
