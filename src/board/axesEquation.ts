import { CaptureUpdateAction, newElementWith } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { readAxes } from "../axes/axes";
import { recognise } from "../axes/recognise";
import { equationDefaults, getMathData, redrawEquation } from "../math/insertEquation";
import { getParaData, renderPara } from "../para/insertParagraph";
import { answersHidden, loadSetting } from "../settings";
import { getAxesData } from "./axesActions";
import { INK_TYPES, inside, middle } from "./ink";
import { lineOf } from "./inkActions";
import { overlaps, type Point } from "./placement";
import { keepInView } from "./sceneUtils";
import { shapeOf } from "./Straighten";
import { redrawn } from "./svgElement";
import { column } from "./systemActions";
import { boxOf } from "./units";
import type { Straight } from "./straighten";

/** The empty axes that a drawing is on. A force, or an arrow with its components, isn't the graph of anything. */
export const axesUnder = (api: ExcalidrawImperativeAPI, el: ExcalidrawElement) =>
  INK_TYPES.has(el.type) && !el.customData?.force && !el.customData?.vector ? api.getSceneElements().filter((x) => getAxesData(x) && inside(middle(boxOf([el])), x)).at(-1) : undefined;

const moved = (shape: Straight, to: (p: Point) => Point, k: number): Straight => {
  if ("points" in shape) return { ...shape, points: shape.points.map(to) };
  return { ...shape, box: { ...to(shape.box), width: shape.box.width * k, height: shape.box.height * k } };
};

/** The drawing moves to the exact line, circle or parabola, and its equation is written beside the axes, under a cover. One step of undo. */
export function equationOf(api: ExcalidrawImperativeAPI, el: ExcalidrawElement) {
  const axes = axesUnder(api, el);
  if (!axes) return;
  const data = getAxesData(axes)!;
  const k = axes.width / data.baseWidth;
  const { latex, shape } = recognise(lineOf(el).map(({ x, y }) => ({ x: (x - axes.x) / k, y: (y - axes.y) / k })), readAxes(data.config));
  const exact = shapeOf(el, moved(shape, ({ x, y }) => ({ x: axes.x + x * k, y: axes.y + y * k }), k));
  const gap = loadSetting("lineGap");
  const [line] = column(api, [{ ...equationDefaults(), latex, color: el.strokeColor, covered: answersHidden() }], { y: axes.y, scale: 1, x: () => axes.x + axes.width + gap });
  const at = boxOf([line]);
  const taken = api.getSceneElements().filter((x) => x.id !== el.id).map((x) => boxOf([x]));
  // under what is written there already
  for (let hit; (hit = taken.find((x) => overlaps(x, at))); ) at.y = hit.y + hit.height + gap;
  // locked, so that selecting the page doesn't copy the answer or go on from it
  const equation = newElementWith(line, { y: at.y, locked: true });
  api.updateScene({
    elements: [...api.getSceneElementsIncludingDeleted().flatMap((x) => (x.id === el.id ? [newElementWith(x, { isDeleted: true }), exact] : [x])), equation],
    appState: { selectedElementIds: {}, selectedGroupIds: {} },
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
  keepInView(api, at);
}

const open = (api: ExcalidrawImperativeAPI, el: ExcalidrawImageElement) => {
  const math = getMathData(el);
  if (math) return redrawEquation(api, el, { ...math, covered: undefined });
  const { rendered, data } = renderPara({ ...getParaData(el)!, covered: undefined });
  return redrawn(api, el, rendered, data, "right");
};
/** An equation or a paragraph. It isn't a step of Ctrl+Z, like the graph that is uncovered on the axes. */
export function uncover(api: ExcalidrawImperativeAPI, id: string) {
  const elements = api.getSceneElementsIncludingDeleted().map((el) => (el.id === id ? newElementWith(open(api, el as ExcalidrawImageElement), { locked: false }) : el));
  api.updateScene({ elements, captureUpdate: CaptureUpdateAction.NEVER });
  api.addFiles([]); // draws the new picture now, and not half a second later
}
