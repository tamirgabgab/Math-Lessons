import { CaptureUpdateAction, getCommonBounds, newElementWith } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { getMathData, signAt } from "../math/insertEquation";
import { atRelation, withoutColors } from "../math/parts";
import { isNote } from "./sceneUtils";
import type { Box } from "./placement";
import { tidy, type TidyItem } from "./tidy";

const DRAWN = new Set(["freedraw", "line", "arrow", "rectangle", "ellipse", "diamond"]);
const boxOf = (els: readonly ExcalidrawElement[]): Box => {
  const [x1, y1, x2, y2] = getCommonBounds(els);
  return { x: x1, y: y1, width: x2 - x1, height: y2 - y1 };
};

/** A drawing in small pieces, so that a long line over the page doesn't count as everything under it. */
function piecesOf(els: readonly ExcalidrawElement[]): Box[] {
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
const touch = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height + 8;

/**
 * Puts the selected items in order, or the whole page when less than two are selected. Drawings by hand stay where they are,
 * and so does what was drawn on. Returns how many moved, and how many stayed because of a drawing.
 */
export function tidyPage(api: ExcalidrawImperativeAPI): { moved: number; stayed: number } {
  const scene = api.getSceneElements();
  // a figure, or an equation with its notes, is one item. A text inside a shape goes with it
  const units = new Map<string, ExcalidrawElement[]>();
  for (const el of scene) {
    const holder = "containerId" in el && el.containerId ? scene.find((x) => x.id === el.containerId) : undefined;
    const key = (holder ?? el).groupIds.at(-1) ?? holder?.id ?? el.id;
    units.set(key, [...(units.get(key) ?? []), el]);
  }
  const drawing = (els: readonly ExcalidrawElement[]) => els.some((el) => el.locked || el.angle) || els.every((el) => (DRAWN.has(el.type) && !el.customData) || el.type === "frame" || ("containerId" in el && el.containerId));
  const ink = [...units.values()].filter(drawing).map((els) => ({ els, pieces: piecesOf(els) }));
  const { selectedElementIds } = api.getAppState();
  const chosen = [...units].filter(([, els]) => !drawing(els) && els.some((el) => selectedElementIds[el.id]));
  const some = chosen.length > 1 ? new Set(chosen.map(([key]) => key)) : null;
  let stayed = 0;

  const items = [...units].map(([id, els]): TidyItem => {
    const box = boxOf(els);
    if (drawing(els)) return { id, box, fixed: true, pieces: piecesOf(els) };
    const own = els.filter((el) => !isNote(el));
    const math = own.length === 1 ? getMathData(own[0]) : null;
    const marked = ink.some(({ pieces }) => pieces.some((p) => own.some((el) => touch(boxOf([el]), p))));
    if (marked && (!some || some.has(id))) stayed++;
    const sign = math && signAt(math);
    return {
      id,
      box,
      fixed: marked || (some !== null && !some.has(id)),
      ...(math ? { sign: sign === null ? null : own[0].x - box.x + (sign * own[0].width) / math.baseWidth, opens: atRelation(withoutColors(math.latex))?.left === "" } : {}),
    };
  });
  const moves = tidy(items);
  if (moves.size) {
    const home = new Map([...units].flatMap(([key, els]) => els.map((el) => [el.id, key] as const)));
    api.updateScene({
      elements: api.getSceneElementsIncludingDeleted().map((el) => {
        const move = !el.isDeleted && moves.get(home.get(el.id) ?? "");
        return move ? newElementWith(el, { x: el.x + move.dx, y: el.y + move.dy }) : el;
      }),
      captureUpdate: CaptureUpdateAction.IMMEDIATELY,
    });
  }
  return { moved: moves.size, stayed };
}
