import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { BinaryFiles } from "@excalidraw/excalidraw/types";
import { curveOf } from "../board/axesActions";
import { byHand, isInk } from "../board/inkActions";
import { isNote } from "../board/sceneUtils";
import { boxOf, unitsOf } from "../board/units";
import { isForce } from "../forces/forces";
import type { BoardContent } from "../storage/db";
import { download } from "../ui/download";
import { textOf, textsOf } from "../word/fromBoard";
import { latexFile, LATEXMKRC, type LatexPage, type LatexPiece } from "../word/latex";
import { zip } from "../word/zip";
import { PADDING, pictureOf } from "./copyPicture";
import { detailsOf, type Lesson } from "./exportPdf";
import { safeFileName } from "./pdfParts";

/** An equation in the usual size is as big as the text of the file, 12 points. */
const CM = 0.015;
const MOST_CM = 16;

/** What a unit gives as a picture. A shape with names on it and forces are a figure, and other handwriting stays out. Beside a text: a photo or a graph that was grouped with it. */
function drawn(unit: readonly ExcalidrawElement[]): readonly ExcalidrawElement[] {
  if (unit.some(textOf)) return unit.filter((el) => !textOf(el) && !byHand(el) && !isNote(el));
  if (unit.every(byHand)) return unit.some((el) => el.customData?.label || isForce(el)) ? unit : [];
  return unit.filter((el) => !isInk(el) || isForce(el));
}

/** The items of a page from the top down, without a picture between lines that stand together. */
async function piecesOf(elements: readonly ExcalidrawElement[], files: BinaryFiles, add: (picture: Blob) => Promise<string>): Promise<{ pieces: LatexPiece[]; left: number }> {
  const units = [...unitsOf(elements).values()];
  // axes and the function that was revealed on them are two pictures, one over the other
  const pictures = units.filter((unit) => !curveOf(unit[0])).map((unit) => [...drawn(unit), ...elements.filter((el) => curveOf(el) === unit[0].id)]);
  const pieces: { piece: LatexPiece; top: number }[] = textsOf(elements).map((piece) => ({ piece, top: piece.top! }));
  for (const els of pictures.filter((x) => x.length)) {
    const picture = await pictureOf(els, files, false, "#ffffff");
    const { y, width } = boxOf(els);
    if (picture) pieces.push({ piece: { file: await add(picture), width: Math.min(MOST_CM, Math.round((width + 2 * PADDING) * CM * 10) / 10) }, top: y });
  }
  const shown = new Set(pictures.flat());
  return { pieces: pieces.sort((a, b) => a.top - b.top).map((x) => x.piece), left: elements.filter((el) => byHand(el) && !shown.has(el)).length };
}

/** A lesson as a project for Overleaf. Returns how many drawings by hand were left out. */
export async function downloadLatex(meta: Lesson, content: BoardContent): Promise<number> {
  const pictures: { name: string; text: Uint8Array }[] = [];
  const add = async (picture: Blob) => {
    const name = `figures/figure-${pictures.length + 1}.png`;
    pictures.push({ name, text: new Uint8Array(await picture.arrayBuffer()) });
    return name;
  };
  const pages: LatexPage[] = [];
  let left = 0;
  for (const { name, elements } of content.pages) {
    const page = await piecesOf(elements.filter((el) => !el.isDeleted), content.files, add);
    left += page.left;
    if (page.pieces.length) pages.push({ name, pieces: page.pieces });
  }
  if (!pages.length) throw new Error(left ? "יש בשיעור רק כתב יד, והוא לא נכנס לקובץ LaTeX" : "השיעור ריק, אין מה לייצא");
  const tex = latexFile(meta.title, detailsOf(meta), pages);
  download(zip([{ name: "main.tex", text: tex }, { name: "latexmkrc", text: LATEXMKRC }, ...pictures]), "application/zip", `${safeFileName(meta.title)}.zip`);
  return left;
}
