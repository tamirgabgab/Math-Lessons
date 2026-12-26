import { getCommonBounds } from "@excalidraw/excalidraw";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { Box } from "./placement";

/** What moves together: a figure, or an equation with its notes, is one item. A text inside a shape goes with it. */
export function unitsOf(scene: readonly ExcalidrawElement[]): Map<string, ExcalidrawElement[]> {
  const byId = new Map(scene.map((el) => [el.id, el]));
  const units = new Map<string, ExcalidrawElement[]>();
  for (const el of scene) {
    const holder = "containerId" in el && el.containerId ? byId.get(el.containerId) : undefined;
    const key = (holder ?? el).groupIds.at(-1) ?? holder?.id ?? el.id;
    const unit = units.get(key);
    if (unit) unit.push(el);
    else units.set(key, [el]);
  }
  return units;
}

/** What elements really cover. The x and y of a line are its first point, not its corner. */
export const boxOf = (els: readonly ExcalidrawElement[]): Box => {
  const [x1, y1, x2, y2] = getCommonBounds(els);
  return { x: x1, y: y1, width: x2 - x1, height: y2 - y1 };
};

/** A drawing in small pieces, so that a long line over the page doesn't count as everything under it. */
export function piecesOf(els: readonly ExcalidrawElement[]): Box[] {
  return els.flatMap((el) => {
    if (!("points" in el) || el.angle) return [boxOf([el])];
    const out: Box[] = [];
    const step = Math.max(1, Math.ceil(el.points.length / 40));
    for (let i = 0; i < el.points.length - 1; i += step) {
      const [a, b] = [el.points[i], el.points[Math.min(i + step, el.points.length - 1)]];
      // a long straight line is cut too
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 40));
      for (let k = 0; k < n; k++) {
        const at = (t: number) => [el.x + a[0] + (b[0] - a[0]) * t, el.y + a[1] + (b[1] - a[1]) * t];
        const [[x1, y1], [x2, y2]] = [at(k / n), at((k + 1) / n)];
        out.push({ x: Math.min(x1, x2) - 1, y: Math.min(y1, y2) - 1, width: Math.abs(x2 - x1) + 2, height: Math.abs(y2 - y1) + 2 });
      }
    }
    return out.length ? out : [boxOf([el])];
  });
}
