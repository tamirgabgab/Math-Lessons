import type { Page } from "../storage/db";
import type { PageBackground } from "../settings";
import { relinked } from "./links";

/** What is done to several pages at once. Pure: every function returns a new list. */

export type Ids = ReadonlySet<string>;

/** The chosen pages together, before the page that is in place `to` now (or at the end). */
export function moved(pages: readonly Page[], ids: Ids, to: number): Page[] {
  const rest = (list: readonly Page[]) => list.filter((p) => !ids.has(p.id));
  return [...rest(pages.slice(0, to)), ...pages.filter((p) => ids.has(p.id)), ...rest(pages.slice(to))];
}

/** Each of the chosen pages one place earlier or later. At the end of the lesson they stay. */
export function shifted(pages: readonly Page[], ids: Ids, by: -1 | 1): Page[] {
  const out = [...pages];
  const order = out.map((_, i) => i);
  if (by > 0) order.reverse();
  for (const i of order) {
    const other = out[i + by];
    if (ids.has(out[i].id) && other && !ids.has(other.id)) [out[i], out[i + by]] = [other, out[i]];
  }
  return out;
}

/** Copies after the last of the chosen pages, in the same order. A link between two pages that were copied leads to the copy. */
export function duplicated(pages: readonly Page[], ids: Ids, newId: () => string): { pages: Page[]; copies: string[] } {
  const chosen = pages.filter((p) => ids.has(p.id));
  if (!chosen.length) return { pages: [...pages], copies: [] };
  const fresh = new Map(chosen.map((p) => [p.id, newId()]));
  const copies = chosen.map((p): Page => ({ ...p, id: fresh.get(p.id)!, elements: relinked(p.elements, fresh), ...(p.name ? { name: `${p.name} (עותק)` } : {}) }));
  const after = pages.lastIndexOf(chosen[chosen.length - 1]) + 1;
  return { pages: [...pages.slice(0, after), ...copies, ...pages.slice(after)], copies: copies.map((p) => p.id) };
}

export interface Taken { page: Page; index: number }
export function removed(pages: readonly Page[], ids: Ids): { pages: Page[]; taken: Taken[] } {
  return { pages: pages.filter((p) => !ids.has(p.id)), taken: pages.flatMap((page, index) => (ids.has(page.id) ? [{ page, index }] : [])) };
}
/** Pages go back to the places they were in. */
export function restored(pages: readonly Page[], taken: readonly Taken[]): Page[] {
  const out = [...pages];
  for (const { page, index } of [...taken].sort((a, b) => a.index - b.index)) out.splice(Math.min(index, out.length), 0, page);
  return out;
}

export function withBackground(page: Page, background: PageBackground): Page {
  const { background: _, ...rest } = page;
  return background === "squares" ? rest : { ...rest, background };
}
export function withName(page: Page, name: string): Page {
  const { name: _, ...rest } = page;
  const clean = name.trim().replace(/\s+/g, " ");
  return clean ? { ...rest, name: clean } : rest;
}
/** "עמוד 3: שאלה 5" */
export const pageTitle = (page: Pick<Page, "name"> | undefined, index: number) => `עמוד ${index + 1}${page?.name ? `: ${page.name}` : ""}`;

/** The page to show after a change: the same one, or the nearest that is left. */
export function stay(before: readonly Page[], after: readonly Page[], current: number): number {
  const place = new Map(after.map((p, i) => [p.id, i]));
  for (let d = 0; d < before.length; d++) {
    for (const i of [current + d, current - d]) {
      const at = before[i] && place.get(before[i].id);
      if (at !== undefined) return at;
    }
  }
  return 0;
}

/** A click with Ctrl adds or takes away one page, and with Shift takes everything from the last click to here. */
export function chosen(order: readonly string[], now: Ids, id: string, how: "toggle" | "range", anchor: string | null): Set<string> {
  const next = new Set(now);
  const from = how === "range" && anchor ? order.indexOf(anchor) : -1;
  if (from < 0) {
    if (!next.delete(id)) next.add(id);
    return next;
  }
  const to = order.indexOf(id);
  order.slice(Math.min(from, to), Math.max(from, to) + 1).forEach((x) => next.add(x));
  return next;
}
