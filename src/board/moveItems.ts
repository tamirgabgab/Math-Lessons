import { useEffect, useRef } from "react";
import { CaptureUpdateAction, newElementWith } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { loadSetting } from "../settings";
import type { Page } from "../storage/db";
import { getBraceData } from "./braceActions";
import { carried, landed, landing, pagesAfter, type Move } from "./carry";
import { boxOf, unitsOf } from "./units";

/** What goes to another page with the selected items: whole groups with their notes and ink, what is in a frame, and a brace with everything beside it. */
export function itemsToMove(api: ExcalidrawImperativeAPI): { items: ExcalidrawElement[]; count: number } {
  const scene = api.getSceneElements();
  const { selectedElementIds } = api.getAppState();
  const units = [...unitsOf(scene).values()];
  const taken = new Set<ExcalidrawElement[]>();
  const take = (id: string) => {
    const unit = units.find((els) => els.some((el) => el.id === id));
    if (unit && !unit.some((el) => el.locked)) taken.add(unit);
  };
  const goes = (id: string) => [...taken].some((els) => els.some((el) => el.id === id));
  for (const el of scene) {
    if (!selectedElementIds[el.id]) continue;
    take(el.id);
    if (goes(el.id)) getBraceData(el)?.of.forEach(take);
  }
  const count = taken.size;
  for (const el of scene) {
    const of = getBraceData(el)?.of.filter((id) => scene.some((x) => x.id === id));
    if ((el.frameId && goes(el.frameId)) || (of?.length && of.every(goes))) take(el.id);
  }
  return { items: scene.filter((el) => goes(el.id)), count };
}

interface Lesson {
  pages: () => readonly Page[];
  /** Is this page in the trash? */
  trashed: (id: string) => boolean;
  /** The page on the screen. */
  current: () => Page | undefined;
  /** Another list of pages, with the page on the screen in it as it was. `drawn` gets a new small picture. */
  change: (pages: Page[], drawn: string) => void;
}

/** The same item can be moved more than once, and its new id is of one move only. */
const markOf = (move: Move) => move.items[0].id;

/**
 * Moves items to another page. On the page that is on the screen it's a normal step of undo: when Ctrl+Z brings them back they leave the other page,
 * and redo sends them again. A deleted element says in `movedBy` which move took it, so that it isn't taken for one that the teacher deleted.
 */
export function useMoves(api: ExcalidrawImperativeAPI | null, lesson: Lesson) {
  const moves = useRef<Move[]>([]);
  const latest = useRef({ api, lesson });
  latest.current = { api, lesson };

  /** Puts all the pages in the state after the move, or before it. What is right already stays. */
  const apply = (move: Move, away: boolean) => {
    const { api, lesson } = latest.current;
    const page = lesson.current();
    if (!api || !page) return;
    // a page that was deleted in the meantime can't take them, and then they are on the other one
    const open = (id: string) => lesson.pages().some((p) => p.id === id) || (move.fresh && id === move.to.id && !lesson.trashed(id));
    if (!open(away ? move.to.id : move.from)) {
      if (!open(away ? move.from : move.to.id)) return;
      away = !away;
    }
    move.away = away;
    const scene = api.getSceneElementsIncludingDeleted();
    const live = scene.filter((el) => !el.isDeleted);
    const want = carried(page.id, live, move);
    if (want !== live) {
      const next = new Map(want.map((el) => [el.id, el]));
      const known = new Set(scene.map((el) => el.id));
      api.updateScene({
        elements: [
          ...scene.map((el) => {
            const now = next.get(el.id);
            if (!now) return el.isDeleted ? el : newElementWith(el, { isDeleted: true, customData: { ...el.customData, movedBy: markOf(move) } });
            return now === el ? el : newElementWith(el, { customData: undefined, ...now, isDeleted: false } as object);
          }),
          ...want.filter((el) => !known.has(el.id)),
        ],
        appState: { selectedElementIds: {}, selectedGroupIds: {} },
        captureUpdate: CaptureUpdateAction.IMMEDIATELY,
      });
    }
    lesson.change(pagesAfter(lesson.pages(), move, page.id), move.to.id);
  };

  useEffect(() => api?.onChange((scene) => {
    const here = latest.current.lesson.current()?.id;
    for (const move of moves.current) {
      const left = move.from === here;
      if (!left && move.to.id !== here) continue;
      const el = scene.find((x) => x.id === (left ? move.olds : move.items)[0].id);
      if (!el || (el.isDeleted && el.customData?.movedBy !== markOf(move))) continue;
      const away = el.isDeleted === left;
      if (away === move.away) continue;
      move.away = away;
      queueMicrotask(() => apply(move, away));
    }
  }), [api]);

  /** `fresh`: `to` is a new page, and it isn't in the lesson yet. */
  const send = (items: readonly ExcalidrawElement[], from: Page, to: Page, fresh: boolean): Move => {
    const { scrollX } = latest.current.api!.getAppState();
    const there = to.elements.filter((el) => !el.isDeleted);
    const at = landing(boxOf(items), there.length ? boxOf(there) : null, loadSetting("itemGap"), { x: scrollX - (to.view?.scrollX ?? 0), y: -(to.view?.scrollY ?? 0) });
    const move: Move = { from: from.id, to, fresh, olds: items, items: landed(items, at), away: true };
    moves.current = [...moves.current, move];
    apply(move, true);
    return move;
  };
  return { send, back: (move: Move) => move.away && apply(move, false) };
}
