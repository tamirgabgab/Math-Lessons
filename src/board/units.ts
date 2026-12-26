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
