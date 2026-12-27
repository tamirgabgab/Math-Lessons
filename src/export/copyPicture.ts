import { exportToCanvas } from "@excalidraw/excalidraw";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { BinaryFiles } from "@excalidraw/excalidraw/types";
import { boxOf } from "../board/units";
import { replaceGraphsWithSnapshots } from "./snapshots";

export const PADDING = 20;
/** Pixels for one unit of the board, when the picture isn't too big for it. */
const SHARP = 2;
const MAX_SIDE = 8000;
const MAX_AREA = 40e6;

/** The items as they look on the board, in its colours. null: there is nothing to draw. */
export async function pictureOf(elements: readonly ExcalidrawElement[], files: BinaryFiles, dark: boolean, background: string): Promise<Blob | null> {
  const scene = replaceGraphsWithSnapshots(elements, files, dark);
  if (!scene.elements.length) return null;
  const { width, height } = boxOf(scene.elements);
  const [w, h] = [width + 2 * PADDING, height + 2 * PADDING];
  const scale = Math.min(SHARP, MAX_SIDE / Math.max(w, h), Math.sqrt(MAX_AREA / (w * h)));
  const canvas = await exportToCanvas({
    elements: scene.elements,
    files: scene.files,
    // on a page with lines or dots the canvas is transparent, and light letters on nothing can't be read
    appState: { exportBackground: true, viewBackgroundColor: background === "transparent" ? "#ffffff" : background, exportWithDarkMode: dark },
    exportPadding: PADDING,
    getDimensions: (width: number, height: number) => ({ width: width * scale, height: height * scale, scale }),
  });
  return new Promise((done) => canvas.toBlob(done, "image/png"));
}

/** Puts a picture of the items on the clipboard. The browser gets a promise, because it lets a page write there only right after a click. */
export async function copyPicture(elements: readonly ExcalidrawElement[], files: BinaryFiles, dark: boolean, background: string): Promise<void> {
  const picture = pictureOf(elements, files, dark, background).then((blob) => blob ?? Promise.reject(new Error("אין כאן מה להעתיק כתמונה")));
  picture.catch(() => {}); // `write` says it
  if (!navigator.clipboard?.write) throw new Error("הדפדפן הזה לא יודע להעתיק תמונה");
  await navigator.clipboard.write([new ClipboardItem({ "image/png": picture })]).catch(async (e: Error) => {
    await picture;
    throw e.name === "NotAllowedError" ? new Error("הדפדפן לא נתן להעתיק. כדאי ללחוץ על הלוח ולנסות שוב") : e;
  });
}
