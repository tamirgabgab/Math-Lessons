import { exportToCanvas } from "@excalidraw/excalidraw";
import type { jsPDF } from "jspdf";
import type { BoardContent, BoardMeta } from "../storage/db";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { drawBackground } from "../board/background";
import { boxOf, unitsOf } from "../board/units";
import { loadSetting, type PageBackground } from "../settings";
import { addPageNumbers, CONTENTS_ROWS, contentsImage, HEADER, headerImage, loadPdfFont, rowPlace, safeFileName, type ContentsRow } from "./pdfParts";
import { A4 } from "./pdfLayout";
import { linksOf, type PdfLink, type PlacedPage } from "./pdfLinks";
import { PADDING, sheetsOf } from "./sheets";

/** Longest side of a rendered sheet, in px — enough to print sharply on A4. */
const MAX_RENDER_PX = 3000;
/** Browsers refuse a canvas that is longer than this, or with more pixels than this. */
const MAX_CANVAS_SIDE = 16000;
const MAX_CANVAS_AREA = 120e6;

export type Lesson = Pick<BoardMeta, "title" | "student" | "isTemplate" | "createdAt">;
const dateOf = (meta: Lesson) => new Date(meta.createdAt).toLocaleDateString("he-IL");
/** The usual title of a lesson is its date, and then it isn't written twice. */
export const detailsOf = (meta: Lesson, ...more: string[]) => [...more, meta.isTemplate || meta.title.includes(dateOf(meta)) ? "" : dateOf(meta)].filter(Boolean).join(" · ");
const studentOf = (meta: Lesson) => (meta.isTemplate ? "" : meta.student.trim());

/** A PDF that is being built. jsPDF begins with an empty sheet, so it's made together with the first one. */
class Book {
  pdf: jsPDF | null = null;
  /** The width of each sheet, in mm. */
  widths: number[] = [];
  links: PdfLink[] = [];

  async sheet(orientation: "portrait" | "landscape", width: number): Promise<jsPDF> {
    if (this.pdf) this.pdf.addPage("a4", orientation);
    else this.pdf = new (await import("jspdf")).jsPDF({ orientation, unit: "mm", format: "a4", compress: true });
    this.widths.push(width);
    return this.pdf;
  }

  save(name: string) {
    if (!this.pdf) throw new Error("השיעור ריק — אין מה לייצא");
    if (loadSetting("pdfNumbers")) addPageNumbers(this.pdf, this.widths, loadSetting("pdfMargin"));
    this.addLinks(this.pdf);
    this.pdf.save(`${safeFileName(name)}.pdf`);
  }

  /** Written last, when no sheet is going to be added or taken out. */
  private addLinks(pdf: jsPDF) {
    const heightOf = (sheet: number) => A4.long + A4.short - this.widths[sheet - 1];
    for (const { sheet, x, y, width, height, to, top } of this.links) {
      pdf.setPage(sheet);
      // jsPDF measures the place on the other sheet by the height of the one that is open when the file is saved
      pdf.link(x, y, width, height, { pageNumber: to, top: top + heightOf(1) - heightOf(to) });
    }
    pdf.setPage(1);
  }
}

/** Renders the non-empty pages of a lesson onto A4 sheets, a long page onto several. The first has the title. */
async function addLesson(book: Book, meta: Lesson, content: BoardContent) {
  const [margin, titled, printed] = [loadSetting("pdfMargin"), loadSetting("pdfHeader"), loadSetting("pdfBackground")];
  const from = book.widths.length;
  const placed: PlacedPage[] = [];
  for (const { id, background, color, elements } of content.pages) {
    const first = book.widths.length === from;
    const sheets = sheetsOf(elements, content.files, first);
    placed.push({ id, elements, ...(sheets ? { at: { sheet: book.widths.length + 1, box: sheets.box, parts: sheets.parts } } : {}) });
    if (!sheets) continue;
    const { scene, box, parts } = sheets;

    const sheet = Math.max(box.width, ...parts.map((p) => p.to - p.from));
    const scale = Math.min(
      Math.max(1, Math.min(3, MAX_RENDER_PX / sheet)),
      MAX_CANVAS_SIDE / Math.max(box.width, box.height),
      Math.sqrt(MAX_CANVAS_AREA / (box.width * box.height)),
    );
    const drawn = await exportToCanvas({
      elements: scene.elements,
      files: scene.files,
      appState: { exportBackground: !printed, viewBackgroundColor: "#ffffff" },
      exportPadding: PADDING,
      getDimensions: (width: number, height: number) => ({ width: width * scale, height: height * scale, scale }),
    });
    const canvas = printed ? withBackground(drawn, background, color, { x: box.x, y: box.y, zoom: scale }) : drawn;

    for (const [i, part] of parts.entries()) {
      const pdf = await book.sheet(part.orientation, part.pageWidth);
      pdf.addImage(parts.length === 1 ? canvas : crop(canvas, part.from / box.height, part.to / box.height), "PNG", part.x, part.y, part.width, part.height, undefined, "FAST");
      if (first && i === 0 && titled) pdf.addImage(headerImage(meta.title, detailsOf(meta, studentOf(meta)), part.pageWidth, margin), "PNG", 0, margin / 2, part.pageWidth, HEADER);
    }
  }
  const units = new Map(placed.map((page) => [page, [...unitsOf(page.elements.filter((el) => !el.isDeleted) as ExcalidrawElement[]).values()]]));
  book.links.push(...linksOf(placed, (page, { id }) => boxOf(units.get(page)!.find((unit) => unit.some((el) => el.id === id))!)));
}

/** One lesson as a PDF. */
export async function exportBoardPdf(meta: Lesson, content: BoardContent): Promise<void> {
  await loadPdfFont();
  const book = new Book();
  await addLesson(book, meta, content);
  book.save([meta.title, studentOf(meta)].filter(Boolean).join(" - "));
}

/**
 * Lessons in one PDF, after a page of contents where each row leads to its lesson. A lesson is loaded only in its turn.
 * `onLesson` hears which one is being drawn. Returns how many lessons are in the file, and 0 when it was stopped.
 */
export async function exportNotebook(title: string, lessons: readonly (Lesson & Pick<BoardMeta, "id" | "subject" | "tags">)[], load: (id: string) => Promise<BoardContent | undefined>, onLesson: (i: number) => void, stop: AbortSignal): Promise<number> {
  await loadPdfFont();
  const book = new Book();
  // their number is known only at the end, and empty lessons may leave the last of them unused
  const sheets = Math.ceil(lessons.length / CONTENTS_ROWS);
  for (let i = 0; i < sheets; i++) await book.sheet("portrait", 210);
  const rows: ContentsRow[] = [];
  for (const [i, lesson] of lessons.entries()) {
    if (stop.aborted) return 0;
    onLesson(i);
    const content = await load(lesson.id);
    const page = book.widths.length + 1;
    if (content) await addLesson(book, lesson, content);
    if (book.widths.length >= page) rows.push({ title: lesson.title, details: detailsOf(lesson, lesson.subject, ...(lesson.tags ?? [])), page });
  }
  if (stop.aborted) return 0;
  if (!rows.length) throw new Error("השיעורים שנבחרו ריקים, ואין מה לשים במחברת.");
  const pdf = book.pdf!;
  const unused = sheets - Math.ceil(rows.length / CONTENTS_ROWS);
  for (let i = 0; i < unused; i++) pdf.deletePage(1);
  book.widths.splice(0, unused);
  rows.forEach((row) => (row.page -= unused));
  book.links = book.links.map((link) => ({ ...link, sheet: link.sheet - unused, to: link.to - unused }));
  for (let i = 0; i < rows.length; i += CONTENTS_ROWS) {
    pdf.setPage(i / CONTENTS_ROWS + 1);
    const own = rows.slice(i, i + CONTENTS_ROWS);
    pdf.addImage(contentsImage(title, own), "PNG", 0, 0, 210, 297, undefined, "FAST");
    own.forEach((row, k) => {
      const { x, y, width, height } = rowPlace(k);
      pdf.link(x, y, width, height, { pageNumber: row.page });
    });
  }
  // the list at the side of the reader
  for (const row of rows) pdf.outline.add(null, row.title, { pageNumber: row.page });
  book.save(title);
  return rows.length;
}

/** The drawing over the squares or the lines of its page. */
function withBackground(drawn: HTMLCanvasElement, background: PageBackground | undefined, color: string | undefined, place: { x: number; y: number; zoom: number }): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [drawn.width, drawn.height];
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = color ?? "#ffffff";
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
