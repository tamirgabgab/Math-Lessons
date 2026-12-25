import { exportToCanvas, getCommonBounds } from "@excalidraw/excalidraw";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { BoardContent, BoardMeta } from "../storage/db";
import { replaceGraphsWithSnapshots } from "./snapshots";
import { splitOnA4, type Span } from "./pdfLayout";

const MARGIN = 12;
const HEADER = 14;
const FOOTER = 8;
/** White space around the drawing, in board pixels. */
const PADDING = 24;
/** Longest side of a rendered sheet, in px — enough to print sharply on A4. */
const MAX_RENDER_PX = 3000;
/** Browsers refuse a canvas that is longer than this, or with more pixels than this. */
const MAX_CANVAS_SIDE = 16000;
const MAX_CANVAS_AREA = 120e6;

const PX_PER_MM = 10;

/** A strip as wide as the sheet. Text is drawn on a canvas, because jsPDF can't write Hebrew without an embedded font. */
function strip(widthMm: number, heightMm: number, draw: (ctx: CanvasRenderingContext2D, width: number, height: number) => void): string {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(widthMm * PX_PER_MM);
  canvas.height = Math.round(heightMm * PX_PER_MM);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.direction = "rtl";
  ctx.textBaseline = "middle";
  draw(ctx, canvas.width, canvas.height);
  return canvas.toDataURL("image/png");
}

const font = (mm: number, weight = 400) => `${weight} ${Math.round(mm * PX_PER_MM)}px Rubik, Arial, sans-serif`;

const footerImage = (text: string, widthMm: number) =>
  strip(widthMm, FOOTER, (ctx, width, height) => {
    ctx.fillStyle = "#868e96";
    ctx.font = font(3.6);
    ctx.textAlign = "center";
    ctx.fillText(text, width / 2, height / 2);
  });

/** The lesson on the right, the student and the date on the left. */
const headerImage = (title: string, details: string, widthMm: number) =>
  strip(widthMm, HEADER, (ctx, width) => {
    const edge = MARGIN * PX_PER_MM;
    const middle = 4 * PX_PER_MM;
    ctx.fillStyle = "#1e1e1e";
    ctx.font = font(5, 500);
    ctx.textAlign = "right";
    ctx.fillText(title, width - edge, middle, (width - 2 * edge) * (details ? 0.58 : 1));
    ctx.fillStyle = "#495057";
    ctx.font = font(4);
    ctx.textAlign = "left";
    ctx.fillText(details, edge, middle, (width - 2 * edge) * 0.38);
    ctx.fillStyle = "#ced4da";
    ctx.fillRect(edge, 9 * PX_PER_MM, width - 2 * edge, 3);
  });

const safeFileName = (name: string) => name.replace(/[\\/:*?"<>|]+/g, "-").trim() || "שיעור";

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
  const pages = content.pages.map((page) => page.elements.filter((el) => !el.isDeleted)).filter((elements) => elements.length > 0);
  if (pages.length === 0) throw new Error("השיעור ריק — אין מה לייצא");

  const student = meta.isTemplate ? "" : meta.student.trim();
  const date = new Date(meta.createdAt).toLocaleDateString("he-IL");
  // the usual title of a lesson is its date
  const details = [student, meta.isTemplate || meta.title.includes(date) ? "" : date].filter(Boolean).join(" · ");
  await document.fonts.load(font(5, 500), "א").catch(() => {});

  const { jsPDF } = await import("jspdf");
  let pdf: InstanceType<typeof jsPDF> | null = null;
  const widths: number[] = [];

  for (const elements of pages) {
    const scene = replaceGraphsWithSnapshots(elements, content.files);
    if (scene.elements.length === 0) continue;
    const [x1, y1, x2, y2] = getCommonBounds(scene.elements);
    const [boardWidth, boardHeight] = [x2 - x1 + 2 * PADDING, y2 - y1 + 2 * PADDING];
    const header = pdf ? 0 : HEADER;
    const parts = splitOnA4(boardWidth, boardHeight, spansOf(scene.elements, y1 - PADDING), { margin: MARGIN, header, footer: FOOTER });

    const sheet = Math.max(boardWidth, ...parts.map((p) => p.to - p.from));
    const scale = Math.min(
      Math.max(1, Math.min(3, MAX_RENDER_PX / sheet)),
      MAX_CANVAS_SIDE / Math.max(boardWidth, boardHeight),
      Math.sqrt(MAX_CANVAS_AREA / (boardWidth * boardHeight)),
    );
    const canvas = await exportToCanvas({
      elements: scene.elements,
      files: scene.files,
      appState: { exportBackground: true, viewBackgroundColor: "#ffffff" },
      exportPadding: PADDING,
      getDimensions: (width: number, height: number) => ({ width: width * scale, height: height * scale, scale }),
    });

    for (const part of parts) {
      if (!pdf) pdf = new jsPDF({ orientation: part.orientation, unit: "mm", format: "a4", compress: true });
      else pdf.addPage("a4", part.orientation);
      pdf.addImage(parts.length === 1 ? canvas : crop(canvas, part.from / boardHeight, part.to / boardHeight), "PNG", part.x, part.y, part.width, part.height, undefined, "FAST");
      if (widths.length === 0) pdf.addImage(headerImage(meta.title, details, part.pageWidth), "PNG", 0, MARGIN / 2, part.pageWidth, HEADER);
      widths.push(part.pageWidth);
    }
  }

  if (!pdf) throw new Error("לא נמצא תוכן לייצוא");
  // the number of sheets is known only now
  widths.forEach((width, i) => {
    pdf.setPage(i + 1);
    const height = pdf.internal.pageSize.getHeight();
    pdf.addImage(footerImage(`עמוד ${i + 1} מתוך ${widths.length}`, width), "PNG", 0, height - MARGIN / 2 - FOOTER, width, FOOTER);
  });
  pdf.save(`${safeFileName([meta.title, student].filter(Boolean).join(" - "))}.pdf`);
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
