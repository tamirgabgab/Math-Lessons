import { newElementWith } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { afterRows } from "../linalg/rowOps";
import { getMathData, plainLatex } from "../math/insertEquation";
import { loadSetting } from "../settings";
import { withPlace } from "./changeItems";
import { overlaps } from "./placement";
import { viewBox } from "./sceneUtils";
import { column, put } from "./systemActions";
import { boxOf } from "./units";

const middle = (el: ExcalidrawElement) => el.y + el.height / 2;

/** The next matrix, beside the one that the operation was done on. With no room there, under the first matrix of the row. Returns its id. */
export function addRows(api: ExcalidrawImperativeAPI, el: ExcalidrawImageElement, typed: string): string {
  const { fontSize, color, baseWidth } = getMathData(el)!;
  const scale = el.width / baseWidth;
  const gap = loadSetting("lineGap");
  const space = 8 * scale;
  const [made] = column(api, [{ latex: afterRows(plainLatex(el)!, typed).latex, fontSize, color }], { y: 0, scale, x: () => 0 });
  const { width, height } = made;
  const all = api.getSceneElements();
  const beside = { x: el.x + el.width + space, y: middle(el) - height / 2, width, height };
  const view = viewBox(api);
  let place = beside;
  if (beside.x + width > view.x + view.width || all.some((o) => o.id !== el.id && overlaps(boxOf([o]), beside))) {
    // the matrices before this one, from right to left. The list grows while it's read
    const row: ExcalidrawElement[] = [el];
    for (const now of row) {
      const before = all.find((o) => getMathData(o) && !row.includes(o) && Math.abs(middle(o) - middle(now)) < now.height / 4 && Math.abs(o.x + o.width + space - now.x) < 2 * space);
      if (before) row.push(before);
    }
    const { x, y, height: tall } = boxOf(row);
    place = { ...beside, x, y: y + tall + gap };
  }
  const next = newElementWith(made, { x: place.x, y: place.y });
  const scene = api.getSceneElementsIncludingDeleted();
  put(api, [...(place === beside ? scene : withPlace(scene, place, gap)), next], [next.id]);
  return next.id;
}
