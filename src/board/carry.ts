import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { Page } from "../storage/db";
import type { Bond } from "./bond";
import { followed } from "./links";
import type { Box, Point } from "./placement";

/** Items that go from one page of the lesson to another. Pure: works on lists of elements. */

export interface Move {
  from: string;
  to: Page;
  /** The page was made for them, and goes away when they come back. */
  fresh: boolean;
  /** The items as they were, and in the same order as they are on the other page. */
  olds: readonly ExcalidrawElement[];
  items: readonly ExcalidrawElement[];
  /** false: they were brought back. */
  away: boolean;
}

/** How far the items move so that they are under everything on the other page. On an empty page they are at its top, as far to the side as they are now on the screen (`view`). */
export function landing(items: Box, there: Box | null, gap: number, view: Point): Point {
  if (!there) return { x: view.x, y: view.y + 60 - items.y };
  const apart = items.x > there.x + there.width || items.x + items.width < there.x;
  return { x: apart ? there.x + there.width - items.x - items.width : 0, y: there.y + there.height + gap - items.y };
}

/**
 * The items as they are on the other page. Their ids are new, because a page that was duplicated has the same ones, and whatever ties them
 * to each other follows: a group, a text in a shape, an arrow that is held by one, a frame, a brace, a part of an equation that is connected to a drawing, an equation that follows a graph. A tie to what stays behind is let go.
 */
export function landed(items: readonly ExcalidrawElement[], by: Point): ExcalidrawElement[] {
  const ids = new Map(items.map((el) => [el.id, crypto.randomUUID() as string]));
  const groups = new Map(items.flatMap((el) => el.groupIds.map((id) => [id, crypto.randomUUID() as string])));
  const held = <T extends { elementId: string }>(tie: T | null) => (tie && ids.has(tie.elementId) ? { ...tie, elementId: ids.get(tie.elementId)! } : null);
  const data = (was: ExcalidrawElement["customData"]) => {
    const old = was?.graph && was.letters ? { ...was, graph: ids.get(was.graph) } : was;
    return     old?.kind === "brace" ? { ...old, of: old.of.map((id: string) => ids.get(id) ?? id), at: { ...old.at, x: old.at.x + by.x, y: old.at.y + by.y } }
    : old?.bonds ? { ...old, bonds: old.bonds.flatMap((b: Bond) => (ids.has(b.shape) ? [{ ...b, shape: ids.get(b.shape) }] : [])) } : old;
  };
  return items.map((el) => ({
    ...el,
    id: ids.get(el.id)!,
    x: el.x + by.x,
    y: el.y + by.y,
    index: null,
    groupIds: el.groupIds.map((id) => groups.get(id)!),
    frameId: ids.get(el.frameId ?? "") ?? null,
    boundElements: el.boundElements?.flatMap((x) => (ids.has(x.id) ? [{ ...x, id: ids.get(x.id)! }] : [])) ?? null,
    customData: data(el.customData),
    ...("containerId" in el ? { containerId: ids.get(el.containerId ?? "") ?? null } : {}),
    ...("startBinding" in el ? { startBinding: held(el.startBinding), endBinding: held(el.endBinding) } : {}),
  }) as ExcalidrawElement);
}

/** The elements of a page after the move, or after it was taken back. The same list when nothing changes in it. */
export function carried(page: string, elements: readonly ExcalidrawElement[], { from, to, olds, items, away }: Move): readonly ExcalidrawElement[] {
  const [goes, comes] = away ? [from, to.id] : [to.id, from];
  const [leaving, coming] = away ? [olds, items] : [items, olds];
  const ids = new Map(leaving.map((el, i) => [el.id, coming[i].id]));
  let out = elements;
  if (page === goes && out.some((el) => ids.has(el.id))) out = out.filter((el) => !ids.has(el.id));
  if (page === comes) {
    const here = new Set(out.map((el) => el.id));
    const missing = coming.filter((el) => !here.has(el.id));
    if (missing.length) out = [...out, ...missing];
  }
  return followed(out, ids, goes, comes);
}

/** All the pages after it, apart from the one on the screen. */
export function pagesAfter(pages: readonly Page[], move: Move, onScreen: string): Page[] {
  const all = [...pages];
  if (move.away && !all.some((p) => p.id === move.to.id)) all.splice(all.findIndex((p) => p.id === move.from) + 1, 0, move.to);
  return all.flatMap((p) => {
    if (p.id === onScreen) return [p];
    const elements = carried(p.id, p.elements, move);
    if (!move.away && move.fresh && p.id === move.to.id && elements.every((el) => el.isDeleted)) return [];
    return [elements === p.elements ? p : { ...p, elements }];
  });
}
