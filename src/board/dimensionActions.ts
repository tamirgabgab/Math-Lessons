import { CaptureUpdateAction, convertToExcalidrawElements, newElementWith } from "@excalidraw/excalidraw";
import type { AppState, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { joining } from "../forces/forceActions";
import { penOf, polyline } from "../instruments/draw";
import { dist, type Point } from "../instruments/geometry";
import { inside, middle } from "./ink";
import { lineOf, selectionWith } from "./inkActions";
import { hasCorners, labelOf, labelsOn, matesOf, onPoints, setLabels } from "./labelActions";
import { measured, placesFor } from "./labels";
import { isStroke } from "./sceneUtils";
import { nearestOn } from "./trim";

/**
 * Lines with two heads and a size. Beside a side of a shape it's one of its labels (`-s0`), and between any two places
 * it's an arrow of its own (`dimension` in its data), whose size is the label of its only side.
 */
export interface Dimension { id: string; key: string; a: Point; b: Point }

/** A dimension that is there or can be. `lines`: where a click means it, the side itself and the line beside it. `texts`: its size. */
interface Side extends Dimension { lines: readonly (readonly Point[])[]; texts: readonly ExcalidrawElement[] }

/** All the sides, and the arrows between two places. */
export const sidesOf = (scene: readonly ExcalidrawElement[]): Side[] =>
  scene.filter((el) => (el.customData?.dimension && !el.locked) || hasCorners(scene, el)).flatMap((el) => {
    const line = lineOf(el);
    const mates = matesOf(scene, el);
    const keys = el.customData?.dimension ? ["s0"] : placesFor(line, labelsOn(scene, el), "-", "h").map((x) => x.key);
    return keys.map((key) => {
      const { a, b } = measured(line, key)!;
      const own = mates.filter((x) => labelOf(x)!.at === key);
      return { id: el.id, key, a, b, lines: [[a, b], ...own.filter((x) => x.type !== "text").map(lineOf)], texts: own.filter((x) => x.type === "text") };
    });
  });
/** The one that is near this place. */
export const dimensionAt = (sides: readonly Side[], p: Point, reach: number): Dimension | null =>
  sides.map((side) => ({ side, far: side.texts.some((t) => inside(p, t)) ? 0 : Math.min(...side.lines.map((l) => nearestOn(l, p).far)) }))
    .filter((x) => x.far < reach).sort((x, y) => x.far - y.far)[0]?.side ?? null;

const textOf = (api: ExcalidrawImperativeAPI, { id, key }: Dimension) => {
  const scene = api.getSceneElements();
  const el = scene.find((x) => x.id === id);
  return (el && labelsOn(scene, el).get(key)) ?? "";
};
/** The size that is written there. "" when there is none yet. */
export const sizeAt = (api: ExcalidrawImperativeAPI, at: Dimension) => textOf(api, at).trim();
/** Writes the size. A dimension beside a side is there also without one. */
export function setSize(api: ExcalidrawImperativeAPI, at: Dimension, text: string) {
  const value = text.trim() || (at.key.startsWith("-") ? " " : "");
  if (value !== textOf(api, at)) setLabels(api, at.id, new Map([[at.key, value]]));
}

/** Takes the whole dimension away. */
export function removeDimension(api: ExcalidrawImperativeAPI, at: Dimension) {
  if (at.key.startsWith("-")) return setLabels(api, at.id, new Map([[at.key, ""]]));
  const scene = api.getSceneElementsIncludingDeleted();
  const el = scene.find((x) => x.id === at.id);
  const gone = el && [el, ...matesOf(scene, el)];
  if (gone) api.updateScene({ elements: scene.map((x) => (gone.includes(x) ? newElementWith(x, { isDeleted: true }) : x)), captureUpdate: CaptureUpdateAction.IMMEDIATELY });
}

/** A dimension between two places. When one drawing has both of them, or the only one that has any, they move together. */
export function addDimension(api: ExcalidrawImperativeAPI, a: Point, b: Point): Dimension {
  const scene = api.getSceneElements();
  const on = (el: ExcalidrawElement, p: Point) => nearestOn(lineOf(el), p).far < 3 || (el.type === "ellipse" && dist(p, middle(el)) < 3);
  const touched = scene.filter((el) => isStroke(el) && !el.locked && (on(el, a) || on(el, b)));
  const both = touched.filter((el) => on(el, a) && on(el, b));
  const units = new Set((both.length ? both : touched).map((el) => el.groupIds.at(-1) ?? el.id));
  const host = units.size === 1 ? (both[0] ?? touched[0]) : null;
  const { groups, joined } = joining(scene, host);
  const [made] = convertToExcalidrawElements([{ ...polyline([a, b], penOf(api)), type: "arrow", strokeWidth: 1.5, startArrowhead: "arrow", endArrowhead: "arrow" } as never]);
  // exactly from place to place: an arrow that was just made is half a unit shorter
  const arrow = { ...onPoints(made, [a, b]), index: null, groupIds: groups, customData: { dimension: true, ...(host ? { note: true, ink: true } : {}) } } as unknown as ExcalidrawElement;
  const elements = [...joined(api.getSceneElementsIncludingDeleted()), arrow];
  // a drawing that is selected now is a part of a group
  const selected = new Set(Object.keys(api.getAppState().selectedElementIds));
  api.updateScene({ elements, appState: selectionWith(elements, selected) as AppState, captureUpdate: CaptureUpdateAction.IMMEDIATELY });
  return { id: arrow.id, key: "s0", a, b };
}
