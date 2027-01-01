import { CaptureUpdateAction, convertToExcalidrawElements, newElementWith } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { contains } from "../forces/forces";
import { polyline } from "../instruments/draw";
import type { Drawn } from "../instruments/geometry";
import { axesLines } from "./axesActions";
import { areaAt, type Wall } from "./fill";
import { byHand, drawnLine, isInk, lineOf } from "./inkActions";
import type { Point } from "./placement";
import { isFill, isStroke } from "./sceneUtils";

type Scene = readonly ExcalidrawElement[];

/** Light colours for a whole area, and strong ones for its stripes. */
export const FILLS = [
  { id: "blue", title: "כחול", solid: "#a5d8ff", stripes: "#1971c2" },
  { id: "red", title: "אדום", solid: "#ffc9c9", stripes: "#e03131" },
  { id: "green", title: "ירוק", solid: "#b2f2bb", stripes: "#2f9e44" },
  { id: "yellow", title: "צהוב", solid: "#ffec99", stripes: "#f08c00" },
  { id: "purple", title: "סגול", solid: "#eebefa", stripes: "#9c36b5" },
  { id: "gray", title: "אפור", solid: "#dee2e6", stripes: "#868e96" },
] as const;
export interface FillStyle { color: (typeof FILLS)[number]["id"]; striped: boolean }
const look = ({ color, striped }: FillStyle) => ({ backgroundColor: FILLS.find((f) => f.id === color)![striped ? "stripes" : "solid"], fillStyle: striped ? ("hachure" as const) : ("solid" as const) });

/** The lines of everything that is drawn, also of ready figures and of empty axes. */
const wallsOf = (scene: Scene): Wall[] => [
  ...scene.filter(isStroke).map((el) => ({ id: el.id, points: drawnLine(el) })),
  ...axesLines(scene).map((l: Drawn) => ({ id: "axes", points: l.points!.map(([x, y]) => ({ x: l.x + x, y: l.y + y })) })),
];

/**
 * Fills the area around a place, in one group with the lines that close it. On an area that is full already: another style, or none when it's the same.
 * One step of undo. Returns false when nothing closes the place.
 */
export function fillAt(api: ExcalidrawImperativeAPI, at: Point, style: FillStyle): boolean {
  const scene = api.getSceneElementsIncludingDeleted();
  const alive = api.getSceneElements();
  const write = (elements: ExcalidrawElement[]) => api.updateScene({ elements, captureUpdate: CaptureUpdateAction.IMMEDIATELY });
  const old = alive.filter((el) => isFill(el) && contains(lineOf(el), at)).at(-1);
  if (old) {
    const now = look(style);
    const same = old.backgroundColor === now.backgroundColor;
    // without it the group of the lines isn't needed
    const [group] = old.groupIds;
    const empty = same && !alive.some((el) => el !== old && el.groupIds.includes(group) && (isFill(el) || isInk(el)));
    write(scene.map((el) => {
      if (el.id === old.id) return newElementWith(el, same ? { isDeleted: true } : now);
      return empty && el.groupIds.includes(group) ? newElementWith(el, { groupIds: el.groupIds.filter((g) => g !== group) }) : el;
    }));
    return true;
  }
  const area = areaAt(at, wallsOf(alive));
  if (!area) return false;
  const sides = new Set(area.of);
  const outer = (el: ExcalidrawElement) => el.groupIds.at(-1);
  const groups = new Set(alive.filter((el) => sides.has(el.id)).flatMap((el) => outer(el) ?? []));
  const unit = alive.filter((el) => sides.has(el.id) || groups.has(outer(el) ?? ""));
  // a group that is only for drawings on something, or for another area, takes this one too. A shape with its names and a ready figure stay groups of their own
  const [only] = groups.size === 1 && unit.every((el) => outer(el)) && unit.some((el) => isFill(el) || isInk(el)) ? groups : [];
  const group = only ?? crypto.randomUUID();
  // on an equation or a ready figure the drawings are marked as ink, and the item stays the one that is selected
  const ink = unit.some((el) => !byHand(el));
  const mark = (el: ExcalidrawElement) => newElementWith(el, { ...(only ? {} : { groupIds: [...el.groupIds, group] }), ...(ink && byHand(el) ? { customData: { ...el.customData, note: true, ink: true } } : {}) });
  const [made] = convertToExcalidrawElements([{ ...polyline(area.points, { color: "transparent", width: 2 }), ...look(style), groupIds: unit.length ? [group] : [], customData: { fill: true, note: true, ...(ink ? { ink: true } : {}) } } as never]);
  const fill = { ...made, index: null } as unknown as ExcalidrawElement;
  const mine = new Set(unit.map((el) => el.id));
  // under its lines, and over the axes
  const place = mine.size ? scene.findIndex((el) => mine.has(el.id)) : scene.length;
  const under = scene.slice(0, place);
  const over = scene.slice(place);
  write([...under, fill, ...over].map((el) => (mine.has(el.id) ? mark(el) : el)));
  return true;
}
