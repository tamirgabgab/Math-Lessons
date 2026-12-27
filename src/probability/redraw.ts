import { CaptureUpdateAction, getCommonBounds, newElementWith } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { FigureSource } from "../board/boardActions";
import { lineOf } from "../board/inkActions";
import { keepGoto } from "../board/links";
import type { Point } from "../board/placement";
import type { P } from "../draw/figures";
import { findFigure, materialize, resized, type FigureData } from "./materialize";
import type { Skeleton } from "./shapes";

/** A figure that is changed on the board itself: it's drawn again exactly in its place after every change, and only its data is the state. */

export interface Place {
  /** Where the (0,0) of the drawing is, and how much the teacher enlarged it. */
  origin: Point;
  scale: number;
}
type Figure = NonNullable<ReturnType<typeof findFigure>>;

/** The figure as it was before it was rotated. */
function upright(elements: readonly ExcalidrawElement[]): ExcalidrawElement[] {
  const middle = (els: readonly ExcalidrawElement[]) => { const [x1, y1, x2, y2] = getCommonBounds(els); return [(x1 + x2) / 2, (y1 + y2) / 2]; };
  const [cx, cy] = middle(elements);
  return elements.map((el) => {
    const [x, y] = middle([el]);
    const [sin, cos] = [Math.sin(-el.angle), Math.cos(-el.angle)];
    return { ...el, angle: 0 as ExcalidrawElement["angle"], x: el.x + cx - x + (x - cx) * cos - (y - cy) * sin, y: el.y + cy - y + (x - cx) * sin + (y - cy) * cos };
  });
}
/** What is clicked on a figure is never rotated, so one that was is drawn straight when it's opened. */
export const isTurned = (api: ExcalidrawImperativeAPI, groupId: string) => Boolean(findFigure(api, groupId)?.elements.some((el) => el.angle));

/** The place of a figure. `start` is where its first line starts in the drawing. */
export function placeOf(figure: Figure, [x, y]: P): Place {
  const elements = upright(figure.elements);
  const [left, , right] = getCommonBounds(elements);
  const scale = figure.data.baseWidth > 0 ? (right - left) / figure.data.baseWidth : 1;
  const [first] = lineOf(elements.find((el) => el.customData?.kind === "figure")!);
  return { origin: { x: first.x - x * scale, y: first.y - y * scale }, scale };
}

/** Draws the figure again in its place, in one step of undo. */
export function redraw(api: ExcalidrawImperativeAPI, groupId: string, skeletons: Skeleton[], source: FigureSource, { origin, scale }: Place) {
  const old = findFigure(api, groupId);
  const natural = materialize(skeletons, groupId);
  const [left, , right] = getCommonBounds(natural);
  const data = keepGoto<FigureData>(old?.elements.find((el) => el.customData?.kind === "figure"), { kind: "figure", ...source, baseWidth: right - left });
  const placed = natural.map((el, i) => {
    const big = resized(el, scale);
    return { ...big, x: big.x + origin.x, y: big.y + origin.y, groupIds: old?.groupIds ?? [groupId], ...(i ? {} : { customData: data }) } as ExcalidrawElement;
  });
  const scene = api.getSceneElementsIncludingDeleted();
  const gone = new Set(old?.elements.map((el) => el.id));
  const at = old ? scene.findIndex((el) => gone.has(el.id)) : scene.length;
  const rest = scene.map((el) => (gone.has(el.id) ? newElementWith(el, { isDeleted: true }) : el));
  api.updateScene({ elements: [...rest.slice(0, at), ...placed, ...rest.slice(at)], captureUpdate: CaptureUpdateAction.IMMEDIATELY });
}
