import { exportToCanvas, getCommonBounds } from "@excalidraw/excalidraw";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { BoardContent, BoardMeta } from "../storage/db";
import { drawBackground } from "../board/background";
import { loadSetting, type PageBackground } from "../settings";
import { replaceGraphsWithSnapshots } from "./snapshots";
import { splitOnA4, type Span } from "./pdfLayout";
import { addPageNumbers, FOOTER, HEADER, headerImage, loadPdfFont, safeFileName } from "./pdfParts";

/** White space around the drawing, in board pixels. */
const PADDING = 24;
/** Longest side of a rendered sheet, in px — enough to print sharply on A4. */
const MAX_RENDER_PX = 3000;
/** Browsers refuse a canvas that is longer than this, or with more pixels than this. */
const MAX_CANVAS_SIDE = 16000;
const MAX_CANVAS_AREA = 120e6;

/** Where each item begins and ends, from the top of the picture. A group, such as a figure, is one item. */
function spansOf(elements: readonly ExcalidrawElement[], top: number): Span[] {
  const items = new Map<string, ExcalidrawElement[]>();
  for (const el of elements) {
    const id = el.groupIds.at(-1) ?? (el.type === "text" && el.containerId) ?? "";
    const key = id || el.id;
    items.set(key, [...(items.get(key) ?? []), el]);
  }
  return [...items.values()].map((group) => {
    const [, y1, , y2] = getCommonBounds(group);
    return [y1 - top, y2 - top];
  });
}

/** Renders the non-empty pages of a board onto A4 sheets, a long page onto several, and downloads the PDF. */
export async function exportBoardPdf(meta: Pick<BoardMeta, "title" | "student" | "isTemplate" | "createdAt">, content: BoardContent): Promise<void> {
  const pages = content.pages.map((page) => ({ background: page.background, elements: page.elements.filter((el) => !el.isDeleted) })).filter((page) => page.elements.length > 0);
  if (pages.length === 0) throw new Error("השיעור ריק — אין מה לייצא");

  const student = meta.isTemplate ? "" : meta.student.trim();
  const date = new Date(meta.createdAt).toLocaleDateString("he-IL");
  // the usual title of a lesson is its date
  const details = [student, meta.isTemplate || meta.title.includes(date) ? "" : date].filter(Boolean).join(" · ");
  const [margin, titled, numbered, printed] = [loadSetting("pdfMargin"), loadSetting("pdfHeader"), loadSetting("pdfNumbers"), loadSetting("pdfBackground")];
  await loadPdfFont();

  const { jsPDF } = await import("jspdf");
  let pdf: InstanceType<typeof jsPDF> | null = null;
  const widths: number[] = [];

  for (const { elements, background } of pages) {
    const scene = replaceGraphsWithSnapshots(elements, content.files);
    if (scene.elements.length === 0) continue;
    const [x1, y1, x2, y2] = getCommonBounds(scene.elements);
    const [boardWidth, boardHeight] = [x2 - x1 + 2 * PADDING, y2 - y1 + 2 * PADDING];
    const header = pdf || !titled ? 0 : HEADER;
    const parts = splitOnA4(boardWidth, boardHeight, spansOf(scene.elements, y1 - PADDING), { margin, header, footer: numbered ? FOOTER : 0 });

    const sheet = Math.max(boardWidth, ...parts.map((p) => p.to - p.from));
    const scale = Math.min(
      Math.max(1, Math.min(3, MAX_RENDER_PX / sheet)),
      MAX_CANVAS_SIDE / Math.max(boardWidth, boardHeight),
      Math.sqrt(MAX_CANVAS_AREA / (boardWidth * boardHeight)),
    );
    const drawn = await exportToCanvas({
      elements: scene.elements,
      files: scene.files,
      appState: { exportBackground: !printed, viewBackgroundColor: "#ffffff" },
      exportPadding: PADDING,
      getDimensions: (width: number, height: number) => ({ width: width * scale, height: height * scale, scale }),
    });
    const canvas = printed ? withBackground(drawn, background, { x: x1 - PADDING, y: y1 - PADDING, zoom: scale }) : drawn;

    for (const part of parts) {
      if (!pdf) pdf = new jsPDF({ orientation: part.orientation, unit: "mm", format: "a4", compress: true });
      else pdf.addPage("a4", part.orientation);
      pdf.addImage(parts.length === 1 ? canvas : crop(canvas, part.from / boardHeight, part.to / boardHeight), "PNG", part.x, part.y, part.width, part.height, undefined, "FAST");
      if (widths.length === 0 && titled) pdf.addImage(headerImage(meta.title, details, part.pageWidth, margin), "PNG", 0, margin / 2, part.pageWidth, HEADER);
      widths.push(part.pageWidth);
    }
  }

  if (!pdf) throw new Error("לא נמצא תוכן לייצוא");
  if (numbered) addPageNumbers(pdf, widths, margin);
  pdf.save(`${safeFileName([meta.title, student].filter(Boolean).join(" - "))}.pdf`);
}

/** The drawing over the squares or the lines of its page. */
function withBackground(drawn: HTMLCanvasElement, background: PageBackground | undefined, place: { x: number; y: number; zoom: number }): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [drawn.width, drawn.height];
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  drawBackground(ctx, background, { ...place, width: canvas.width, height: canvas.height }, Math.max(1, Math.round(place.zoom)));
  ctx.drawImage(drawn, 0, 0);
  return canvas;
}

/** The strip of a picture between two heights, given as parts of its height. */
function crop(source: HTMLCanvasElement, from: number, to: number): HTMLCanvasElement {
  const top = Math.round(from * source.height);
  const canvas = document.createElement("canvas");
  canvas.width = source.width;
  canvas.height = Math.max(1, Math.round(to * source.height) - top);
  canvas.getContext("2d")!.drawImage(source, 0, -top);
  return canvas;
}
