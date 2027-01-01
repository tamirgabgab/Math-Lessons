import { CaptureUpdateAction, convertToExcalidrawElements, newElementWith } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { getMathData, redrawEquation } from "../math/insertEquation";
import { getParaData, renderPara } from "../para/insertParagraph";
import { getBraceData, isBrace, redrawBrace } from "./braceActions";
import { withRoom } from "./changeItems";
import { dressFor, sizeOf, type Look, type LookKind } from "./look";
import { overlaps, type Box, type Point } from "./placement";
import { isFill } from "./sceneUtils";
import { redrawn } from "./svgElement";
import { boxOf, piecesOf } from "./units";

/** Copies the style of one item to others. */

const SHAPES = new Set(["rectangle", "ellipse", "diamond", "line", "arrow", "freedraw"]);

function kindOf(el: ExcalidrawElement): LookKind | null {
  if (el.locked || isFill(el)) return null;
  if (getMathData(el)) return "math";
  if (getParaData(el)) return "para";
  if (isBrace(el)) return "brace";
  return el.type === "text" ? "text" : SHAPES.has(el.type) ? "shape" : null;
}

/** The style of an item, or null for one that has no style of its own (a graph, a photo). */
export function lookOf(el: ExcalidrawElement | null | undefined): Look | null {
  const from = el && kindOf(el);
  if (!el || !from) return null;
  const math = getMathData(el);
  const data = math ?? getParaData(el) ?? getBraceData(el);
  if (data) return { from, color: data.color, size: sizeOf(data.fontSize, el.width / data.baseWidth), ...(math?.frame ? { frame: math.frame } : {}) };
  if (el.type === "text") return { from, color: el.strokeColor, size: sizeOf(el.fontSize, 1) };
  const { strokeWidth, strokeStyle, roughness, opacity, backgroundColor, fillStyle } = el;
  return { from, color: el.strokeColor, line: { strokeWidth, strokeStyle, roughness, opacity, backgroundColor, fillStyle } };
}

/** The item without the teacher's own resizing: the size is now in its letters. */
const unscaled = (el: ExcalidrawImageElement, baseWidth: number, right: boolean): ExcalidrawImageElement =>
  ({ ...el, x: right ? el.x + el.width - baseWidth : el.x, width: baseWidth, height: (el.height * baseWidth) / el.width });

function dressed(api: ExcalidrawImperativeAPI, el: ExcalidrawElement, look: Look): ExcalidrawElement | null {
  const kind = kindOf(el);
  if (!kind) return null;
  const { color, size, frame, line } = dressFor(kind, look);
  const image = el as ExcalidrawImageElement;
  const letters = size ? { fontSize: size } : {};
  const math = getMathData(el);
  if (math) return redrawEquation(api, size ? unscaled(image, math.baseWidth, false) : image, { ...math, color, ...letters, ...(frame === undefined ? {} : { frame: frame ?? undefined }) });
  const para = getParaData(el);
  if (para) {
    const { rendered, data } = renderPara({ ...para, color, ...letters });
    return redrawn(api, size ? unscaled(image, para.baseWidth, true) : image, rendered, data, "right");
  }
  if (isBrace(el)) return redrawBrace(api, el, { color, ...letters });
  if (el.type === "text") {
    // a text inside a shape has the size that fits there
    if (!size || el.containerId) return newElementWith(el, { strokeColor: color });
    const { text, fontFamily, textAlign } = el;
    const [again] = convertToExcalidrawElements([{ type: "text", x: 0, y: 0, text, fontFamily, textAlign, fontSize: size }]);
    const { width, height } = again;
    const shift = { left: 0, center: 0.5, right: 1 }[textAlign as "left"] ?? 0;
    return newElementWith(el, { strokeColor: color, fontSize: size, width, height, x: el.x + (el.width - width) * shift });
  }
  return newElementWith(el, { strokeColor: color, ...line } as never);
}

/** Gives the style to these items, in one step of undo. Returns how many of them can have it. A function gives each item its own. */
export function applyLook(api: ExcalidrawImperativeAPI, items: readonly ExcalidrawElement[], look: Look | ((el: ExcalidrawElement) => Look | null)): number {
  const ids = new Set(items.map((el) => el.id));
  const next = new Map<string, ExcalidrawElement>();
  for (const el of api.getSceneElements()) {
    const own = !ids.has(el.id) ? null : typeof look === "function" ? look(el) : look;
    const out = own && dressed(api, el, own);
    if (out) next.set(el.id, out);
  }
  if (next.size) {
    api.updateScene({ elements: withRoom(api.getSceneElementsIncludingDeleted(), next), captureUpdate: CaptureUpdateAction.IMMEDIATELY });
    api.addFiles([]); // draws the new pictures now
  }
  return next.size;
}

const area = (b: Box) => b.width * b.height;
/** What is under a point and can have a style. Of two items the smaller one, so a shape around an equation doesn't hide it. */
export function dressableAt(api: ExcalidrawImperativeAPI, at: Point): ExcalidrawElement | null {
  const near = 8 / api.getAppState().zoom.value;
  const spot: Box = { x: at.x - near, y: at.y - near, width: 2 * near, height: 2 * near };
  const hits = api.getSceneElements().filter((el) => kindOf(el) && piecesOf([el]).some((p) => overlaps(p, spot)));
  return hits.sort((a, b) => area(boxOf([a])) - area(boxOf([b])))[0] ?? null;
}
/** Everything whose middle is inside the box. */
export const dressableIn = (api: ExcalidrawImperativeAPI, box: Box): ExcalidrawElement[] =>
  api.getSceneElements().filter((el) => {
    const b = boxOf([el]);
    const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
    return kindOf(el) && x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height;
  });
