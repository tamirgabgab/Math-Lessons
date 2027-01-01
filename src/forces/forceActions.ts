import { CaptureUpdateAction, convertToExcalidrawElements, FONT_FAMILY, newElementWith } from "@excalidraw/excalidraw";
import type { AppState, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { around, inside, INK_TYPES } from "../board/ink";
import { isStroke } from "../board/sceneUtils";
import { lineOf, selectionWith } from "../board/inkActions";
import { overlaps, type Point } from "../board/placement";
import { boxOf, piecesOf, unitsOf } from "../board/units";
import { arc, arrow } from "../draw/figures";
import { plainName } from "../math/names";
import { COLORS, type Skeleton } from "../probability/shapes";
import { angleOf, bodyAt, isForce, partName, split, way, type Force, type ForceKind, type OnBoard, type Plan, type Stroke } from "./forces";

/**
 * Forces on the board. Each one is a small group: an arrow that keeps what the force is, its name and its components.
 * On an item it's also in a group with the item, as a drawing that sticks to it (`ink`), so they move together.
 */

type Scene = readonly ExcalidrawElement[];
export const FORCE_COLORS: Record<ForceKind, string> = { mg: COLORS.sets[2], N: COLORS.sets[0], f: COLORS.sets[1], T: "#6741d9", F: "#e8590c" };
const forceOf = (el: ExcalidrawElement): Force | null => (el.type === "arrow" && (el.customData?.force as Force | undefined)) || null;
export const hasForces = (els: Scene) => els.some(forceOf);

/** What is drawn on the board, as lines: bodies, surfaces and ropes. */
export function strokesOn(api: ExcalidrawImperativeAPI): Stroke[] {
  return api.getSceneElements().filter((el) => isStroke(el) && el.type !== "arrow" && !isForce(el) && !el.customData?.label).map((el) => {
    const points = lineOf(el);
    const [a, b, box] = [points[0], points[points.length - 1], around(points)];
    const near = el.type === "freedraw" ? 0.3 * Math.max(box.width, box.height) : 3;
    return { id: el.id, points, closed: !("points" in el) || (points.length > 3 && Math.min(box.width, box.height) > 12 && Math.hypot(a.x - b.x, a.y - b.y) < near) };
  });
}

/** `strokes` are only needed to know which forces are on one body. */
export const forcesOn = (api: ExcalidrawImperativeAPI, strokes: readonly Stroke[] = []): OnBoard[] =>
  api.getSceneElements().flatMap((el) => {
    const force = forceOf(el);
    if (!force) return [];
    const line = lineOf(el);
    return [{ id: el.id, force, from: line[0], to: line[line.length - 1], body: bodyAt(line[0], strokes)?.id ?? null }];
  });

const SIZE = 22;
interface Name { text: string; /** The end of an arrow, and the way it points: the name comes after it. */ at: Point; way: Point; size: number }

/** The arrow, and all that goes with it. The arrow is the first one. */
function drawingOf(force: Force, from: Point, to: Point): ExcalidrawElement[] {
  const color = FORCE_COLORS[force.kind];
  const v = { x: to.x - from.x, y: to.y - from.y };
  const lines: Skeleton[] = [arrow([from.x, from.y], [to.x, to.y], { color, width: 3 })];
  const names: Name[] = [{ text: plainName(force.name), at: to, way: v, size: SIZE }];
  const parts = force.split && split(force, v, force.split);
  if (parts) {
    for (const p of parts.parts) {
      const end = { x: from.x + p.v.x, y: from.y + p.v.y };
      lines.push({ ...arrow([from.x, from.y], [end.x, end.y], { color, width: 1.5 }), strokeStyle: "dashed" } as Skeleton);
      names.push({ text: partName(force, p, parts.angle), at: end, way: p.v, size: 18 });
    }
    const [a, b] = [angleOf(parts.from.v), angleOf(v)];
    const turn = ((b - a + 540) % 360) - 180;
    const r = Math.min(34, 0.45 * Math.hypot(parts.from.v.x, parts.from.v.y));
    lines.push(arc([from.x, from.y], r, r, a, a + turn, { color, width: 1.5 }));
    const middle = way(a + turn / 2);
    names.push({ text: parts.angle, at: { x: from.x + middle.x * r, y: from.y + middle.y * r }, way: middle, size: 16 });
  }
  const texts = names.filter((n) => n.text);
  const drawn = convertToExcalidrawElements([...lines, ...texts.map((n): Skeleton => ({ type: "text", x: 0, y: 0, text: n.text, fontSize: n.size, fontFamily: FONT_FAMILY.Helvetica, strokeColor: color, textAlign: "center" }))]);
  return drawn.map((el, i) => {
    const n = texts[i - lines.length];
    if (!n) return el;
    const l = Math.hypot(n.way.x, n.way.y) || 1;
    const [x, y] = [n.way.x / l, n.way.y / l];
    const off = 9 + (Math.abs(x) * el.width) / 2 + (Math.abs(y) * el.height) / 2;
    return { ...el, x: n.at.x + x * off - el.width / 2, y: n.at.y + y * off - el.height / 2 };
  });
}

/** What a new force belongs to: the body, or what is under the point. */
function hostOf(scene: Scene, at: Point, body: string | null): ExcalidrawElement | null {
  const wide = { x: at.x - 8, y: at.y - 8 };
  return [...scene].reverse().find((el) => !el.locked && (body ? el.id === body : piecesOf([el]).some((b) => inside(at, { ...wide, x: b.x - 8, y: b.y - 8, width: b.width + 16, height: b.height + 16 })))) ?? null;
}

/** The groups for something that sticks to the host, and the board with the host in them. A figure, a shape with names on it and another force are groups of their own, and get one around them. */
export function joining(scene: Scene, host: ExcalidrawElement | null): { groups: string[]; joined: (all: Scene) => Scene } {
  const same = (all: Scene) => all;
  if (!host) return { groups: [], joined: same };
  const mates = host.groupIds.length ? scene.filter((el) => el.groupIds[0] === host.groupIds[0]) : [host];
  const own = mates.some((el) => el.customData?.kind === "figure" || el.customData?.label || isForce(el)) && host.groupIds.length > 0;
  const groups = host.groupIds.slice(own ? 1 : 0);
  if (groups.length) return { groups, joined: same };
  const around = crypto.randomUUID();
  const inner = new Set((own ? mates : [host]).map((el) => el.id));
  return { groups: [around], joined: (all) => all.map((el) => (inner.has(el.id) ? newElementWith(el, { groupIds: [...el.groupIds, around] }) : el)) };
}

const partsOf = (scene: Scene, el: ExcalidrawElement) => (el.groupIds.length ? scene.filter((x) => x.customData?.forcePart && !x.isDeleted && x.groupIds[0] === el.groupIds[0]) : []);

/** The one thing that all of them are, or null when they move apart. */
export const onlyUnit = (els: Scene): ExcalidrawElement | null => (new Set(els.map((el) => el.groupIds.at(-1) ?? el.id)).size === 1 ? els[0] : null);
/** Writes the board after `joined`: a drawing that is selected now may be a part of a group. */
export const writeJoined = (api: ExcalidrawImperativeAPI, elements: Scene) =>
  api.updateScene({ elements, appState: selectionWith(elements, new Set(Object.keys(api.getAppState().selectedElementIds))) as AppState, captureUpdate: CaptureUpdateAction.IMMEDIATELY });

/** Adds the force, and returns the id of its arrow. */
export function addForce(api: ExcalidrawImperativeAPI, { from, to, force, body }: Plan): string {
  const scene = api.getSceneElements();
  const host = hostOf(scene, from, body);
  const { groups, joined } = joining(scene, host);
  const groupIds = [crypto.randomUUID(), ...groups];
  const sticks = host ? { note: true, ink: true } : {};
  const made = drawingOf(force, from, to).map((el, i) => ({ ...el, groupIds, customData: { ...sticks, ...(i ? { forcePart: true } : { force }) } }) as ExcalidrawElement);
  api.updateScene({
    elements: [...joined(api.getSceneElementsIncludingDeleted()), ...made],
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
  return made[0].id;
}

/** Draws the force again with these changes. */
export function changeForce(api: ExcalidrawImperativeAPI, id: string, change: Partial<Force>, head?: Point) {
  const scene = api.getSceneElementsIncludingDeleted();
  const old = scene.find((el) => el.id === id);
  const now = forcesOn(api).find((x) => x.id === id);
  if (!old || !now) return;
  const force = { ...now.force, ...change };
  const groupIds = old.groupIds.length ? old.groupIds : [crypto.randomUUID()];
  const gone = new Set(partsOf(scene, old));
  const [main, ...parts] = drawingOf(force, now.from, head ?? now.to);
  const { force: _, ...data } = old.customData!;
  const { id: __, index: ___, version: ____, versionNonce: _____, ...line } = main;
  api.updateScene({
    elements: scene.flatMap((el) => {
      if (gone.has(el)) return [newElementWith(el, { isDeleted: true })];
      if (el !== old) return [el];
      return [newElementWith(el, { ...line, groupIds, customData: { ...data, force } } as object), ...parts.map((p) => ({ ...p, groupIds, index: null, customData: { ...(data.ink ? { note: true, ink: true } : {}), forcePart: true } }) as ExcalidrawElement)];
    }),
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
}

export function removeForce(api: ExcalidrawImperativeAPI, id: string) {
  const scene = api.getSceneElementsIncludingDeleted();
  const old = scene.find((el) => el.id === id);
  if (!old) return;
  const gone = new Set([old, ...partsOf(scene, old)]);
  const around = old.groupIds.at(-1);
  const left = scene.filter((el) => !el.isDeleted && !gone.has(el) && around && el.groupIds.includes(around));
  // a group that has only one item in it isn't needed any more
  const alone = left.length === 1 || (left.length > 1 && left.every((el) => el.groupIds.length > 1 && el.groupIds[0] === left[0].groupIds[0]));
  api.updateScene({
    elements: scene.map((el) => (gone.has(el) ? newElementWith(el, { isDeleted: true }) : alone && left.includes(el) ? newElementWith(el, { groupIds: el.groupIds.filter((g) => g !== around) }) : el)),
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
}

/** A free place for the equations of a body: beside the whole drawing, with the surface that the body is on, or under it. */
export function besideForces(api: ExcalidrawImperativeAPI, id: string): Point | null {
  const units = [...unitsOf(api.getSceneElements()).values()];
  const own = boxOf(units.find((els) => els.some((el) => el.id === id))!);
  const drawing = units.filter((els) => els.some((el) => INK_TYPES.has(el.type)) && overlaps(boxOf(els), own));
  const { x, y, width, height } = boxOf(drawing.flat());
  const others = units.filter((els) => !drawing.includes(els)).map(boxOf);
  // room for two or three lines
  return [{ x: x + width + 40, y: y + 30 }, { x, y: y + height + 50 }].find((p) => !others.some((o) => overlaps(o, { ...p, width: 320, height: 130 }))) ?? null;
}
