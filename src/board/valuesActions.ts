import { CaptureUpdateAction, convertToExcalidrawElements } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { readAxes } from "../axes/axes";
import { grid } from "../draw/grid";
import { changeGraph, insertGraph, readGraph, visibleGraph } from "../graph/graphs";
import { TABLE_POINT } from "../graph/list";
import { desmosNumber } from "../graph/seed";
import { findFigure, insertDiagram } from "../probability/materialize";
import { dot } from "../probability/shapes";
import { INK } from "../sim/svg";
import { columnsOf, pointsIn, tableOf } from "../values/values";
import { getAxesData, visibleAxes } from "./axesActions";

/** Adds the table under the equation. `empty`: only the x are written, and the student fills the rest. */
export function insertValues(api: ExcalidrawImperativeAPI, latex: string, typed: string, empty: boolean) {
  const { xs, ys } = tableOf(latex, typed)!;
  insertDiagram(api, grid([xs, empty ? ys.map((y, i) => (i ? "" : y)) : ys], { headerColumn: true }), { tool: "values", config: { latex } });
}

/** The points that are in the table now. A text that was written in an empty cell counts too. */
function pointsOf(api: ExcalidrawImperativeAPI, groupId: string, latex: string) {
  const cells = findFigure(api, groupId)!.elements.filter((el) => el.type === "rectangle");
  const points = pointsIn(latex, columnsOf(cells, api.getSceneElements().filter((el) => el.type === "text")));
  if (!points.length) throw new Error("אין בטבלה נקודות. צריך מספרים בשורה של x.");
  return points;
}

/** Marks the points of a table on the empty axes. Returns what to say when some of them have no place there. */
export function pointsToAxes(api: ExcalidrawImperativeAPI, groupId: string, latex: string): string | null {
  const points = pointsOf(api, groupId, latex);
  const axes = visibleAxes(api);
  const data = getAxesData(axes);
  if (!axes || !data) throw new Error("מערכת הצירים כבר לא על המסך.");
  const { plane } = readAxes(data.config);
  const k = axes.width / data.baseWidth;
  const size = 11 * k;
  const seen = points.filter(({ x, y }) => x >= plane.left - 1e-9 && x <= plane.right + 1e-9 && y >= plane.bottom - 1e-9 && y <= plane.top + 1e-9);
  const scene = api.getSceneElementsIncludingDeleted();
  const added = seen
    .map(({ x, y }) => ({ x: axes.x + plane.X(x) * k - size / 2, y: axes.y + plane.Y(y) * k - size / 2 }))
    .filter((at) => !scene.some((el) => !el.isDeleted && el.type === "ellipse" && Math.abs(el.x - at.x) < 1 && Math.abs(el.y - at.y) < 1));
  if (added.length) {
    const dots = convertToExcalidrawElements(added.map((at) => dot(at.x + size / 2, at.y + size / 2, size / 2, INK.red)));
    api.updateScene({ elements: [...scene, ...dots], captureUpdate: CaptureUpdateAction.IMMEDIATELY });
  }
  const out = points.length - seen.length;
  if (out) return out === 1 ? "נקודה אחת מחוץ לטווח של הצירים." : `${out} נקודות מחוץ לטווח של הצירים.`;
  return added.length ? null : "הנקודות כבר על הצירים.";
}

/** Marks the points of a table on the graph that is on the screen, or on a new one. */
export function pointsToGraph(api: ExcalidrawImperativeAPI, groupId: string, latex: string): string | null {
  const expressions = pointsOf(api, groupId, latex).map(({ x, y }) => {
    const [a, b] = [desmosNumber(x), desmosNumber(y)];
    return { id: `${TABLE_POINT}${a},${b}`, latex: `\\left(${a},${b}\\right)`, color: INK.red, fixed: true };
  });
  const graph = visibleGraph(api);
  if (!graph) {
    insertGraph(api, "graphing", { expressions });
    return null;
  }
  const known = new Set(readGraph(api, graph).map((x) => x.id));
  const added = expressions.filter((e) => !known.has(e.id));
  if (added.length) changeGraph(graph, { expressions: added });
  return added.length ? "הנקודות נוספו לגרף שעל המסך." : "הנקודות כבר בגרף שעל המסך.";
}
