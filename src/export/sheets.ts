import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { BinaryFiles } from "@excalidraw/excalidraw/types";
import type { Box } from "../board/placement";
import { boxOf, unitsOf } from "../board/units";
import { loadSetting } from "../settings";
import { splitOnA4, type PdfPart, type Span } from "./pdfLayout";
import { FOOTER, HEADER } from "./pdfParts";
import { replaceGraphsWithSnapshots } from "./snapshots";

/** White space around the drawing, in board pixels. */
export const PADDING = 24;

/** What the PDF draws of a page of the board, and how it's divided into sheets. `first`: the page that begins with the title of the lesson. */
export function sheetsOf(elements: readonly ExcalidrawElement[], files: BinaryFiles, first: boolean): { scene: ReturnType<typeof replaceGraphsWithSnapshots>; box: Box; parts: PdfPart[] } | null {
  const scene = replaceGraphsWithSnapshots(elements.filter((el) => !el.isDeleted), files);
  if (!scene.elements.length) return null;
  const { x, y, width, height } = boxOf(scene.elements);
  const box = { x: x - PADDING, y: y - PADDING, width: width + 2 * PADDING, height: height + 2 * PADDING };
  // where each item begins and ends, from the top of the picture. A group, such as a figure, is one item
  const spans = [...unitsOf(scene.elements).values()].map(boxOf).map((b): Span => [b.y - box.y, b.y + b.height - box.y]);
  const parts = splitOnA4(box.width, box.height, spans, {
    margin: loadSetting("pdfMargin"),
    header: first && loadSetting("pdfHeader") ? HEADER : 0,
    footer: loadSetting("pdfNumbers") ? FOOTER : 0,
  });
  return { scene, box, parts };
}
