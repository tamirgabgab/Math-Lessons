import type { jsPDF } from "jspdf";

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

export const safeFileName = (name: string) => name.replace(/[\\/:*?"<>|]+/g, "-").trim() || "שיעור";

/** Written last, because only then the number of sheets is known. */
export function addPageNumbers(pdf: jsPDF, widths: readonly number[], margin = MARGIN) {
  widths.forEach((width, i) => {
    pdf.setPage(i + 1);
    const height = pdf.internal.pageSize.getHeight();
    pdf.addImage(footerImage(`עמוד ${i + 1} מתוך ${widths.length}`, width), "PNG", 0, height - margin / 2 - FOOTER, width, FOOTER);
  });
}
