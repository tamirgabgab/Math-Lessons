import { useEffect } from "react";
import { CaptureUpdateAction, newElementWith } from "@excalidraw/excalidraw";
import type { AppState, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { loadSetting } from "../settings";
import { along, hostOf, INK_TYPES, outline, scaled, touches, type Host, type InkType } from "./ink";
import { scenePoint } from "./overlay";
import type { Point } from "./placement";
import { boxOf } from "./units";

/**
 * What is drawn on an item sticks to it. The two become one group, like an equation with its notes, so moving, resizing, copying
 * and deleting are Excalidraw's own and take one step of undo. The drawing is marked as a note, so the item still has its buttons.
 */

type Scene = readonly ExcalidrawElement[];
const kindOf = (el: ExcalidrawElement) => (el.customData as { kind?: string } | undefined)?.kind;
export const isInk = (el: ExcalidrawElement) => Boolean((el.customData as { ink?: boolean } | undefined)?.ink);
const HOSTS = new Set(["math", "para", "ggb", "photo", "sim"]);

/** The line that an element draws, in the scene. Turned elements are taken as they are without the turn. */
function lineOf(el: ExcalidrawElement): Point[] {
  if ("points" in el) return el.points.map(([x, y]) => ({ x: el.x + x, y: el.y + y }));
  return outline(el.type as "rectangle", el);
}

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
    if (!ids.has(el.id) || el.groupIds.length || el.customData) continue;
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
    next.set(el.id, { groupIds, customData: { note: true, ink: true } });
  }
  // it was taken out of its group: just a drawing again
  for (const el of scene) if (isInk(el) && !el.groupIds.length) next.set(el.id, { groupIds: [], customData: undefined });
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

/** Watches what is drawn. A shape waits until it isn't the selected one, so it can still be moved into place. */
export function useInk(api: ExcalidrawImperativeAPI | null) {
  useEffect(() => {
    if (!api) return;
    const fresh = new Set<string>();
    let waiting = false;
    const look = () => {
      waiting = false;
      const s = api.getAppState();
      const drawing = s.newElement ?? s.multiElement;
      if (drawing && INK_TYPES.has(drawing.type)) fresh.add(drawing.id);
      if (drawing || s.isLoading || s.selectedElementsAreBeingDragged || s.isResizing || s.isRotating || s.editingLinearElement) return;
      const loose = api.getSceneElements().some((el) => isInk(el) && !el.groupIds.length);
      if (!fresh.size && !loose) return;
      const ready = new Set([...fresh].filter((id) => !s.selectedElementIds[id]));
      for (const id of ready) fresh.delete(id);
      if (loose || (ready.size && loadSetting("stickInk"))) stick(api, ready);
    };
    return api.onChange(() => {
      const s = api.getAppState();
      const drawing = s.newElement ?? s.multiElement;
      if (drawing && INK_TYPES.has(drawing.type)) fresh.add(drawing.id); // a short stroke is over before the microtask
      if (waiting) return;
      waiting = true;
      queueMicrotask(look);
    });
  }, [api]);
}

const together = (scene: Scene, el: ExcalidrawElement) => scene.filter((x) => !x.isDeleted && el.groupIds.length > 0 && x.groupIds.includes(el.groupIds.at(-1)!));
/** How many drawings are on this item. */
export const inkOn = (api: ExcalidrawImperativeAPI, el: ExcalidrawElement) => together(api.getSceneElements(), el).filter(isInk).length;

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
    if (isInk(x)) return newElementWith(x, { groupIds: [], customData: undefined });
    return alone ? newElementWith(x, { groupIds: x.groupIds.filter((g) => g !== group) }) : x;
  });
  api.updateScene({ elements, appState: selectionWith(elements, new Set([el.id])) as AppState, captureUpdate: CaptureUpdateAction.IMMEDIATELY });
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
      out.set(ink.id, newElementWith(ink, { x, y, width: ink.width * k, height: ink.height * k, ...points } as object));
    }
  }
  return out;
}

// ---------- the eraser ----------

/** Excalidraw erases a whole group, and also the equation that is under the eraser. When something is drawn on an item, only the drawing goes. */
export function useInkEraser(api: ExcalidrawImperativeAPI | null, wrap: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const box = wrap.current;
    if (!api || !box) return;
    let gesture: { id: number; last: Point; gone: Set<string>; under: Set<string>; spared: Set<string> } | null = null;

    const hits = (el: ExcalidrawElement, at: Point, near: number) => {
      const b = boxOf([el]);
      if (at.x < b.x - near || at.y < b.y - near || at.x > b.x + b.width + near || at.y > b.y + b.height + near) return false;
      return !INK_TYPES.has(el.type) || (!("points" in el) && el.backgroundColor !== "transparent") || touches(lineOf(el), at, near + el.strokeWidth);
    };
    const erase = (to: Point) => {
      const g = gesture!;
      const near = 8 / api.getAppState().zoom.value;
      const scene = api.getSceneElements().filter((el) => !el.locked && !g.gone.has(el.id));
      const found = new Set<string>();
      for (const at of along([g.last, to], near)) {
        for (const el of scene) {
          if (found.has(el.id) || !hits(el, at, near)) continue;
          if (isInk(el)) for (const x of together(scene, el)) g.spared.add(x.id);
          if (isInk(el) || (INK_TYPES.has(el.type) && !el.groupIds.length)) found.add(el.id);
          else g.under.add(el.id);
        }
      }
      g.last = to;
      if (!found.size) return;
      for (const id of found) g.gone.add(id);
      show(found, true);
    };
    const show = (ids: ReadonlySet<string>, isDeleted: boolean) =>
      api.updateScene({ elements: api.getSceneElementsIncludingDeleted().map((el) => (ids.has(el.id) ? newElementWith(el, { isDeleted }) : el)), captureUpdate: CaptureUpdateAction.NEVER });

    const down = (e: PointerEvent) => {
      if (gesture) return cancel(); // two fingers move the board
      const s = api.getAppState();
      const canvas = e.target instanceof HTMLCanvasElement ? e.target : null;
      if (!canvas || e.button !== 0 || s.activeTool.type !== "eraser" || s.viewModeEnabled || canvas.style.cursor.startsWith("grab") || !api.getSceneElements().some(isInk)) return;
      e.preventDefault();
      e.stopPropagation();
      canvas.setPointerCapture(e.pointerId);
      gesture = { id: e.pointerId, last: scenePoint(api, e), gone: new Set(), under: new Set(), spared: new Set() };
      erase(gesture.last);
    };
    const move = (e: PointerEvent) => {
      if (!gesture || e.pointerId !== gesture.id) return;
      e.stopPropagation();
      erase(scenePoint(api, e));
    };
    const cancel = () => {
      if (!gesture) return;
      const { gone } = gesture;
      gesture = null;
      if (gone.size) show(gone, false);
    };
    const up = (e: PointerEvent) => {
      if (!gesture || e.pointerId !== gesture.id) return;
      e.stopPropagation();
      const { gone, under, spared } = gesture;
      cancel();
      const scene = api.getSceneElements();
      const ids = new Set(gone);
      for (const el of scene) {
        if (!under.has(el.id) || spared.has(el.id)) continue;
        for (const x of [el, ...together(scene, el), ...scene.filter((t) => ("containerId" in t && t.containerId === el.id) || t.frameId === el.id)]) ids.add(x.id);
      }
      if (ids.size) api.updateScene({ elements: api.getSceneElementsIncludingDeleted().map((el) => (ids.has(el.id) ? newElementWith(el, { isDeleted: true }) : el)), captureUpdate: CaptureUpdateAction.IMMEDIATELY });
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
  }, [api, wrap]);
}
