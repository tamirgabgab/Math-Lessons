import { convertToExcalidrawElements, getCommonBounds } from "@excalidraw/excalidraw";
import type { BinaryFileData, BinaryFiles } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, FileId } from "@excalidraw/excalidraw/element/types";
import { embedElement } from "../board/embed";
import { makeThumbnail } from "../export/snapshots";
import { graphEmbed } from "../graph/graphs";
import { renderEquation } from "../math/insertEquation";
import { svgToDataURL } from "../math/latexToSvg";
import { renderPara } from "../para/insertParagraph";
import { materialize } from "../probability/materialize";
import type { ProfileId } from "../profiles/profiles";
import { DEFAULTS, loadSetting } from "../settings";
import { SIMS } from "../sim";
import { simEmbed } from "../sim/simElement";
import { H, W, readState } from "../sim/types";
import { newPage, putDemo, type Page } from "../storage/db";
import { demoLesson, type Block, type DemoPage } from "./lessons";
import { DEMOS, demoId } from "./list";

/** The column of text is as wide as a paragraph of the board, and the other one stands to its left. */
// a demo is arranged by the sizes that the app comes with, whatever the teacher chose
const TEXT = DEFAULTS.paragraphWidth;
const GAP = 60;
const SIDE = 560;
const LINE = 22;

const move = (elements: readonly ExcalidrawElement[], right: number, top: number, centre?: number): ExcalidrawElement[] => {
  const [x1, y1, x2] = getCommonBounds(elements);
  const dx = centre === undefined ? right - x2 : centre - (x1 + x2) / 2;
  return elements.map((el) => ({ ...el, x: el.x + dx, y: el.y + top - y1 }));
};

/** A simulation keeps the size of its buttons at any zoom, so on a board that is zoomed out it needs more of the page. */
function simHeight(b: Block & { kind: "sim" }, zoom: number) {
  const sim = SIMS[b.sim];
  const state = readState(sim.initial, b.state);
  const { facts } = sim.draw(state, () => true);
  const rows = Math.ceil((facts.length + 1) / 2) + sim.controls(state).length;
  return (SIDE * H) / W + (60 + 36 * rows) / zoom;
}

/** The elements of a block at any place. */
function blockElements(b: Block, width: number, files: BinaryFiles, zoom: number): ExcalidrawElement[] {
  if (b.kind === "figure") return materialize(b.shapes);
  if (b.kind === "graph") return [embedElement({ x: 0, y: 0, width: SIDE, height: 400, ...graphEmbed(b.app ?? "graphing", b.seed) })];
  if (b.kind === "sim") return [embedElement({ x: 0, y: 0, width: SIDE, height: simHeight(b, zoom), ...simEmbed(b.sim, b.state) })];
  const { rendered, data } = b.kind === "math"
    ? renderEquation({ latex: b.latex, fontSize: DEFAULTS.equationSize, color: DEFAULTS.equationColor })
    : renderPara({ source: b.source, fontSize: DEFAULTS.paragraphSize, color: DEFAULTS.paragraphColor, width });
  const id = crypto.randomUUID() as FileId;
  files[id] = { id, dataURL: svgToDataURL(rendered.svg) as BinaryFileData["dataURL"], mimeType: "image/svg+xml", created: Date.now() };
  return convertToExcalidrawElements([
    { type: "image", fileId: id, x: 0, y: 0, width: rendered.width, height: rendered.height, status: "saved", customData: data as unknown as Record<string, unknown> },
  ]);
}

/** A circle that was drawn by hand around something. */
function circle(around: readonly ExcalidrawElement[]): ExcalidrawElement[] {
  const [x1, y1, x2, y2] = getCommonBounds(around);
  return convertToExcalidrawElements([
    { type: "ellipse", x: x1 - 26, y: y1 - 16, width: x2 - x1 + 52, height: y2 - y1 + 32, strokeColor: "#e03131", strokeWidth: 2, roughness: 2, backgroundColor: "transparent" },
  ]);
}

function pageElements({ text, side }: DemoPage, files: BinaryFiles, zoom: number): ExcalidrawElement[] {
  const column = (blocks: readonly Block[], right: number, width: number) => {
    let y = 0;
    return blocks.flatMap((b) => {
      const round = "mark" in b && b.mark;
      const centred = b.kind === "figure" || round;
      const placed = move(blockElements(b, width, files, zoom), right, y + (round ? 16 : 0), centred ? right - width / 2 : undefined);
      const all = round ? [...placed, ...circle(placed)] : placed;
      y = getCommonBounds(all)[3] + LINE;
      return all;
    });
  };
  return [...column(text, 0, TEXT), ...column(side, -TEXT - GAP, SIDE)];
}

/** Where the page opens: everything across, from the top, whatever the size of the window. */
function viewOf(): NonNullable<Page["view"]> {
  const pages = 140;
  const width = Math.max(500, window.innerWidth - pages - (loadSetting("panelOpen") ? 365 : 0));
  const zoom = Math.min(1, Math.max(0.5, Math.floor((width / (TEXT + GAP + SIDE + 80)) * 100) / 100));
  // the bar of the drawing tools covers the top
  return { scrollX: width / zoom - 40, scrollY: 100 / zoom, zoom, width };
}

/** Writes the demo lesson of a profile, over the one that was there, and returns its id. */
export async function buildDemo(profile: ProfileId): Promise<string> {
  const files: BinaryFiles = {};
  const pages: Page[] = [];
  for (const p of demoLesson(profile).pages) {
    const view = viewOf();
    const elements = pageElements(p, files, view.zoom);
    pages.push({ ...newPage(), elements, view, thumbnail: await makeThumbnail(elements, files) });
  }
  const id = demoId(profile);
  await putDemo({ id, title: `שיעור דוגמה: ${DEMOS.find((d) => d.profile === profile)!.title}`, profile }, { id, pages, files });
  return id;
}
