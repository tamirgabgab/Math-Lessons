import { CaptureUpdateAction, newElementWith } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { arcPoints, dist } from "../instruments/geometry";
import { axesWalls } from "./axesActions";
import { bondsOf, type Place } from "./bond";
import type { Wall } from "./fill";
import { drawnLine, lineOf } from "./inkActions";
import { isDrawn, labelled, MOST, labelOf, labelsOn, onPoints } from "./labelActions";
import { withPieces } from "./braceActions";
import { withGoto } from "./links";
import type { Point } from "./placement";
import { isStroke } from "./sceneUtils";
import { keptLabels, type Shape } from "./trim";

type Scene = readonly ExcalidrawElement[];
const isCircle = (el: ExcalidrawElement) => el.type === "ellipse" && Math.abs(el.width - el.height) < 1;

/** A circle has more points here than where it's only drawn on, because it stays as it's cut. */
function shapeOf(el: ExcalidrawElement): Shape {
  if (el.type !== "ellipse") return { id: el.id, points: drawnLine(el), round: Boolean(el.customData?.arc || ("points" in el && (el.roundness || el.points.length > MOST + 1))), arc: Boolean(el.customData?.arc) };
  const [c, cos, sin] = [{ x: el.x + el.width / 2, y: el.y + el.height / 2 }, Math.cos(el.angle), Math.sin(el.angle)];
  const points = arcPoints({ c: { x: 0, y: 0 }, r: 1, from: 0, sweep: 360 }).map(({ x, y }) => [(x * el.width) / 2, (y * el.height) / 2]).map(([x, y]) => ({ x: c.x + x * cos - y * sin, y: c.y + x * sin + y * cos }));
  return { id: el.id, points, round: true };
}

/** What can be cut or made longer: lines, arrows, shapes and circles, but not handwriting, a part of a ready figure or an arrow with its components. And all that they stop at. */
export function cuttable(scene: Scene): { shapes: Shape[]; walls: Wall[] } {
  const strokes = scene.filter((el) => isStroke(el) && !labelOf(el));
  const all = new Map(strokes.map((el) => [el.id, shapeOf(el)]));
  return {
    shapes: strokes.filter((el) => el.type !== "freedraw" && isDrawn(scene, el) && !el.customData?.vector && !el.boundElements?.some((b) => b.type === "text")).map((el) => all.get(el.id)!),
    walls: [...all.values(), ...axesWalls(scene)],
  };
}

/** The drawing as this line. An arrow keeps a head only at an end that is still there. */
function redrawn(el: ExcalidrawElement, line: readonly Point[], ends: readonly [boolean, boolean]): ExcalidrawElement {
  const arrow = el.type === "arrow";
  return {
    ...onPoints(el, line),
    ...("points" in el ? {} : { type: "line", lastCommittedPoint: null }),
    ...(arrow && "elbowed" in el && el.elbowed ? { elbowed: false, fixedSegments: null } : {}),
    roundness: null, startBinding: null, endBinding: null, backgroundColor: "transparent",
    startArrowhead: arrow && ends[0] ? el.startArrowhead : null, endArrowhead: arrow && ends[1] ? el.endArrowhead : null,
    ...(isCircle(el) ? { customData: { ...el.customData, arc: true } } : {}),
  } as unknown as ExcalidrawElement;
}

/** What equations are connected to goes with the corners and the sides, to the piece that has them now. */
function rebonded(scene: Scene, id: string, was: readonly Point[], pieces: readonly { id: string; line: readonly Point[] }[]): Scene {
  const moved = ({ shape, key }: Place): Place[] => {
    if (shape !== id || !key || (was.length === 2 && key[0] === "s")) return [{ shape, key }];
    return pieces.flatMap((piece) => [...keptLabels(new Map([[key, ""]]), was, piece.line).keys()].map((next) => ({ shape: piece.id, key: next }))).slice(0, 1);
  };
  return scene.map((el) => (bondsOf(el).some((b) => b.shape === id) ? newElementWith(el, { customData: { ...el.customData, bonds: bondsOf(el).flatMap((b) => moved(b).map((place) => ({ ...b, ...place }))) } }) : el));
}

/** Draws the shape again as these lines, in one step of undo. The first one is still the same element, and the letters stay at the corners that are left. */
export function redraw(api: ExcalidrawImperativeAPI, id: string, lines: readonly Point[][], longer = false) {
  let scene: Scene = api.getSceneElementsIncludingDeleted();
  const el = scene.find((x) => x.id === id);
  if (!el) return;
  const was = lineOf(el);
  const labels = labelsOn(scene, el);
  const ends = (line: readonly Point[]) => [longer || dist(line[0], was[0]) < 1, longer || dist(line[line.length - 1], was[was.length - 1]) < 1] as const;
  const pieces = lines.map((line, i) => ({ id: i ? crypto.randomUUID() : id, line }));
  pieces.forEach(({ line, id: pieceId }, i) => {
    const kept = keptLabels(labels, was, line);
    let piece = redrawn(el, line, ends(line));
    if (i) {
      piece = { ...piece, id: pieceId, index: null, boundElements: null, groupIds: el.groupIds.slice(labels.size ? 1 : 0), customData: withGoto(el.customData, null) } as ExcalidrawElement;
      const at = scene.findIndex((x) => x.id === id);
      scene = [...scene.slice(0, at), piece, ...scene.slice(at)];
      scene = labelled(scene, pieceId, kept) ?? scene;
    } else if (!labels.size) scene = scene.map((x) => (x.id === id ? piece : x)); // without names it isn't a group
    else scene = labelled(scene, id, new Map([...[...labels.keys()].map((key): [string, string] => [key, ""]), ...kept]), piece)!;
  });
  api.updateScene({ elements: rebonded(scene, id, was, pieces).map((x) => withPieces(x, new Map([[id, pieces.slice(1).map((p) => p.id)]]))), captureUpdate: CaptureUpdateAction.IMMEDIATELY });
}

/** The same line at another place, alone: without the names and the group of the first one. */
export function addParallel(api: ExcalidrawImperativeAPI, id: string, line: readonly Point[]) {
  const el = api.getSceneElements().find((x) => x.id === id);
  if (!el) return;
  const made = { ...newElementWith(onPoints(el, line), { boundElements: null, groupIds: [], link: null }, true), id: crypto.randomUUID(), index: null, startBinding: null, endBinding: null, customData: undefined } as unknown as ExcalidrawElement;
  api.updateScene({ elements: [...api.getSceneElementsIncludingDeleted(), made], appState: { selectedElementIds: { [made.id]: true }, selectedGroupIds: {} }, captureUpdate: CaptureUpdateAction.IMMEDIATELY });
}
