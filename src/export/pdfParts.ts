import type { jsPDF } from "jspdf";
import { A4 } from "./pdfLayout";

/** Millimetres around a formula sheet. A lesson has its own, from the settings. */
export const MARGIN = 12;
export const HEADER = 14;
export const FOOTER = 8;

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

/** The font of the strips has to be there before they are drawn. */
export const loadPdfFont = () => document.fonts.load(font(5, 500), "א").catch(() => {});

const footerImage = (text: string, widthMm: number) =>
  strip(widthMm, FOOTER, (ctx, width, height) => {
    ctx.fillStyle = "#868e96";
    ctx.font = font(3.6);
    ctx.textAlign = "center";
    ctx.fillText(text, width / 2, height / 2);
  });

/** The title on the right, the details on the left. */
export const headerImage = (title: string, details: string, widthMm: number, margin = MARGIN) =>
  strip(widthMm, HEADER, (ctx, width) => {
    const edge = Math.max(4, margin) * PX_PER_MM;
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

const ROW = 11;
const TOP = 34;
/** How many lessons one sheet of the contents has room for. */
export const CONTENTS_ROWS = Math.floor((A4.long - TOP - MARGIN - FOOTER) / ROW);
export interface ContentsRow { title: string; details: string; page: number }
/** Where a row stands on its sheet, in mm. */
export const rowPlace = (i: number) => ({ x: MARGIN, y: TOP + i * ROW, width: A4.short - 2 * MARGIN, height: ROW });
/** One sheet of the contents: the name of the student, and a row for each lesson. */
export const contentsImage = (title: string, rows: readonly ContentsRow[]) =>
  strip(A4.short, A4.long, (ctx, width) => {
    const edge = MARGIN * PX_PER_MM;
    const text = (s: string, x: number, mm: number, align: CanvasTextAlign, room: number, color = "#1e1e1e", weight = 400) => {
      ctx.fillStyle = color;
      ctx.font = font(mm, weight);
      ctx.textAlign = align;
      ctx.fillText(s, x, y, room);
    };
    const inside = width - 2 * edge;
    let y = 20 * PX_PER_MM;
    text(title, width - edge, 8, "right", inside, undefined, 500);
    rows.forEach((row, i) => {
      y = (rowPlace(i).y + ROW / 2) * PX_PER_MM;
      text(row.title, width - edge, 4.6, "right", inside * 0.5, undefined, 500);
      text(row.details, width - edge - inside * 0.52, 3.8, "right", inside * 0.4, "#495057");
      text(String(row.page), edge, 4.6, "left", inside * 0.07);
      ctx.fillStyle = "#dee2e6";
      ctx.fillRect(edge, (rowPlace(i).y + ROW) * PX_PER_MM, inside, 2);
    });
  });

export const safeFileName = (name: string) => name.replace(/[\\/:*?"<>|]+/g, "-").trim() || "שיעור";

/** Written last, because only then the number of sheets is known. */
export function addPageNumbers(pdf: jsPDF, widths: readonly number[], margin = MARGIN) {
  widths.forEach((width, i) => {
    pdf.setPage(i + 1);
    const height = pdf.internal.pageSize.getHeight();
    pdf.addImage(footerImage(`עמוד ${i + 1} מתוך ${widths.length}`, width), "PNG", 0, height - margin / 2 - FOOTER, width, FOOTER);
  });
}
