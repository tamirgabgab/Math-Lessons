import { convertToExcalidrawElements, newElementWith } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { joining, writeJoined } from "../forces/forceActions";
import { contains } from "../forces/forces";
import { polyline } from "../instruments/draw";
import { shapesOf, type Arc, type Point } from "../instruments/geometry";
import { FILLS } from "./fillActions";
import { lineOf } from "./inkActions";
import { elementsOf } from "./labelActions";
import { arcOf, drawingsOf, equationsOf, outlineOf, type SectorText } from "./sector";
import { putUnder } from "./systemActions";
import { boxOf } from "./units";

/**
 * A sector or a segment on the board: a group of its own, inside one with its circle. The colour keeps what it is in `sector`, and its
 * outline says where it is. The id of a sector is the id of its own group.
 */

type Scene = readonly ExcalidrawElement[];
export interface OnBoard { id: string; arc: Arc; text: SectorText; fill: ExcalidrawElement }

const sectorsOn = (scene: Scene): OnBoard[] => scene.flatMap((fill) => {
  const text = fill.customData?.sector as SectorText | undefined;
  const arc = text && arcOf(lineOf(fill), text.segment);
  return arc ? [{ id: fill.groupIds[0], arc, text, fill }] : [];
});
export const sectorOf = (scene: Scene, id: string) => sectorsOn(scene).find((s) => s.id === id) ?? null;
export const sectorAt = (scene: Scene, at: Point) => sectorsOn(scene).filter((s) => contains(lineOf(s.fill), at)).at(-1) ?? null;

export interface Circle { id: string; arc: Arc }
/** Every circle on the board, also one of the compass. */
export const circlesOn = (scene: Scene): Circle[] => scene.flatMap((el) => (el.locked ? [] : shapesOf([el]).arcs.filter((a) => Math.abs(a.sweep) >= 359.9).map((arc) => ({ id: el.id, arc }))));

const DATA = { note: true, ink: true };
function draw(arc: Arc, text: SectorText, groupIds: readonly string[], strokeColor: string, look: Pick<ExcalidrawElement, "backgroundColor" | "fillStyle">): { fill: ExcalidrawElement; over: ExcalidrawElement[] } {
  const as = (el: ExcalidrawElement, data: object) => ({ ...el, index: null, groupIds, customData: { ...DATA, ...data } }) as unknown as ExcalidrawElement;
  const [fill] = convertToExcalidrawElements([{ ...polyline(outlineOf(arc, text.segment), { color: "transparent", width: 1 }), ...look } as never]);
  const { lines, marks } = drawingsOf(arc, text);
  return {
    fill: as(fill, { fill: true, sector: text }),
    over: [...lines.flatMap((d) => elementsOf(d, { strokeColor })).map((el) => as(el, {})), ...marks.flatMap((d) => elementsOf(d, { strokeColor })).map((el) => as(el, el.type === "text" ? { label: {} } : { measure: true }))],
  };
}

/** Adds one on the circle, and returns its id. */
export function addSector(api: ExcalidrawImperativeAPI, circle: string, arc: Arc, text: SectorText): string {
  const scene = api.getSceneElements();
  const host = scene.find((el) => el.id === circle)!;
  const { groups, joined } = joining(scene, host);
  const id = crypto.randomUUID();
  const { fill, over } = draw(arc, text, [id, ...groups], host.strokeColor, { backgroundColor: FILLS[0].solid, fillStyle: "solid" });
  writeJoined(api, [...joined(api.getSceneElementsIncludingDeleted()).flatMap((el) => (el.id === circle ? [fill, el] : [el])), ...over]);
  return id;
}

/** Draws it again with these changes, in its place and in its colour. */
export function changeSector(api: ExcalidrawImperativeAPI, id: string, change: { arc?: Arc; text?: Partial<SectorText> }) {
  const scene = api.getSceneElementsIncludingDeleted();
  const old = sectorOf(api.getSceneElements(), id);
  if (!old) return;
  const mine = scene.filter((el) => !el.isDeleted && el.groupIds.includes(id));
  const { backgroundColor, fillStyle, groupIds } = old.fill;
  const { fill, over } = draw(change.arc ?? old.arc, { ...old.text, ...change.text }, groupIds, mine.find((el) => el !== old.fill)?.strokeColor ?? "#1e1e1e", { backgroundColor, fillStyle });
  const gone = new Set(mine.map((el) => el.id));
  writeJoined(api, [...scene.flatMap((el) => (!gone.has(el.id) ? [el] : [...(el === old.fill ? [fill] : []), newElementWith(el, { isDeleted: true })])), ...over]);
}

/** The length of the arc and the area, under the drawing. */
export function writeSector(api: ExcalidrawImperativeAPI, { fill, arc, text }: OnBoard) {
  const around = fill.groupIds.at(-1)!;
  putUnder(api, api.getSceneElementsIncludingDeleted(), boxOf(api.getSceneElements().filter((el) => el.groupIds.includes(around))), equationsOf(arc.sweep, text));
}
