import { CaptureUpdateAction, convertToExcalidrawElements, FONT_FAMILY } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { angleTo, arcPoints, at, between, dist, turn, unit, written, type Arc, type Point } from "./geometry";

/** The colour and the width of the pen that is in use. The marker is too wide and too light to construct with. */
export function penOf(api: ExcalidrawImperativeAPI): { color: string; width: number } {
  const s = api.getAppState();
  return s.currentItemOpacity < 100 ? { color: "#1e1e1e", width: 2 } : { color: s.currentItemStrokeColor, width: s.currentItemStrokeWidth };
}

type Skeleton = Parameters<typeof convertToExcalidrawElements>[0] extends readonly (infer S)[] | null ? S : never;

const spread = (list: number[]) => Math.max(...list) - Math.min(...list);
export const polyline = (points: readonly Point[], pen: { color: string; width: number }, arc = false): Skeleton =>
  ({ type: "line", x: points[0].x, y: points[0].y, width: spread(points.map((p) => p.x)), height: spread(points.map((p) => p.y)), points: points.map((p) => [p.x - points[0].x, p.y - points[0].y]), strokeColor: pen.color, strokeWidth: pen.width, roughness: 0, ...(arc ? { customData: { arc: true } } : {}) }) as unknown as Skeleton;
const label = (text: string, center: Point, color: string): Skeleton => ({ type: "text", x: center.x, y: center.y, text, fontSize: 20, fontFamily: FONT_FAMILY.Nunito, strokeColor: color, textAlign: "center", customData: { label: {} } }) as unknown as Skeleton;

/** Normal lines on the board, which can be moved and erased like every drawing. */
function add(api: ExcalidrawImperativeAPI, skeletons: Skeleton[]) {
  const groupIds = skeletons.length > 1 ? [crypto.randomUUID()] : [];
  const made = convertToExcalidrawElements(skeletons).map((el, i) => {
    const s = skeletons[i];
    // a text is placed by its middle
    return { ...el, groupIds, ...(el.type === "text" ? { x: s.x! - el.width / 2, y: s.y! - el.height / 2 } : {}) } as ExcalidrawElement;
  });
  api.updateScene({ elements: [...api.getSceneElementsIncludingDeleted(), ...made], captureUpdate: CaptureUpdateAction.IMMEDIATELY });
}

export function drawSegment(api: ExcalidrawImperativeAPI, a: Point, b: Point, measured: boolean) {
  if (dist(a, b) < 3) return;
  const pen = penOf(api);
  const angle = angleTo(a, b);
  // over the line, whichever way it was drawn
  const up = Math.abs(turn(angle)) > 90 ? 90 : -90;
  add(api, [polyline([a, b], pen), ...(measured ? [label(written(dist(a, b) / unit()), at(between(a, b, 0.5), 20, angle + up), pen.color)] : [])]);
}

export function drawArc(api: ExcalidrawImperativeAPI, arc: Arc, measured: boolean) {
  if (Math.abs(arc.sweep) < 1 || arc.r < 3) return;
  const pen = penOf(api);
  const { c, r } = arc;
  const round = Math.abs(arc.sweep) >= 359.9;
  const line = round
    ? ({ type: "ellipse", x: c.x - r, y: c.y - r, width: 2 * r, height: 2 * r, strokeColor: pen.color, strokeWidth: pen.width, roughness: 0 } as Skeleton)
    : polyline(arcPoints(arc), pen, true);
  add(api, [line, ...(measured ? [label(`r = ${written(r / unit())}`, at(c, r + 34, round ? -50 : arc.from + arc.sweep / 2), pen.color)] : [])]);
}

/** The angle AVB with its size, and the two rays too when they aren't on the board yet. A right angle gets a square. */
export function drawAngle(api: ExcalidrawImperativeAPI, v: Point, from: number, sweep: number, length: number, { rays, measured }: { rays: boolean; measured: boolean }) {
  if (Math.abs(sweep) < 0.5) return;
  const pen = penOf(api);
  const r = 40;
  const right = Math.abs(Math.abs(sweep) - 90) < 0.05;
  const s = 22;
  const mark = right ? polyline([at(v, s, from), at(v, s * Math.SQRT2, from + sweep / 2), at(v, s, from + sweep)], pen) : polyline(arcPoints({ c: v, r, from, sweep }), pen, true);
  add(api, [
    ...(rays ? [polyline([at(v, length, from), v, at(v, length, from + sweep)], pen)] : []),
    mark,
    ...(measured ? [label(`${written(Math.abs(sweep), 1)}°`, at(v, Math.abs(sweep) < 35 ? 90 : 68, from + sweep / 2), pen.color)] : []),
  ]);
}
