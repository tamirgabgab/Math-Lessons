import { CaptureUpdateAction } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { addLine, getMathData, redrawEquation, type MathData } from "../math/insertEquation";
import { withoutColors } from "../math/parts";
import { COLORS } from "../ui/EditorDock";
import { lettersIn, withValues, type Letter } from "./follow";
import { isPlaneGraph, readGraph, visibleGraph } from "./graphs";
import { listOf } from "./list";

/** A line with the numbers of the sliders of a graph, under the same equation with letters. It remembers the letters and the graph. */

const slidersOf = (api: ExcalidrawImperativeAPI, key: string): Letter[] => listOf(readGraph(api, key)).sliders.map((s) => ({ name: s.name, value: Number(s.value) }));
const valued = (letters: string, sliders: readonly Letter[]) => withValues(letters, sliders, COLORS[2].value);

/** The graph that has a slider for a letter of the equation: the one on the screen, or any other. */
export function graphFor(api: ExcalidrawImperativeAPI, latex: string): string | null {
  const seen = visibleGraph(api);
  const keys = api.getSceneElements().filter(isPlaneGraph).map((el) => el.id).sort((a, b) => Number(b === seen) - Number(a === seen));
  return keys.find((key) => lettersIn(latex, slidersOf(api, key)).length > 0) ?? null;
}

/** Writes the line with the numbers, which is connected to the graph. */
export function followGraph(api: ExcalidrawImperativeAPI, el: ExcalidrawImageElement, key: string) {
  const letters = withoutColors(getMathData(el)!.latex);
  addLine(api, el, { next: valued(letters, slidersOf(api, key)), follow: { graph: key, letters } });
}

/** The line stays with the numbers that it has now. */
export function unfollow(api: ExcalidrawImperativeAPI, el: ExcalidrawImageElement) {
  replace(api, [redrawEquation(api, el, { ...getMathData(el)!, graph: undefined, letters: undefined })], CaptureUpdateAction.IMMEDIATELY);
}

const replace = (api: ExcalidrawImperativeAPI, next: readonly ExcalidrawElement[], captureUpdate: (typeof CaptureUpdateAction)[keyof typeof CaptureUpdateAction]) =>
  api.updateScene({ elements: api.getSceneElementsIncludingDeleted().map((el) => next.find((x) => x.id === el.id) ?? el), captureUpdate });

const both = (latex: string) => ({ latex, slid: latex });
export interface Followed { el: ExcalidrawImageElement; math: MathData }
/** The lines that are connected to a graph, with what it says now. */
export function followers(api: ExcalidrawImperativeAPI, key: string): Followed[] {
  const lines = api.getSceneElements().flatMap((el) => { const math = getMathData(el); return math?.graph === key && math.letters ? [{ el: el as ExcalidrawImageElement, math }] : []; });
  if (!lines.length) return [];
  const sliders = slidersOf(api, key);
  return lines.map(({ el, math }) => ({ el, math: { ...math, ...both(valued(math.letters!, sliders)) } }));
}
/** All of them, before the page is saved or copied: a slider that plays never rests. */
export const settleAll = (api: ExcalidrawImperativeAPI) => settle(api, api.getSceneElements().filter(isPlaneGraph).flatMap((el) => followers(api, el.id)));
/** Writes them on the board, without a step of undo: the slider itself has none either. */
export const settle = (api: ExcalidrawImperativeAPI, lines: readonly Followed[]) => {
  const changed = lines.filter(({ el, math }) => getMathData(el)!.latex !== math.latex);
  if (changed.length) replace(api, changed.map(({ el, math }) => redrawEquation(api, el, math)), CaptureUpdateAction.NEVER);
};
