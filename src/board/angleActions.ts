import { CaptureUpdateAction, convertToExcalidrawElements, newElementWith } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { joining, onlyUnit, writeJoined } from "../forces/forceActions";
import { penOf, polyline } from "../instruments/draw";
import { angleTo, circleThrough, dist, shapesOf, turn, type Point } from "../instruments/geometry";
import type { Angle, Side } from "./angle";
import { axesLines } from "./axesActions";
import { lineOf } from "./inkActions";
import { elementsOf, hasCorners, labelsOn, setLabels } from "./labelActions";
import { angleMark, angleSpot, cornersOf, isRight, type Drawing } from "./labels";

/**
 * The mark of an angle between two lines. In a corner of a shape it's one of its labels (`a0`). Anywhere else it's a group of its own:
 * the lines of the mark have `angle` in their data, and the text is a normal one.
 */

type Scene = readonly ExcalidrawElement[];

/** Everything straight on the board that an angle can be between, with the axes. The marks that are written on drawings are too short. */
export const sidesOf = (scene: Scene): Side[] =>
  [...scene, ...axesLines(scene)].flatMap((el) => shapesOf([el]).segments.filter((s) => dist(s.a, s.b) > 20).map((s) => ({ ...s, id: "id" in el ? el.id : "" })));

/** The mark as it's drawn. null: the angle is flat. */
export function drawingOf(angle: Omit<Angle, "sides">, text: string): Drawing | null {
  const spot = angleSpot("", angle.p, angle.a, angle.b);
  if (!spot) return null;
  const right = isRight(text);
  return { lines: [{ points: angleMark(spot, right) }, ...angle.more.map((points) => ({ points, dashed: true as const }))], ...(right ? {} : { text: { spot, value: text } }) };
}

/** The shape whose own corner this is. */
function cornerOf(scene: Scene, { p, sides: [one, two] }: Angle): { id: string; key: string } | null {
  const shape = one.id === two.id && scene.find((el) => el.id === one.id);
  if (!shape || !hasCorners(scene, shape)) return null;
  const i = cornersOf(lineOf(shape)).findIndex((q) => dist(p, q) < 1);
  return i < 0 ? null : { id: shape.id, key: `a${i}` };
}
/** The mark that is already there, as a group. */
function markOf(scene: Scene, { p, a, b }: Angle): Scene {
  const mark = scene.find((el) => {
    const line = el.customData?.angle ? lineOf(el) : [];
    if (line.length < 3) return false;
    const [first, mid, last] = [line[0], line[Math.floor(line.length / 2)], line[line.length - 1]];
    // the mark of 90 is the other half of a square from the corner
    const corner = line.length === 3 ? { x: first.x + last.x - mid.x, y: first.y + last.y - mid.y } : circleThrough(first, mid, last)?.c;
    const is = (q: Point, end: Point) => Math.abs(turn(angleTo(p, q) - angleTo(p, end))) < 3;
    return corner && dist(corner, p) < 4 && ((is(a, first) && is(b, last)) || (is(a, last) && is(b, first)));
  });
  return mark ? scene.filter((el) => el.groupIds[0] === mark.groupIds[0]) : [];
}

/** What is written in the angle. "" when it has no mark yet. */
export function textAt(api: ExcalidrawImperativeAPI, angle: Angle): string {
  const scene = api.getSceneElements();
  const corner = cornerOf(scene, angle);
  if (corner) return labelsOn(scene, scene.find((el) => el.id === corner.id)!).get(corner.key) ?? "";
  const mark = markOf(scene, angle);
  const text = mark.find((el) => el.type === "text");
  return text?.type === "text" ? text.text : mark.length ? "90°" : "";
}

/** Writes in the angle. "" takes the mark away. When one drawing has both lines, or only one of them can move, the mark moves with it. */
export function setAngle(api: ExcalidrawImperativeAPI, angle: Angle, text: string) {
  if (text === textAt(api, angle)) return;
  const scene = api.getSceneElements();
  const corner = cornerOf(scene, angle);
  if (corner) return setLabels(api, corner.id, new Map([[corner.key, text]]));
  const old = markOf(scene, angle);
  const lines = scene.filter((el) => !el.locked && angle.sides.some((s) => s.id === el.id));
  const host = onlyUnit(lines);
  const { groups, joined } = joining(scene, old.length ? null : host);
  const groupIds = old.length ? old[0].groupIds : [crypto.randomUUID(), ...groups];
  const drawing = text && drawingOf(angle, text);
  const ink = old.length ? old.some((el) => el.customData?.ink) : host !== null;
  const made = drawing ? elementsOf(drawing, { strokeColor: lines[0]?.strokeColor ?? "#1e1e1e" }).map((el, i) => ({
    ...el, index: null, groupIds, customData: { ...(el.type === "text" ? { label: {} } : { angle: true }), ...(ink ? { ink } : {}), ...(ink || i ? { note: true } : {}) },
  }) as unknown as ExcalidrawElement) : [];
  writeJoined(api, [...joined(api.getSceneElementsIncludingDeleted()).map((el) => (old.some((x) => x.id === el.id) ? newElementWith(el, { isDeleted: true }) : el)), ...made]);
}

/** The radius to where a line from `from` touches the circle, and the mark of the right angle between them. */
export function addRadius(api: ExcalidrawImperativeAPI, { from, at, c }: { from: Point; at: Point; c: Point }) {
  const pen = penOf(api);
  const mark = drawingOf({ p: at, a: c, b: from, more: [] }, "90°")!;
  const around = crypto.randomUUID();
  const [radius] = convertToExcalidrawElements([polyline([c, at], pen)]);
  const [square] = elementsOf(mark, { strokeColor: pen.color });
  const made = [{ ...radius, groupIds: [around] }, { ...square, groupIds: [crypto.randomUUID(), around], customData: { angle: true } }] as ExcalidrawElement[];
  api.updateScene({ elements: [...api.getSceneElementsIncludingDeleted(), ...made], captureUpdate: CaptureUpdateAction.IMMEDIATELY });
}
