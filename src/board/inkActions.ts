import { useEffect, useRef } from "react";
import { CaptureUpdateAction, newElementWith } from "@excalidraw/excalidraw";
import type { AppState, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { isForce } from "../forces/forces";
import { loadSetting } from "../settings";
import { curved } from "../sim/circles/trace";
import { withPieces } from "./braceActions";
import { isMeasure } from "../instruments/geometry";
import { along, around, cutOut, hostOf, INK_TYPES, outline, scaled, touches, type Host, type InkPoint, type InkType } from "./ink";
import { belongs } from "./labels";
import { withGoto } from "./links";
import { scenePoint } from "./overlay";
import type { Point } from "./placement";
import { boxOf, unitsOf } from "./units";
import { isFill, isStudents } from "./sceneUtils";

/**
 * What is drawn on an item sticks to it. The two become one group, like an equation with its notes, so moving, resizing, copying
 * and deleting are Excalidraw's own and take one step of undo. The drawing is marked as a note, so the item still has its buttons.
 */

type Lines = readonly (readonly InkPoint[])[];
type Scene = readonly ExcalidrawElement[];
const kindOf = (el: ExcalidrawElement) => (el.customData as { kind?: string } | undefined)?.kind;
export const isInk = (el: ExcalidrawElement) => Boolean((el.customData as { ink?: boolean } | undefined)?.ink);
const HOSTS = new Set(["math", "para", "ggb", "photo", "sim"]);

/** The line that an element draws, in the scene. */
export function lineOf(el: ExcalidrawElement): InkPoint[] {
  const pressures = "pressures" in el ? el.pressures : [];
  const points: InkPoint[] = "points" in el ? el.points.map(([x, y], i) => ({ x: el.x + x, y: el.y + y, ...(i in pressures ? { p: pressures[i] } : {}) })) : outline(el.type as "rectangle", el);
  if (!el.angle) return points;
  const { x, y, width, height } = boxOf([newElementWith(el, { angle: 0 as typeof el.angle })]);
  const [cx, cy, cos, sin] = [x + width / 2, y + height / 2, Math.cos(el.angle), Math.sin(el.angle)];
  return points.map((p) => ({ ...p, x: cx + (p.x - cx) * cos - (p.y - cy) * sin, y: cy + (p.x - cx) * sin + (p.y - cy) * cos }));
}

/** Where the side that is being drawn now begins: the last corner that was put. */
export function startOf(el: ExcalidrawElement): Point {
  const line = lineOf(el);
  // a corner that was put with a click, and the mouse hasn't moved from it yet
  const still = "lastCommittedPoint" in el && el.lastCommittedPoint !== null && el.points.at(-1) === el.lastCommittedPoint;
  return line[Math.max(0, line.length - (still ? 1 : 2))];
}

/** The same line, with the points between when it's bent. */
export const drawnLine = (el: ExcalidrawElement): Point[] =>
  "points" in el && el.type !== "freedraw" && el.roundness ? curved(lineOf(el).map((p): [number, number] => [p.x, p.y])).map(([x, y]) => ({ x, y })) : lineOf(el);

/**
 * A drawing like `el` for each piece that is left of its line. The first one is still the same element, so a brace and links find it.
 * shortcut: a curved line may bend a little where it was cut.
 */
const pieceOf = (el: ExcalidrawElement) => (line: readonly InkPoint[], i: number): ExcalidrawElement => {
  const [{ x, y }] = line;
  const { width, height } = around(line);
  const piece = newElementWith(el, {
    x, y, width, height, angle: 0, boundElements: null, backgroundColor: "transparent",
    points: line.map((p) => [p.x - x, p.y - y]), ...("pressures" in el ? { pressures: line.flatMap((p) => p.p ?? []) } : {}),
  } as object);
  return i ? { ...piece, id: crypto.randomUUID(), index: null, customData: withGoto(el.customData, null) } : piece;
};

/** What can be drawn on, by the id of the element, or of the group for a figure. */
function hostsOf(scene: Scene): Map<string, ExcalidrawElement[]> {
  const out = new Map<string, ExcalidrawElement[]>();
  for (const el of scene) {
    if (el.locked) continue;
    if (HOSTS.has(kindOf(el) ?? "")) out.set(el.id, [el]);
    else if (kindOf(el) === "figure") out.set(el.id, scene.filter((x) => x.groupIds.includes(el.groupIds[0])));
  }
  return out;
}

/** What is selected, when whole groups are. */
export function selectionWith(scene: Scene, ids: ReadonlySet<string>): Pick<AppState, "selectedElementIds" | "selectedGroupIds"> {
  const groups = new Set(scene.filter((el) => !el.isDeleted && ids.has(el.id)).flatMap((el) => el.groupIds.at(-1) ?? []));
  return {
    selectedElementIds: Object.fromEntries(scene.filter((el) => !el.isDeleted && (ids.has(el.id) || groups.has(el.groupIds.at(-1) ?? ""))).map((el) => [el.id, true as const])),
    selectedGroupIds: Object.fromEntries([...groups].map((g) => [g, true])),
  };
}

/** Gives these drawings to the items that they are on. */
function stick(api: ExcalidrawImperativeAPI, ids: ReadonlySet<string>) {
  const scene = api.getSceneElements();
  const items = hostsOf(scene);
  const hosts = [...items].map(([id, els]): Host => ({ id, box: boxOf(els) }));
  const next = new Map<string, Partial<ExcalidrawElement>>();
  for (const el of scene) {
    // names that are already on the shape go with it
    const names = el.groupIds.length ? scene.filter((x) => x.customData?.label && x.groupIds.join() === el.groupIds.join()) : [];
    if (!ids.has(el.id) || el.groupIds.length > names.length || isInk(el) || (el.customData && !el.customData.vector && !el.customData.student)) continue;
    const id = hostOf({ type: el.type as InkType, points: lineOf(el) }, hosts);
    const host = id && items.get(id);
    if (!host) continue;
    const figure = kindOf(host.find((x) => x.id === id)!) === "figure";
    const has = (x: ExcalidrawElement) => next.get(x.id)?.groupIds ?? x.groupIds;
    // a figure is a group already, and it's drawn again as a whole: the drawing goes with it in another one, around it
    let groupIds = has(host[0]).slice(figure ? 1 : 0);
    if (!groupIds.length) {
      groupIds = [crypto.randomUUID()];
      for (const x of host) next.set(x.id, { groupIds: [...has(x), ...groupIds] });
    }
    for (const x of [el, ...names]) next.set(x.id, { groupIds: [...x.groupIds, ...groupIds], customData: { ...x.customData, note: true, ink: true } });
  }
  // it was taken out of its group: just a drawing again
  for (const el of scene) if (isInk(el) && !el.groupIds.length) next.set(el.id, { groupIds: [], customData: isStudents(el) ? { student: el.customData!.student } : undefined });
  if (!next.size) return;
  const elements = api.getSceneElementsIncludingDeleted().map((el) => (next.has(el.id) ? newElementWith(el, next.get(el.id) as object) : el));
  const { selectedElementIds } = api.getAppState();
  const chosen = new Set(Object.keys(selectedElementIds).filter((id) => next.has(id)));
  api.updateScene({
    elements,
    ...(chosen.size ? { appState: selectionWith(elements, new Set(Object.keys(selectedElementIds))) as AppState } : {}),
    captureUpdate: CaptureUpdateAction.NEVER, // drawing is the step of undo
  });
}

/** Watches what is drawn. A shape waits until it isn't the selected one, so it can still be moved into place. `turn`: the student draws it. */
export function useInk(api: ExcalidrawImperativeAPI | null, turn: number | null) {
  const turnRef = useRef(turn);
  turnRef.current = turn;
  useEffect(() => {
    if (!api) return;
    /** What was drawn, and whose turn it was. */
    const fresh = new Map<string, number | null>();
    const add = ({ id, type }: ExcalidrawElement) => void (INK_TYPES.has(type) && !fresh.has(id) && fresh.set(id, turnRef.current));
    let waiting = false;
    const look = () => {
      waiting = false;
      const s = api.getAppState();
      const drawing = s.newElement ?? s.multiElement;
      if (drawing) add(drawing);
      if (drawing || s.isLoading || s.selectedElementsAreBeingDragged || s.isResizing || s.isRotating || s.editingLinearElement) return;
      const loose = api.getSceneElements().some((el) => isInk(el) && !el.groupIds.length);
      if (!fresh.size && !loose) return;
      const ready = new Map([...fresh].filter(([id]) => !s.selectedElementIds[id]));
      for (const id of ready.keys()) fresh.delete(id);
      const his = (el: ExcalidrawElement) => ready.get(el.id) ?? null;
      if ([...ready.values()].some((turn) => turn !== null)) api.updateScene({ elements: api.getSceneElementsIncludingDeleted().map((el) => (his(el) === null ? el : newElementWith(el, { customData: { ...el.customData, student: his(el) } }))), captureUpdate: CaptureUpdateAction.NEVER });
      if (loose || (ready.size && loadSetting("stickInk"))) stick(api, new Set(ready.keys()));
    };
    return api.onChange(() => {
      const s = api.getAppState();
      const drawing = s.newElement ?? s.multiElement;
      if (drawing) add(drawing); // a short stroke is over before the microtask
      if (waiting) return;
      waiting = true;
      queueMicrotask(look);
    });
  }, [api]);
}

const together = (scene: Scene, el: ExcalidrawElement) => scene.filter((x) => !x.isDeleted && el.groupIds.length > 0 && x.groupIds.includes(el.groupIds.at(-1)!));
/** How many drawings are on this item. */
export const inkOn = (api: ExcalidrawImperativeAPI, el: ExcalidrawElement) => together(api.getSceneElements(), el).filter(isInk).length;

/** A drawing that isn't on these items any more. The names on a shape go on being a group with it. */
export function freed(ink: ExcalidrawElement, hosts: Scene): ExcalidrawElement {
  const shared = ink.groupIds.findIndex((g) => hosts.some((el) => el.groupIds.includes(g)));
  const { note: _, ink: __, ...data } = ink.customData ?? {};
  return newElementWith(ink, { groupIds: ink.groupIds.slice(0, shared < 0 ? undefined : shared), customData: data.label ? { note: true, label: data.label } : Object.keys(data).length ? data : undefined });
}
/** The drawings of an item stay where they are, and don't follow it any more. */
export function releaseInk(api: ExcalidrawImperativeAPI, el: ExcalidrawElement) {
  const unit = together(api.getSceneElements(), el);
  const rest = unit.filter((x) => !isInk(x));
  const own = kindOf(el) === "figure" ? el.groupIds[0] : null;
  // the group was only for the drawings
  const alone = own ? el.groupIds.length > 1 && rest.every((x) => x.groupIds.includes(own)) : rest.length === 1;
  const group = el.groupIds.at(-1);
  const elements = api.getSceneElementsIncludingDeleted().map((x) => {
    if (!unit.some((u) => u.id === x.id)) return x;
    if (isInk(x)) return freed(x, [el]);
    return alone ? newElementWith(x, { groupIds: x.groupIds.filter((g) => g !== group) }) : x;
  });
  api.updateScene({ elements, appState: selectionWith(elements, new Set([el.id])) as AppState, captureUpdate: CaptureUpdateAction.IMMEDIATELY });
}

/** Drawn by hand, with the drawing instruments or straightened, and what is written on such a shape. Not a part of an equation or of a ready figure. */
export const byHand = (el: ExcalidrawElement) => isInk(el) || isFill(el) || isForce(el) || Boolean(el.customData?.label) || isMeasure(el) || (INK_TYPES.has(el.type) && !kindOf(el) && !el.customData?.note);

/** Takes away everything that was drawn by hand on the page, or only on the selected items. Says how many units went, and if it was only the selected ones. */
export function clearInk(api: ExcalidrawImperativeAPI): { gone: number; some: boolean } {
  const { selectedElementIds } = api.getAppState();
  const all = [...unitsOf(api.getSceneElements()).values()];
  const chosen = all.filter((els) => els.some((el) => selectedElementIds[el.id]));
  const drawn = (chosen.length ? chosen : all).map((els) => (els.some((el) => el.locked) ? [] : els.every(byHand) ? els : els.filter(isInk))).filter((els) => els.length);
  const gone = new Set(drawn.flat().map((el) => el.id));
  const elements = api.getSceneElementsIncludingDeleted().map((el) => {
    if (gone.has(el.id)) return newElementWith(el, { isDeleted: true });
    // an arrow that is gone doesn't hold what it pointed at
    return el.boundElements?.some((b) => gone.has(b.id)) ? newElementWith(el, { boundElements: el.boundElements.filter((b) => !gone.has(b.id)) }) : el;
  });
  if (gone.size) api.updateScene({ elements, appState: selectionWith(elements, new Set(Object.keys(selectedElementIds))) as AppState, captureUpdate: CaptureUpdateAction.IMMEDIATELY });
  return { gone: drawn.length, some: chosen.length > 0 };
}

/** The drawings of items whose letters have another size now. `next` holds the items that changed, and gets the drawings too. */
export function withInk(scene: Scene, next: ReadonlyMap<string, ExcalidrawElement>): Map<string, ExcalidrawElement> {
  const out = new Map(next);
  for (const old of scene) {
    const el = next.get(old.id);
    const [before, after] = [old, el].map((x) => x?.customData as { fontSize?: number; baseWidth?: number; lead?: number } | undefined);
    if (!el || !before?.fontSize || !after?.fontSize || !before.baseWidth || !after.baseWidth) continue;
    // the size of the letters as they are seen, with the teacher's own resizing
    const k = (after.fontSize * el.width * before.baseWidth) / (before.fontSize * old.width * after.baseWidth);
    if (Math.abs(k - 1) < 0.005) continue;
    const right = kindOf(old) === "para";
    const from: Point = { x: right ? old.x + old.width : old.x, y: old.y };
    for (const ink of together(scene, old).filter(isInk)) {
      const { x, y } = scaled(ink, from, k);
      const points = "points" in ink ? { points: ink.points.map(([a, b]) => [a * k, b * k]) } : {};
      out.set(ink.id, newElementWith(ink, { x, y, width: ink.width * k, height: ink.height * k, ...points, ...("fontSize" in ink ? { fontSize: ink.fontSize * k } : {}) } as object));
    }
  }
  return out;
}

// ---------- the eraser ----------

/**
 * Excalidraw erases a whole group, and also the equation that is under the eraser. When something is drawn on an item, only the drawing goes.
 * With `eraserPart` a line is cut where the eraser passes, and equations, paragraphs, graphs and photos aren't erased.
 * `student`: only what the student wrote goes, also an equation.
 */
export function useInkEraser(api: ExcalidrawImperativeAPI | null, wrap: React.RefObject<HTMLElement | null>, student: boolean) {
  useEffect(() => {
    const box = wrap.current;
    if (!api || !box) return;
    /** `cut`: each line as it was, what is left of it, and its drawings until it's cut again. `pieces`: the drawings that were added for it, for now. */
    interface Gesture { id: number; part: boolean; last: Point; gone: Set<string>; cut: Map<string, { el: ExcalidrawElement; lines: Lines; drawn?: ExcalidrawElement[] }>; pieces: Set<string>; under: Set<string>; spared: Set<string> }
    let gesture: Gesture | null = null;
    const may = (el: ExcalidrawElement) => !student || isStudents(el);
    /** It's in groups only because of areas that were filled, so it's erased by itself. */
    const alone = (scene: Scene, el: ExcalidrawElement) => el.groupIds.every((id) => scene.some((x) => isFill(x) && x.groupIds[0] === id));
    const inFilled = (scene: Scene, el: ExcalidrawElement) => together(scene, el).some(isFill);

    const hits = (el: ExcalidrawElement, at: Point, near: number) => {
      const b = boxOf([el]);
      if (at.x < b.x - near || at.y < b.y - near || at.x > b.x + b.width + near || at.y > b.y + b.height + near) return false;
      return !INK_TYPES.has(el.type) || (!("points" in el) && el.backgroundColor !== "transparent") || touches(lineOf(el), at, near + el.strokeWidth);
    };
    const erase = (to: Point) => {
      const g = gesture!;
      const near = 8 / api.getAppState().zoom.value;
      const scene = api.getSceneElementsIncludingDeleted().filter((el) => !el.locked && (!el.isDeleted || g.cut.has(el.id)) && !g.pieces.has(el.id) && may(el) && !isFill(el));
      let changed = false;
      for (const at of along([g.last, to], near)) {
        for (const el of scene) {
          const before = g.cut.get(el.id);
          if (g.gone.has(el.id) || (!before && !hits(el, at, near))) continue;
          const drawn = isInk(el) || isForce(el) || (INK_TYPES.has(el.type) && alone(api.getSceneElements(), el));
          if (isInk(el)) for (const x of together(scene, el)) g.spared.add(x.id);
          if (!drawn) {
            g.under.add(el.id);
            continue;
          }
          // a force goes with its name and its components
          if (isForce(el)) for (const x of scene) if (x.id === el.id || (el.groupIds.length > 0 && isForce(x) && x.groupIds[0] === el.groupIds[0])) g.gone.add(x.id);
          if (isForce(el)) changed = true;
          else if (g.part && (el.type === "freedraw" || el.type === "line")) {
            const lines = before?.lines ?? [lineOf(el)];
            const left = lines.flatMap((line) => cutOut(line, at, near + el.strokeWidth));
            if (lines.every((line, i) => line === left[i])) continue;
            g.cut.set(el.id, { el: before?.el ?? el, lines: left });
          } else g.gone.add(el.id);
          changed = true;
        }
      }
      g.last = to;
      if (changed) g.pieces = show(g, false);
    };
    /** Everything is back as it was. */
    const restore = ({ cut, gone, pieces }: Gesture) =>
      api.updateScene({
        elements: api.getSceneElementsIncludingDeleted().filter((el) => !pieces.has(el.id)).map((el) => {
          const old = cut.get(el.id)?.el;
          return old ? newElementWith(el, old as object) : gone.has(el.id) ? newElementWith(el, { isDeleted: false }) : el;
        }),
        captureUpdate: CaptureUpdateAction.NEVER,
      });
    /** Takes `gone` off the board, and leaves the pieces of the lines that were cut. `last`: the gesture is over, and this is its step of undo. */
    const show = ({ cut, gone, pieces }: Gesture, last: boolean) => {
      const added = new Map<string, string[]>();
      const scene = last ? api.getSceneElements() : [];
      /** Drawn by the teacher on an equation of the student that is gone. */
      const alone = (el: ExcalidrawElement) => last && isInk(el) && !el.isDeleted && together(scene, el).every((x) => isInk(x) || gone.has(x.id));
      const elements = api.getSceneElementsIncludingDeleted().flatMap((el) => {
        const line = cut.get(el.id);
        if (pieces.has(el.id)) return [];
        if (!line && !gone.has(el.id)) return [alone(el) ? freed(el, scene.filter((x) => gone.has(x.id))) : el];
        let drawn = last ? undefined : line?.drawn;
        if (!drawn) {
          const [first, ...rest] = line?.lines.map(pieceOf(line.el)) ?? [];
          drawn = [newElementWith(el, first ? (first as object) : { isDeleted: true }), ...rest];
          if (line) line.drawn = drawn;
        }
        added.set(el.id, drawn.slice(1).map((x) => x.id));
        return drawn;
      });
      api.updateScene({ elements: last ? elements.map((el) => withPieces(el, added)) : elements, captureUpdate: last ? CaptureUpdateAction.IMMEDIATELY : CaptureUpdateAction.NEVER });
      return new Set([...added.values()].flat());
    };

    const down = (e: PointerEvent) => {
      if (gesture) return cancel(); // two fingers move the board
      const s = api.getAppState();
      const canvas = e.target instanceof HTMLCanvasElement ? e.target : null;
      if (!canvas || e.button !== 0 || s.activeTool.type !== "eraser" || s.viewModeEnabled || canvas.style.cursor.startsWith("grab")) return;
      const part = loadSetting("eraserPart");
      if (!part && !student && !api.getSceneElements().some((el) => isInk(el) || isFill(el))) return;
      e.preventDefault();
      e.stopPropagation();
      canvas.setPointerCapture(e.pointerId);
      box.querySelector<HTMLElement>(".excalidraw-container")?.focus({ preventScroll: true }); // for Ctrl+Z
      gesture = { id: e.pointerId, part, last: scenePoint(api, e), gone: new Set(), cut: new Map(), pieces: new Set(), under: new Set(), spared: new Set() };
      erase(gesture.last);
    };
    const move = (e: PointerEvent) => {
      if (!gesture || e.pointerId !== gesture.id) return;
      e.stopPropagation();
      erase(scenePoint(api, e));
    };
    const cancel = () => {
      if (!gesture) return;
      const g = gesture;
      gesture = null;
      if (g.gone.size || g.cut.size) restore(g);
    };
    const up = (e: PointerEvent) => {
      if (!gesture || e.pointerId !== gesture.id) return;
      e.stopPropagation();
      const g = gesture;
      const { part, gone, under, spared } = g;
      cancel(); // the whole gesture is one step of undo
      const scene = api.getSceneElements().filter(may);
      for (const el of scene) {
        if (!under.has(el.id) || spared.has(el.id) || (part && !student && [el, ...together(scene, el)].some((x) => HOSTS.has(kindOf(x) ?? "")))) continue;
        const unit = inFilled(scene, el) ? scene.filter((x) => x.groupIds[0] === el.groupIds[0]) : together(scene, el);
        for (const x of [el, ...unit, ...scene.filter((t) => ("containerId" in t && t.containerId === el.id) || t.frameId === el.id)]) gone.add(x.id);
      }
      // the names go with their shape
      const shapes = scene.filter((el) => (gone.has(el.id) || g.cut.has(el.id)) && !el.customData?.label);
      for (const el of scene) if (el.customData?.label && shapes.some((x) => x.groupIds[0] === el.groupIds[0])) gone.add(el.id);
      // and what is written on an added line goes with the line
      const lines = scene.filter((el) => gone.has(el.id) && el.customData?.label?.at);
      for (const el of scene) if (el.customData?.label?.at && lines.some((x) => x.groupIds[0] === el.groupIds[0] && belongs(el.customData!.label.at, x.customData!.label.at))) gone.add(el.id);
      // an area without any of its lines
      for (const el of scene) if (isFill(el) && el.groupIds.length && scene.filter((x) => x !== el && x.groupIds.includes(el.groupIds[0])).every((x) => isFill(x) || gone.has(x.id) || g.cut.get(x.id)?.lines.length === 0)) gone.add(el.id);
      if (gone.size || g.cut.size) show(g, true);
    };
    box.addEventListener("pointerdown", down, true);
    window.addEventListener("pointermove", move, true);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", cancel, true);
    return () => {
      cancel();
      box.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointermove", move, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", cancel, true);
    };
  }, [api, wrap, student]);
}
