import { groupSource, type Sheet } from "../library/sheets/types";
import { svgToDataURL } from "../math/latexToSvg";
import { parseParagraph } from "../para/parse";
import { renderParagraph } from "../para/renderParagraph";
import { A4, splitColumns, stackOnPages } from "./pdfLayout";
import { addPageNumbers, FOOTER, HEADER, headerImage, loadPdfFont, MARGIN, safeFileName } from "./pdfParts";

const GAP = 6;
const COLUMN = (A4.short - 2 * MARGIN - GAP) / 2;
/** Millimetres per pixel: text of 18px is printed at about 11pt. */
const MM = 0.21;
/** Enough to print sharply. */
const PIXELS = 3;

async function picture(source: string) {
  const { svg, width, height } = renderParagraph(parseParagraph(source), { fontSize: 18, color: "#1e1e1e", width: Math.floor(COLUMN / MM), pixelScale: PIXELS });
  const image = new Image();
  image.src = svgToDataURL(svg);
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * PIXELS);
  canvas.height = Math.ceil(height * PIXELS);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  // a formula doesn't wrap, so a long one makes its group smaller
  const scale = Math.min(MM, COLUMN / width);
  return { canvas, width: width * scale, height: height * scale };
}

/** Formula sheets on upright A4 pages, each in two columns. Short sheets share a page. */
export async function exportSheetsPdf(sheets: readonly Sheet[], title: string): Promise<void> {
  await loadPdfFont();
  const { jsPDF } = await import("jspdf");
  const blocks = [];
  for (const sheet of sheets) {
    const groups = [];
    for (const g of sheet.groups) groups.push(await picture(groupSource(g)));
    const first = splitColumns(groups.map((g) => g.height + GAP / 2));
    const columns = [groups.slice(0, first), groups.slice(first)];
    const tall = Math.max(...columns.map((c) => c.reduce((sum, g) => sum + g.height + GAP / 2, 0)));
    blocks.push({ sheet, columns, height: HEADER + tall });
  }

  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
  const places = stackOnPages(blocks.map((b) => b.height), A4.long - 2 * MARGIN - FOOTER, GAP);
  let pages = 1;
  blocks.forEach(({ sheet, columns }, i) => {
    const { page, y } = places[i];
    for (; pages <= page; pages++) pdf.addPage("a4", "portrait");
    pdf.setPage(page + 1);
    const top = MARGIN + y;
    pdf.addImage(headerImage(sheet.title, "", A4.short), "PNG", 0, top, A4.short, HEADER);
    columns.forEach((groups, c) => {
      let down = top + HEADER;
      for (const g of groups) {
        // the first column is the right one
        const right = A4.short - MARGIN - c * (COLUMN + GAP);
        pdf.addImage(g.canvas, "PNG", right - g.width, down, g.width, g.height, undefined, "FAST");
        down += g.height + GAP / 2;
      }
    });
  });
  addPageNumbers(pdf, Array.from({ length: pages }, () => A4.short));
  pdf.save(`${safeFileName(title)}.pdf`);
}
